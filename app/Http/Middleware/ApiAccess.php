<?php

namespace App\Http\Middleware;

use App\Models\ChildProfile;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

/**
 * Contrôle d'accès de l'API mobile, après auth:sanctum.
 *
 * Deux sortes de jetons :
 *  - « account »  : compte majeur ou mineur (toutes les fonctionnalités) ;
 *  - « child:{id} » : session d'un profil enfant ouverte par le majeur (flux restreint,
 *    pas de création, pas de messagerie, pas de réglages). Sortie protégée par le code.
 *
 * Usage : ->middleware('api.access:account'), 'api.access:child' ou 'api.access:any'.
 */
class ApiAccess
{
    /** Autorise la route selon le type de session : compte, enfant ou les deux. */
    public function handle(Request $request, Closure $next, string $mode = 'account'): Response
    {
        /** @var User|null $user */
        $user = $request->user();
        $token = $user?->currentAccessToken();

        if (! $user || ! $token instanceof PersonalAccessToken) {
            return response()->json(['message' => 'Authentification requise.'], 401);
        }

        if (! $user->isActive()) {
            $token->delete();

            return response()->json([
                'message' => $user->status->value === 'suspended'
                    ? 'Ce compte est suspendu. Contacte le support.'
                    : 'Ce compte n’est pas encore activé.',
                'code' => 'account_'.$user->status->value,
            ], 403);
        }

        $child = $this->resolveChild($user, $token);

        $allowed = match ($mode) {
            'account' => $child === null && $token->can('account'),
            'child' => $child !== null,
            'any' => $child !== null || $token->can('account'),
            default => false,
        };

        if (! $allowed) {
            return response()->json([
                'message' => $child ? 'Action indisponible dans un profil enfant.' : 'Réservé aux profils enfants.',
                'code' => $child ? 'child_session' : 'account_session',
            ], 403);
        }

        if ($child) {
            $request->attributes->set('child', $child);
        }

        return $next($request);
    }

    /** Retrouve le profil enfant encodé dans le jeton (« child:{id} »). */
    private function resolveChild(User $user, PersonalAccessToken $token): ?ChildProfile
    {
        foreach ($token->abilities ?? [] as $ability) {
            if (preg_match('/^child:(\d+)$/', (string) $ability, $m)) {
                return ChildProfile::where('parent_id', $user->id)->find((int) $m[1]);
            }
        }

        return null;
    }
}
