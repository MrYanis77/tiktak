<?php

namespace App\Services;

use App\Enums\ConsentStatus;
use App\Enums\UserStatus;
use App\Models\ParentalConsent;
use App\Models\User;
use App\Notifications\ParentalConsentRequested;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

/** Demande, acceptation et refus de l'accord parental (mineurs de 13 et 14 ans). */
class ParentalConsentService
{
    /** Durée de validité du lien envoyé au parent. */
    public const VALID_DAYS = 7;

    /** Crée une demande d’accord et envoie l’e-mail au parent. */
    public function request(User $teen, string $parentEmail): ParentalConsent
    {
        $token = Str::random(64);

        $consent = DB::transaction(function () use ($teen, $parentEmail, $token) {
            // Une seule demande ouverte à la fois : les précédentes expirent.
            $teen->parentalConsents()->where('status', ConsentStatus::Pending)->update(['status' => ConsentStatus::Expired]);

            $consent = new ParentalConsent([
                'parent_email' => mb_strtolower($parentEmail),
                'token_hash' => hash('sha256', $token),
                'status' => ConsentStatus::Pending,
                'expires_at' => now()->addDays(self::VALID_DAYS),
            ]);
            $consent->teen()->associate($teen);
            $consent->save();

            return $consent;
        });

        Notification::route('mail', $consent->parent_email)->notify(new ParentalConsentRequested($teen, $token));

        return $consent;
    }

    /** Accord donné : le compte ado est activé. */
    public function accept(ParentalConsent $consent, ?string $ip = null): void
    {
        DB::transaction(function () use ($consent, $ip) {
            $consent->forceFill(['status' => ConsentStatus::Accepted, 'responded_at' => now(), 'responder_ip' => $ip])->save();
            $teen = $consent->teen;
            if ($teen->status === UserStatus::PendingConsent) {
                $teen->status = UserStatus::Active;
                $teen->save();
            }
        });
    }

    /** Accord refusé : le compte reste bloqué. */
    public function refuse(ParentalConsent $consent, ?string $ip = null): void
    {
        $consent->forceFill(['status' => ConsentStatus::Refused, 'responded_at' => now(), 'responder_ip' => $ip])->save();
    }
}
