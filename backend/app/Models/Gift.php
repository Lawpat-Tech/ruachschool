<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Gift extends Model
{
    public const KINDS = ['seed' => 'Monthly seed', 'prophet_offering' => 'Prophet offering'];
    protected $fillable = ['user_id', 'kind', 'month', 'amount', 'currency', 'method', 'reference', 'status', 'proof_path', 'note', 'confirmed_by', 'paid_at'];
    protected $hidden = ['proof_path'];
    protected $appends = ['kind_label', 'has_proof'];
    protected function casts(): array { return ['paid_at' => 'datetime']; }
    public function user() { return $this->belongsTo(User::class); }
    public function confirmer() { return $this->belongsTo(User::class, 'confirmed_by'); }
    public function getKindLabelAttribute(): string { return self::KINDS[$this->kind] ?? $this->kind; }
    public function getHasProofAttribute(): bool { return (bool) $this->proof_path; }
}
