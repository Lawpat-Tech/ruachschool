<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CovenantPollResponse extends Model
{
    protected $fillable = ['covenant_poll_id', 'user_id', 'observed', 'recorded_by'];
    protected function casts(): array { return ['observed' => 'boolean']; }
    public function poll() { return $this->belongsTo(CovenantPoll::class, 'covenant_poll_id'); }
    public function user() { return $this->belongsTo(User::class); }
}
