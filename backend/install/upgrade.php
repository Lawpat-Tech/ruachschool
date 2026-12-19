<?php
/**
 * Runs pending database migrations once after a new release is deployed, so updating the site is
 * just "Deploy" in hPanel. A release build writes its id to backend/RELEASE; installed.json remembers
 * the last one applied. Without a RELEASE file (local development) nothing happens.
 */
function ruach_upgrade_if_needed($app): void
{
    $base = dirname(__DIR__);
    $releaseFile = $base.'/RELEASE';
    $marker = $base.'/storage/app/installed.json';
    if (! is_file($releaseFile) || ! is_file($marker)) return;

    $release = trim((string) file_get_contents($releaseFile));
    $state = json_decode((string) file_get_contents($marker), true) ?: [];
    if (($state['release'] ?? null) === $release) return;

    $lock = fopen($base.'/storage/app/upgrade.lock', 'c');
    if (! $lock || ! flock($lock, LOCK_EX | LOCK_NB)) return; // another request is already upgrading
    try {
        $state = json_decode((string) file_get_contents($marker), true) ?: [];
        if (($state['release'] ?? null) === $release) return;
        @set_time_limit(300);
        @unlink($base.'/bootstrap/cache/config.php');
        @unlink($base.'/bootstrap/cache/routes-v7.php');
        $kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
        $kernel->bootstrap();
        if ($kernel->call('migrate', ['--force' => true]) === 0) {
            $kernel->call('view:clear');
            $state['release'] = $release;
            $state['upgraded_at'] = date('c');
            file_put_contents($marker, json_encode($state, JSON_PRETTY_PRINT));
        } else {
            error_log('Ruach upgrade failed: '.$kernel->output());
        }
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}
