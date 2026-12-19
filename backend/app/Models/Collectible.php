<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Collectible extends Model
{
    public $timestamps = false;
    protected $fillable = ['user_id', 'item', 'collected_at', 'given_by'];
    protected function casts(): array { return ['collected_at' => 'datetime']; }
    public function giver() { return $this->belongsTo(User::class, 'given_by'); }

    /** key => label, from Settings. */
    public static function items(): array
    {
        return (array) (Setting::get('collectible_items') ?: ['id_card' => 'ID card', 'file' => 'File', 'jotter' => 'Jotter']);
    }
}
