<?php

namespace App\Providers;

use App\Models\ChildProfile;
use App\Models\Comment;
use App\Models\Content;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\ParentalConsent;
use App\Models\Quiz;
use App\Models\Report;
use App\Models\Source;
use App\Models\Theme;
use App\Models\User;
use App\Services\YouTube;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

/** Configuration globale chargée au démarrage de Laravel. */
class AppServiceProvider extends ServiceProvider
{
    /** Enregistrement des services dans le conteneur. */
    public function register(): void
    {
        $this->app->singleton(YouTube::class, fn () => new YouTube(config('services.youtube.key')));
    }

    /** Réglages appliqués au démarrage : limites de requêtes, morph map, etc. */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureRateLimiting();

        // Noms courts stockés dans les colonnes polymorphes (signalements, journal).
        Relation::enforceMorphMap([
            'content' => Content::class,
            'comment' => Comment::class,
            'message' => Message::class,
            'user' => User::class,
            'child_profile' => ChildProfile::class,
            'report' => Report::class,
            'theme' => Theme::class,
            'source' => Source::class,
            'quiz' => Quiz::class,
            'conversation' => Conversation::class,
            'parental_consent' => ParentalConsent::class,
        ]);

        Gate::define('admin', fn (User $user) => $user->isAdmin() && $user->isActive());
        Gate::define('super-admin', fn (User $user) => $user->isAdmin() && $user->is_super_admin && $user->isActive());
    }

    /** Valeurs par défaut : dates immuables, règles de mot de passe (CNIL), etc. */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            // Recommandation CNIL (délibération 2022-100) appliquée aussi en développement :
            // 12 caractères, majuscules, minuscules, chiffres et caractères spéciaux.
            : Password::min(12)->mixedCase()->letters()->numbers()->symbols(),
        );
    }

    /** Limites anti-abus (force brute, spam). */
    protected function configureRateLimiting(): void
    {
        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(120)->by($request->user()?->id ?: $request->ip()));

        RateLimiter::for('auth', fn (Request $request) => [
            Limit::perMinute(5)->by(mb_strtolower((string) $request->input('email')).'|'.$request->ip()),
            Limit::perMinute(20)->by($request->ip()),
        ]);

        RateLimiter::for('sensitive', fn (Request $request) => Limit::perMinute(10)->by($request->user()?->id ?: $request->ip()));

        RateLimiter::for('uploads', fn (Request $request) => Limit::perHour(20)->by($request->user()?->id ?: $request->ip()));

        RateLimiter::for('messages', fn (Request $request) => Limit::perMinute(30)->by($request->user()?->id ?: $request->ip()));
    }
}
