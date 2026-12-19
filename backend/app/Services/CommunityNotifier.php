<?php

namespace App\Services;

use App\Models\Community;
use App\Models\CommunityComment;
use App\Models\CommunityPost;
use App\Models\User;
use App\Notifications\CommunityActivity;
use Illuminate\Notifications\DatabaseNotification;

class CommunityNotifier
{
    /** Users mentioned as "@Full Name" in the text, limited to ids the client proposed and who belong to the community. */
    public function resolveMentions(Community $c, string $body, array $ids, int $authorId): array
    {
        if (! \App\Support\Feature::on('mentions')) return [];
        $ids = array_slice(array_unique(array_map('intval', $ids)), 0, 20);
        if (! $ids) return [];
        return User::whereIn('id', $ids)->where('id', '!=', $authorId)->get(['id', 'name', 'status'])
            ->filter(fn ($u) => str_contains(mb_strtolower($body), '@'.mb_strtolower($u->name)) && $c->canJoin($u->loadMissing('roles')))
            ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name])->values()->all();
    }

    public function mentioned(array $mentions, User $actor, CommunityPost $post, ?CommunityComment $comment = null): void
    {
        foreach ($mentions as $m) {
            User::find($m['id'])?->notify(new CommunityActivity($comment ? 'mentioned_comment' : 'mentioned_post', $actor, $post->community_id, $post->id,
                $comment?->body ?? $post->body, $comment?->id));
        }
    }

    public function commented(CommunityPost $post, CommunityComment $comment, User $actor, array $alreadyNotified): void
    {
        if ($post->user_id === $actor->id || in_array($post->user_id, $alreadyNotified)) return;
        $post->user?->notify(new CommunityActivity('post_commented', $actor, $post->community_id, $post->id, $comment->body, $comment->id));
    }

    /** A like notifies once per person per post/comment, even if they unlike and like again. */
    public function liked(User $owner, User $actor, CommunityPost $post, ?CommunityComment $comment = null): void
    {
        if ($owner->id === $actor->id) return;
        $kind = $comment ? 'comment_liked' : 'post_liked';
        $exists = DatabaseNotification::where('notifiable_type', $owner->getMorphClass())->where('notifiable_id', $owner->id)
            ->where('type', CommunityActivity::class)->where('data->kind', $kind)->where('data->actor->id', $actor->id)
            ->where($comment ? 'data->comment_id' : 'data->post_id', $comment?->id ?? $post->id)->exists();
        if (! $exists) $owner->notify(new CommunityActivity($kind, $actor, $post->community_id, $post->id, $comment?->body ?? $post->body, $comment?->id));
    }
}
