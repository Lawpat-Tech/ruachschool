<div style="font-family:Georgia,serif;max-width:520px;margin:auto;padding:24px;color:#1f1a14">
  <h2 style="color:#3b05a8;margin:0 0 12px">Welcome to Ruach School of Supernatural Encounters</h2>
  <p>Dear {{ $registration->first_name }},</p>
  <p>Your registration is confirmed. Your matric number is <strong>{{ $matricNo }}</strong>.</p>
  @if($groupName)<p>You have been placed in <strong>{{ $groupName }}</strong>. Your group pastor will be in touch.</p>@endif
  <p>Classes, revelation in the Word and prayer hold every <strong>Saturday, 6:30 AM – 12:00 PM</strong>,
     ministered by God's Servant Fr. Patrick-Grace Henry.</p>
  <p>Sign in at <a href="{{ config('ruach.frontend_url') }}/login">{{ config('ruach.frontend_url') }}/login</a>
     with your email — a one-time code will be sent to you.</p>
  <p>Prepare your heart: encounter Christ, submit to transformation, and receive the mantle.</p>
</div>
