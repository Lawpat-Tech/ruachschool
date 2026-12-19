<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Community;
use App\Models\CommunityComment;
use App\Models\CommunityPost;
use App\Models\CommentLike;
use App\Models\PostLike;
use App\Services\CommunityNotifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\Rule;

/**
 * Social communities: posts with categories and photos, likes, comments,
 * shareable post links and a members directory (meet and greet).
 */
class CommunityController extends Controller
{
    public function __construct(private CommunityNotifier $notifier) {}


    public function index(Request $r)
    {
        $u = $r->user();
        $mine = $u->communities()->pluck('communities.id')->all();
        return Community::withCount('members')->get()
            ->filter(fn ($c) => $c->canJoin($u))
            ->values()
            ->map(fn ($c) => $c->only(['id', 'name', 'slug', 'description', 'alumni_only', 'members_count']) + ['joined' => in_array($c->id, $mine)]);
    }

    public function show(Request $r, Community $community)
    {
        abort_unless($community->canJoin($r->user()), 403);
        return $community->loadCount('members')->only(['id', 'name', 'slug', 'description', 'alumni_only', 'members_count'])
            + ['joined' => $community->members()->whereKey($r->user()->id)->exists()];
    }

    public function join(Request $r, Community $community)
    {
        abort_unless($community->canJoin($r->user()), 403, 'The Fellows community is for Ruach Fellows (graduates) and Ruach ministers.');
        $community->members()->syncWithoutDetaching([$r->user()->id]);
        return ['joined' => true];
    }

    private function authorizeMember(Request $r, Community $c): void
    {
        $u = $r->user();
        abort_unless($c->canJoin($u), 403, 'You do not have access to this community.');
        if (! $u->can('community.moderate') && ! $c->members()->whereKey($u->id)->exists()) {
            // Anyone allowed in is joined automatically the first time they open it.
            $c->members()->syncWithoutDetaching([$u->id]);
        }
    }

    private function present(CommunityPost $p, array $likedIds, array $likedComments = []): array
    {
        return [
            'id' => $p->id, 'community_id' => $p->community_id, 'body' => $p->body, 'category' => $p->category,
            'is_pinned' => $p->is_pinned, 'created_at' => $p->created_at,
            'likes_count' => $p->likes_count, 'comments_count' => $p->comments_count,
            'liked' => in_array($p->id, $likedIds), 'mentions' => $p->mentions ?? [],
            'celebrants' => $p->celebrants ? collect($p->celebrants)->map(fn ($c) => $c + ['avatar_url' => \App\Models\User::find($c['id'])?->avatarUrl()])->all() : null,
            'image_url' => $p->image_path ? URL::temporarySignedRoute('posts.image', now()->addHours(6), ['post' => $p->id]) : null,
            'user' => $this->author($p->user),
            'comments' => $p->relationLoaded('comments') ? $p->comments->map(fn ($c) => $this->presentComment($c, $likedComments))->values() : [],
        ];
    }

    private function presentComment(CommunityComment $c, array $likedComments): array
    {
        return ['id' => $c->id, 'body' => $c->body, 'created_at' => $c->created_at, 'user' => $this->author($c->user),
            'likes_count' => $c->likes_count, 'liked' => in_array($c->id, $likedComments), 'mentions' => $c->mentions ?? []];
    }

    private function author($u): ?array
    {
        if (! $u) return null;
        return ['id' => $u->id, 'name' => $u->name, 'country' => $u->country, 'is_fellow' => $u->status === 'fellow',
            'graduated_year' => $u->graduated_year, 'avatar_url' => $u->avatarUrl(),
            'role' => $u->roles->pluck('name')->first(fn ($n) => $n !== 'student') ?? null,
            'teams' => $u->relationLoaded('teams') ? $u->teams->pluck('type')->values() : []];
    }

    private function eager(): array
    {
        return ['user.roles:id,name', 'user.teams', 'comments' => fn ($c) => $c->oldest()->with('user.roles:id,name', 'user.teams')];
    }

    private function likedCommentIds(Request $r, $posts): array
    {
        $ids = collect($posts)->flatMap(fn ($p) => $p->relationLoaded('comments') ? $p->comments->pluck('id') : [])->all();
        return $ids ? CommentLike::where('user_id', $r->user()->id)->whereIn('community_comment_id', $ids)->pluck('community_comment_id')->all() : [];
    }

    private function likedIds(Request $r, $posts): array
    {
        return PostLike::where('user_id', $r->user()->id)->whereIn('community_post_id', collect($posts)->pluck('id'))->pluck('community_post_id')->all();
    }

    /** Feed. ?category= filters; ?after=<id> returns only newer posts (used for live polling). */
    public function posts(Request $r, Community $community)
    {
        $this->authorizeMember($r, $community);
        $q = $community->posts()->with($this->eager())
            ->when($r->input('category'), fn ($q, $c) => $q->where('category', $c));

        if ($after = (int) $r->input('after')) {
            $posts = $q->where('id', '>', $after)->latest('id')->limit(50)->get();
            $liked = $this->likedIds($r, $posts); $lc = $this->likedCommentIds($r, $posts);
            return ['data' => $posts->map(fn ($p) => $this->present($p, $liked, $lc))];
        }

        $page = $q->orderByDesc('is_pinned')->latest('id')->paginate(15);
        $liked = $this->likedIds($r, $page->items()); $lc = $this->likedCommentIds($r, $page->items());
        return $page->through(fn ($p) => $this->present($p, $liked, $lc));
    }

    public function post(Request $r, CommunityPost $post)
    {
        $this->authorizeMember($r, $post->community);
        $post->load($this->eager());
        return $this->present($post, $this->likedIds($r, [$post]), $this->likedCommentIds($r, [$post])) + ['community' => $post->community->only(['id', 'name'])];
    }

    /** Light-weight counters for posts on screen, so likes and comments update live. */
    public function counters(Request $r, Community $community)
    {
        $this->authorizeMember($r, $community);
        $ids = array_slice(array_map('intval', explode(',', (string) $r->input('ids'))), 0, 100);
        return $community->posts()->whereIn('id', $ids)->get(['id', 'likes_count', 'comments_count'])->keyBy('id');
    }

    public function storePost(Request $r, Community $community)
    {
        $this->authorizeMember($r, $community);
        $data = $r->validate([
            'body' => 'required|string|max:5000',
            'category' => ['nullable', Rule::in(CommunityPost::CATEGORIES)],
            'image' => 'nullable|image|max:8192',
            'mentions' => 'nullable|array|max:20', 'mentions.*' => 'integer',
        ]);
        $mentions = $this->notifier->resolveMentions($community, $data['body'], $data['mentions'] ?? [], $r->user()->id);
        $post = $community->posts()->create([
            'user_id' => $r->user()->id, 'body' => $data['body'], 'category' => $data['category'] ?? 'general',
            'image_path' => $r->hasFile('image') ? $r->file('image')->store('community', 'local') : null,
            'mentions' => $mentions ?: null,
        ]);
        $this->notifier->mentioned($mentions, $r->user(), $post);
        return response()->json($this->present($post->load('user.roles:id,name', 'user.teams'), []), 201);
    }

    public function image(CommunityPost $post)
    {
        abort_unless($post->image_path, 404);
        return Storage::disk('local')->response($post->image_path, null, ['Cache-Control' => 'private, max-age=21600']);
    }

    public function like(Request $r, CommunityPost $post)
    {
        $this->authorizeMember($r, $post->community);
        DB::transaction(function () use ($r, $post) {
            $existing = PostLike::where('community_post_id', $post->id)->where('user_id', $r->user()->id)->first();
            if ($existing) { $existing->delete(); $post->decrement('likes_count'); }
            else { PostLike::create(['community_post_id' => $post->id, 'user_id' => $r->user()->id]); $post->increment('likes_count'); }
        });
        $post->refresh();
        $nowLiked = PostLike::where('community_post_id', $post->id)->where('user_id', $r->user()->id)->exists();
        if ($nowLiked && $post->user) $this->notifier->liked($post->user, $r->user(), $post);
        return ['liked' => PostLike::where('community_post_id', $post->id)->where('user_id', $r->user()->id)->exists(), 'likes_count' => max(0, $post->likes_count)];
    }

    public function storeComment(Request $r, CommunityPost $post)
    {
        $this->authorizeMember($r, $post->community);
        $data = $r->validate(['body' => 'required|string|max:2000', 'mentions' => 'nullable|array|max:20', 'mentions.*' => 'integer']);
        $mentions = $this->notifier->resolveMentions($post->community, $data['body'], $data['mentions'] ?? [], $r->user()->id);
        $c = $post->comments()->create(['body' => $data['body'], 'user_id' => $r->user()->id, 'mentions' => $mentions ?: null]);
        $post->increment('comments_count');
        $this->notifier->mentioned($mentions, $r->user(), $post, $c);
        $this->notifier->commented($post, $c, $r->user(), array_column($mentions, 'id'));
        return response()->json($this->presentComment($c->load('user.roles:id,name', 'user.teams'), []) + ['comments_count' => $post->comments_count], 201);
    }

    public function likeComment(Request $r, CommunityComment $comment)
    {
        $post = $comment->post;
        $this->authorizeMember($r, $post->community);
        DB::transaction(function () use ($r, $comment) {
            $existing = CommentLike::where('community_comment_id', $comment->id)->where('user_id', $r->user()->id)->first();
            if ($existing) { $existing->delete(); $comment->decrement('likes_count'); }
            else { CommentLike::create(['community_comment_id' => $comment->id, 'user_id' => $r->user()->id]); $comment->increment('likes_count'); }
        });
        $comment->refresh();
        $liked = CommentLike::where('community_comment_id', $comment->id)->where('user_id', $r->user()->id)->exists();
        if ($liked && $comment->user) $this->notifier->liked($comment->user, $r->user(), $post, $comment);
        return ['liked' => $liked, 'likes_count' => max(0, $comment->likes_count)];
    }

    public function members(Request $r, Community $community)
    {
        $this->authorizeMember($r, $community);
        return $community->members()->with('roles:id,name', 'teams')
            ->when($r->input('q'), fn ($q, $s) => $q->where(fn ($w) => $w->where('name', 'like', "%$s%")->orWhere('country', 'like', "%$s%")->orWhere('city', 'like', "%$s%")))
            ->orderBy('name')->paginate(30)
            ->through(fn ($u) => $this->author($u) + ['city' => $u->city, 'bio' => $u->bio, 'first_attended_year' => $u->first_attended_year]);
    }

    /** Upcoming birthdays of this community's people (day and month only). */
    public function birthdays(Request $r, Community $community, \App\Services\BirthdayService $b)
    {
        abort_unless(\App\Support\Feature::on('birthdays'), 403, 'Birthdays are turned off.');
        $this->authorizeMember($r, $community);
        return $b->upcoming($b->communityPeople($community), min(60, (int) $r->input('days', 30)));
    }

    /** Moderators: post this week's birthday celebration now (it is also posted automatically each Saturday). */
    public function celebrateBirthdays(Request $r, Community $community, \App\Services\BirthdayService $b)
    {
        $sat = \Carbon\CarbonImmutable::today();
        $sat = $sat->isSaturday() ? $sat : $sat->previous(\Carbon\Carbon::SATURDAY);
        $post = $b->postCelebration($community, $sat, $r->user());
        abort_unless($post, 422, 'No birthdays this week, or the celebration is already posted.');
        return response()->json(['id' => $post->id], 201);
    }

    public function destroyPost(Request $r, CommunityPost $post)
    {
        abort_unless($post->user_id === $r->user()->id || $r->user()->can('community.moderate'), 403);
        if ($post->image_path) Storage::disk('local')->delete($post->image_path);
        $post->delete();
        return response()->noContent();
    }

    public function pin(CommunityPost $post)
    {
        $post->update(['is_pinned' => ! $post->is_pinned]);
        return ['is_pinned' => $post->is_pinned];
    }

    public function destroyComment(Request $r, CommunityComment $comment)
    {
        abort_unless($comment->user_id === $r->user()->id || $r->user()->can('community.moderate'), 403);
        CommunityPost::whereKey($comment->community_post_id)->where('comments_count', '>', 0)->decrement('comments_count');
        $comment->delete();
        return response()->noContent();
    }
}
