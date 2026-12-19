<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

/** In-app notice: someone liked, commented on, or mentioned you in a community post. */
class CommunityActivity extends Notification
{
    public const TEXT = [
        'post_liked' => 'liked your post',
        'comment_liked' => 'liked your comment',
        'post_commented' => 'commented on your post',
        'mentioned_post' => 'mentioned you in a post',
        'mentioned_comment' => 'mentioned you in a comment',
    ];

    public function __construct(public string $kind, public User $actor, public int $communityId, public int $postId, public string $excerpt, public ?int $commentId = null) {}

    public function via(object $notifiable): array { return \App\Support\Feature::on('notifications_inapp') ? ['database'] : []; }

    public function toArray(object $notifiable): array
    {
        return [
            'kind' => $this->kind,
            'text' => self::TEXT[$this->kind] ?? 'interacted with you',
            'actor' => ['id' => $this->actor->id, 'name' => $this->actor->name],
            'community_id' => $this->communityId, 'post_id' => $this->postId, 'comment_id' => $this->commentId,
            'excerpt' => Str::limit($this->excerpt, 90),
        ];
    }
}
