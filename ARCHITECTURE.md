# Ruach School — Architecture

> A place where you encounter Christ, submit yourself for transformation and prepare to
> receive the mantle and power to dominate.

## Stack

| Layer     | Choice                                  | Why |
|-----------|-----------------------------------------|-----|
| Backend   | Laravel 11 (PHP 8.3), REST JSON API     | Mature, fast with OPcache + route/config cache |
| Auth      | Laravel Sanctum bearer tokens           | Works for the separate Next.js frontend |
| Roles     | spatie/laravel-permission               | Super Admin assigns roles *and* individual permissions |
| Frontend  | Next.js 15 (Node.js, App Router, Tailwind) | Fast first load, SEO for public pages |
| Database  | SQLite (dev) / MySQL 8 (production)     | |
| Media     | Cloudflare R2 (S3-compatible) for MP3/MP4; optional YouTube (unlisted) for video | |
| Payments  | Paystack (online) + bank transfer with proof upload (offline) | |
| Email     | Any SMTP (Mailgun, SES, Zoho…) for OTP and receipts | |

```
ruach-school/
├── backend/    Laravel API  (http://localhost:8000/api)
├── frontend/   Next.js site (http://localhost:3000)
└── .tools/     portable PHP, Composer, Node for local dev (not deployed)
```

## Programme model

- **Programme** — 6 months; classes, revelation in the Word and prayer every **Saturday 6:30 am – 12:00 pm**.
- **Cohort** — one intake of the programme (e.g. "2027 January Cohort"), with start/end dates.
- **Camps** — 3 per cohort, in order: **Alpha Camp → Kratos Camp → Camp 3** (name editable by Super Admin).
- **Levels** — a student's `level` (1, 2, 3 …) rises as they progress; it gates locked audio messages.
- **Registration fee** — ₦10,000 (configurable) for files, ID card, printing of forms and other administration.
- **Attendance mode** — `onsite` or `online`; students register from any country.

## Roles

| Role         | Who                                | Default abilities |
|--------------|------------------------------------|-------------------|
| super_admin  | Platform owner                     | Everything, incl. roles, settings, site updates/rollback |
| chancellor   | Head of the school                 | Oversight: students, pastors, content, reports, approve testimonies |
| admin        | Ruach ministers (office)           | Registrations, payments, content uploads |
| pastor       | Ruach pastors                      | Own dashboard; sees only students assigned to them |
| student      | Registered students                | Dashboard, classes, recordings, audio, devotional, testimonies, community |

Super Admin can grant or revoke any individual permission to any user or role
from **Admin → Roles & Permissions**.

## Main flows

1. **Registration** — public application form → choose *Pay online* (Paystack inline popup,
   verified server-side + webhook) or *Pay by transfer* (bank details shown, upload proof;
   admin confirms). On confirmation the student account is activated and a matric number issued.
2. **Live class login (online students)** — enter email → 6-digit OTP emailed (10 min expiry,
   5 attempts) → verified → dashboard shows the live class link for today's Saturday session.
3. **Recorded classes** — each class session can have a recording (R2 file or YouTube embed).
4. **Locked audio messages** — each message has `required_level`; students below it see it
   locked. Audio is streamed through short-lived signed URLs, never a public link.
5. **YouTube storage** — when enabled in Settings, video uploads are pushed to YouTube as
   **unlisted** and the platform only serves the embed to logged-in students.
6. **Testimonies** — article or video; students submit from dashboard; admins approve before
   they appear publicly.
7. **Communities** — "Ruach Fellows" (graduates and Ruach ministers; social feed with likes, comments, sharing and a members directory) and per-cohort
   communities with posts and comments.
8. **Site updates** — Super Admin uploads a `.zip` in chunks (progress bar), then *Apply*.
   The current site is backed up first; any update can be **rolled back** in one click.
