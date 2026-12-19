<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MessageRecipient extends Model
{
    public $timestamps = false;
    protected $fillable = ['message_id', 'user_id', 'read_at', 'status'];
    protected function casts(): array { return ['read_at' => 'datetime', 'status' => 'array']; }
    public function message() { return $this->belongsTo(Message::class); }
    public function user() { return $this->belongsTo(User::class); }
}
