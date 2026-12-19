<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
 * The website. A release build puts the exported Next.js pages in resources/site (HTML and the
 * .txt page data) and their scripts, styles and images in public/. Every address that is not an
 * API route or a real file is answered here.
 */
Route::fallback(function (Request $request) {
    $path = trim($request->path(), '/');
    if ($path === 'api' || str_starts_with($path, 'api/')) {
        return response()->json(['message' => 'Not found.'], 404);
    }

    $site = resource_path('site');
    if (! is_dir($site)) {
        return response('Ruach School API is running.', 200, ['Content-Type' => 'text/plain']);
    }
    if (str_contains($path, '..')) abort(404);

    $isData = str_ends_with($path, '.txt'); // page data fetched when moving between pages
    $name = $isData ? substr($path, 0, -4) : $path;
    $name = $name === '' || $name === 'index' ? 'index' : $name;
    $ext = $isData ? '.txt' : '.html';

    $candidates = ["$name$ext", "$name/index$ext"];
    if (str_contains($name, '/')) {
        // Detail pages (/dashboard/messages/42) are built once as /dashboard/messages/_
        $candidates[] = substr($name, 0, strrpos($name, '/')).'/_'.$ext;
    }
    foreach ($candidates as $file) {
        if (is_file("$site/$file")) {
            return response()->file("$site/$file", [
                'Content-Type' => $isData ? 'text/x-component' : 'text/html; charset=UTF-8',
                'Cache-Control' => 'no-cache',
            ]);
        }
    }

    return is_file("$site/404.html")
        ? response()->file("$site/404.html", ['Content-Type' => 'text/html; charset=UTF-8'])->setStatusCode(404)
        : abort(404);
});
