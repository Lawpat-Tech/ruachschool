<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AudioMessage;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\StudentGroup;
use App\Models\User;
use App\Notifications\GroupActivity;
use App\Services\BirthdayService;
use App\Services\MediaService;
use App\Support\Feature;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Group audio, quizzes and birthdays: for students, group pastors and the office. */
class GroupContentController extends Controller
{
    // ---- Birthdays --------------------------------------------------------------
    /** Student: upcoming birthdays in my group. */
    public function myBirthdays(Request $r, BirthdayService $b)
    {
        abort_unless(Feature::on('birthdays'), 403, 'Birthdays are turned off.');
        $u = $r->user();
        if (! $u->group_id) return [];
        return $b->upcoming(User::where('group_id', $u->group_id)->whereIn('status', ['active', 'fellow']), (int) $r->input('days', 30));
    }

    /** Group pastor: upcoming birthdays across the groups I oversee. */
    public function pastorBirthdays(Request $r, BirthdayService $b)
    {
        abort_unless(Feature::on('birthdays'), 403, 'Birthdays are turned off.');
        $ids = $this->groupIds($r);
        $names = StudentGroup::whereIn('id', $ids)->pluck('name', 'id');
        return $b->upcoming(User::whereIn('group_id', $ids)->whereIn('status', ['active', 'fellow']), min(90, (int) $r->input('days', 30)))
            ->map(fn ($x) => $x + ['group' => $names[User::find($x['id'])?->group_id] ?? null]);
    }

    // ---- Group audio ------------------------------------------------------------
    public function audio(Request $r)
    {
        $ids = $this->groupIds($r);
        return AudioMessage::with('group:id,name', 'uploader:id,name')
            ->when(! $this->isOffice($r), fn ($q) => $q->whereIn('student_group_id', $ids))
            ->latest()->limit(100)->get(['id', 'title', 'speaker', 'description', 'student_group_id', 'uploaded_by', 'published_at', 'created_at']);
    }

    public function storeAudio(Request $r, MediaService $media)
    {
        abort_unless($this->isOffice($r) || Feature::on('pastor_audio'), 403, 'Group audio uploads are turned off by the administrator.');
        $max = config('ruach.uploads.max_audio_mb') * 1024;
        $data = $r->validate([
            'title' => 'required|string|max:160', 'speaker' => 'nullable|string|max:120', 'description' => 'nullable|string|max:2000',
            'student_group_id' => ($this->isOffice($r) ? 'nullable' : 'required').'|exists:student_groups,id',
            'file' => "required|file|mimes:mp3,m4a,mpga|max:$max",
        ], ['file.mimes' => 'Upload an MP3 (or M4A) file.']);
        if (! $this->isOffice($r)) abort_unless(in_array((int) $data['student_group_id'], $this->groupIds($r)), 403, 'You can only upload to groups you oversee.');

        $m = $media->store($r->file('file'), 'audio', $r->user()->id, 'audio');
        $a = AudioMessage::create([
            'title' => $data['title'], 'speaker' => $data['speaker'] ?? $r->user()->name, 'description' => $data['description'] ?? null,
            'student_group_id' => $data['student_group_id'] ?? null, 'uploaded_by' => $r->user()->id,
            'required_level' => 0, 'media_id' => $m->id, 'published_at' => now(),
        ]);
        $this->notifyGroup($a->student_group_id, new GroupActivity('audio', "New audio: {$a->title}", $r->user(), $a->id));
        return response()->json($a->load('group:id,name'), 201);
    }

    public function destroyAudio(Request $r, AudioMessage $audio, MediaService $media)
    {
        abort_unless($this->isOffice($r) || $audio->uploaded_by === $r->user()->id, 403);
        $media->delete($audio->media);
        $audio->delete();
        return response()->noContent();
    }

    // ---- Quizzes: students ------------------------------------------------------
    public function studentQuizzes(Request $r)
    {
        abort_unless(Feature::on('quizzes'), 403, 'Quizzes are turned off.');
        $u = $r->user();
        return Quiz::for($u)->withCount('questions')->latest()->get()
            ->reject(fn ($q) => $q->audience === 'accountability' && (! Feature::on('accountability') || ! $u->accountability_group_id))
            ->map(function (Quiz $q) use ($u) {
                $a = $q->attemptFor($u);
                return $q->only(['id', 'title', 'description', 'audience', 'closes_at', 'questions_count'])
                    + ['open' => $q->isOpen(), 'attempt' => $a ? ['score' => $a->score, 'total' => $a->total, 'by' => $a->user?->name, 'at' => $a->created_at] : null];
            })->values();
    }

    public function studentQuiz(Request $r, Quiz $quiz)
    {
        $u = $r->user();
        abort_unless(Feature::on('quizzes') && Quiz::for($u)->whereKey($quiz->id)->exists(), 404);
        $a = $quiz->attemptFor($u);
        $qs = $quiz->questions()->get();
        $reveal = $a && $quiz->show_answers;
        return $quiz->only(['id', 'title', 'description', 'audience', 'closes_at']) + [
            'open' => $quiz->isOpen(),
            'attempt' => $a ? ['score' => $a->score, 'total' => $a->total, 'answers' => $a->answers, 'by' => $a->user?->name, 'at' => $a->created_at] : null,
            'questions' => $qs->map(fn ($x) => ['id' => $x->id, 'question' => $x->question, 'options' => $x->options] + ($reveal ? ['answer' => $x->answer] : [])),
        ];
    }

    public function submitQuiz(Request $r, Quiz $quiz)
    {
        $u = $r->user();
        abort_unless(Feature::on('quizzes') && Quiz::for($u)->whereKey($quiz->id)->exists(), 404);
        abort_unless($quiz->isOpen(), 422, 'This quiz is closed.');
        $group = $quiz->audience === 'accountability';
        abort_if($group && ! $u->accountability_group_id, 422, 'You are not in an accountability group yet.');
        $data = $r->validate(['answers' => 'required|array']);
        return DB::transaction(function () use ($quiz, $u, $group, $data) {
            abort_if($quiz->attemptFor($u), 422, $group ? 'Your accountability group has already submitted this quiz.' : 'You have already taken this quiz.');
            $qs = $quiz->questions()->get();
            $answers = []; $score = 0;
            foreach ($qs as $q) {
                $pick = $data['answers'][$q->id] ?? null;
                $answers[$q->id] = is_numeric($pick) ? (int) $pick : null;
                if ($answers[$q->id] === $q->answer) $score++;
            }
            $a = QuizAttempt::create(['quiz_id' => $quiz->id, 'user_id' => $u->id, 'accountability_group_id' => $group ? $u->accountability_group_id : null,
                'answers' => $answers, 'score' => $score, 'total' => $qs->count()]);
            return response()->json(['score' => $a->score, 'total' => $a->total], 201);
        });
    }

    // ---- Quizzes: group pastors and the office ----------------------------------
    public function quizzes(Request $r)
    {
        $ids = $this->groupIds($r);
        return Quiz::with('group:id,name', 'creator:id,name')->withCount(['questions', 'attempts'])
            ->when(! $this->isOffice($r), fn ($q) => $q->where(fn ($w) => $w->whereIn('student_group_id', $ids)->orWhereNull('student_group_id')))
            ->latest()->get();
    }

    public function quiz(Request $r, Quiz $quiz)
    {
        $this->authorizeQuiz($r, $quiz, view: true);
        return $quiz->load('group:id,name')->toArray() + ['questions' => $quiz->questions()->get()->map(fn ($q) => $q->makeVisible('answer'))];
    }

    public function storeQuiz(Request $r)
    {
        abort_unless($this->isOffice($r) || Feature::on('pastor_quizzes'), 403, 'Group pastors creating quizzes is turned off.');
        $data = $this->validateQuiz($r);
        if (! $this->isOffice($r)) abort_unless($data['student_group_id'] && in_array((int) $data['student_group_id'], $this->groupIds($r)), 403, 'Choose one of your groups.');
        $quiz = DB::transaction(function () use ($data, $r) {
            $quiz = Quiz::create(collect($data)->except('questions')->all() + ['created_by' => $r->user()->id]);
            $this->saveQuestions($quiz, $data['questions']);
            return $quiz;
        });
        if ($quiz->is_published) $this->announceQuiz($quiz, $r->user());
        return response()->json($quiz, 201);
    }

    public function updateQuiz(Request $r, Quiz $quiz)
    {
        $this->authorizeQuiz($r, $quiz);
        $data = $this->validateQuiz($r);
        $wasPublished = $quiz->is_published;
        DB::transaction(function () use ($quiz, $data) {
            $quiz->update(collect($data)->except('questions')->all());
            // Questions can only be changed before anyone has answered.
            if (! $quiz->attempts()->exists()) { $quiz->questions()->delete(); $this->saveQuestions($quiz, $data['questions']); }
        });
        if (! $wasPublished && $quiz->is_published) $this->announceQuiz($quiz, $r->user());
        return $quiz;
    }

    public function destroyQuiz(Request $r, Quiz $quiz)
    {
        $this->authorizeQuiz($r, $quiz);
        $quiz->delete();
        return response()->noContent();
    }

    public function quizResults(Request $r, Quiz $quiz)
    {
        $this->authorizeQuiz($r, $quiz, view: true);
        $ids = $this->isOffice($r) ? null : $this->groupIds($r);
        return [
            'quiz' => $quiz->only(['id', 'title', 'audience']) + ['questions_count' => $quiz->questions()->count()],
            'attempts' => $quiz->attempts()->with('user:id,name,group_id', 'accountabilityGroup:id,number,student_group_id', 'accountabilityGroup.group:id,name')
                ->when($ids, fn ($q) => $q->whereHas('user', fn ($w) => $w->whereIn('group_id', $ids)))
                ->orderByDesc('score')->get()
                ->map(fn ($a) => ['id' => $a->id, 'by' => $a->user?->name, 'score' => $a->score, 'total' => $a->total, 'at' => $a->created_at,
                    'accountability' => $a->accountabilityGroup ? trim(($a->accountabilityGroup->group?->name ?? '').' · Accountability group '.$a->accountabilityGroup->number, ' ·') : null]),
        ];
    }

    // ---- helpers ------------------------------------------------------------------
    private function validateQuiz(Request $r): array
    {
        return $r->validate([
            'title' => 'required|string|max:160', 'description' => 'nullable|string|max:2000',
            'audience' => ['required', Rule::in(['students', 'accountability'])],
            'student_group_id' => 'nullable|exists:student_groups,id',
            'opens_at' => 'nullable|date', 'closes_at' => 'nullable|date|after:opens_at',
            'is_published' => 'boolean', 'show_answers' => 'boolean',
            'questions' => 'required|array|min:1|max:100',
            'questions.*.question' => 'required|string|max:1000',
            'questions.*.options' => 'required|array|min:2|max:6',
            'questions.*.options.*' => 'required|string|max:300',
            'questions.*.answer' => 'required|integer|min:0',
        ], ['questions.required' => 'Add at least one question.']);
    }

    private function saveQuestions(Quiz $quiz, array $questions): void
    {
        foreach (array_values($questions) as $i => $q) {
            abort_if($q['answer'] >= count($q['options']), 422, 'Question '.($i + 1).': pick the correct option.');
            $quiz->questions()->create(['question' => $q['question'], 'options' => array_values($q['options']), 'answer' => $q['answer'], 'position' => $i]);
        }
    }

    private function announceQuiz(Quiz $quiz, User $by): void
    {
        $text = $quiz->audience === 'accountability' ? "New accountability group quiz: {$quiz->title}" : "New quiz: {$quiz->title}";
        $this->notifyGroup($quiz->student_group_id, new GroupActivity('quiz', $text, $by, $quiz->id));
    }

    /** In-app notice to a group's students, or every student when $groupId is null. */
    private function notifyGroup(?int $groupId, GroupActivity $n): void
    {
        if (! Feature::on('notifications_inapp')) return;
        User::role('student')->where('status', 'active')->when($groupId, fn ($q) => $q->where('group_id', $groupId))
            ->chunkById(200, fn ($users) => \Illuminate\Support\Facades\Notification::send($users, $n));
    }

    private function authorizeQuiz(Request $r, Quiz $quiz, bool $view = false): void
    {
        if ($this->isOffice($r)) return;
        $mine = $quiz->created_by === $r->user()->id;
        $ownGroup = $quiz->student_group_id && in_array($quiz->student_group_id, $this->groupIds($r));
        abort_unless($mine || ($view && ($ownGroup || ! $quiz->student_group_id)), 403);
    }

    private function isOffice(Request $r): bool { return $r->user()->can('messages.send_all'); }
    private function groupIds(Request $r): array
    {
        return $this->isOffice($r) ? StudentGroup::pluck('id')->all() : $r->user()->overseenGroupIds();
    }
}
