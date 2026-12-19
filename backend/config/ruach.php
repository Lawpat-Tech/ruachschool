<?php

return [
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),
    // Run timed jobs during normal visits when the host has no cron job (set by the setup page).
    'web_tick' => (bool) env('WEB_TICK', false),

    'updates' => [
        // Folder that uploaded update zips are extracted into (e.g. the deployed frontend).
        'target_path' => env('UPDATE_TARGET_PATH') ?: base_path('../frontend'),
        // Optional shell command run in that folder after apply/rollback.
        'post_command' => env('UPDATE_POST_COMMAND'),
        'chunk_size' => 5 * 1024 * 1024,
        'max_size' => (int) env('UPDATE_MAX_MB', 500) * 1024 * 1024,
    ],

    'youtube' => [
        'keep_source' => (bool) env('YOUTUBE_KEEP_SOURCE', true),
    ],

    'uploads' => [
        'max_video_mb' => (int) env('MAX_VIDEO_MB', 1024),
        'max_audio_mb' => (int) env('MAX_AUDIO_MB', 200),
    ],
];
