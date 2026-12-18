<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Connexion au back-office (comptes administrateurs uniquement, session web + CSRF). */
class AuthController extends Controller
{
    /** Affiche le formulaire de connexion du back-office. */
    public function create(): Response
    {
        return Inertia::render('admin/login');
    }

    /** Connecte un administrateur (limité en tentatives contre la force brute). */
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:255'],
            'remember' => ['sometimes', 'boolean'],
        ]);

        $user = User::where('email', mb_strtolower($data['email']))->first();
        $valid = Hash::check($data['password'], $user?->password ?? '$2y$12$'.str_repeat('a', 53));

        if (! $user || ! $valid || ! $user->isAdmin() || ! $user->isActive()) {
            throw ValidationException::withMessages(['email' => 'Identifiants incorrects ou compte non autorisé.']);
        }

        Auth::login($user, (bool) ($data['remember'] ?? false));
        $request->session()->regenerate();
        $user->forceFill(['last_login_at' => now()])->save();
        ActivityLog::record('admin.login', $user);

        return redirect()->intended(route('admin.dashboard'));
    }

    /** Déconnecte l’administrateur et invalide sa session. */
    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('admin.login');
    }
}
