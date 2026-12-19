<?php

use App\Http\Controllers\Api\AccountabilityController;
use App\Http\Controllers\Api\Admin;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CommunityController;
use App\Http\Controllers\Api\GivingController;
use App\Http\Controllers\Api\GroupContentController;
use App\Http\Controllers\Api\Pastor\RegisterController;
use App\Http\Controllers\Api\Student\RecordController;
use App\Http\Controllers\Api\JuniorController;
use App\Http\Controllers\Api\MessageController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\MediaStreamController;
use App\Http\Controllers\Api\Pastor\StudentController as PastorStudents;
use App\Http\Controllers\Api\PublicController;
use App\Http\Controllers\Api\RegistrationController;
use App\Http\Controllers\Api\Student\DashboardController;
use App\Http\Controllers\Api\Student\TestimonyController;
use Illuminate\Support\Facades\Route;

// ---- Public ---------------------------------------------------------------
Route::get('info', [PublicController::class, 'info']);
Route::get('testimonies', [PublicController::class, 'testimonies']);

Route::middleware('throttle:10,1')->group(function () {
    Route::post('registrations', [RegistrationController::class, 'store']);
    Route::post('registrations/{reference}/proof', [RegistrationController::class, 'uploadProof']);
});
Route::get('registrations/{reference}', [RegistrationController::class, 'status']);
Route::get('referrals/{code}', [RegistrationController::class, 'referrer'])->middleware('throttle:60,1');
Route::post('registrations/{reference}/verify', [RegistrationController::class, 'verify'])->middleware('throttle:20,1');
Route::post('paystack/webhook', [RegistrationController::class, 'webhook']);

Route::prefix('auth')->middleware('throttle:15,1')->group(function () {
    Route::post('login', [AuthController::class, 'login']);
    Route::post('otp/request', [AuthController::class, 'requestOtp']);
    Route::post('otp/verify', [AuthController::class, 'verifyOtp']);
});

// Signed, expiring stream links for media on the local disk (dev / no R2).
Route::get('media/{media}/stream', MediaStreamController::class)->name('media.stream')->middleware('signed');
Route::get('posts/{post}/image', [CommunityController::class, 'image'])->name('posts.image')->middleware('signed');
Route::get('users/{user}/avatar', [ProfileController::class, 'showAvatar'])->name('users.avatar')->middleware('signed');
Route::get('photos/{photo}', [ProfileController::class, 'showPhoto'])->name('photos.show')->middleware('signed');
Route::get('messages/{message}/flyer', [MessageController::class, 'flyer'])->name('messages.flyer')->middleware('signed');
Route::post('registrations/junior', [RegistrationController::class, 'storeJunior'])->middleware('throttle:10,1');

// ---- Authenticated --------------------------------------------------------
Route::middleware('auth:sanctum')->group(function () {
    Route::get('auth/me', [AuthController::class, 'me']);
    Route::post('auth/logout', [AuthController::class, 'logout']);
    Route::post('auth/password', [AuthController::class, 'updatePassword']);
    Route::patch('auth/profile', [AuthController::class, 'updateProfile']);

    // Profile picture, photos (up to 4), Seraph / Volunteer / baptism requests, my Ruach Junior children
    Route::post('me/avatar', [ProfileController::class, 'avatar']);
    Route::delete('me/avatar', [ProfileController::class, 'removeAvatar']);
    Route::post('me/photos', [ProfileController::class, 'addPhoto']);
    Route::delete('me/photos/{photo}', [ProfileController::class, 'removePhoto']);
    Route::get('me/involvement', [ProfileController::class, 'involvement']);
    Route::put('me/involvement/{type}', [ProfileController::class, 'requestInvolvement']);
    Route::delete('me/involvement/{type}', [ProfileController::class, 'withdrawInvolvement']);
    Route::get('me/juniors', [ProfileController::class, 'juniors']);
    Route::get('me/accountability', [AccountabilityController::class, 'mine']);

    // Ruach messages inbox (announcements, prayer intentions, flyers, forms)
    Route::get('me/messages', [MessageController::class, 'inbox']);
    Route::get('me/messages/unread', [MessageController::class, 'unreadCount']);
    Route::get('me/messages/{message}', [MessageController::class, 'show']);
    Route::get('me/birthdays', [GroupContentController::class, 'myBirthdays']);
    Route::get('me/attendance', [RecordController::class, 'attendance']);
    Route::get('me/insights', [\App\Http\Controllers\Api\InsightController::class, 'mine']);
    Route::post('me/insights', [\App\Http\Controllers\Api\InsightController::class, 'store'])->middleware('throttle:30,1');
    Route::get('me/referrals', [\App\Http\Controllers\Api\ReferralController::class, 'mine']);
    Route::post('me/referrals/{registration}/pay', [\App\Http\Controllers\Api\ReferralController::class, 'pay'])->middleware('throttle:20,1');
    Route::get('me/camps', [\App\Http\Controllers\Api\CampController::class, 'mine']);
    Route::post('me/camps/{camp}/response', [\App\Http\Controllers\Api\CampController::class, 'respond'])->middleware('throttle:30,1');
    Route::get('me/reasons', [\App\Http\Controllers\Api\CampController::class, 'myReasons']);
    Route::post('me/reasons', [\App\Http\Controllers\Api\CampController::class, 'giveReason'])->middleware('throttle:30,1');
    Route::get('insights/{insight}/photo', [\App\Http\Controllers\Api\InsightController::class, 'photo']);
    Route::get('me/engagement', fn (\Illuminate\Http\Request $r) => app(\App\Services\EngagementService::class)->forStudent($r->user()));
    Route::get('me/covenant-poll', [RecordController::class, 'covenant']);
    Route::post('me/covenant-poll/{poll}', [RecordController::class, 'answerCovenant'])->middleware('throttle:30,1');
    Route::get('me/giving', [GivingController::class, 'mine']);
    Route::post('me/giving', [GivingController::class, 'store'])->middleware('throttle:20,1');
    Route::post('me/giving/{reference}/verify', [GivingController::class, 'verify']);
    Route::post('me/giving/{reference}/proof', [GivingController::class, 'proof']);
    Route::delete('me/giving/{reference}', [GivingController::class, 'cancel']);
    Route::middleware('feature:quizzes')->group(function () {
        Route::get('me/quizzes', [GroupContentController::class, 'studentQuizzes']);
        Route::get('me/quizzes/{quiz}', [GroupContentController::class, 'studentQuiz']);
        Route::post('me/quizzes/{quiz}', [GroupContentController::class, 'submitQuiz'])->middleware('throttle:20,1');
    });

    // Sending messages, group audio and quizzes: group pastors (own groups) and the office (everyone)
    Route::prefix('send')->middleware('permission:messages.send_group|messages.send_all')->group(function () {
        Route::get('options', [MessageController::class, 'options']);
        Route::get('messages', [MessageController::class, 'sent']);
        Route::post('messages', [MessageController::class, 'store'])->middleware('throttle:30,1');
        Route::get('messages/{message}', [MessageController::class, 'stats']);
        Route::delete('messages/{message}', [MessageController::class, 'destroy']);
        Route::get('audio', [GroupContentController::class, 'audio']);
        Route::post('audio', [GroupContentController::class, 'storeAudio']);
        Route::delete('audio/{audio}', [GroupContentController::class, 'destroyAudio']);
        Route::middleware('feature:quizzes')->group(function () {
            Route::get('quizzes', [GroupContentController::class, 'quizzes']);
            Route::post('quizzes', [GroupContentController::class, 'storeQuiz']);
            Route::get('quizzes/{quiz}', [GroupContentController::class, 'quiz']);
            Route::put('quizzes/{quiz}', [GroupContentController::class, 'updateQuiz']);
            Route::delete('quizzes/{quiz}', [GroupContentController::class, 'destroyQuiz']);
            Route::get('quizzes/{quiz}/results', [GroupContentController::class, 'quizResults']);
        });
        Route::get('birthdays', [GroupContentController::class, 'pastorBirthdays']);
    });

    // Notifications
    Route::get('notifications', [NotificationController::class, 'index']);
    Route::get('notifications/unread', [NotificationController::class, 'unread']);
    Route::post('notifications/read', [NotificationController::class, 'read']);

    // Ruach Junior roll (Ruach Junior ministers and the office)
    Route::middleware('permission:junior.view')->group(function () {
        Route::get('junior/students', [JuniorController::class, 'index']);
        Route::get('junior/summary', [JuniorController::class, 'summary']);
    });
    Route::patch('junior/students/{junior}', [JuniorController::class, 'update'])->middleware('permission:junior.manage');

    // Student dashboard
    Route::prefix('student')->middleware('role:student|super_admin|chancellor|admin')->group(function () {
        Route::get('overview', [DashboardController::class, 'overview']);
        Route::get('classes', [DashboardController::class, 'classes']);
        Route::post('classes/{session}/join', [DashboardController::class, 'joinLive']);
        Route::get('classes/{session}/recording', [DashboardController::class, 'recording']);
        Route::get('audio', [DashboardController::class, 'audio']);
        Route::get('audio/{audio}/play', [DashboardController::class, 'playAudio']);
        Route::get('devotionals', [DashboardController::class, 'devotionals']);
        Route::get('devotionals/{devotional}', [DashboardController::class, 'devotional']);
        Route::post('devotionals/{devotional}/complete', [DashboardController::class, 'completeDevotional']);
        Route::get('testimonies', [TestimonyController::class, 'index']);
        Route::post('testimonies', [TestimonyController::class, 'store']);
        Route::get('uploads', [TestimonyController::class, 'uploads']);
        Route::post('uploads', [TestimonyController::class, 'storeUpload']);
    });

    // Communities: intake communities and Ruach Fellows (graduates + Ruach ministers)
    Route::get('communities', [CommunityController::class, 'index']);
    Route::get('communities/{community}', [CommunityController::class, 'show']);
    Route::post('communities/{community}/join', [CommunityController::class, 'join']);
    Route::get('communities/{community}/posts', [CommunityController::class, 'posts']);
    Route::get('communities/{community}/counters', [CommunityController::class, 'counters']);
    Route::get('communities/{community}/members', [CommunityController::class, 'members']);
    Route::get('communities/{community}/birthdays', [CommunityController::class, 'birthdays']);
    Route::post('communities/{community}/birthdays/celebrate', [CommunityController::class, 'celebrateBirthdays'])->middleware('permission:community.moderate');
    Route::post('communities/{community}/posts', [CommunityController::class, 'storePost'])->middleware('throttle:20,1');
    Route::get('posts/{post}', [CommunityController::class, 'post']);
    Route::post('posts/{post}/like', [CommunityController::class, 'like'])->middleware('throttle:120,1');
    Route::delete('posts/{post}', [CommunityController::class, 'destroyPost']);
    Route::post('posts/{post}/comments', [CommunityController::class, 'storeComment']);
    Route::post('comments/{comment}/like', [CommunityController::class, 'likeComment'])->middleware('throttle:120,1');
    Route::delete('comments/{comment}', [CommunityController::class, 'destroyComment']);
    Route::post('posts/{post}/pin', [CommunityController::class, 'pin'])->middleware('permission:community.moderate');

    // Pastor dashboard
    Route::prefix('pastor')->middleware('permission:students.view_assigned|students.view_all')->group(function () {
        Route::get('students', [PastorStudents::class, 'index']);
        Route::get('groups', [PastorStudents::class, 'groups']);
        Route::get('groups/{group}/accountability', [AccountabilityController::class, 'forGroup']);
        Route::post('groups/{group}/accountability/form', [AccountabilityController::class, 'form']);
        Route::post('accountability/{ag}/leader', [AccountabilityController::class, 'setLeader']);
        Route::post('accountability/{ag}/rotate', [AccountabilityController::class, 'rotate']);
        Route::post('accountability/{ag}/move', [AccountabilityController::class, 'move']);
        Route::get('register', [RegisterController::class, 'show']);
        Route::post('register', [RegisterController::class, 'save']);
        Route::get('register/summary', [RegisterController::class, 'summary']);
        Route::get('register/export', [RegisterController::class, 'export']);
        Route::get('collectibles', [RegisterController::class, 'collectibles']);
        Route::post('collectibles', [RegisterController::class, 'toggleCollectible']);
        Route::get('analytics', [RecordController::class, 'pastorAnalytics']);
        Route::get('covenant-poll', [RecordController::class, 'covenantResponses']);
        Route::get('students/{id}', [PastorStudents::class, 'show']);
        Route::patch('students/{id}/level', [PastorStudents::class, 'promote']);
        Route::post('students', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'store']);
        Route::patch('students/{id}/managed', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'setManaged']);
        Route::post('students/{id}/withdraw', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'withdraw']);
        Route::post('students/{id}/restore', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'restore']);
        Route::get('students/{id}/insights', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'insights']);
        Route::post('students/{id}/insights', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'storeInsight']);
        Route::delete('students/{id}/insights/{insight}', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'destroyInsight']);
        Route::get('students/{id}/covenant', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'covenantDays']);
        Route::post('students/{id}/covenant', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'covenant']);
        Route::get('students/{id}/quizzes', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'quizzes']);
        Route::post('students/{id}/quiz-score', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'quizScore']);
        Route::get('students/{id}/engagement', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'engagement']);
        Route::get('engagement', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'ranking']);
        Route::get('alerts', [\App\Http\Controllers\Api\Pastor\ManageController::class, 'alerts']);
        Route::get('camps', [\App\Http\Controllers\Api\CampController::class, 'sheet']);
        Route::post('camps/{camp}/attendance', [\App\Http\Controllers\Api\CampController::class, 'mark']);
        Route::post('camps/{camp}/attendance/rest', [\App\Http\Controllers\Api\CampController::class, 'markRest']);
        Route::get('referrals', [\App\Http\Controllers\Api\ReferralController::class, 'pastor']);
        Route::get('reasons', [\App\Http\Controllers\Api\CampController::class, 'reasonsList']);
        Route::post('reasons/request', [\App\Http\Controllers\Api\CampController::class, 'requestReasons']);
    });

    // Admin back office
    Route::prefix('admin')->middleware('permission:dashboard.admin')->group(function () {
        Route::get('stats', Admin\StatsController::class);

        Route::middleware('permission:registrations.view')->group(function () {
            Route::get('registrations', [Admin\RegistrationController::class, 'index']);
            Route::get('registrations/{registration}/proof', [Admin\RegistrationController::class, 'proof']);
        });
        Route::middleware('permission:registrations.manage')->group(function () {
            Route::post('registrations/{registration}/confirm', [Admin\RegistrationController::class, 'confirm']);
            Route::post('registrations/{registration}/reject', [Admin\RegistrationController::class, 'reject']);
        });

        Route::middleware('permission:users.view')->group(function () {
            Route::get('users', [Admin\UserController::class, 'index']);
            Route::get('pastors', [Admin\UserController::class, 'pastors']);
            Route::get('groups', [Admin\GroupController::class, 'index']);
        });
        Route::get('analytics', [RecordController::class, 'officeAnalytics'])->middleware('permission:students.view_all');
        Route::get('engagement', [\App\Http\Controllers\Api\Admin\EngagementController::class, 'index'])->middleware('permission:students.view_all');
        Route::get('referrals', [\App\Http\Controllers\Api\ReferralController::class, 'office'])->middleware('permission:students.view_all');
        Route::post('students', [\App\Http\Controllers\Api\Admin\EngagementController::class, 'storeStudent'])->middleware('permission:users.manage');
        Route::middleware('permission:giving.manage')->group(function () {
            Route::get('giving', [GivingController::class, 'index']);
            Route::post('giving', [GivingController::class, 'record']);
            Route::post('giving/{gift}/confirm', [GivingController::class, 'confirm']);
            Route::post('giving/{gift}/reject', [GivingController::class, 'reject']);
            Route::get('giving/{gift}/proof', [GivingController::class, 'showProof']);
            Route::put('giving/switches', [GivingController::class, 'switches']);
        });
        Route::middleware('permission:involvement.manage')->group(function () {
            Route::get('involvement', [Admin\InvolvementController::class, 'index']);
            Route::patch('involvement/{involvement}', [Admin\InvolvementController::class, 'update']);
        });
        Route::middleware('permission:users.manage')->group(function () {
            Route::post('users', [Admin\UserController::class, 'store']);
            Route::patch('users/{user}', [Admin\UserController::class, 'update']);
            Route::post('users/assign-pastor', [Admin\UserController::class, 'assignPastor']);
            Route::post('groups', [Admin\GroupController::class, 'save']);
            Route::put('groups/{group}', [Admin\GroupController::class, 'save']);
            Route::post('groups/{group}/assign', [Admin\GroupController::class, 'assign']);
            Route::post('groups/auto-assign', [Admin\GroupController::class, 'autoAssign']);
            Route::post('users/{user}/make-minister', [Admin\UserController::class, 'makeMinister']);
            Route::delete('groups/{group}', [Admin\GroupController::class, 'destroy']);
        });
        Route::middleware('permission:roles.manage')->group(function () {
            Route::get('roles', [Admin\UserController::class, 'roles']);
            Route::post('roles', [Admin\UserController::class, 'createRole']);
            Route::put('roles/{role}/permissions', [Admin\UserController::class, 'syncRolePermissions']);
            Route::put('users/{user}/access', [Admin\UserController::class, 'access']);
        });

        Route::middleware('permission:content.manage')->group(function () {
            Route::get('cohorts', [Admin\ContentController::class, 'cohorts']);
            Route::post('cohorts', [Admin\ContentController::class, 'saveCohort']);
            Route::put('cohorts/{cohort}', [Admin\ContentController::class, 'saveCohort']);
            Route::get('camps', [Admin\ContentController::class, 'camps']);
            Route::put('camps/{camp}', [Admin\ContentController::class, 'updateCamp']);
            Route::get('camp-dates', [\App\Http\Controllers\Api\CampController::class, 'datesFor']);
            Route::post('camps/{camp}/date', [\App\Http\Controllers\Api\CampController::class, 'setDate']);
            Route::get('sessions', [Admin\ContentController::class, 'sessions']);
            Route::post('sessions', [Admin\ContentController::class, 'saveSession']);
            Route::put('sessions/{session}', [Admin\ContentController::class, 'saveSession']);
            Route::post('sessions/{session}/recording', [Admin\ContentController::class, 'uploadRecording']);
            Route::delete('sessions/{session}', [Admin\ContentController::class, 'deleteSession']);
            Route::get('audio', [Admin\ContentController::class, 'audio']);
            Route::post('audio', [Admin\ContentController::class, 'storeAudio']);
            Route::patch('audio/{audio}', [Admin\ContentController::class, 'updateAudio']);
            Route::delete('audio/{audio}', [Admin\ContentController::class, 'deleteAudio']);
            Route::get('devotionals', [Admin\ContentController::class, 'devotionals']);
            Route::post('devotionals', [Admin\ContentController::class, 'saveDevotional']);
            Route::put('devotionals/{devotional}', [Admin\ContentController::class, 'saveDevotional']);
            Route::delete('devotionals/{devotional}', [Admin\ContentController::class, 'deleteDevotional']);
            Route::post('communities', [Admin\ContentController::class, 'saveCommunity']);
            Route::put('communities/{community}', [Admin\ContentController::class, 'saveCommunity']);
        });

        Route::middleware('permission:testimonies.moderate')->group(function () {
            Route::get('testimonies', [Admin\ContentController::class, 'testimonies']);
            Route::post('testimonies', [Admin\ContentController::class, 'storeTestimony']);
            Route::get('testimonies/{testimony}', [Admin\ContentController::class, 'showTestimony']);
            Route::patch('testimonies/{testimony}', [Admin\ContentController::class, 'reviewTestimony']);
            Route::delete('testimonies/{testimony}', [Admin\ContentController::class, 'deleteTestimony']);
        });

        Route::middleware('permission:settings.manage')->group(function () {
            Route::get('settings', [Admin\SettingsController::class, 'show']);
            Route::put('settings', [Admin\SettingsController::class, 'update']);
            Route::put('settings/features', [Admin\SettingsController::class, 'features'])->middleware('role:super_admin');
        });

        Route::prefix('site-updates')->middleware('permission:site_updates.manage')->group(function () {
            Route::get('/', [Admin\SiteUpdateController::class, 'index']);
            Route::post('/', [Admin\SiteUpdateController::class, 'init']);
            Route::post('{update}/chunk', [Admin\SiteUpdateController::class, 'chunk']);
            Route::post('{update}/complete', [Admin\SiteUpdateController::class, 'complete']);
            Route::post('{update}/apply', [Admin\SiteUpdateController::class, 'apply']);
            Route::post('{update}/rollback', [Admin\SiteUpdateController::class, 'rollback']);
        });
    });
});
