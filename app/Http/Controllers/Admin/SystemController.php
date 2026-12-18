<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Models\ActivityLog;
use App\Models\AppSetting;
use App\Models\User;
use App\Services\YouTube;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Inertia\Inertia;
use Inertia\Response;

/** 42 · Administrateurs (super-admin), paramètres de l'application et journal d'activité. */
class SystemController extends AdminController
{
    /* ---------- Administrateurs ---------- */

    /** Liste des administrateurs (réservé au super-administrateur). */
    public function admins(): Response
    {
        return Inertia::render('admin/administrateurs', [
            'admins' => User::where('role', 'admin')->orderByDesc('is_super_admin')->orderBy('pseudo')->get()->map(fn (User $u) => [
                'id' => $u->id, 'pseudo' => $u->pseudo, 'name' => $u->name, 'email' => $u->email,
                'is_super_admin' => $u->is_super_admin, 'status' => $u->status->value,
                'last_login_at' => $u->last_login_at?->format('d/m/Y H:i'),
            ]),
        ]);
    }

    /** Crée un compte administrateur. */
    public function storeAdmin(Request $request): RedirectResponse
    {
        $data = $this->adminData($request);
        $admin = new User(['pseudo' => $data['pseudo'], 'name' => $data['name'] ?? null, 'email' => $data['email'], 'password' => $data['password']]);
        $admin->role = UserRole::Admin;
        $admin->is_super_admin = $data['is_super_admin'] ?? false;
        $admin->email_verified_at = now();
        $admin->save();
        $this->log('admin.create', $admin);

        return $this->done('Administrateur ajouté.');
    }

    /** Modifie un administrateur. */
    public function updateAdmin(Request $request, User $admin): RedirectResponse
    {
        abort_unless($admin->isAdmin(), 404);
        $data = $this->adminData($request, $admin);
        $self = $admin->id === $this->admin($request)->id;

        $admin->fill(collect($data)->only(['pseudo', 'name', 'email'])->all());
        if (! empty($data['password'])) {
            $admin->password = $data['password'];
        }
        if (! $self) { // on ne peut pas se retirer ses propres droits ni se suspendre
            $admin->is_super_admin = $data['is_super_admin'] ?? false;
            if (isset($data['status'])) {
                $admin->status = $data['status'];
            }
        }
        $admin->save();
        $this->log('admin.update', $admin);

        return $this->done('Administrateur enregistré.');
    }

    /** Supprime un administrateur (jamais soi-même ni le dernier super-admin). */
    public function destroyAdmin(Request $request, User $admin): RedirectResponse
    {
        abort_unless($admin->isAdmin(), 404);
        if ($admin->id === $this->admin($request)->id) {
            return back()->with('error', 'Tu ne peux pas supprimer ton propre compte.');
        }
        if ($admin->is_super_admin && User::where('role', 'admin')->where('is_super_admin', true)->count() <= 1) {
            return back()->with('error', 'Il doit rester au moins un super-administrateur.');
        }
        $this->log('admin.delete', null, ['pseudo' => $admin->pseudo, 'email' => $admin->email]);
        $admin->delete();

        return $this->done('Administrateur supprimé.');
    }

    /* ---------- Paramètres ---------- */

    /** Paramètres globaux de l’application. */
    public function settings(YouTube $youtube): Response
    {
        return Inertia::render('admin/parametres', [
            'settings' => collect(AppSetting::DEFAULTS)->map(fn ($def, $key) => [
                'key' => $key, 'label' => $def['label'], 'type' => $def['type'], 'value' => AppSetting::get($key),
            ])->values(),
            'environment' => [
                'youtube_configured' => $youtube->isConfigured(),
                'mail_mailer' => config('mail.default'),
                'app_env' => app()->environment(),
                'debug' => (bool) config('app.debug'),
                'database' => config('database.default'),
            ],
        ]);
    }

    /** Enregistre les paramètres globaux. */
    public function updateSettings(Request $request): RedirectResponse
    {
        $rules = [];
        $messages = [];
        foreach (AppSetting::DEFAULTS as $key => $def) {
            $rules[$key] = match ($def['type']) {
                'int' => ['required', 'integer', 'min:0', 'max:100000'],
                'bool' => ['required', 'boolean'],
                default => ['nullable', 'string', 'max:255'],
            };
            $messages["{$key}.required"] = "« {$def['label']} » ne peut pas être vide.";
            $messages["{$key}.integer"] = "« {$def['label']} » doit être un nombre entier.";
            $messages["{$key}.min"] = "« {$def['label']} » doit valoir au moins :min.";
            $messages["{$key}.max"] = "« {$def['label']} » ne peut pas dépasser :max.";
        }
        // Quota de vidéos par défaut : entre 1 et le maximum autorisé pour un compte majeur.
        $rules['digest_size'] = ['required', 'integer', 'min:1', 'max:60'];
        $rules['default_daily_limit_min'] = ['required', 'integer', 'min:5', 'max:600'];
        $rules['max_upload_mb'] = ['required', 'integer', 'min:1', 'max:2048'];
        $rules['support_email'] = ['nullable', 'email', 'max:255'];
        $messages['support_email.email'] = 'L’e-mail du support n’est pas valide.';
        $data = $request->validate($rules, $messages);

        foreach ($data as $key => $value) {
            AppSetting::put($key, match (AppSetting::DEFAULTS[$key]['type']) {
                'int' => (int) $value,
                'bool' => (bool) $value,
                default => $value,
            });
        }
        $this->log('settings.update', null, $data);

        return $this->done('Paramètres enregistrés. Ils s’appliquent immédiatement (le quota par défaut vaut pour les nouveaux comptes ; le quota d’un compte existant se règle sur sa fiche).');
    }

    /* ---------- Journal ---------- */

    /** Journal d’activité : qui a fait quoi, et quand. */
    public function logs(Request $request): Response
    {
        $filters = $request->validate(['action' => ['nullable', 'string', 'max:60'], 'user' => ['nullable', 'integer']]);
        $page = ActivityLog::with('user:id,pseudo')
            ->when($filters['action'] ?? null, fn ($q, $a) => $q->where('action', 'like', addcslashes($a, '%_\\').'%'))
            ->when($filters['user'] ?? null, fn ($q, $u) => $q->where('user_id', $u))
            ->latest('id')->paginate(50)->withQueryString();

        return Inertia::render('admin/journal', [
            'logs' => $this->paginated($page, fn (ActivityLog $l) => [
                'id' => $l->id, 'action' => $l->action, 'user' => $l->user?->pseudo,
                'subject' => $l->subject_type ? "{$l->subject_type} #{$l->subject_id}" : null,
                'properties' => $l->properties, 'ip' => $l->ip_address,
                'created_at' => $l->created_at?->format('d/m/Y H:i:s'),
            ]),
            'filters' => $filters,
        ]);
    }

    /** @return array<string, mixed> */
    private function adminData(Request $request, ?User $admin = null): array
    {
        $request->merge(['email' => mb_strtolower((string) $request->input('email'))]);

        return $request->validate([
            'pseudo' => ['required', 'string', 'min:3', 'max:30', 'regex:/^[A-Za-z0-9._-]+$/', Rule::unique('users', 'pseudo')->ignore($admin?->id)],
            'name' => ['nullable', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($admin?->id)],
            'password' => [$admin ? 'nullable' : 'required', 'string', 'max:255', PasswordRule::min(10)->letters()->numbers()],
            'is_super_admin' => ['boolean'],
            'status' => ['nullable', Rule::in(['active', 'suspended'])],
        ]);
    }
}
