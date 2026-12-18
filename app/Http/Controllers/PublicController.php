<?php

namespace App\Http\Controllers;

use App\Models\Content;
use App\Models\ParentalConsent;
use App\Services\ParentalConsentService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

/** Pages web publiques : lien de partage d'un contenu et réponse du parent (écran 43). */
class PublicController extends Controller
{
    /** Lien de partage : aperçu et ouverture dans l'application. */
    public function share(string $slug): View
    {
        $content = Content::published()->where('slug', $slug)->with('theme')->firstOrFail();

        return view('public.share', [
            'content' => $content,
            'appUrl' => rtrim((string) config('app.mobile_url'), '/')."/flux/contenu?id={$content->slug}",
        ]);
    }

    /** Page publique (sans connexion) où le parent lit la demande d’accord. */
    public function consent(string $token): View
    {
        $consent = ParentalConsent::findByToken($token)?->load('teen');
        abort_if($consent === null, 404);

        return view('public.consent', ['consent' => $consent, 'token' => $token]);
    }

    /** Enregistre la réponse du parent : accord ou refus. */
    public function answerConsent(Request $request, string $token, ParentalConsentService $service): RedirectResponse
    {
        $data = $request->validate([
            'decision' => ['required', 'in:accept,refuse'],
            'legal_guardian' => ['required_if:decision,accept', 'accepted_if:decision,accept'],
        ], ['legal_guardian.accepted_if' => 'Vous devez être son représentant légal pour donner votre accord.']);

        $consent = ParentalConsent::findByToken($token);
        abort_if($consent === null, 404);
        abort_unless($consent->isOpen(), 410, 'Ce lien a expiré ou a déjà été utilisé.');

        $data['decision'] === 'accept' ? $service->accept($consent, $request->ip()) : $service->refuse($consent, $request->ip());

        return redirect()->route('parental-consent.show', $token);
    }
}
