<div style="font-family:Georgia,serif;max-width:560px;margin:auto;padding:24px;color:#1f1a14">
  <h2 style="color:#3b05a8;margin:0 0 4px">Ruach School of Supernatural Encounters</h2>
  <p style="margin:0 0 18px;color:#8a6d1d;font-size:13px;text-transform:uppercase;letter-spacing:1px">{{ $m->kind_label }} · {{ $m->audience_label }}</p>
  <p>Shalom {{ \Illuminate\Support\Str::before($user->name, ' ') }},</p>
  @if ($m->kind === 'prayer')
    <p>A prayer intention has been sent to your Ruach School messages{{ $m->prayer_date ? ' for '.$m->prayer_date->format('l j F') : '' }}.</p>
  @endif
  <h3 style="color:#3b05a8;margin:18px 0 8px">{{ $m->title }}</h3>
  @if ($m->body)<p style="white-space:pre-line;line-height:1.6">{{ $m->body }}</p>@endif
  @if ($m->flyer_url)<p><img src="{{ $m->flyer_url }}" alt="{{ $m->title }}" style="max-width:100%;border-radius:10px"></p>@endif
  @if ($m->link_url)
    <p style="margin:22px 0"><a href="{{ $m->link_url }}" style="background:#d4a62a;color:#1f1a14;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Open the form</a></p>
  @endif
  <p style="margin:22px 0"><a href="{{ $link }}" style="background:#3b05a8;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Open in my dashboard</a></p>
  <p style="color:#6b6157;font-size:13px">Sent by {{ $m->sender?->name ?? 'Ruach School' }}.</p>
</div>
