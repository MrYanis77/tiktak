<?php

namespace App\Http\Controllers\Api;

use App\Http\Resources\ThemeResource;
use App\Models\Theme;
use Illuminate\Http\JsonResponse;

/** Les thèmes actifs (écrans 04, 08, 13). Public : utilisé pendant l'inscription. */
class ThemeController extends ApiController
{
    /** Liste des thèmes actifs, dans l’ordre défini par l’admin. */
    public function index(): JsonResponse
    {
        return $this->ok(ThemeResource::collection(Theme::active()->get()));
    }
}
