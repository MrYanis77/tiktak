<?php

use App\Http\Middleware\ApiAccess;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
        $middleware->append(SecurityHeaders::class);

        // Le relais de développement (Metro, react-native/metro.config.js) transmet le back-office
        // depuis la même adresse que l'app, y compris via le tunnel Expo en https : on fait confiance
        // à ses en-têtes X-Forwarded-* pour générer les bonnes URL (redirections, fichiers compilés).
        $middleware->trustProxies(at: ['127.0.0.1', '::1']);

        $middleware->alias([
            'api.access' => ApiAccess::class,
        ]);

        // Back-office : les invités sont renvoyés vers la connexion administrateur.
        $middleware->redirectGuestsTo(fn (Request $request) => $request->is('api/*') ? null : route('admin.login'));
        $middleware->redirectUsersTo(fn () => route('admin.dashboard'));
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
