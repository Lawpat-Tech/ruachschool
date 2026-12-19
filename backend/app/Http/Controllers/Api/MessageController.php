<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Message;
use App\Models\MessageRecipient;
use App\Models\StudentGroup;
use App\Services\MessageService;
use App\Support\Feature;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class MessageController extends Controller
{
    // ---- Students: inbox ------------------------------------------------------
    public function inbox(Request $r)
    {
        $rows = MessageRecipient::where('user_id', $r->user()->id)
            ->whereHas('message', fn ($q) => $q->when($r->kind, fn ($w) => $w->where('kind', $r->kind)))
            ->with('message.sender:id,name')->orderByDesc('id')->paginate(30);
        $rows->getCollection()->transform(fn ($x) => $this->present($x->message) + ['read_at' => $x->read_at]);
        return $rows;
    }

    public function unreadCount(Request $r)
    {
        return ['count' => MessageRecipient::where('user_id', $r->user()->id)->whereNull('read_at')->count()];
    }

    public function show(Request $r, Message $message)
    {
        $rec = MessageRecipient::where('message_id', $message->id)->where('user_id', $r->user()->id)->first();
        abort_unless($rec || $this->canManage($r, $message), 404);
        if ($rec && ! $rec->read_at) $rec->update(['read_at' => now()]);
        return $this->present($message->load('sender:id,name')) + ['read_at' => $rec?->read_at];
    }

    public function flyer(Message $message)
    {
        abort_unless($message->flyer_path, 404);
        $disk = Storage::disk('local');
        abort_unless($disk->exists($message->flyer_path), 404);
        return $disk->response($message->flyer_path, null, ['Cache-Control' => 'public, max-age=86400']);
    }

    // ---- Senders: group pastors (their groups) and the office (everyone) -----
    public function sent(Request $r)
    {
        return Message::with('sender:id,name')->when(! $this->isOffice($r), fn ($q) => $q->where('sender_id', $r->user()->id))
            ->when($r->kind, fn ($q) => $q->where('kind', $r->kind))
            ->withCount(['recipients as read_count' => fn ($q) => $q->whereNotNull('read_at')])
            ->latest()->paginate(30);
    }

    public function options(Request $r)
    {
        $office = $this->isOffice($r);
        return [
            'is_office' => $office,
            'groups' => StudentGroup::when(! $office, fn ($q) => $q->whereIn('id', $r->user()->overseenGroupIds()))
                ->withCount('students')->orderBy('number')->get(['id', 'name', 'number']),
            'cohorts' => $office ? \App\Models\Cohort::orderByDesc('id')->get(['id', 'name']) : [],
            'camps' => \App\Models\Camp::orderBy('month')->get(['id', 'name']),
            'channels' => ['email' => Feature::on('channel_email'), 'sms' => Feature::on('channel_sms'), 'whatsapp' => Feature::on('channel_whatsapp')],
        ];
    }

    public function store(Request $r, MessageService $svc)
    {
        $office = $this->isOffice($r);
        abort_unless($office ? Feature::on('office_messages') : Feature::on('pastor_messages'), 403, 'Sending messages is turned off by the administrator.');
        $data = $r->validate([
            'kind' => ['required', Rule::in(Message::KINDS)],
            'audience' => ['required', Rule::in($office ? ['all', 'cohort', 'group', 'fellows'] : ['group'])],
            'audience_id' => 'required_if:audience,group,cohort|nullable|integer',
            'title' => 'required|string|max:160',
            'body' => 'nullable|string|max:5000',
            'link_url' => 'nullable|url|max:500|required_if:kind,form',
            'flyer' => 'nullable|image|max:8192|required_if:kind,flyer',
            'prayer_date' => 'nullable|date',
            'camp_id' => 'nullable|exists:camps,id',
            'channels' => 'array', 'channels.*' => Rule::in(['email', 'sms', 'whatsapp']),
            'scheduled_for' => 'nullable|date|after:now',
        ], ['flyer.required_if' => 'Attach the flyer image.', 'link_url.required_if' => 'Paste the form link (e.g. the Google Form).']);

        if ($data['audience'] === 'group') {
            abort_unless($office || in_array((int) $data['audience_id'], $r->user()->overseenGroupIds()), 403, 'You can only send to groups you oversee.');
            abort_unless(StudentGroup::whereKey($data['audience_id'])->exists(), 422, 'That group does not exist.');
        }
        $path = $r->hasFile('flyer') ? $r->file('flyer')->store('flyers', 'local') : null;

        $m = Message::create([
            'sender_id' => $r->user()->id, 'kind' => $data['kind'], 'audience' => $data['audience'],
            'audience_id' => in_array($data['audience'], ['group', 'cohort']) ? $data['audience_id'] : null,
            'title' => $data['title'], 'body' => $data['body'] ?? null, 'link_url' => $data['link_url'] ?? null, 'flyer_path' => $path,
            'prayer_date' => $data['prayer_date'] ?? null, 'camp_id' => $data['camp_id'] ?? null,
            'channels' => MessageService::allowedChannels($data['channels'] ?? []),
            'scheduled_for' => $data['scheduled_for'] ?? null, 'status' => ! empty($data['scheduled_for']) ? 'scheduled' : 'draft',
        ]);
        if ($m->status !== 'scheduled') $m = $svc->send($m);
        return response()->json($this->present($m->load('sender:id,name')), 201);
    }

    public function stats(Request $r, Message $message)
    {
        abort_unless($this->canManage($r, $message), 403);
        $recs = $message->recipients()->with('user:id,name,phone,email')->get();
        return $this->present($message) + [
            'delivery' => $message->delivery, 'read_count' => $recs->whereNotNull('read_at')->count(),
            'recipients' => $recs->map(fn ($x) => ['id' => $x->user_id, 'name' => $x->user?->name, 'read_at' => $x->read_at, 'status' => $x->status])->sortBy('name')->values(),
        ];
    }

    public function destroy(Request $r, Message $message)
    {
        abort_unless($this->canManage($r, $message), 403);
        abort_unless(in_array($message->status, ['scheduled', 'draft']) || $this->isOffice($r), 422, 'This message has already been sent.');
        $message->delete();
        return response()->noContent();
    }

    private function isOffice(Request $r): bool { return $r->user()->can('messages.send_all'); }
    private function canManage(Request $r, Message $m): bool { return $this->isOffice($r) || $m->sender_id === $r->user()->id; }

    private function present(Message $m): array
    {
        return $m->only(['id', 'kind', 'kind_label', 'audience', 'audience_label', 'title', 'body', 'link_url', 'flyer_url', 'channels', 'status', 'recipients_count', 'created_at'])
            + ['prayer_date' => $m->prayer_date?->toDateString(), 'scheduled_for' => $m->scheduled_for, 'sent_at' => $m->sent_at,
               'sender' => $m->sender ? ['id' => $m->sender->id, 'name' => $m->sender->name, 'avatar_url' => $m->sender->avatarUrl()] : null,
               'camp' => $m->camp?->name];
    }
}
