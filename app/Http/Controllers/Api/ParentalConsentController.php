<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserStatus;
use App\Models\ParentalConsent;
use App\Models\User;
use App\Services\ParentalConsentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/** Écrans hors onglets 25 (demande, 13–14 ans) et 43 (réponse du parent). */
class ParentalConsentController extends ApiController
{
    /** Injection des services utilisés par ce contrôleur. */
    public function __construct(private readonly ParentalConsentService $consents) {}

    /** 25 · Renvoyer la demande (le mineur s'identifie avec son e-mail et son mot de passe). */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'parent_email' => ['required', 'string', 'email', 'max:255', 'different:email'],
        ]);

        $teen = User::where('email', mb_strtolower($data['email']))->first();
        if (! $teen || ! Hash::check($data['password'], $teen->password)) {
            throw ValidationException::withMessages(['email' => 'E-mail ou mot de passe incorrect.']);
        }
        if ($teen->status !== UserStatus::PendingConsent) {
            return $this->message('Ce compte n’attend pas d’accord parental.', 409);
        }

        $this->consents->request($teen, $data['parent_email']);

        return $this->message('Demande envoyée. Ton parent reçoit un lien pour accepter ou refuser.', 201);
    }

    /** 43 · Le parent ouvre le lien reçu par e-mail. */
    public function show(string $token): JsonResponse
    {
        $consent = $this->find($token);

        return $this->ok([
            'teen' => ['pseudo' => $consent->teen->pseudo, 'age' => $consent->teen->age()],
            'status' => $consent->isOpen() ? 'pending' : $consent->status->value,
            'expires_at' => $consent->expires_at->toIso8601String(),
        ]);
    }

    /** 43 · Donner mon accord (le parent certifie être le représentant légal). */
    public function accept(Request $request, string $token): JsonResponse
    {
        $request->validate(['legal_guardian' => ['accepted']], ['legal_guardian.accepted' => 'Tu dois être son représentant légal.']);
        $consent = $this->findOpen($token);
        $this->consents->accept($consent, $request->ip());

        return $this->message('Merci, le compte est activé.');
    }

    /** 43 · Refuser la demande */
    public function refuse(Request $request, string $token): JsonResponse
    {
        $this->consents->refuse($this->findOpen($token), $request->ip());

        return $this->message('Demande refusée. Le compte reste inactif.');
    }

    /** Retrouve une demande d’accord à partir du jeton reçu par e-mail. */
    private function find(string $token): ParentalConsent
    {
        $consent = ParentalConsent::findByToken($token);
        abort_if($consent === null, 404, 'Lien invalide.');

        return $consent->load('teen');
    }

    /** Comme find(), mais refuse un lien expiré ou déjà utilisé. */
    private function findOpen(string $token): ParentalConsent
    {
        $consent = $this->find($token);
        abort_unless($consent->isOpen(), 410, 'Ce lien a expiré ou a déjà été utilisé.');

        return $consent;
    }
}
