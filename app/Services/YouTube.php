<?php

namespace App\Services;

use DateInterval;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

/**
 * Client minimal de l'API YouTube Data v3.
 *
 * La clé (YOUTUBE_API_KEY dans .env) reste côté serveur : l'application mobile
 * n'appelle jamais YouTube directement, elle passe par /api/youtube/*.
 */
class YouTube
{
    private const BASE = 'https://www.googleapis.com/youtube/v3';

    /** La clé API vient du .env (YOUTUBE_API_KEY), jamais exposée au client. */
    public function __construct(private readonly ?string $key) {}

    /** Vrai si une clé API YouTube est renseignée. */
    public function isConfigured(): bool
    {
        return filled($this->key);
    }

    /**
     * Extrait l'identifiant (11 caractères) d'une URL YouTube ou d'un identifiant brut.
     * Accepte watch?v=, youtu.be/, /shorts/, /embed/, /live/ et m.youtube.com.
     */
    public static function extractId(string $input): ?string
    {
        $input = trim($input);
        if (preg_match('/^[A-Za-z0-9_-]{11}$/', $input)) {
            return $input;
        }

        $parts = parse_url($input);
        if (! $parts || empty($parts['host'])) {
            return null;
        }

        $host = strtolower(preg_replace('/^(www\.|m\.|music\.)/', '', $parts['host']));
        $path = $parts['path'] ?? '';

        if ($host === 'youtu.be') {
            $id = ltrim($path, '/');
        } elseif (in_array($host, ['youtube.com', 'youtube-nocookie.com'], true)) {
            parse_str($parts['query'] ?? '', $query);
            $id = $query['v'] ?? (preg_match('#^/(shorts|embed|live|v)/([^/?]+)#', $path, $m) ? $m[2] : null);
        } else {
            return null;
        }

        return is_string($id) && preg_match('/^[A-Za-z0-9_-]{11}$/', $id) ? $id : null;
    }

    /**
     * Métadonnées d'une vidéo (null si elle n'existe pas ou n'est pas publique).
     *
     * @return array{youtube_id: string, title: string, description: string, channel_id: string, channel_title: string, thumbnail_url: string|null, duration_seconds: int, published_at: string|null, embeddable: bool, made_for_kids: bool, view_count: int, is_public: bool}|null
     */
    public function video(string $id): ?array
    {
        return Cache::remember("youtube:video:{$id}", now()->addHours(6), function () use ($id) {
            $items = $this->get('videos', ['part' => 'snippet,contentDetails,status,statistics', 'id' => $id])['items'] ?? [];

            return isset($items[0]) ? $this->mapVideo($items[0]) : null;
        });
    }

    /**
     * Recherche de vidéos (SafeSearch strict, vidéos intégrables uniquement).
     *
     * @return list<array<string, mixed>>
     */
    public function search(string $query, int $max = 12, ?string $channelId = null, bool $shortsOnly = false): array
    {
        $params = array_filter([
            'part' => 'snippet',
            'type' => 'video',
            'q' => $query,
            'maxResults' => max(1, min($shortsOnly ? 25 : $max, 25)),
            'safeSearch' => 'strict',
            'videoEmbeddable' => 'true',
            'relevanceLanguage' => 'fr',
            'channelId' => $channelId,
            // « short » côté YouTube = moins de 4 min ; on affine ensuite à SHORT_MAX_SECONDS.
            'videoDuration' => $shortsOnly ? 'short' : null,
        ]);

        $key = 'youtube:search:'.md5(json_encode($params));

        $results = Cache::remember($key, now()->addMinutes(30), function () use ($params) {
            $ids = collect($this->get('search', $params)['items'] ?? [])
                ->pluck('id.videoId')->filter()->implode(',');
            if ($ids === '') {
                return [];
            }
            $items = $this->get('videos', ['part' => 'snippet,contentDetails,status,statistics', 'id' => $ids])['items'] ?? [];

            return array_values(array_map(fn (array $item) => $this->mapVideo($item), $items));
        });

        if ($shortsOnly) {
            $results = array_values(array_filter($results, fn (array $v) => self::isShort($v['duration_seconds'])));
        }

        return array_slice($results, 0, $max);
    }

    /** Durée maximale d'un format court (les Shorts YouTube vont jusqu'à 3 min). */
    public const SHORT_MAX_SECONDS = 180;

    /** Une vidéo de 3 minutes ou moins est considérée comme un short. */
    public static function isShort(int $seconds): bool
    {
        return $seconds > 0 && $seconds <= self::SHORT_MAX_SECONDS;
    }

    /** @return array{id: string, title: string, description: string, thumbnail_url: string|null, custom_url: string|null}|null */
    public function channel(string $channelId): ?array
    {
        return Cache::remember("youtube:channel:{$channelId}", now()->addDay(), function () use ($channelId) {
            $item = $this->get('channels', ['part' => 'snippet', 'id' => $channelId])['items'][0] ?? null;

            return $item ? [
                'id' => $item['id'],
                'title' => $item['snippet']['title'] ?? '',
                'description' => $item['snippet']['description'] ?? '',
                'thumbnail_url' => $item['snippet']['thumbnails']['high']['url'] ?? $item['snippet']['thumbnails']['default']['url'] ?? null,
                'custom_url' => $item['snippet']['customUrl'] ?? null,
            ] : null;
        });
    }

    /** Durée ISO 8601 (PT1H2M3S) → secondes. */
    public static function parseDuration(?string $iso): int
    {
        if (! $iso) {
            return 0;
        }
        try {
            $i = new DateInterval($iso);

            return $i->d * 86400 + $i->h * 3600 + $i->i * 60 + $i->s;
        } catch (Throwable) {
            return 0;
        }
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array{youtube_id: string, title: string, description: string, channel_id: string, channel_title: string, thumbnail_url: string|null, duration_seconds: int, published_at: string|null, embeddable: bool, made_for_kids: bool, view_count: int, is_public: bool}
     */
    private function mapVideo(array $item): array
    {
        $snippet = $item['snippet'] ?? [];
        $thumbs = $snippet['thumbnails'] ?? [];

        return [
            'youtube_id' => $item['id'],
            'title' => $snippet['title'] ?? '',
            'description' => $snippet['description'] ?? '',
            'channel_id' => $snippet['channelId'] ?? '',
            'channel_title' => $snippet['channelTitle'] ?? '',
            'thumbnail_url' => ($thumbs['maxres'] ?? $thumbs['high'] ?? $thumbs['medium'] ?? $thumbs['default'] ?? [])['url'] ?? null,
            'duration_seconds' => self::parseDuration($item['contentDetails']['duration'] ?? null),
            'published_at' => $snippet['publishedAt'] ?? null,
            'embeddable' => (bool) ($item['status']['embeddable'] ?? false),
            'made_for_kids' => (bool) ($item['status']['madeForKids'] ?? false),
            'view_count' => (int) ($item['statistics']['viewCount'] ?? 0),
            'is_public' => ($item['status']['privacyStatus'] ?? '') === 'public',
        ];
    }

    /**
     * @param  array<string, mixed>  $params
     * @return array<string, mixed>
     */
    private function get(string $endpoint, array $params): array
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('YOUTUBE_API_KEY n’est pas configurée.');
        }

        try {
            $response = $this->client()->get(self::BASE.'/'.$endpoint, $params + ['key' => $this->key]);
        } catch (ConnectionException $e) {
            throw new RuntimeException('YouTube est injoignable pour le moment.', previous: $e);
        }

        if ($response->failed()) {
            // Ne jamais journaliser la clé : on ne garde que le message d'erreur de Google.
            Log::warning('YouTube API error', ['endpoint' => $endpoint, 'status' => $response->status(), 'error' => $response->json('error.message')]);
            throw new RuntimeException('La requête YouTube a échoué ('.$response->status().').');
        }

        return $response->json() ?? [];
    }

    /** Client HTTP avec délai maximal et nouvelles tentatives. */
    private function client(): PendingRequest
    {
        return Http::acceptJson()->timeout(8)->retry(2, 200, throw: false);
    }
}
