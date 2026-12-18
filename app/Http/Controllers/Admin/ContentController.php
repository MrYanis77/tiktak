<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Audience;
use App\Enums\ContentFormat;
use App\Enums\ContentStatus;
use App\Enums\VideoProvider;
use App\Models\AppSetting;
use App\Models\Content;
use App\Models\Source;
use App\Models\Theme;
use App\Services\ContentWriter;
use App\Services\Notifier;
use App\Services\YouTube;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/** 17 · Contenus : modération, création, édition, quiz et import YouTube. */
class ContentController extends AdminController
{
    /** Injection des services utilisés par ce contrôleur. */
    public function __construct(private readonly ContentWriter $writer, private readonly Notifier $notifier) {}

    /** Liste des contenus avec filtres (statut, thème, format) et recherche. */
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::enum(ContentStatus::class)],
            'theme' => ['nullable', 'string'],
            'provider' => ['nullable', Rule::enum(VideoProvider::class)],
            'origin' => ['nullable', Rule::in(['user', 'import', 'admin'])],
            'audience' => ['nullable', Rule::enum(Audience::class)],
            'selected' => ['nullable', 'string'],
        ]);

        $query = Content::query()->with(['theme', 'source', 'creator'])->withCount(['reports' => fn ($q) => $q->whereIn('status', ['new', 'in_progress'])]);
        if ($like = $this->like($filters['q'] ?? null)) {
            $query->where(fn ($w) => $w->where('title', 'like', $like)->orWhere('author', 'like', $like)->orWhere('youtube_id', 'like', $like));
        }
        foreach (['status', 'provider', 'origin', 'audience'] as $f) {
            if (! empty($filters[$f])) {
                $query->where($f, $filters[$f]);
            }
        }
        if (! empty($filters['theme'])) {
            $query->whereHas('theme', fn ($t) => $t->where('slug', $filters['theme']));
        }

        $page = $query->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")->latest()->paginate(20)->withQueryString();

        $selected = null;
        if (! empty($filters['selected'])) {
            $c = Content::with(['theme', 'source', 'creator', 'quiz.questions', 'reviewer'])->where('slug', $filters['selected'])->first();
            $selected = $c ? $this->detail($c) : null;
        }

        return Inertia::render('admin/contenus', [
            'contents' => $this->paginated($page, fn (Content $c) => $this->row($c)),
            'selected' => $selected,
            'filters' => $filters,
            'counts' => [
                'total' => Content::count(),
                'pending' => Content::where('status', 'pending')->count(),
                'rejected_week' => Content::where('status', 'rejected')->where('reviewed_at', '>=', now()->subWeek())->count(),
            ],
            'options' => $this->options(),
        ]);
    }

    /** Ajoute un contenu ou importe une vidéo YouTube. */
    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request, true);
        $content = $this->writer->save(new Content, $data, $this->admin($request), $request->file('video'), $request->file('thumbnail'));
        if ($request->boolean('publish')) {
            $content->publish($this->admin($request));
        }
        $this->log('content.create', $content, ['title' => $content->title]);

        return redirect()->route('admin.contents.index', ['selected' => $content->slug])->with('success', 'Contenu créé.');
    }

    /** Modifie un contenu existant. */
    public function update(Request $request, Content $content): RedirectResponse
    {
        $data = $this->validated($request, false);
        $before = $content->only(['title', 'summary', 'theme_id', 'audience', 'youtube_id', 'video_path', 'thumbnail_url', 'body', 'cited_sources', 'comments_enabled']);
        $this->writer->save($content, $data, $this->admin($request), $request->file('video'), $request->file('thumbnail'));
        $changed = collect($before)->filter(fn ($v, $k) => $content->{$k} != $v)->keys();
        $this->log('content.update', $content, ['title' => $content->title, 'changes' => $changed->all()]);
        if ($changed->isNotEmpty()) {
            $labels = $changed->map(fn ($k) => [
                'title' => 'titre', 'summary' => 'description', 'theme_id' => 'thème', 'audience' => 'classe d’âge', 'youtube_id' => 'vidéo',
                'video_path' => 'vidéo', 'thumbnail_url' => 'miniature', 'body' => 'texte', 'cited_sources' => 'sources citées', 'comments_enabled' => 'commentaires',
            ][$k])->unique()->join(', ', ' et ');
            $this->notifier->contentDecision($content, 'updated', "Modifié : {$labels}.");
        }

        return $this->done('Contenu enregistré.');
    }

    /** Enregistre le quiz associé à un contenu (questions et bonne réponse). */
    public function updateQuiz(Request $request, Content $content): RedirectResponse
    {
        $data = $request->validate(ContentWriter::quizRules() + ['quiz.is_active' => ['nullable', 'boolean']], ContentWriter::quizMessages());
        $this->writer->syncQuiz($content, $data['quiz'] ?? null);
        $this->log('content.quiz', $content);
        $this->notifier->contentDecision($content, 'quiz');

        return $this->done(empty($data['quiz']) ? 'Quiz supprimé.' : 'Quiz enregistré.');
    }

    /** Valide un contenu en attente : il devient visible dans le flux. */
    public function publish(Request $request, Content $content): RedirectResponse
    {
        $data = $request->validate(['audience' => ['nullable', Rule::enum(Audience::class)]]);
        $wasPublished = $content->status === ContentStatus::Published;
        if (! empty($data['audience'])) {
            $content->audience = Audience::from($data['audience']);
        }
        $content->publish($this->admin($request));
        $this->log('content.publish', $content, ['audience' => $content->audience->value]);
        if (! $wasPublished) {
            $this->notifier->contentDecision($content, 'published', "Classe d’âge retenue : {$content->audience->label()}.");
        }

        return $this->done('Contenu publié.');
    }

    /** Refuse un contenu avec un motif, notifié à son créateur. */
    public function reject(Request $request, Content $content): RedirectResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:255']], ['reason.required' => 'Indique le motif du refus : il sera envoyé au créateur.']);
        $content->forceFill([
            'status' => ContentStatus::Rejected, 'rejection_reason' => $data['reason'],
            'reviewed_by' => $this->admin($request)->id, 'reviewed_at' => now(),
        ])->save();
        $this->log('content.reject', $content, $data);
        $this->notifier->contentDecision($content, 'rejected', $data['reason']);

        return $this->done('Contenu rejeté. Le créateur a été prévenu.');
    }

    /** Masquer (suspendre) un contenu : le motif est gardé et envoyé au créateur. */
    public function hide(Request $request, Content $content): RedirectResponse
    {
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:255']]);
        $content->forceFill([
            'status' => ContentStatus::Hidden, 'rejection_reason' => $data['reason'] ?? null,
            'reviewed_by' => $this->admin($request)->id, 'reviewed_at' => now(),
        ])->save();
        $this->log('content.hide', $content, $data);
        $this->notifier->contentDecision($content, 'hidden', $data['reason'] ?? null);

        return $this->done('Contenu masqué.');
    }

    /** Supprime un contenu. */
    public function destroy(Request $request, Content $content): RedirectResponse
    {
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:255']]);
        $this->log('content.delete', null, ['title' => $content->title, 'slug' => $content->slug, 'user_id' => $content->user_id, 'reason' => $data['reason'] ?? null]);
        // La notification est envoyée avant la suppression (elle garde le titre et le motif).
        $this->notifier->contentDecision($content, 'deleted', $data['reason'] ?? null);
        $content->delete();

        return redirect()->route('admin.contents.index')->with('success', 'Contenu supprimé.');
    }

    /** Recherche YouTube (JSON, appelée depuis la fenêtre d'import). */
    public function youtubeSearch(Request $request, YouTube $youtube): JsonResponse
    {
        $data = $request->validate([
            'q' => ['required', 'string', 'max:150'],
            'channel' => ['nullable', 'string', 'max:64'],
            'shorts' => ['nullable', 'boolean'],
        ]);

        try {
            if ($id = YouTube::extractId($data['q'])) {
                $video = $youtube->video($id);
                $results = $video ? [$video] : [];
            } else {
                $results = $youtube->search($data['q'], 15, $data['channel'] ?? null, (bool) ($data['shorts'] ?? false));
            }
            $results = array_map(fn (array $v) => $v + ['is_short' => YouTube::isShort($v['duration_seconds'])], $results);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        $existing = Content::whereIn('youtube_id', collect($results)->pluck('youtube_id'))->pluck('youtube_id')->all();

        return response()->json(['data' => collect($results)->map(fn ($v) => $v + ['already_imported' => in_array($v['youtube_id'], $existing, true)])]);
    }

    /** Import d'une ou plusieurs vidéos YouTube. */
    public function youtubeImport(Request $request, YouTube $youtube): RedirectResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:15'],
            'ids.*' => ['string', 'regex:/^[A-Za-z0-9_-]{11}$/'],
            'theme' => ['required', Rule::exists('themes', 'slug')],
            'audience' => ['required', Rule::enum(Audience::class)],
            'source' => ['nullable', Rule::exists('sources', 'slug')],
            'publish' => ['boolean'],
        ]);

        $imported = 0;
        foreach ($data['ids'] as $id) {
            if (Content::where('youtube_id', $id)->exists()) {
                continue;
            }
            try {
                $video = $youtube->video($id);
            } catch (RuntimeException $e) {
                return back()->with('error', $e->getMessage());
            }
            if (! $video || ! $video['embeddable'] || ! $video['is_public']) {
                continue;
            }

            $content = new Content([
                'title' => Str::limit($video['title'], 150, ''),
                'summary' => Str::limit($video['description'], 500),
                'format' => ContentFormat::Video, 'provider' => VideoProvider::YouTube, 'youtube_id' => $id,
                'thumbnail_url' => $video['thumbnail_url'], 'duration_seconds' => $video['duration_seconds'],
                'author' => $video['channel_title'], 'audience' => Audience::from($data['audience']),
                'theme_id' => Theme::where('slug', $data['theme'])->value('id'),
                'source_id' => ! empty($data['source']) ? Source::where('slug', $data['source'])->value('id')
                    : Source::where('youtube_channel_id', $video['channel_id'])->value('id'),
            ]);
            $content->origin = 'import';
            $content->save();
            if ($data['publish'] ?? false) {
                $content->publish($this->admin($request));
            }
            $imported++;
        }
        $this->log('content.youtube_import', null, ['count' => $imported]);

        return $this->done($imported ? "{$imported} vidéo(s) importée(s)." : 'Aucune nouvelle vidéo importée (déjà présentes ou non intégrables).');
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, bool $creating): array
    {
        $input = $request->all();
        foreach (['cited_sources', 'quiz'] as $key) {
            if (is_string($input[$key] ?? null)) {
                $input[$key] = json_decode($input[$key], true);
            }
        }
        if (isset($input['comments_enabled'])) {
            $input['comments_enabled'] = filter_var($input['comments_enabled'], FILTER_VALIDATE_BOOLEAN);
        }

        return Validator::make($input, ContentWriter::contentRules($creating, (int) AppSetting::get('max_upload_mb')) + ContentWriter::quizRules(), ContentWriter::quizMessages())->validate();
    }

    /** @return array<string, mixed> */
    private function row(Content $c): array
    {
        return [
            'id' => $c->slug,
            'title' => $c->title,
            'meta' => ($c->isShort() ? 'Short' : $c->format->label()).' · '.$c->durationLabel().($c->provider === VideoProvider::YouTube ? ' · YouTube' : ($c->provider === VideoProvider::Upload ? ' · Importée' : '')),
            'is_short' => $c->isShort(),
            'source' => $c->source?->name ?? $c->author ?? '—',
            'creator' => $c->creator?->pseudo,
            'theme' => $c->theme ? ['id' => $c->theme->slug, 'label' => $c->theme->label, 'color' => $c->theme->color] : null,
            'status' => $c->status->value,
            'audience' => $c->audience->value,
            'origin' => $c->origin,
            'reports' => (int) $c->reports_count,
            'thumbnail' => $c->thumbnail(),
            'created_at' => $c->created_at?->format('d/m/Y H:i'),
        ];
    }

    /** @return array<string, mixed> */
    private function detail(Content $c): array
    {
        return $this->row($c) + [
            'summary' => $c->summary,
            'body' => $c->body,
            'format' => $c->format->value,
            'provider' => $c->provider->value,
            'youtube_id' => $c->youtube_id,
            'video_url' => $c->videoUrl(),
            'embed_url' => $c->embedUrl(),
            'duration_seconds' => $c->duration_seconds,
            'author' => $c->author,
            'source_slug' => $c->source?->slug,
            'cited_sources' => $c->cited_sources ?? [],
            'comments_enabled' => $c->comments_enabled,
            'rejection_reason' => $c->rejection_reason,
            'reviewer' => $c->reviewer?->pseudo,
            'reviewed_at' => $c->reviewed_at?->format('d/m/Y H:i'),
            'creator_id' => $c->user_id,
            'stats' => ['views' => $c->views_count, 'likes' => $c->likes_count, 'saves' => $c->saves_count, 'shares' => $c->shares_count, 'comments' => $c->comments_count],
            'quiz' => $c->quiz ? [
                'title' => $c->quiz->title,
                'points' => $c->quiz->points,
                'is_active' => $c->quiz->is_active,
                'questions' => $c->quiz->questions->map->only(['question', 'options', 'correct_option', 'explanation', 'source'])->values(),
                'attempts' => $c->quiz->attempts()->count(),
            ] : null,
        ];
    }

    /** @return array<string, mixed> */
    private function options(): array
    {
        return [
            'themes' => Theme::orderBy('position')->get(['slug', 'label', 'color'])->map(fn ($t) => ['id' => $t->slug, 'label' => $t->label, 'color' => $t->color]),
            'sources' => Source::orderBy('name')->get(['slug', 'name'])->map(fn ($s) => ['id' => $s->slug, 'label' => $s->name]),
            'statuses' => collect(ContentStatus::cases())->map(fn ($s) => ['id' => $s->value, 'label' => $s->label()]),
            'audiences' => collect(Audience::cases())->map(fn ($a) => ['id' => $a->value, 'label' => $a->label()]),
            'quiz_points' => (int) AppSetting::get('quiz_points'),
        ];
    }
}
