<?php

namespace App\Http\Controllers\Admin;

use App\Models\Source;
use App\Models\Theme;
use App\Services\YouTube;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/** 19 · Catégories (thèmes) et sources partenaires. */
class CatalogueController extends AdminController
{
    /* ---------- Thèmes ---------- */

    /** Liste des thèmes (catégories) avec leur nombre de contenus. */
    public function themes(): Response
    {
        return Inertia::render('admin/categories', [
            'themes' => Theme::withCount('contents')->orderBy('position')->get()->map(fn (Theme $t) => [
                'id' => $t->id, 'slug' => $t->slug, 'label' => $t->label, 'color' => $t->color, 'icon' => $t->icon,
                'description' => $t->description, 'is_active' => $t->is_active, 'position' => $t->position,
                'contents' => $t->contents_count, 'followers' => $t->users()->count(),
            ]),
        ]);
    }

    /** Crée un thème. */
    public function storeTheme(Request $request): RedirectResponse
    {
        $theme = Theme::create($this->themeData($request));
        $this->log('theme.create', $theme);

        return $this->done('Catégorie créée.');
    }

    /** Modifie un thème (libellé, couleur, icône, position, activation). */
    public function updateTheme(Request $request, Theme $theme): RedirectResponse
    {
        $theme->update($this->themeData($request, $theme));
        $this->log('theme.update', $theme);

        return $this->done('Catégorie enregistrée.');
    }

    /** Supprime un thème. */
    public function destroyTheme(Theme $theme): RedirectResponse
    {
        if ($theme->contents()->exists()) {
            return back()->with('error', 'Cette catégorie contient des contenus : masque-la ou déplace ses contenus avant de la supprimer.');
        }
        $this->log('theme.delete', null, ['label' => $theme->label]);
        $theme->delete();

        return $this->done('Catégorie supprimée.');
    }

    /* ---------- Sources ---------- */

    /** Liste des sources (chaînes YouTube, médias) du catalogue. */
    public function sources(Request $request): Response
    {
        $like = $this->like($request->string('q')->toString());
        $page = Source::withCount('contents')
            ->when($like, fn ($q) => $q->where('name', 'like', $like))
            ->orderBy('name')->paginate(25)->withQueryString();

        return Inertia::render('admin/sources', [
            'sources' => $this->paginated($page, fn (Source $s) => $s->only(['id', 'slug', 'name', 'description', 'website', 'youtube_channel_id', 'logo_url', 'is_verified', 'is_active']) + ['contents' => $s->contents_count]),
            'filters' => ['q' => $request->query('q')],
        ]);
    }

    /** Ajoute une source, complétée si possible via l’API YouTube. */
    public function storeSource(Request $request, YouTube $youtube): RedirectResponse
    {
        $data = $this->sourceData($request);
        $this->fillFromYouTube($data, $youtube);
        $source = Source::create($data);
        $this->log('source.create', $source);

        return $this->done('Source créée.');
    }

    /** Modifie une source. */
    public function updateSource(Request $request, Source $source, YouTube $youtube): RedirectResponse
    {
        $data = $this->sourceData($request, $source);
        $this->fillFromYouTube($data, $youtube);
        $source->update($data);
        $this->log('source.update', $source);

        return $this->done('Source enregistrée.');
    }

    /** Supprime une source. */
    public function destroySource(Source $source): RedirectResponse
    {
        $this->log('source.delete', null, ['name' => $source->name]);
        $source->delete(); // les contenus gardent leur auteur, la source passe à null

        return $this->done('Source supprimée.');
    }

    /** @return array<string, mixed> */
    private function themeData(Request $request, ?Theme $theme = null): array
    {
        $data = $request->validate([
            'label' => ['required', 'string', 'max:60'],
            'slug' => ['nullable', 'string', 'max:40', 'alpha_dash', Rule::unique('themes', 'slug')->ignore($theme?->id)],
            'color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'icon' => ['nullable', 'string', 'max:40'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_active' => ['boolean'],
            'position' => ['nullable', 'integer', 'min:0', 'max:999'],
        ]);
        $data['slug'] = ($data['slug'] ?? null) ?: ($theme->slug ?? Str::slug($data['label']));
        $data['position'] ??= $theme->position ?? (int) Theme::max('position') + 1;

        return $data;
    }

    /** @return array<string, mixed> */
    private function sourceData(Request $request, ?Source $source = null): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:80', 'alpha_dash', Rule::unique('sources', 'slug')->ignore($source?->id)],
            'description' => ['nullable', 'string', 'max:2000'],
            'website' => ['nullable', 'url:http,https', 'max:255'],
            'youtube_channel_id' => ['nullable', 'string', 'regex:/^UC[A-Za-z0-9_-]{22}$/', Rule::unique('sources', 'youtube_channel_id')->ignore($source?->id)],
            'logo_url' => ['nullable', 'url:https', 'max:500'],
            'is_verified' => ['boolean'],
            'is_active' => ['boolean'],
        ], ['youtube_channel_id.regex' => 'Identifiant de chaîne attendu : UC suivi de 22 caractères.']);
        $data['slug'] = ($data['slug'] ?? null) ?: ($source->slug ?? Str::slug($data['name']));

        return $data;
    }

    /** Complète logo et description depuis la chaîne YouTube si besoin. @param array<string, mixed> $data */
    private function fillFromYouTube(array &$data, YouTube $youtube): void
    {
        if (empty($data['youtube_channel_id']) || ! $youtube->isConfigured()) {
            return;
        }
        try {
            $channel = $youtube->channel($data['youtube_channel_id']);
        } catch (RuntimeException) {
            return;
        }
        if ($channel) {
            $data['logo_url'] = ($data['logo_url'] ?? null) ?: $channel['thumbnail_url'];
            $data['description'] = ($data['description'] ?? null) ?: Str::limit($channel['description'], 2000, '');
        }
    }
}
