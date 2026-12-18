<?php

namespace App\Http\Controllers\Api;

use App\Enums\ContentStatus;
use App\Http\Resources\ContentResource;
use App\Models\ActivityLog;
use App\Models\AppSetting;
use App\Models\Content;
use App\Services\ContentWriter;
use App\Services\YouTube;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use RuntimeException;

/**
 * Onglet Créer : les majeurs et les mineurs publient des vidéos (lien YouTube ou
 * fichier importé) et leur quiz express. Jamais accessible en session enfant.
 * Chaque création passe en relecture par l'équipe Tik Tak avant publication.
 */
class CreatorController extends ApiController
{
    /** Injection des services utilisés par ce contrôleur. */
    public function __construct(private readonly ContentWriter $writer) {}

    /** Mes créations (tous statuts). */
    public function index(Request $request): JsonResponse
    {
        $items = $this->user($request)->contents()
            ->with(['theme', 'source', 'quiz' => fn ($q) => $q->withCount('questions')])
            ->latest()->paginate(30);

        return response()->json([
            'data' => ContentResource::collection($items->items()),
            'meta' => ['page' => $items->currentPage(), 'last_page' => $items->lastPage(), 'total' => $items->total()],
        ]);
    }

    /** Détail d'une de mes créations, avec le quiz complet (bonnes réponses comprises). */
    public function show(Request $request, string $content): JsonResponse
    {
        $item = $this->mine($request, $content)->load(['theme', 'source', 'quiz.questions']);

        // Historique des décisions de l'équipe (journal du back-office) pour comprendre le statut.
        $labels = [
            'content.publish' => 'Publiée', 'content.reject' => 'Refusée', 'content.hide' => 'Masquée',
            'content.update' => 'Modifiée par l’équipe', 'content.quiz' => 'Quiz modifié par l’équipe',
        ];
        $history = ActivityLog::where('subject_type', 'content')->where('subject_id', $item->id)
            ->whereIn('action', array_keys($labels))->latest('id')->limit(30)->get()
            ->map(fn (ActivityLog $l) => [
                'action' => $labels[$l->action],
                'reason' => $l->properties['reason'] ?? null,
                'at' => $l->created_at?->toIso8601String(),
            ]);

        return $this->ok([
            ...(new ContentResource($item))->resolve($request),
            'submitted_at' => $item->created_at?->toIso8601String(),
            'history' => $history,
            'quiz' => $item->quiz ? [
                'title' => $item->quiz->title,
                'points' => $item->quiz->points,
                'questions' => $item->quiz->questions->map->only(['question', 'options', 'correct_option', 'explanation', 'source']),
            ] : null,
        ]);
    }

    /** Créer une vidéo (+ quiz facultatif). multipart/form-data pour un fichier vidéo. */
    public function store(Request $request): JsonResponse
    {
        $user = $this->user($request);
        abort_unless($user->canCreateContent(), 403, 'Ton profil ne permet pas de créer des vidéos.');
        abort_unless((bool) AppSetting::get('content_creation_enabled'), 403, 'La création de vidéos est désactivée pour le moment.');

        $data = $this->validated($request, creating: true);
        $content = $this->writer->save(new Content, $data, $user, $request->file('video'), $request->file('thumbnail'));

        if ($user->role->value === 'adult' && AppSetting::get('auto_publish_adults')) {
            $content->publish();
        }

        return $this->ok(new ContentResource($content->fresh(['theme', 'source', 'quiz'])), 201);
    }

    /** Modifier une de mes créations (repasse en relecture). */
    public function update(Request $request, string $content): JsonResponse
    {
        $item = $this->mine($request, $content);
        $data = $this->validated($request, creating: false);
        $this->writer->save($item, $data, $this->user($request), $request->file('video'), $request->file('thumbnail'));

        return $this->ok(new ContentResource($item->fresh(['theme', 'source', 'quiz'])));
    }

    /** Remplacer (ou supprimer avec quiz: null) le quiz d'une création. */
    public function updateQuiz(Request $request, string $content): JsonResponse
    {
        $item = $this->mine($request, $content);
        $request->merge(['quiz' => $this->decodeQuiz($request->input('quiz'))]);
        $data = $request->validate(ContentWriter::quizRules(), ContentWriter::quizMessages());
        $this->writer->syncQuiz($item, $data['quiz'] ?? null);

        if ($item->status === ContentStatus::Published) {
            $item->update(['status' => ContentStatus::Pending]);
        }

        return $this->message('Quiz enregistré.');
    }

    /** Supprime une de ses propres créations. */
    public function destroy(Request $request, string $content): JsonResponse
    {
        $this->mine($request, $content)->delete();

        return $this->message('Vidéo supprimée.');
    }

    /** Aperçu d'un lien YouTube avant publication (titre, miniature, durée). */
    public function youtubeLookup(Request $request, YouTube $youtube): JsonResponse
    {
        $data = $request->validate(['url' => ['required', 'string', 'max:255']]);
        $id = YouTube::extractId($data['url']);
        abort_if($id === null, 422, 'Ce lien YouTube n’est pas valide.');

        try {
            $video = $youtube->video($id);
        } catch (RuntimeException $e) {
            return $this->message($e->getMessage(), 503);
        }
        abort_if(! $video || ! $video['is_public'], 404, 'Vidéo introuvable ou privée.');

        return $this->ok([
            'youtube_id' => $video['youtube_id'],
            'title' => $video['title'],
            'description' => mb_substr($video['description'], 0, 500),
            'channel' => $video['channel_title'],
            'thumbnail_url' => $video['thumbnail_url'],
            'duration_seconds' => $video['duration_seconds'],
            'embeddable' => $video['embeddable'],
        ]);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, bool $creating): array
    {
        $input = $request->all();
        if ($request->has('quiz')) {
            $input['quiz'] = $this->decodeQuiz($request->input('quiz'));
        }
        if (is_string($input['cited_sources'] ?? null)) {
            $input['cited_sources'] = json_decode($input['cited_sources'], true);
        }
        // Les champs envoyés en multipart arrivent sous forme de chaînes.
        if (isset($input['comments_enabled'])) {
            $input['comments_enabled'] = filter_var($input['comments_enabled'], FILTER_VALIDATE_BOOLEAN);
        }

        $rules = ContentWriter::contentRules($creating, (int) AppSetting::get('max_upload_mb')) + ContentWriter::quizRules();

        return Validator::make($input, $rules, [
            ...ContentWriter::quizMessages(),
            'title.required' => 'Donne un titre à ta vidéo.',
            'youtube_url.required_if' => 'Colle le lien de ta vidéo YouTube.',
            'video.required_if' => 'Choisis une vidéo à importer.',
            'video.max' => 'La vidéo est trop lourde.',
        ])->validate();
    }

    /** @return array<string, mixed>|null */
    private function decodeQuiz(mixed $quiz): ?array
    {
        if (is_string($quiz)) {
            $quiz = json_decode($quiz, true);
        }

        return is_array($quiz) ? $quiz : null;
    }

    /** Contenu appartenant à l’utilisateur connecté (404 sinon). */
    private function mine(Request $request, string $slug): Content
    {
        return $this->user($request)->contents()->where('slug', $slug)->firstOrFail();
    }
}
