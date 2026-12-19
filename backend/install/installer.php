<?php
/**
 * First-visit setup for Ruach School.
 *
 * public/index.php loads this file while storage/app/installed.json does not exist.
 * It checks the server, asks for the database, email and the first Super Admin, writes .env,
 * creates the tables and marks the site installed. After that this file is never reached again.
 * It deliberately uses no Laravel code until the .env file exists.
 */

$base = dirname(__DIR__);
$envFile = $base.'/.env';
$marker = $base.'/storage/app/installed.json';

if (is_file($marker)) { header('Location: /'); exit; }

// Anything that is not the setup page itself (a stylesheet, an API call…) gets a plain answer.
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if ($path !== '/' && $path !== '/install') {
    if (str_starts_with($path, '/api/')) {
        http_response_code(503); header('Content-Type: application/json');
        echo json_encode(['message' => 'The site is not set up yet.']); exit;
    }
    header('Location: /install'); exit;
}

session_name('ruach_install');
session_start();
if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));

$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https') ? 'https' : 'http';
$siteUrl = $scheme.'://'.($_SERVER['HTTP_HOST'] ?? 'localhost');

// ---------- Server checks ----------
$checks = [
    'PHP 8.3 or newer (this server: '.PHP_VERSION.')' => version_compare(PHP_VERSION, '8.3.0', '>='),
    'Libraries included (vendor folder)' => is_file($base.'/vendor/autoload.php'),
];
foreach (['pdo', 'mbstring', 'openssl', 'tokenizer', 'xml', 'ctype', 'fileinfo', 'curl'] as $ext) {
    $checks["PHP extension: $ext"] = extension_loaded($ext);
}
$checks['MySQL support (pdo_mysql)'] = extension_loaded('pdo_mysql');
foreach (['storage', 'storage/app', 'storage/framework', 'storage/logs', 'bootstrap/cache'] as $dir) {
    if (! is_dir("$base/$dir")) @mkdir("$base/$dir", 0775, true);
    $checks["Writable: $dir"] = is_writable("$base/$dir");
}
foreach (['storage/framework/cache/data', 'storage/framework/sessions', 'storage/framework/views', 'storage/app/public', 'storage/app/private'] as $dir) {
    if (! is_dir("$base/$dir")) @mkdir("$base/$dir", 0775, true);
}
$checks['Can write the settings file (.env)'] = is_file($envFile) ? is_writable($envFile) : is_writable($base);
$serverOk = ! in_array(false, $checks, true);

// ---------- Handle the form ----------
$errors = [];
$old = $_POST + [
    'db_driver' => 'mysql', 'db_host' => 'localhost', 'db_port' => '3306', 'db_name' => '', 'db_user' => '',
    'admin_name' => 'Super Admin', 'admin_email' => '', 'mail_host' => '', 'mail_port' => '587',
    'mail_user' => '', 'mail_from' => '',
];
$done = false;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (! hash_equals($_SESSION['csrf'], (string) ($_POST['csrf'] ?? ''))) $errors[] = 'The form expired. Please try again.';
    if (! $serverOk) $errors[] = 'Fix the server checks first.';

    $driver = $_POST['db_driver'] === 'sqlite' ? 'sqlite' : 'mysql';
    $adminEmail = strtolower(trim((string) $_POST['admin_email']));
    $adminPass = (string) ($_POST['admin_password'] ?? '');
    if (! filter_var($adminEmail, FILTER_VALIDATE_EMAIL) || str_ends_with($adminEmail, '.test')) $errors[] = 'Enter a real email address for the Super Admin.';
    if (strlen($adminPass) < 12) $errors[] = 'The Super Admin password must be at least 12 characters.';
    if ($adminPass !== ($_POST['admin_password2'] ?? '')) $errors[] = 'The two Super Admin passwords do not match.';
    if (trim((string) $_POST['admin_name']) === '') $errors[] = 'Enter the Super Admin\'s name.';

    $db = ['DB_CONNECTION' => $driver];
    if (! $errors) {
        try {
            if ($driver === 'mysql') {
                foreach (['db_host' => 'database host', 'db_name' => 'database name', 'db_user' => 'database user'] as $k => $label) {
                    if (trim((string) $_POST[$k]) === '') throw new RuntimeException("Enter the $label.");
                }
                $db += ['DB_HOST' => trim($_POST['db_host']), 'DB_PORT' => (string) ((int) $_POST['db_port'] ?: 3306),
                    'DB_DATABASE' => trim($_POST['db_name']), 'DB_USERNAME' => trim($_POST['db_user']), 'DB_PASSWORD' => (string) $_POST['db_password']];
                new PDO("mysql:host={$db['DB_HOST']};port={$db['DB_PORT']};dbname={$db['DB_DATABASE']};charset=utf8mb4",
                    $db['DB_USERNAME'], $db['DB_PASSWORD'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 8]);
            } else {
                $file = $base.'/database/database.sqlite';
                if (! is_file($file)) touch($file);
                $db['DB_DATABASE'] = $file;
                new PDO('sqlite:'.$file);
            }
        } catch (Throwable $e) {
            $errors[] = 'Could not connect to the database: '.$e->getMessage();
        }
    }

    if (! $errors) {
        $mailHost = trim((string) $_POST['mail_host']);
        $env = [
            'APP_NAME' => 'Ruach School of Supernatural Encounters',
            'APP_ENV' => 'production',
            'APP_KEY' => 'base64:'.base64_encode(random_bytes(32)),
            'APP_DEBUG' => 'false',
            'APP_URL' => $siteUrl,
            'FRONTEND_URL' => $siteUrl,
            'CORS_ALLOWED_ORIGINS' => $siteUrl,
            'APP_TIMEZONE' => 'Africa/Lagos',
            'LOG_CHANNEL' => 'daily',
            'LOG_LEVEL' => 'warning',
        ] + $db + [
            'SESSION_DRIVER' => 'database',
            'QUEUE_CONNECTION' => 'database',
            'CACHE_STORE' => 'database',
            'FILESYSTEM_DISK' => 'local',
            'WEB_TICK' => 'true',
            'MAIL_MAILER' => $mailHost ? 'smtp' : 'log',
            'MAIL_HOST' => $mailHost ?: '127.0.0.1',
            'MAIL_PORT' => (string) ((int) $_POST['mail_port'] ?: 587),
            'MAIL_USERNAME' => trim((string) $_POST['mail_user']) ?: 'null',
            'MAIL_PASSWORD' => (string) ($_POST['mail_password'] ?? '') ?: 'null',
            'MAIL_FROM_ADDRESS' => trim((string) $_POST['mail_from']) ?: (trim((string) $_POST['mail_user']) ?: 'no-reply@'.($_SERVER['HTTP_HOST'] ?? 'example.org')),
            'MAIL_FROM_NAME' => '${APP_NAME}',
        ];
        $lines = ["# Written by the setup page on ".date('Y-m-d H:i').". Keep this file private."];
        foreach ($env as $k => $v) {
            $needsQuotes = $v === '' || preg_match('/[\s#"\'\\\\=$]/', $v) && $v !== '${APP_NAME}';
            $lines[] = $k.'='.($v === '${APP_NAME}' ? '"${APP_NAME}"' : ($needsQuotes ? '"'.addcslashes($v, '"\\$').'"' : $v));
        }

        try {
            if (file_put_contents($envFile, implode("\n", $lines)."\n") === false) throw new RuntimeException('Could not write the .env file.');
            @chmod($envFile, 0600);
            @unlink($base.'/bootstrap/cache/config.php');

            // The first Super Admin is read by the seeder from the environment, never stored in .env.
            foreach (['SUPER_ADMIN_EMAIL' => $adminEmail, 'SUPER_ADMIN_PASSWORD' => $adminPass] as $k => $v) {
                putenv("$k=$v"); $_ENV[$k] = $v; $_SERVER[$k] = $v;
            }

            set_time_limit(300);
            require $base.'/vendor/autoload.php';
            $app = require $base.'/bootstrap/app.php';
            $kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
            $kernel->bootstrap();
            if ($kernel->call('migrate', ['--force' => true]) !== 0) throw new RuntimeException(trim($kernel->output()));
            if ($kernel->call('db:seed', ['--force' => true]) !== 0) throw new RuntimeException(trim($kernel->output()));
            App\Models\User::where('email', $adminEmail)->update(['name' => trim((string) $_POST['admin_name'])]);
            try { $kernel->call('storage:link'); } catch (Throwable) { /* uploads still work through the API */ }

            file_put_contents($marker, json_encode([
                'installed_at' => date('c'),
                'release' => is_file($base.'/RELEASE') ? trim(file_get_contents($base.'/RELEASE')) : null,
            ], JSON_PRETTY_PRINT));
            $done = true;
        } catch (Throwable $e) {
            @unlink($envFile); // start again cleanly next time
            $errors[] = 'Setup stopped: '.$e->getMessage();
        }
    }
}

function e($v): string { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
$cron = 'cd '.$base.' && php artisan schedule:run >> /dev/null 2>&1';
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Set up Ruach School</title>
<style>
  :root { --wine:#5a1530; --gold:#c9a227; --ink:#221a1d; --muted:#6b6166; --line:#e6dfe2; --bg:#faf7f5; --ok:#0aac23; --bad:#dc3c3d; }
  * { box-sizing: border-box; }
  body { margin:0; font:16px/1.5 system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color:var(--ink); background:var(--bg); }
  header { background:var(--wine); color:#fff; padding:28px 20px; text-align:center; }
  header h1 { margin:0; font-size:26px; letter-spacing:.02em; }
  header p { margin:6px 0 0; color:#f3e6c4; }
  main { max-width:720px; margin:0 auto; padding:24px 20px 60px; }
  section { background:#fff; border:1px solid var(--line); border-radius:14px; padding:20px 22px; margin-top:18px; }
  h2 { margin:0 0 4px; font-size:18px; color:var(--wine); }
  .hint { color:var(--muted); font-size:14px; margin:0 0 14px; }
  label { display:block; font-weight:600; font-size:14px; margin:12px 0 4px; }
  input, select { width:100%; padding:10px 12px; border:1px solid #cfc5ca; border-radius:9px; font:inherit; }
  .row { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  ul.checks { list-style:none; padding:0; margin:0; columns:2; font-size:14px; }
  ul.checks li { margin:3px 0; }
  .y { color:var(--ok); font-weight:700; } .n { color:var(--bad); font-weight:700; }
  .err { background:#fdecec; border:1px solid #f3b9b9; color:#8a1f1f; border-radius:10px; padding:12px 16px; margin-top:18px; }
  .ok { background:#e9f8ec; border:1px solid #a6dfb0; border-radius:10px; padding:16px 18px; }
  button, .btn { display:inline-block; margin-top:22px; background:var(--wine); color:#fff; border:0; border-radius:10px; padding:13px 22px; font:600 16px system-ui; cursor:pointer; text-decoration:none; }
  code { background:#f2ecef; padding:2px 6px; border-radius:5px; font-size:13px; word-break:break-all; }
  details summary { cursor:pointer; font-weight:600; color:var(--wine); }
  @media (max-width:560px) { .row { grid-template-columns:1fr; } ul.checks { columns:1; } }
</style>
</head>
<body>
<header><h1>Ruach School of Supernatural Encounters</h1><p>Spreading the fire of revival · Site setup</p></header>
<main>
<?php if ($done): ?>
  <section class="ok">
    <h2>The site is ready</h2>
    <p>Sign in with <strong><?= e($adminEmail) ?></strong> and the password you just chose (use the <strong>Password</strong> tab).</p>
    <p>Then open <strong>Admin → Settings</strong> to add the Paystack keys, bank details, SMS and WhatsApp, and check class times.</p>
    <a class="btn" href="/login">Go to sign in</a>
  </section>
  <section>
    <h2>Last step: add the cron job</h2>
    <p class="hint">It keeps the 6 AM Covenant time poll, Saturday birthdays, scheduled messages and email/SMS/WhatsApp sending on time.
      In hPanel → Advanced → Cron Jobs, add a <strong>Custom</strong> job that runs <strong>every minute</strong> with this command:</p>
    <p><code><?= e($cron) ?></code></p>
  </section>
<?php else: ?>
  <p>Welcome. This page appears only once, the first time the site is opened. Fill it in to finish installing.</p>

  <?php if ($errors): ?><div class="err"><?php foreach ($errors as $er) echo '<div>'.e($er).'</div>'; ?></div><?php endif; ?>

  <section>
    <h2>1. Server check</h2>
    <ul class="checks">
      <?php foreach ($checks as $label => $ok): ?>
        <li><span class="<?= $ok ? 'y' : 'n' ?>"><?= $ok ? '✓' : '✗' ?></span> <?= e($label) ?></li>
      <?php endforeach; ?>
    </ul>
    <?php if (! is_file($base.'/vendor/autoload.php')): ?><p class="err"><strong>The libraries are missing.</strong>
      <?php if (! is_file($base.'/RELEASE')): ?>This copy came from the <code>main</code> branch, which holds only the source code.
        In hPanel → Advanced → GIT, delete this repository, empty <code>public_html</code> in File Manager, then add it again with the branch <strong>release</strong> and click Deploy.
      <?php else: ?>The deploy did not finish copying every file. In hPanel → Advanced → GIT, click Deploy again (or delete and re-add the repository with branch <strong>release</strong>), then reload this page.<?php endif; ?></p>
    <?php elseif (! $serverOk): ?><p class="err">Something above needs fixing first. On Hostinger: hPanel → Advanced → PHP Configuration → choose PHP 8.3 or newer and turn on the missing extensions, then reload this page.</p><?php endif; ?>
  </section>

  <form id="setup" method="post" action="/install" autocomplete="off" novalidate>
    <input type="hidden" name="csrf" value="<?= e($_SESSION['csrf']) ?>">

    <section>
      <h2>2. Database</h2>
      <p class="hint">On Hostinger: hPanel → Databases → MySQL Databases. Create one, then copy the full names (they start with something like <code>u123456789_</code>). The host is usually <code>localhost</code>.</p>
      <label for="db_driver">Type</label>
      <select id="db_driver" name="db_driver">
        <option value="mysql" <?= $old['db_driver'] === 'mysql' ? 'selected' : '' ?>>MySQL (recommended)</option>
        <option value="sqlite" <?= $old['db_driver'] === 'sqlite' ? 'selected' : '' ?>>SQLite (a single file; only for testing)</option>
      </select>
      <div class="row">
        <div><label for="db_host">Host</label><input id="db_host" name="db_host" value="<?= e($old['db_host']) ?>"></div>
        <div><label for="db_port">Port</label><input id="db_port" name="db_port" value="<?= e($old['db_port']) ?>"></div>
      </div>
      <label for="db_name">Database name</label><input id="db_name" name="db_name" value="<?= e($old['db_name']) ?>">
      <div class="row">
        <div><label for="db_user">Database user</label><input id="db_user" name="db_user" value="<?= e($old['db_user']) ?>"></div>
        <div><label for="db_password">Database password</label><input id="db_password" name="db_password" type="password"></div>
      </div>
    </section>

    <section>
      <h2>3. Super Admin</h2>
      <p class="hint">The first account, with full control. You can add other admins and ministers after signing in.</p>
      <label for="admin_name">Name</label><input id="admin_name" name="admin_name" value="<?= e($old['admin_name']) ?>">
      <label for="admin_email">Email</label><input id="admin_email" name="admin_email" value="<?= e($old['admin_email']) ?>">
      <div class="row">
        <div><label for="admin_password">Password (12+ characters)</label><input id="admin_password" name="admin_password" type="password" autocomplete="new-password"></div>
        <div><label for="admin_password2">Type it again</label><input id="admin_password2" name="admin_password2" type="password" autocomplete="new-password"></div>
      </div>
    </section>

    <section>
      <h2>4. Email for login codes</h2>
      <p class="hint">Online students sign in with a code sent by email, and registrations send confirmations. On Hostinger: hPanel → Emails → create e.g. <code>no-reply@yourdomain</code>; the server is <code>smtp.hostinger.com</code>, port <code>465</code> or <code>587</code>.
        You can leave this empty and add it later, but email will not be sent until then.</p>
      <div class="row">
        <div><label for="mail_host">SMTP server</label><input id="mail_host" name="mail_host" placeholder="smtp.hostinger.com" value="<?= e($old['mail_host']) ?>"></div>
        <div><label for="mail_port">Port</label><input id="mail_port" name="mail_port" value="<?= e($old['mail_port']) ?>"></div>
      </div>
      <div class="row">
        <div><label for="mail_user">Email address (username)</label><input id="mail_user" name="mail_user" value="<?= e($old['mail_user']) ?>"></div>
        <div><label for="mail_password">Email password</label><input id="mail_password" name="mail_password" type="password"></div>
      </div>
      <label for="mail_from">Send from (optional, defaults to the address above)</label><input id="mail_from" name="mail_from" value="<?= e($old['mail_from']) ?>">
    </section>

    <?php if (! $serverOk): ?><p class="err">The Install button will not work until every item in “1. Server check” shows a green ✓. Scroll up to see which one is red.</p><?php endif; ?>
    <?php if ($errors): ?><div class="err"><?php foreach ($errors as $er) echo '<div>'.e($er).'</div>'; ?></div><?php endif; ?>
    <button id="go" type="submit">Install Ruach School</button>
    <p id="wait" class="hint" style="display:none"><strong>Installing… this can take up to two minutes. Please keep this page open.</strong></p>
    <p class="hint">This takes up to a minute. Site address: <code><?= e($siteUrl) ?></code></p>
  </form>
<?php endif; ?>
</main>
<script>
  var f = document.getElementById('setup');
  if (f) f.addEventListener('submit', function () {
    var b = document.getElementById('go'); b.textContent = 'Installing…'; b.style.opacity = .6; b.style.pointerEvents = 'none';
    document.getElementById('wait').style.display = 'block';
  });
</script>
</body>
</html>
