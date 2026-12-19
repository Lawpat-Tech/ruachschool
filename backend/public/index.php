<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

// First visit: until the site has a settings file (.env), show the setup page instead.
if (! is_file(__DIR__.'/../.env') && ! is_file(__DIR__.'/../storage/app/installed.json') && is_file(__DIR__.'/../install/installer.php')) {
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
