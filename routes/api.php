<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogueController;
use App\Http\Controllers\Api\ChildProfileController;
use App\Http\Controllers\Api\ContentController;
use App\Http\Controllers\Api\CreatorController;
use App\Http\Controllers\Api\FeedController;
use App\Http\Controllers\Api\LeaderboardController;
use App\Http\Controllers\Api\MessageController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\ParentalConsentController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\ThemeController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API de l'application mobile Tik Tak (react-native/)
|--------------------------------------------------------------------------
| Préfixe /api, noms « api.* », réponses JSON. Les numéros renvoient aux écrans de la maquette.
|
| Authentification : jeton Sanctum « Authorization: Bearer … ».
|  - api.access:account → compte majeur ou mineur ;
|  - api.access:child   → session de profil enfant (ouverte par un majeur) ;
|  - api.access:any     → l'un ou l'autre (lecture des contenus, quiz, signalement).
*/

Route::name('api.')->middleware('throttle:api')->group(function () {
    /*
     * Accès public (écrans hors onglets).
     */
    Route::prefix('auth')->name('auth.')->controller(AuthController::class)->middleware('throttle:auth')->group(function () {
        Route::post('login', 'login')->name('login');                      // 01
        Route::post('register', 'register')->name('register');             // 02 → 04, 24, 25
        Route::post('check', 'checkAvailability')->name('check');          // 02 : e-mail / pseudonyme libres ?
        Route::post('forgot-password', 'forgotPassword')->name('forgot');  // 22
        Route::post('reset-password', 'resetPassword')->name('reset');     // 23
    });

    Route::get('themes', [ThemeController::class, 'index'])->name('themes.index'); // 04

    Route::prefix('parental-consents')->name('parental-consents.')->controller(ParentalConsentController::class)->middleware('throttle:sensitive')->group(function () {
        Route::post('/', 'store')->name('store');                    // 25
        Route::get('{token}', 'show')->name('show');                 // 43
        Route::post('{token}/accept', 'accept')->name('accept');     // 43
        Route::post('{token}/refuse', 'refuse')->name('refuse');     // 43
    });

    /*
     * Compte ou profil enfant : lecture des contenus.
     */
    Route::middleware(['auth:sanctum', 'api.access:any'])->group(function () {
        Route::prefix('contents/{content}')->name('contents.')->controller(ContentController::class)->group(function () {
            Route::get('/', 'show')->name('show');                                     // 07
            Route::post('progress', 'progress')->name('progress');                     // historique, temps d'écran
            Route::get('quiz', 'quiz')->name('quiz');                                  // 10
            Route::post('quiz/answers', 'answerQuiz')->name('quiz.answer');            // 10
            Route::post('reports', 'report')->name('report')->middleware('throttle:sensitive');                  // 36 → 40
            Route::post('playback-errors', 'playbackError')->name('playback-error')->middleware('throttle:sensitive'); // 39
        });

        // Onglet Explorer : un enfant n'y voit que les contenus que son parent autorise.
        Route::get('catalogue', [CatalogueController::class, 'index'])->name('catalogue.index');        // 08
        Route::get('sources/{source}', [CatalogueController::class, 'source'])->name('sources.show');   // 09
    });

    /*
     * Session de profil enfant (32, 33).
     */
    Route::middleware(['auth:sanctum', 'api.access:child'])->prefix('child-session')->name('child-session.')->group(function () {
        Route::get('/', [ChildProfileController::class, 'currentSession'])->name('show');
        Route::get('feed', [FeedController::class, 'child'])->name('feed');                                         // 32
        Route::post('exit', [ChildProfileController::class, 'endSession'])->name('exit')->middleware('throttle:sensitive'); // 33
    });

    /*
     * Compte majeur ou mineur.
     */
    Route::middleware(['auth:sanctum', 'api.access:account'])->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
        Route::post('auth/logout-all', [AuthController::class, 'logoutAll'])->name('auth.logout-all');

        // Onglet Flux
        Route::get('feed', [FeedController::class, 'index'])->name('feed.index');               // 05
        Route::get('feed/summary', [FeedController::class, 'summary'])->name('feed.summary');   // 06

        Route::prefix('contents/{content}')->name('contents.')->controller(ContentController::class)->group(function () {
            Route::post('like', 'like')->name('like');                    // 05, 07
            Route::delete('like', 'unlike')->name('unlike');
            Route::post('save', 'save')->name('save');                    // 05, 07
            Route::delete('save', 'unsave')->name('unsave');              // 12
            Route::post('share-link', 'shareLink')->name('share');        // 27
            Route::get('comments', 'comments')->name('comments.index');
            Route::post('comments', 'storeComment')->name('comments.store')->middleware('throttle:messages');
        });
        Route::delete('comments/{comment}', [ContentController::class, 'destroyComment'])->name('comments.destroy');
        Route::post('comments/{comment}/reports', [ContentController::class, 'reportComment'])->name('comments.report')->middleware('throttle:sensitive');

        // Onglet Créer (majeurs et mineurs) : vidéos + quiz
        Route::post('youtube/lookup', [CreatorController::class, 'youtubeLookup'])->name('youtube.lookup')->middleware('throttle:sensitive');
        Route::post('contents', [CreatorController::class, 'store'])->name('contents.store')->middleware('throttle:uploads');
        Route::prefix('me/contents')->name('me.contents.')->controller(CreatorController::class)->group(function () {
            Route::get('/', 'index')->name('index');
            Route::get('{content}', 'show')->name('show');
            Route::post('{content}', 'update')->name('update')->middleware('throttle:uploads'); // POST : multipart
            Route::put('{content}/quiz', 'updateQuiz')->name('quiz.update');
            Route::delete('{content}', 'destroy')->name('destroy');
        });

        // Profils de créateurs
        Route::get('users/{user}', [CatalogueController::class, 'creator'])->name('users.show')->whereNumber('user');
        Route::post('users/{user}/follow', [CatalogueController::class, 'follow'])->name('users.follow')->whereNumber('user');
        Route::delete('users/{user}/follow', [CatalogueController::class, 'unfollow'])->name('users.unfollow')->whereNumber('user');
        Route::post('users/{user}/reports', [CatalogueController::class, 'report'])->name('users.report')->whereNumber('user')->middleware('throttle:sensitive');

        // Onglet Messages
        Route::prefix('conversations')->name('conversations.')->controller(MessageController::class)->group(function () {
            Route::get('/', 'index')->name('index');
            Route::post('/', 'store')->name('store')->middleware('throttle:messages');
            Route::get('{conversation}/messages', 'messages')->name('messages');
            Route::post('{conversation}/messages', 'send')->name('send')->middleware('throttle:messages');
        });
        Route::delete('messages/{message}', [MessageController::class, 'destroy'])->name('messages.destroy');
        Route::post('messages/{message}/reports', [MessageController::class, 'report'])->name('messages.report')->middleware('throttle:sensitive');

        // Onglet Profil
        Route::prefix('me')->name('me.')->controller(ProfileController::class)->group(function () {
            Route::get('/', 'show')->name('show');                        // 11
            Route::post('/', 'update')->name('update');                   // multipart (photo)
            Route::put('password', 'updatePassword')->name('password')->middleware('throttle:sensitive');
            Route::get('history', 'history')->name('history');            // 11
            Route::get('saved', 'saved')->name('saved');                  // 12
            Route::get('liked', 'liked')->name('liked');
            Route::get('reports', 'reports')->name('reports');            // mes signalements et leur statut
            Route::get('settings', 'settings')->name('settings');         // 13
            Route::patch('settings', 'updateSettings')->name('settings.update');
            Route::put('themes', 'updateThemes')->name('themes.update');  // 04, 13
            Route::get('screen-time', 'screenTime')->name('screen-time'); // 06, 16
            Route::get('export', 'export')->name('export')->middleware('throttle:sensitive');      // 37 → 41
            Route::delete('/', 'destroy')->name('destroy')->middleware('throttle:sensitive');      // 38 → 45
        });
        Route::get('me/following', [CatalogueController::class, 'following'])->name('me.following');
        Route::get('me/blocks', [CatalogueController::class, 'blocks'])->name('me.blocks');
        Route::post('team/follow', [CatalogueController::class, 'followTeam'])->name('team.follow');      // s'abonner à « Admin »
        Route::delete('team/follow', [CatalogueController::class, 'unfollowTeam'])->name('team.unfollow');
        Route::post('users/{user}/block', [CatalogueController::class, 'block'])->name('users.block')->whereNumber('user');
        Route::delete('users/{user}/block', [CatalogueController::class, 'unblock'])->name('users.unblock')->whereNumber('user');

        // Notifications de l'espace personnel
        Route::prefix('me/notifications')->name('me.notifications.')->controller(NotificationController::class)->group(function () {
            Route::get('/', 'index')->name('index');
            Route::get('unread-count', 'unreadCount')->name('unread-count');
            Route::post('read-all', 'readAll')->name('read-all');
            Route::post('{id}/read', 'read')->name('read')->whereUuid('id');
            Route::delete('{id}/read', 'unread')->name('unread')->whereUuid('id');
        });

        Route::prefix('leaderboard')->name('leaderboard.')->controller(LeaderboardController::class)->group(function () {
            Route::get('/', 'index')->name('index');             // 26
            Route::post('membership', 'join')->name('join');     // 44
            Route::delete('membership', 'leave')->name('leave'); // 26 → 44
        });

        // Profils enfants (majeurs uniquement)
        Route::prefix('children')->name('children.')->controller(ChildProfileController::class)->group(function () {
            Route::get('/', 'index')->name('index');                                   // 15
            Route::post('/', 'store')->name('store');                                  // 28 + 29
            Route::get('{child}', 'show')->name('show');                               // 30, 31
            Route::patch('{child}', 'update')->name('update');                         // 30
            Route::delete('{child}', 'destroy')->name('destroy');
            Route::put('{child}/exit-code', 'setExitCode')->name('exit-code.update')->middleware('throttle:sensitive');        // 29
            Route::post('{child}/exit-code/verify', 'verifyExitCode')->name('exit-code.verify')->middleware('throttle:sensitive'); // 33
            Route::post('{child}/session', 'startSession')->name('session.store');    // 31 → 32
            Route::get('{child}/report', 'report')->name('report');                    // 34
            Route::get('{child}/history', 'history')->name('history');                 // 35
            Route::post('{child}/blocked-contents', 'blockContent')->name('blocked-contents.store');                // 35, 40
            Route::delete('{child}/blocked-contents/{content}', 'unblockContent')->name('blocked-contents.destroy');
        });
    });
});
