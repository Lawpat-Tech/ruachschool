<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteUpdate extends Model
{
    protected $guarded = ['id'];
    protected $casts = ['changed_files' => 'array', 'applied_at' => 'datetime', 'rolled_back_at' => 'datetime'];
    protected $hidden = ['zip_path', 'backup_path'];

    public function uploader() { return $this->belongsTo(User::class, 'uploaded_by'); }
}
