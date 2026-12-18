<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Http\Resources\MeResource;
use App\Models\AppSetting;
use App\Models\Theme;
use App\Models\User;
use App\Services\ParentalConsentService;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;

/** Écrans hors onglets 01–04, 22–25 : connexion, inscription, mot de passe. */
class AuthController extends ApiController
{
    /** Durée de vie d'un jeton de compte. */
    private const TOKEN_DAYS = 60;

    /** 01 · Connexion */
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:255'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        $user = User::where('email', mb_strtolower($data['email']))->first();

        // Même message et même coût (Hash::check) que le compte existe ou non.
        $valid = Hash::check($data['password'], $user?->password ?? '$2y$12$'.str_repeat('a', 53));
        if (! $user || ! $valid) {
            throw ValidationException::withMessages(['email' => 'E-mail ou mot de passe incorrect.']);
        }

        if ($user->isAdmin()) {
            return response()->json(['message' => 'Les comptes administrateurs se connectent au back-office web.', 'code' => 'admin_account'], 403);
        }
        if ($user->status === UserStatus::PendingConsent) {
            return response()->json(['message' => 'Ton compte attend l’accord de ton parent.', 'code' => 'consent_pending'], 403);
        }
        if ($user->status === UserStatus::Suspended) {
            return response()->json(['message' => 'Ce compte est suspendu. Contacte le support.', 'code' => 'account_suspended'], 403);
        }

        if (Hash::needsRehash($user->password)) {
            $user->password = $data['password'];
        }
        $user->last_login_at = now();
        $user->save();
        $user->touchStreak();

        return $this->ok($this->tokenPayload($user, $data['device_name'] ?? 'mobile'));
    }

    /** Messages affichés sous les champs du formulaire d'inscription. */
    private const IDENTITY_MESSAGES = [
        'email.required' => 'Indique ton adresse e-mail.',
        'email.email' => 'Cette adresse e-mail n’est pas valide.',
        'email.unique' => 'Cette adresse e-mail est déjà utilisée par un compte Tik Tak. Connecte-toi ou utilise une autre adresse.',
        'pseudo.required' => 'Choisis un pseudonyme.',
        'pseudo.min' => 'Le pseudonyme doit faire au moins 3 caractères.',
        'pseudo.max' => 'Le pseudonyme doit faire au plus 30 caractères.',
        'pseudo.regex' => 'Le pseudonyme ne peut contenir que des lettres, chiffres, points, tirets et soulignés.',
        'pseudo.unique' => 'Ce pseudonyme est déjà utilisé. Choisis-en un autre.',
    ];

    /** @return array<string, list<mixed>> */
    private function identityRules(): array
    {
        return [
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'pseudo' => ['required', 'string', 'min:3', 'max:30', 'regex:/^[A-Za-z0-9._-]+$/', 'unique:users,pseudo'],
        ];
    }

    /**
     * 02 · Vérifie dès la première étape que l'e-mail et le pseudonyme sont libres :
     * les erreurs s'affichent sous les champs, avant de continuer l'inscription.
     */
    public function checkAvailability(Request $request): JsonResponse
    {
        $request->merge(['email' => mb_strtolower(trim((string) $request->input('email')))]);
        $request->validate($this->identityRules(), self::IDENTITY_MESSAGES);

        return $this->ok(['available' => true]);
    }

    /** 02 → 04 · Inscription (e-mail, mot de passe, pseudonyme, date de naissance, thèmes). */
    public function register(Request $request, ParentalConsentService $consents): JsonResponse
    {
        if (! AppSetting::get('registrations_open')) {
            return $this->message('Les inscriptions sont fermées pour le moment.', 403);
        }

        $request->merge(['email' => mb_strtolower(trim((string) $request->input('email')))]);

        $data = $request->validate([
            ...$this->identityRules(),
            'password' => ['required', 'string', 'max:255', PasswordRule::defaults()],
            'birthdate' => ['required', 'date_format:Y-m-d', 'before:today', 'after:1900-01-01'],
            'themes' => ['required', 'array', 'min:3'],
            'themes.*' => ['string', Rule::exists('themes', 'slug')->where('is_active', true)],
            'parent_email' => ['nullable', 'string', 'email', 'max:255', 'different:email'],
            'device_name' => ['nullable', 'string', 'max:100'],
            // RGPD : consentement explicite (case non pré-cochée dans l'application).
            'accept_terms' => ['accepted'],
        ], [
            ...self::IDENTITY_MESSAGES,
            'password.required' => 'Choisis un mot de passe.',
            'birthdate.required' => 'Indique ta date de naissance.',
            'birthdate.before' => 'La date de naissance doit être passée.',
            'themes.required' => 'Choisis au moins 3 thèmes.',
            'themes.min' => 'Choisis au moins 3 thèmes.',
            'parent_email.different' => 'L’e-mail du parent doit être différent du tien.',
            'accept_terms.accepted' => 'Tu dois accepter les conditions d’utilisation et la politique de confidentialité.',
        ]);

        $age = Carbon::parse($data['birthdate'])->age;

        // Écran 24 : pas de compte avant 13 ans.
        if ($age < 13) {
            return response()->json([
                'message' => 'Il faut avoir 13 ans pour créer un compte Tik Tak. Un majeur peut te créer un profil enfant.',
                'code' => 'under_13',
            ], 422);
        }

        $needsConsent = $age <= 14;
        if ($needsConsent && empty($data['parent_email'])) {
            throw ValidationException::withMessages(['parent_email' => 'L’e-mail d’un parent est nécessaire entre 13 et 14 ans.']);
        }

        $user = DB::transaction(function () use ($data, $age, $needsConsent) {
            $user = new User([
                'email' => $data['email'],
                'password' => $data['password'],
                'pseudo' => $data['pseudo'],
                'birthdate' => $data['birthdate'],
                'daily_limit_min' => (int) AppSetting::get('default_daily_limit_min'),
            ]);
            // Quota de vidéos par défaut fixé par l'équipe (Paramètres du back-office).
            $user->role = $age >= 18 ? UserRole::Adult : UserRole::Teen;
            $user->setVideoQuota((int) AppSetting::get('digest_size'));
            $user->role = $age >= 18 ? UserRole::Adult : UserRole::Teen;
            $user->status = $needsConsent ? UserStatus::PendingConsent : UserStatus::Active;
            $user->terms_accepted_at = now();
            $user->save();
            $user->themes()->sync(Theme::whereIn('slug', $data['themes'])->pluck('id'));

            return $user;
        });

        // Écran 25 : 13–14 ans → compte inactif tant que le parent n'a pas accepté.
        if ($needsConsent) {
            $consents->request($user, $data['parent_email']);

            return response()->json([
                'data' => ['status' => 'pending_consent', 'pseudo' => $user->pseudo],
                'message' => 'Ton parent a reçu un lien pour accepter ou refuser.',
            ], 201);
        }

        $user->touchStreak();

        return $this->ok($this->tokenPayload($user, $data['device_name'] ?? 'mobile'), 201);
    }

    /** 22 · Mot de passe oublié (réponse identique que le compte existe ou non). */
    public function forgotPassword(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'string', 'email', 'max:255']]);

        Password::sendResetLink(['email' => mb_strtolower($data['email'])]);

        return $this->message('Si un compte correspond à cet e-mail, tu recevras un lien.');
    }

    /** 23 · Nouveau mot de passe */
    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string', 'confirmed', 'max:255', PasswordRule::defaults()],
        ]);

        $status = Password::reset(
            ['email' => mb_strtolower($data['email']), 'token' => $data['token'], 'password' => $data['password']],
            function (User $user, string $password) {
                $user->password = $password;
                $user->setRememberToken(Str::random(60));
                $user->save();
                $user->tokens()->delete(); // déconnecte tous les appareils
                event(new PasswordReset($user));
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['token' => 'Ce lien a expiré ou n’est plus valide. Demande un nouveau lien.']);
        }

        return $this->message('Mot de passe enregistré. Tu peux te connecter.');
    }

    /** Déconnexion de l'appareil courant. */
    public function logout(Request $request): JsonResponse
    {
        $this->user($request)->currentAccessToken()?->delete();

        return $this->message('Déconnecté.');
    }

    /** Déconnexion de tous les appareils. */
    public function logoutAll(Request $request): JsonResponse
    {
        $this->user($request)->tokens()->delete();

        return $this->message('Tous les appareils ont été déconnectés.');
    }

    /** @return array<string, mixed> */
    private function tokenPayload(User $user, string $device): array
    {
        $token = $user->createToken(Str::limit($device, 100, ''), ['account'], now()->addDays(self::TOKEN_DAYS));

        return [
            'token' => $token->plainTextToken,
            'expires_at' => $token->accessToken->expires_at?->toIso8601String(),
            'user' => new MeResource($user->load('themes')),
        ];
    }
}
