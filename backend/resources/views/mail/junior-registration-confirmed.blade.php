<div style="font-family:Georgia,serif;max-width:520px;margin:auto;padding:24px;color:#1f1a14">
  <h2 style="color:#3b05a8;margin:0 0 12px">Welcome to Ruach Junior</h2>
  <p>Dear {{ $registration->first_name }},</p>
  <p>Thank you for registering for Ruach Junior, part of Ruach School of Supernatural Encounters. Payment is confirmed for:</p>
  <ul>
    @foreach($children as $c)
      <li><strong>{{ $c->name }}</strong> — {{ $c->matric_no }} (ages {{ $c->age_group }})</li>
    @endforeach
  </ul>
  <p>Ruach Junior runs at the same time as the adult classes, every <strong>Saturday, 6:30 AM – 12:00 PM</strong>.
     While you are in the main auditorium, your child is trained by Ruach Junior ministers in the junior section.</p>
  <p>Please bring the junior matric number when you drop off and pick up your child.</p>
</div>
