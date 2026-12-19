<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\URL;

/** A Ruach message: announcement, prayer intention, flyer or form link. */
class Message extends Model
{
    public const KINDS = ['announcement', 'prayer', 'flyer', 'form'];
    public const LABELS = ['announcement' => 'Announcement', 'prayer' => 'Prayer intention', 'flyer' => 'Flyer', 'form' => 'Form to fill'];
    public const CHANNELS = ['inapp', 'email', 'sms', 'whatsapp'];

    protected $fillable = ['sender_id', 'kind', 'audience', 'audience_id', 'title', 'body', 'link_url', 'flyer_path', 'prayer_date', 'camp_id',
        'channels', 'recipients_count', 'delivery', 'scheduled_for', 'status', 'sent_at'];
    protected $appends = ['flyer_url', 'audience_label', 'kind_label'];

    protected function casts(): array
    {
        return ['channels' => 'array', 'delivery' => 'array', 'prayer_date' => 'date:Y-m-d', 'scheduled_for' => 'datetime', 'sent_at' => 'datetime'];
    }

    public function sender() { return $this->belongsTo(User::class, 'sender_id'); }
    public function camp() { return $this->belongsTo(Camp::class); }
    public function recipients() { return $this->hasMany(MessageRecipient::class); }

    public function getFlyerUrlAttribute(): ?string
    {
        return $this->flyer_path ? URL::signedRoute('messages.flyer', ['message' => $this->id]) : null;
    }

    public function getKindLabelAttribute(): string { return self::LABELS[$this->kind] ?? $this->kind; }

    public function getAudienceLabelAttribute(): string
    {
        return match ($this->audience) {
            'group' => StudentGroup::find($this->audience_id)?->name ?? 'A group',
            'cohort' => Cohort::find($this->audience_id)?->name ?? 'An intake',
            'fellows' => 'Ruach Fellows',
            default => 'All students',
        };
    }

    /** Link students open from email, SMS and WhatsApp: their dashboard inbox. */
    public function link(): string
    {
        return rtrim(config('ruach.frontend_url'), '/')."/dashboard/messages/{$this->id}";
    }

    /** Students this message goes to. */
    public function audienceQuery()
    {
        $q = User::query()->whereNotNull('email');
        return match ($this->audience) {
            'group' => $q->where('group_id', $this->audience_id)->role('student')->where('status', 'active'),
            'cohort' => $q->where('cohort_id', $this->audience_id)->role('student')->where('status', 'active'),
            'fellows' => $q->where('status', 'fellow'),
            default => $q->role('student')->where('status', 'active'),
        };
    }
}
