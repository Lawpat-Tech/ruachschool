<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A student's request to join Ruach Seraph (music) or Ruach Volunteer, or to be baptized. */
class InvolvementRequest extends Model
{
    public const TYPES = ['seraph', 'volunteer', 'baptism', 'minister'];
    public const LABELS = ['seraph' => 'Ruach Seraph', 'volunteer' => 'Ruach Volunteer', 'baptism' => 'Baptism', 'minister' => 'Ruach minister'];

    protected $guarded = ['id'];
    protected $casts = ['details' => 'array'];

    public function user() { return $this->belongsTo(User::class); }
    public function handler() { return $this->belongsTo(User::class, 'handled_by'); }
}
