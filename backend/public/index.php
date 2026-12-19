<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

// First visit on a release copy: show the setup page until setup has fully finished.
// (Local development has no RELEASE file and a hand-made .env, so it never sees it.)
$ruachFresh = ! is_file(__DIR__.'/../storage/app/installed.json')
    && (is_file(__DIR__.'/../RELEASE') || ! is_file(__DIR__.'/../.env'));
if ($ruachFresh && is_file(__DIR__.'/../install/installer.php')) {
    require __DIR__.'/../install/installer.php';
    exit;
}

// Determine if the application is in maintenance mode...
if (file_exists($maintenance = __DIR__.'/../storage/framework/maintenance.php')) {
    require $maintenance;
}

// Register the Composer autoloader...
require __DIR__.'/../vendor/autoload.php';

// Bootstrap Laravel and handle the request...
/** @var Application $app */
$app = require_once __DIR__.'/../bootstrap/app.php';

// After an update (a new RELEASE), bring the database up to date once before serving.
require __DIR__.'/../install/upgrade.php';
ruach_upgrade_if_needed($app);

$app->handleRequest(Request::capture());
