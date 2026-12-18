<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** Base des contrôleurs du back-office (session web, rôle admin vérifié par la route). */
abstract class AdminController extends Controller
{
    /** Administrateur connecté. */
    protected function admin(Request $request): User
    {
        /** @var User */
        return $request->user();
    }

    /** @param  array<string, mixed>  $properties */
    protected function log(string $action, ?Model $subject = null, array $properties = []): void
    {
        ActivityLog::record($action, $subject, $properties);
    }

    /** Redirige vers la page précédente avec un message de succès (toast). */
    protected function done(string $message): RedirectResponse
    {
        return back()->with('success', $message);
    }

    /**
     * Pagination compacte pour les pages Inertia.
     *
     * @return array{data: array<int, mixed>, meta: array{page: int, last_page: int, total: int, per_page: int}}
     */
    protected function paginated(LengthAwarePaginator $paginator, callable $map): array
    {
        return [
            'data' => collect($paginator->items())->map($map)->values()->all(),
            'meta' => [
                'page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
                'per_page' => $paginator->perPage(),
            ],
        ];
    }

    /** Prépare un motif de recherche LIKE en échappant % et _ (null si vide). */
    protected function like(?string $q): ?string
    {
        $q = trim((string) $q);

        return $q === '' ? null : '%'.addcslashes($q, '%_\\').'%';
    }
}
