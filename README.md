# Ruach School Platform

Laravel 13 API (`backend/`) + Next.js 15 frontend (`frontend/`). See [ARCHITECTURE.md](ARCHITECTURE.md) for the data model and flows.

## Run it locally

This Mac uses portable PHP 8.3, Composer and Node 22 in `.tools/` (no system install). In each new terminal:

```bash
source .tools/env.sh
```

Backend (http://localhost:8000):

```bash
cd backend && php artisan serve
```

Frontend (http://localhost:3000):

```bash
cd frontend && npm run dev
```

Queue worker (pushes videos to YouTube in the background):

```bash
cd backend && php artisan queue:work
```

Default Super Admin: `superadmin@ruachschool.test` / `ChangeMe!2026`. Change both in `backend/.env`
(`SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`) **before** seeding production, then change the password after first login.

Run the backend tests:

```bash
cd backend && php artisan test
```

## What's where

| Area | URL | Who |
|---|---|---|
| Public site, application form, testimonies | `/`, `/register`, `/testimonies` | Everyone |
| Sign in (email one-time code or password) | `/login` | Students / Ruach ministers |
| Student dashboard | `/dashboard` | Students |
| Pastor dashboard | `/pastor` | Ruach pastors |
| Back office | `/admin` | Super Admin, Chancellor, Admin |

## Configure for production

`backend/.env`:

| Setting | Purpose |
|---|---|
| `APP_URL`, `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS` | Your API and site domains |
| `DB_CONNECTION=mysql` + `DB_*` | MySQL 8 database |
| `MAIL_*` | SMTP for one-time login codes and confirmation emails (Mailgun, Zoho, SES…) |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_ENDPOINT` | Cloudflare R2 bucket (keep it **private**). Endpoint: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
| `UPDATE_TARGET_PATH` | Folder the **Site updates** zip is extracted into (e.g. the deployed frontend folder) |
| `UPDATE_POST_COMMAND` | Optional, e.g. `npm ci && npm run build && pm2 restart ruach-web` |
| `MAX_VIDEO_MB`, `MAX_AUDIO_MB` | Upload limits. Also raise PHP `upload_max_filesize` / `post_max_size` and Nginx `client_max_body_size` to match |

In **Admin → Settings** (Super Admin):

- **Paystack** public and secret keys. In the Paystack dashboard, set the webhook URL to `https://<api-domain>/api/paystack/webhook`.
- **Bank** name, account name and account number shown to people paying by transfer.
- **Registration fee** (defaults to ₦10,000).
- **YouTube storage**: Google OAuth client ID, secret and a refresh token for the school's channel
  (scope `https://www.googleapis.com/auth/youtube.upload`, e.g. from Google's OAuth Playground). When enabled,
  videos are uploaded to YouTube as **unlisted** and embedded only for signed-in students.

`frontend/.env.local`: `NEXT_PUBLIC_API_URL=https://<api-domain>/api`

Production commands:

```bash
cd backend && composer install --no-dev -o && php artisan migrate --force && php artisan db:seed --force && php artisan config:cache && php artisan route:cache
```

```bash
cd frontend && npm ci && npm run build && npm start
```

Run `php artisan queue:work` under Supervisor or systemd.

## Site updates and rollback

1. Admin → **Site updates** → enter a version label, choose a `.zip`, **Upload**. It is sent in 5 MB chunks with a progress bar.
2. The package is checked: no `..` paths, and nothing touching `.env`, `storage/`, `vendor/`, `node_modules/` or `.git/`.
   If every file sits in one top folder, that folder is stripped.
3. Click **Apply**. Every file the zip overwrites is backed up first. If anything fails mid-way, the site is restored automatically.
4. **Roll back** restores the replaced files and deletes the files the update added. Updates roll back newest-first.

## Things to decide or fill in

- **Third camp name.** It's seeded as "Camp 3". Rename it in Admin → Cohorts & camps.
- **Levels.** Students start at level 1 (Alpha Camp). Pastors and admins raise the level or camp. Audio messages unlock at their `required_level`.
- **Live class link.** Paste a Zoom, YouTube Live or similar link on each Saturday's class. Students only see it on the day, after signing in with their emailed code.
- **Graduation.** Set a student's status to `fellow` (Admin → Students) when they graduate. They become a **Ruach Fellow** and join the **Ruach Fellows** community.
- **Groups.** Students are divided into groups (Admin → Groups), each with a group pastor. Adding a student to a group makes the group pastor their pastor.

## Brand and photos

- Logo: `frontend/public/brand/logo.png` (cut from the supplied artwork), favicon `frontend/public/favicon.png`.
  For sharper results, replace these with the original high-resolution logo file.
- Brand colours (sampled from the logo) are in `frontend/src/app/globals.css`: royal purple `#3b05a8`, gold `#d4b12a`, flame `#f28a1e`.
- All site photos are the school's own, from services at Goshen, Uyo, in `frontend/public/images/live/` (event badges cropped off).
  The minister section shows Fr. Patrick-Grace Henry (`minister-prayer.jpg`); the "Moments at Goshen" gallery on the landing page
  is the `moments` list at the top of `frontend/src/app/(site)/page.tsx`. To add a photo, drop it in that folder and add a line there.

## Demo accounts (local development only)

`php artisan migrate --seed` loads these when `APP_ENV=local` (or `SEED_DEMO=true`). Never seed them in production.

| Role | Email | Password | Opens at |
|---|---|---|---|
| Super Admin | superadmin@ruachschool.test | ChangeMe!2026 | /admin |
| Pastor (group pastor, Group A) | pastor@ruachschool.test | Pastor!2026 | /pastor |
| Pastor (Group B) | pastor2@ruachschool.test | Pastor!2026 | /pastor |
| Student (Group A) | student@ruachschool.test | Student!2026 | /dashboard |
| Fellow (graduate) | fellow@ruachschool.test | Fellow!2026 | /dashboard → Community → Ruach Fellows |
| Assistant (Group 1) | assistant@ruachschool.test | Pastor!2026 | /pastor |
| Ruach Junior minister | junior@ruachschool.test | Junior!2026 | /junior |

Students can also sign in with an emailed one-time code. Locally, mail goes to `storage/logs/laravel.log`.

## Groups, accountability, Ruach Junior and involvement

- **Groups.** When a registration is confirmed, the student is placed in the least-full numbered group of their intake (Group 1, 2 … up to 15).
  A new group opens when all are full (capacity 100 by default). Each group has a group pastor and usually two assistants (Admin → Groups).
  Limits are in Admin → Settings → Groups.
- **Accountability groups.** Each group is divided into accountability groups of about 5. One member is the accountability leader, and leadership
  passes to the next member every 4 weeks. Pastors manage them at /pastor/accountability; students see theirs on the dashboard.
  The rotation runs from Laravel's scheduler, so on the server add the usual cron entry:
  `* * * * * cd /path/to/backend && php artisan schedule:run >> /dev/null 2>&1` (or run `php artisan ruach:rotate-accountability` daily).
- **Ruach Junior** (ages 9–20) has its own registration form at `/register/junior`. A parent registers one or more children, and the fee
  (Admin → Settings) is per child. Children are grouped 9–12, 13–16 and 17–20. Ruach Junior ministers (role `junior_minister`) see the roll at `/junior`.
- **Ruach Seraph, Ruach Volunteer and baptism.** Students apply or ask from their dashboard. The office answers at Admin → Seraph, volunteers & baptism,
  and the student is notified.
- **Notifications.** Likes on posts and comments, comments on your post, and @mentions appear under the bell in every dashboard.

## Messages, birthdays, group audio, quizzes and Ruach ministers

- **Messages.** Group pastors (Pastor → Send a message) send announcements, prayer intentions and flyers to their group. The office
  (Admin → Messages to students) can also send to everyone, one intake, one group or the Fellows, including form links such as the camp
  feedback Google Form. Each message lands in the student's dashboard inbox and bell, and can also go by email, SMS and WhatsApp
  with a link that opens it on the dashboard. Prayer intentions can be scheduled ahead (e.g. each day of camp).
- **SMS and WhatsApp** need a provider (Admin → Settings → SMS & WhatsApp): Termii or Twilio for SMS; Meta WhatsApp Business Cloud API or
  Twilio for WhatsApp. WhatsApp requires a Meta-approved template. Until set up, both stay switched off and "Log only" writes to the log.
- **Queue.** Email, SMS and WhatsApp go out from Laravel's queue. The scheduler drains it every minute, so the single cron entry above
  is enough; on a VPS you can run `php artisan queue:work` under Supervisor instead.
- **Birthdays.** Students add their birthday at registration or on their profile (only day and month are ever shown). Group members and
  group pastors see upcoming birthdays; each community has a Birthdays tab; every Saturday at 06:00 a celebration post with the
  celebrants' pictures is made in each community (`php artisan ruach:birthdays`).
- **Group audio.** Pastors upload MP3s for their group (Pastor → Group audio); the office uploads audio for every group or one group.
- **Quizzes.** For every student, or for accountability groups (one answer per accountability group). Created by the office (all or one
  group) and by group pastors (their group).
- **Ruach ministers.** Students apply from their dashboard (Get involved → Ruach minister). The office appoints them from
  Students & ministers → "Make Ruach minister", which keeps their student record. Creating a pastor account for someone who was never a
  student is blocked while "Ruach ministers must have been students" is switched on.
- **Feature switches.** The Super Admin turns optional features on and off at Admin → Settings → Features (channels, notifications,
  messages, communities, birthdays, accountability, quizzes, group audio, applications, registration and more).

## Attendance register, lateness and collectibles

- **Group pastors** take the register at *Attendance register*: one tap per student (On time / Late / Absent / Excused), or type
  an arrival time and the system decides. Students are expected by **6:30 AM**; anyone arriving **after 7:10 AM** is marked
  **late**. Late still counts as attended, but it lowers the student's punctuality. Both times are set in *Settings*.
  "Mark the rest absent" finishes a register in one tap. *Records* shows each student's rates and downloads a CSV.
- **Rates:** attendance = (on time + late) ÷ (meetings − excused); punctuality = on time ÷ (on time + late).
- **Students** see their attendance card on the dashboard and full history at *My attendance*.
- **Collectibles** (ID card, file, jotter): the pastor ticks them per student; students see what they have collected.
- Admin and Super Admin see every group's register, collectibles and figures.

## Daily Covenant time poll

Every morning at 6 AM (set in *Settings*) a poll opens: "I observed my Covenant time yesterday [day]" / "I did not". Every active
student gets a notification; the answer is one tap on the dashboard and is recorded for them (with a streak). Pastors and the
office see who observed, who did not and who has not answered, with a WhatsApp link to follow up. The scheduler
(`php artisan schedule:work`) must be running. Switch: *Daily Covenant time poll*.

## Daily insight, engagement and certification

- **Daily insight:** after reading the day's devotional, each student writes what they understood in their own words (at least
  30 words; set in *Settings*). It can be written on the dashboard, on *Daily insight*, or in the box under the devotional.
  Each day counts once (yesterday's can still be sent until 12 noon). Students see their streak and every insight so far.
- **Students without a smartphone:** the pastor (or the office) adds them by hand, with "No smartphone: I manage this portal"
  ticked (email is then optional). On the student's profile the pastor records paper insights (typed or a photo of the page),
  Covenant time answers and paper quiz scores.
- **Engagement** = weighted average of attendance (30), Covenant time (20), daily insight (25), camp attendance (10) and quiz
  scores (15). It counts from the intake's start date or the day the student joined. Students see their score and rank on the
  dashboard; pastors see *Engagement & ranking*; the office sees *Engagement & certification* with a CSV of who qualifies
  (70% by default). Weights and the pass mark are in *Settings*. Camp attendance is marked under *Camp attendance*.
- **Absence alerts:** after 4 missed meetings in a row (set in *Settings*) the group pastor and assistants get a notification
  and the student appears at the top of *My students*. Pastors can withdraw a student (records kept, can be restored),
  change the accountability leader, and call or WhatsApp the student.
- **WhatsApp:** students message their group pastor, assistants and accountability partners from the dashboard; WhatsApp opens
  with a short introduction already typed (name, matric number, group).
- The Super Admin can add Ruach pastors and ministers directly (*Students & ministers → Add pastor, minister or office account*).

## Camps, lateness and reasons

- **Camp attendance** is taken morning and evening on every camp day: Alpha Camp runs Thursday to Saturday (6 sessions),
  Kratos Camp Friday and Saturday (4 sessions). Days and starting weekday are set per camp, and the first day of each camp
  per intake, in *Cohorts & camps*. Engagement counts camp sessions attended out of those held.
- **Are you coming?** Once a camp's date is set, students reply on their dashboard; anyone not coming must give a genuine
  reason (at least 15 characters). Pastors see who is coming, who is not (with the reason) and who has not replied.
- **Reasons:** every lateness (Saturday class or camp) and every camp session missed needs the student's reason, written in
  the dashboard (*Reasons needed* card, and *My attendance*). A camp absence or lateness notifies the student at once and
  reminds them every 2 days (3 reminders at most) until they answer; a student who said they were not coming has that
  reason used. Pastors and the office see every reason under *Lateness & absence reasons*, on the register, camp sheet and
  student profile, and can ask for any missing reason (one student or everyone) with a notification.

## Referrals and sponsoring

- Every student, Fellow and Ruach pastor has a referral link (*Invite & sponsor* / *Referrals*), with Copy and WhatsApp share.
  Whoever applies through it is counted for them; the application form shows "You were invited by …".
- An applicant who cannot pay can choose "Ask [referrer] to help me pay". The referrer is notified and can pay for them from
  their dashboard (Paystack, or bank transfer with proof that the office confirms). The record shows who paid.
- Counts: invited, registered (paid) and paid-for. Referrers are ranked by registered referrals (🥇🥈🥉) for recognition.
  Pastors see referred students in their groups and who referred them; the office (admin, chancellor, Super Admin) sees
  every referrer ranked (CSV) and every referred application.

## Monthly seed and Prophet offering

Students give at *Giving*: online with Paystack, or by bank transfer with a proof upload that the office confirms. The office can
also record cash gifts. The Prophet offering is **off** until an admin or the Super Admin switches it on (on the *Giving* page or
in *Features*). Pastors see how many of their students gave, never amounts.

## Analytics

Pastors: *Overview* (attendance by meeting day, lateness, follow-up list, Covenant time, collectibles, engagement).
Admin and Super Admin: *Analytics* adds every group side by side, giving by month, registrations and pending requests.
