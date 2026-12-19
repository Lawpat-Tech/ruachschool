<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $r)
    {
        $u = $r->user();
        $actors = [];
        $items = $u->notifications()->latest()->limit(40)->get()->map(function ($n) use (&$actors) {
            $d = $n->data;
            if ($id = $d['actor']['id'] ?? null) {
                $actors[$id] ??= \App\Models\User::find($id)?->avatarUrl();
                $d['actor']['avatar_url'] = $actors[$id];
            }
            return ['id' => $n->id, 'read' => (bool) $n->read_at, 'created_at' => $n->created_at] + $d;
        });
        return ['data' => $items, 'unread' => $u->unreadNotifications()->count()];
    }

    public function unread(Request $r)
    {
        return ['unread' => $r->user()->unreadNotifications()->count()];
    }

    public function read(Request $r)
    {
        $ids = (array) $r->input('ids', []);
        $q = $r->user()->unreadNotifications();
        if ($ids) $q->whereIn('id', $ids);
        $q->update(['read_at' => now()]);
        return ['unread' => $r->user()->unreadNotifications()->count()];
    }
}
