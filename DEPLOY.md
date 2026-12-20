# Installing Ruach School on a live server

On shared hosting such as Hostinger Business, use the first section below: it is the whole process.
The rest of this guide is for a VPS you manage yourself.

The site has two parts that run side by side:

| Part | Folder | What it is | Example address |
|---|---|---|---|
| **API** | `backend/` | Laravel (PHP) — accounts, payments, messages, data | `https://api.ruachschool.com` |
| **Website** | `frontend/` | Next.js (Node) — every page people see | `https://ruachschool.com` |

## Easiest: Hostinger (or any PHP hosting) — one domain, set up on first visit

No subdomain, no Node.js app, no SSH. GitHub's **`release`** branch is a ready-to-run copy of the whole site
(website pages and libraries included), built by `scripts/build-release.sh`.

1. **hPanel → Websites**: if the domain already has an old deploy (e.g. one showing 403), open
   **File Manager** and empty `public_html` (Git needs an empty folder).
2. **Advanced → PHP Configuration**: choose **PHP 8.3** or newer. Raise `upload_max_filesize` and
   `post_max_size` (e.g. 512M) for audio and video.
3. **Databases → MySQL Databases**: create a database and user. Copy the full names (`u123456789_…`) and password.
4. **Advanced → GIT**: repository `https://github.com/Lawpat-Tech/ruachschool.git`, branch **`release`**,
   install path empty (= `public_html`). Click **Create**, then **Deploy**.
5. Open your domain. The **setup page** appears: it checks the server, then asks for the database,
   the first Super Admin, and the email account for login codes. Click **Install**. Done.
6. **Advanced → Cron Jobs** (needed for good timing): add a **Custom** job that runs **every minute**, with the
   command shown at the end of setup (`cd …/backend && php artisan schedule:run …`). It opens the Covenant time
   poll at 6 AM, posts Saturday birthdays and sends scheduled messages exactly on time. Until it exists, those
   jobs still run, but only when someone visits the site.

The **community** needs nothing extra: it checks for new posts every 5 seconds and new comments and likes every
12 seconds, without a permanent live connection, so it works on shared hosting.

**Updating:** after new changes are released (`scripts/build-release.sh --push`), click **Deploy** in hPanel.
The database is updated automatically on the next visit. Your `.env`, database and uploads are never touched.

Do the setup right after deploying: until it is finished, whoever opens the site first sees the setup page.

## What the server needs

A **VPS** (Ubuntu 22.04/24.04 on DigitalOcean, Hetzner, Contabo, AWS Lightsail…, 2 GB RAM or more). Shared cPanel
hosting is **not enough**: the website needs Node.js running all the time, and the school needs background jobs
(emails, SMS, WhatsApp, the daily Covenant time poll, Saturday birthdays).

- PHP **8.3+** with extensions: `mbstring xml curl zip bcmath intl gd mysql sqlite3`
- Composer 2
- MySQL 8 (or MariaDB 10.6+)
- Node.js **20 LTS** or newer, and `pm2` (`npm i -g pm2`)
- Nginx, and Certbot for free HTTPS
- Two DNS records pointing at the server: `ruachschool.com` and `api.ruachschool.com` (use your real domain)

```bash
sudo apt update && sudo apt install -y nginx mysql-server unzip git \
  php8.3-fpm php8.3-cli php8.3-mbstring php8.3-xml php8.3-curl php8.3-zip php8.3-bcmath php8.3-intl php8.3-gd php8.3-mysql php8.3-sqlite3
curl -sS https://getcomposer.org/installer | php && sudo mv composer.phar /usr/local/bin/composer
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs && sudo npm i -g pm2
```

## 1. Upload and unzip

```bash
sudo mkdir -p /var/www && cd /var/www
sudo unzip ruach-school.zip        # creates /var/www/ruach-school/{backend,frontend}
sudo chown -R $USER:www-data ruach-school
```

## 2. Database

```bash
sudo mysql -e "CREATE DATABASE ruach CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'ruach'@'localhost' IDENTIFIED BY 'CHOOSE-A-STRONG-PASSWORD';
GRANT ALL ON ruach.* TO 'ruach'@'localhost'; FLUSH PRIVILEGES;"
```

## 3. API (backend)

```bash
cd /var/www/ruach-school/backend
cp .env.production.example .env
nano .env                           # fill in every value marked CHANGE (see below)
composer install --no-dev --optimize-autoloader
php artisan key:generate
php artisan migrate --force
php artisan db:seed --force         # roles, camps, the first intake and YOUR Super Admin (no demo accounts). Groups 1–15 are created as students register.
php artisan storage:link
php artisan config:cache && php artisan route:cache && php artisan view:cache
sudo chown -R www-data:www-data storage bootstrap/cache && sudo chmod -R 775 storage bootstrap/cache
```

What to put in `.env`:

- `APP_URL` = your API address, `FRONTEND_URL` and `CORS_ALLOWED_ORIGINS` = your website address
- `DB_PASSWORD` = the password from step 2
- `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` = the first Super Admin login (12+ characters). The install refuses the example values.
- `MAIL_*` = an SMTP account (Zoho, Mailgun, Gmail Workspace, SES…). Without it, online students can't get login codes.
- Optional: `R2_*` for video storage on Cloudflare R2.

## 4. Website (frontend)

```bash
cd /var/www/ruach-school/frontend
echo "NEXT_PUBLIC_API_URL=https://api.ruachschool.com/api" > .env.local   # your API address + /api
npm ci
npm run build
pm2 start npm --name ruach-web -- start      # serves on port 3000
pm2 save && pm2 startup                      # restart automatically after a reboot (run the line it prints)
```

If you change `NEXT_PUBLIC_API_URL` later, run `npm run build` and `pm2 restart ruach-web` again.

## 5. Nginx

`/etc/nginx/sites-available/ruach`:

```nginx
server {
    server_name api.ruachschool.com;
    root /var/www/ruach-school/backend/public;
    index index.php;
    client_max_body_size 1100M;          # video uploads; match MAX_VIDEO_MB
    location / { try_files $uri $uri/ /index.php?$query_string; }
    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
        fastcgi_read_timeout 300;
    }
}
server {
    server_name ruachschool.com www.ruachschool.com;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/ruach /etc/nginx/sites-enabled/ && sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d ruachschool.com -d www.ruachschool.com -d api.ruachschool.com
```

Raise PHP's upload limits to match, in `/etc/php/8.3/fpm/php.ini`: `upload_max_filesize = 1100M`, `post_max_size = 1100M`,
`max_execution_time = 300`, then `sudo systemctl restart php8.3-fpm`.

## 6. Background jobs (required)

These send emails, SMS and WhatsApp messages, open the daily Covenant time poll, post Saturday birthdays,
rotate accountability leaders and deliver scheduled messages.

```bash
sudo crontab -u www-data -e
```

Add this one line:

```
* * * * * cd /var/www/ruach-school/backend && php artisan schedule:run >> /dev/null 2>&1
```

The scheduler also processes the message queue every minute, so nothing else is needed.

## 7. First sign-in and settings

Open the website, sign in with the Super Admin email and password from `.env` (the **Password** tab), then go to
**Admin → Settings**:

1. **Paystack** public and secret keys (live keys). In Paystack → Settings → API Keys & Webhooks, set the webhook to
   `https://api.ruachschool.com/api/paystack/webhook`.
2. **Bank** name, account name and number (for transfers).
3. **SMS and WhatsApp** provider keys (Termii or Twilio; WhatsApp Cloud API or Twilio). Then switch the channels on under **Features**.
4. Check the address, phones, class times, the 7:10 late cutoff and the Covenant time poll time.
5. Create the first intake (cohort) under **Cohorts & camps**, and the Ruach ministers' accounts.

## Updating the site later

Upload the new zip, then:

```bash
cd /var/www/ruach-school/backend && composer install --no-dev -o && php artisan migrate --force && php artisan config:cache && php artisan route:cache
cd ../frontend && npm ci && npm run build && pm2 restart ruach-web
```

Your `.env`, `.env.local`, database and uploaded files are not in the zip, so an update never overwrites them.
Back up the database regularly: `mysqldump ruach > ruach-$(date +%F).sql`.

## Quick checks if something fails

- Website shows "Something went wrong": the box on that page names the error.
- API errors: `tail -n 50 /var/www/ruach-school/backend/storage/logs/laravel.log`
- Website process: `pm2 logs ruach-web`
- Login codes not arriving: check the `MAIL_*` settings, and that the cron line in step 6 is in place.
