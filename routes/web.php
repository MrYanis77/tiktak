<?php

use App\Http\Controllers\Admin\AccountController;
use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\CatalogueController;
use App\Http\Controllers\Admin\ContentController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\ModerationController;
use App\Http\Controllers\Admin\SystemController;
use App\Http\Controllers\PublicController;
use Illuminate\Support\Facades\Route;

/*
 * L'application web de Tik Tak est son back-office (l'app grand public est l'application Expo de react-native/).
 */
Route::redirect('/', '/admin')->name('home');

// Pages publiques
Route::get('c/{slug}', [PublicController::class, 'share'])->name('share');
Route::middleware('throttle:sensitive')->group(function () {
    Route::get('accord-parental/{token}', [PublicController::class, 'consent'])->name('parental-consent.show');
    Route::post('accord-parental/{token}', [PublicController::class, 'answerConsent'])->name('parental-consent.answer');
});

/*
 * Back-office : session web, protection CSRF, comptes administrateurs uniquement.
 */
Route::prefix('admin')->name('admin.')->group(function () {
    Route::middleware('guest')->group(function () {
        Route::get('login', [AuthController::class, 'create'])->name('login');
        Route::post('login', [AuthController::class, 'store'])->name('login.store')->middleware('throttle:auth');
    });

    Route::middleware(['auth', 'can:admin'])->group(function () {
        Route::post('logout', [AuthController::class, 'destroy'])->name('logout');
        Route::get('/', DashboardController::class)->name('dashboard');

        // Contenus, quiz et import YouTube
        Route::controller(ContentController::class)->prefix('contenus')->name('contents.')->group(function () {
            Route::get('/', 'index')->name('index');
            Route::post('/', 'store')->name('store');
            Route::get('youtube/search', 'youtubeSearch')->name('youtube.search')->middleware('throttle:60,1');
            Route::post('youtube/import', 'youtubeImport')->name('youtube.import');
            Route::post('{content}', 'update')->name('update'); // multipart
            Route::put('{content}/quiz', 'updateQuiz')->name('quiz');
            Route::post('{content}/publish', 'publish')->name('publish');
            Route::post('{content}/reject', 'reject')->name('reject');
            Route::post('{content}/hide', 'hide')->name('hide');
            Route::delete('{content}', 'destroy')->name('destroy');
        });

        // Catégories et sources
        Route::controller(CatalogueController::class)->group(function () {
            Route::get('categories', 'themes')->name('themes.index');
            Route::post('categories', 'storeTheme')->name('themes.store');
            Route::put('categories/{theme}', 'updateTheme')->name('themes.update');
            Route::delete('categories/{theme}', 'destroyTheme')->name('themes.destroy');
            Route::get('sources', 'sources')->name('sources.index');
            Route::post('sources', 'storeSource')->name('sources.store');
            Route::put('sources/{source}', 'updateSource')->name('sources.update');
            Route::delete('sources/{source}', 'destroySource')->name('sources.destroy');
        });

        // Modération
        Route::controller(ModerationController::class)->group(function () {
            Route::get('signalements', 'reports')->name('reports.index');
            Route::put('signalements/{report}', 'updateReport')->name('reports.update');
            Route::get('commentaires', 'comments')->name('comments.index');
            Route::post('commentaires/{comment}/toggle', 'toggleComment')->name('comments.toggle');
            Route::delete('commentaires/{comment}', 'destroyComment')->name('comments.destroy');
            Route::get('messages', 'conversations')->name('conversations.index');
            Route::get('messages/{conversation}', 'conversation')->name('conversations.show');
            Route::post('messages/message/{message}/toggle', 'toggleMessage')->name('messages.toggle');
            Route::delete('messages/message/{message}', 'destroyMessage')->name('messages.destroy');
        });

        // Comptes, profils enfants, accords parentaux
        Route::controller(AccountController::class)->group(function () {
            Route::get('comptes', 'index')->name('users.index');
            Route::post('comptes', 'store')->name('users.store');
            Route::get('comptes/{user}', 'show')->name('users.show');
            Route::put('comptes/{user}', 'update')->name('users.update');
            Route::post('comptes/{user}/suspend', 'suspend')->name('users.suspend');
            Route::post('comptes/{user}/reactivate', 'reactivate')->name('users.reactivate');
            Route::post('comptes/{user}/revoke-tokens', 'revokeTokens')->name('users.revoke');
            Route::post('comptes/{user}/password-reset', 'sendPasswordReset')->name('users.password-reset');
            Route::delete('comptes/{user}', 'destroy')->name('users.destroy');

            Route::get('enfants', 'children')->name('children.index');
            Route::put('enfants/{child}', 'updateChild')->name('children.update');
            Route::delete('enfants/{child}', 'destroyChild')->name('children.destroy');

            Route::get('accords', 'consents')->name('consents.index');
            Route::post('accords/{consent}/accept', 'acceptConsent')->name('consents.accept');
            Route::post('accords/{consent}/refuse', 'refuseConsent')->name('consents.refuse');
            Route::post('accords/{consent}/resend', 'resendConsent')->name('consents.resend');
        });

        // Système
        Route::controller(SystemController::class)->group(function () {
            Route::get('parametres', 'settings')->name('settings');
            Route::put('parametres', 'updateSettings')->name('settings.update');
            Route::get('journal', 'logs')->name('logs');

            Route::middleware('can:super-admin')->group(function () {
                Route::get('administrateurs', 'admins')->name('admins.index');
                Route::post('administrateurs', 'storeAdmin')->name('admins.store');
                Route::put('administrateurs/{admin}', 'updateAdmin')->name('admins.update');
                Route::delete('administrateurs/{admin}', 'destroyAdmin')->name('admins.destroy');
            });
        });
    });
});
