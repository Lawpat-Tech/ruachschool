# Installing Ruach School on a live server

The site has two parts that run side by side:

| Part | Folder | What it is | Example address |
|---|---|---|---|
| **API** | `backend/` | Laravel (PHP) — accounts, payments, messages, data | `https://api.ruachschool.org` |
| **Website** | `frontend/` | Next.js (Node) — every page people see | `https://ruachschool.org` |

## Hostinger Business or Cloud hosting (from GitHub)

Two sites in hPanel, both fed from the same GitHub repository:

| Site | hPanel type | Address |
|---|---|---|
| Website | **Node.js web app** | `yourdomain.com` |
| API | ordinary website + **GIT** deploy | `api.yourdomain.com` |

### A. The API (`api.yourdomain.com`)

1. hPanel → create the subdomain **api** (or add `api.yourdomain.com` as a website). Set **PHP 8.3** or newer
   (Advanced → PHP Configuration) and raise `upload_max_filesize` / `post_max_size` there.
2. Its **Advanced → GIT**: repository `https://github.com/Lawpat-Tech/ruachschool.git`, branch `main`,
   install into the subdomain's folder (it must be empty). Deploy. The `.htaccess` at the top of the repository
   sends every request to `backend/public`, so nothing else is reachable from the web.
3. **Databases → MySQL**: create a database and user (Hostinger adds a `u123456789_` prefix: copy the full names).
4. **Advanced → SSH Access**: enable it, connect, and run (use your real folder path):

   ```bash
   cd ~/domains/yourdomain.com/public_html/api/backend    # the folder GIT deployed into, then /backend
   cp .env.production.example .env && nano .env            # APP_URL, FRONTEND_URL, CORS, DB_*, MAIL_*, SUPER_ADMIN_*
   composer install --no-dev --optimize-autoloader
   php artisan key:generate --force
   php artisan migrate --force && php artisan db:seed --force
   php artisan storage:link
   php artisan config:cache && php artisan route:cache
   ```

   Check: `https://api.yourdomain.com/up` should show a green "Application up" page.
5. **Advanced → Cron Jobs**: add a custom job that runs **every minute**:

   ```
   cd ~/domains/yourdomain.com/public_html/api/backend && php artisan schedule:run >> /dev/null 2>&1
   ```

### B. The website (`yourdomain.com`)

1. If `yourdomain.com` already exists as an ordinary website in hPanel (e.g. from an earlier GIT deploy that
   shows 403), delete that website first: the Node.js app needs the domain free.
2. **Websites → Add website → Node.js web app → Import Git repository**, connect GitHub, choose
   `Lawpat-Tech/ruachschool`, branch `main`.
3. Build settings: **Root directory `frontend`**, Node **22.x**, build command `npm run build`, start command
   `npm start` (Next.js is usually detected automatically).
4. **Environment variables**: `NEXT_PUBLIC_API_URL` = `https://api.yourdomain.com/api`. It is baked in when the
   site builds, so if you change it, redeploy.
5. Deploy. Every push to `main` redeploys the website automatically. The API does not: after a push, click
   **Deploy** in the API's GIT page, then over SSH run `composer install --no-dev -o && php artisan migrate --force
   && php artisan config:cache && php artisan route:cache` in `backend`.

Then follow step 7 below (first sign-in and settings).

## What the server needs

A **VPS** (Ubuntu 22.04/24.04 on DigitalOcean, Hetzner, Contabo, AWS Lightsail…, 2 GB RAM or more). Shared cPanel
hosting is **not enough**: the website needs Node.js running all the time, and the school needs background jobs
(emails, SMS, WhatsApp, the daily Covenant time poll, Saturday birthdays).

- PHP **8.3+** with extensions: `mbstring xml curl zip bcmath intl gd mysql sqlite3`
- Composer 2
- MySQL 8 (or MariaDB 10.6+)
- Node.js **20 LTS** or newer, and `pm2` (`npm i -g pm2`)
- Nginx, and Certbot for free HTTPS
- Two DNS records pointing at the server: `ruachschool.org` and `api.ruachschool.org` (use your real domain)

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
echo "NEXT_PUBLIC_API_URL=https://api.ruachschool.org/api" > .env.local   # your API address + /api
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
    server_name api.ruachschool.org;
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
    server_name ruachschool.org www.ruachschool.org;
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
sudo certbot --nginx -d ruachschool.org -d www.ruachschool.org -d api.ruachschool.org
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
   `https://api.ruachschool.org/api/paystack/webhook`.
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
