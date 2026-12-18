<?php

namespace App\Http\Middleware;

use App\Models\Content;
use App\Models\ParentalConsent;
use App\Models\Report;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Middleware;

/** Données partagées avec toutes les pages React du back-office (Inertia). */
class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    /** Version des fichiers compilés, pour forcer le rechargement après un build. */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Données partagées par toutes les pages du back-office.
     * Seuls quelques champs du compte connecté sont exposés (jamais le hash du mot de passe).
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        /** @var User|null $user */
        $user = $request->user();
        $isAdmin = $user?->isAdmin() ?? false;

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'pseudo' => $user->pseudo,
                    'name' => $user->name,
                    'email' => $user->email,
                    'is_super_admin' => $user->is_super_admin,
                ] : null,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'badges' => fn () => $isAdmin ? [
                'contents' => Content::where('status', 'pending')->count(),
                'reports' => Report::where('status', 'new')->count(),
                'consents' => ParentalConsent::where('status', 'pending')->where('expires_at', '>', now())->count(),
            ] : null,
        ];
    }
}
