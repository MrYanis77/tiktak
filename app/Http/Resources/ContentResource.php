<?php

namespace App\Http\Resources;

use App\Models\Content;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Content */
class ContentResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var User|null $viewer */
        $viewer = $request->attributes->get('child') ? null : $request->user();
        // Vidéos importées ou publiées par l'équipe : la source affichée est « Admin »
        // (le compte administrateur n'est jamais exposé).
        $byAdmin = in_array($this->origin, ['admin', 'import'], true) || ($this->relationLoaded('creator') && $this->creator?->isAdmin());

        return [
            'id' => $this->slug,
            'title' => $this->title,
            'summary' => $this->summary,
            'body' => $this->when($request->routeIs('api.contents.show'), $this->body),
            'format' => $this->format->value,
            'format_label' => $this->format->label(),
            'provider' => $this->provider->value,
            'youtube_id' => $this->youtube_id,
            'video_url' => $this->videoUrl(),
            'embed_url' => $this->embedUrl(),
            'thumbnail_url' => $this->thumbnail(),
            'duration_seconds' => $this->duration_seconds,
            'duration' => $this->durationLabel(),
            'is_short' => $this->isShort(),
            'audience' => $this->audience->value,
            'audience_label' => $this->audience->label(),
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'rejection_reason' => $this->when($viewer && $viewer->id === $this->user_id, $this->rejection_reason),
            'author' => $this->author,
            'origin' => $this->origin,
            'by_admin' => $byAdmin,
            // Abonnement à « Admin » (bouton S'abonner des vidéos de l'équipe).
            'team_followed' => $this->when($byAdmin && $viewer !== null, fn () => (bool) $viewer?->follows_team),
            'theme' => $this->whenLoaded('theme', fn () => $this->theme ? new ThemeResource($this->theme) : null),
            'source' => $this->whenLoaded('source', fn () => $this->source ? new SourceResource($this->source) : null),
            'creator' => $this->whenLoaded('creator', fn () => $this->creator && ! $byAdmin ? new PublicUserResource($this->creator) : null),
            'cited_sources' => $this->cited_sources ?? [],
            'comments_enabled' => $this->comments_enabled,
            'has_quiz' => $this->whenLoaded('quiz', fn () => (bool) $this->quiz?->is_active && $this->quiz->questions_count !== 0),
            'quiz_points' => $this->whenLoaded('quiz', fn () => $this->quiz?->points),
            'stats' => [
                'views' => $this->views_count,
                'likes' => $this->likes_count,
                'saves' => $this->saves_count,
                'shares' => $this->shares_count,
                'comments' => $this->comments_count,
            ],
            'liked' => $this->when(isset($this->is_liked), fn () => (bool) $this->is_liked),
            'saved' => $this->when(isset($this->is_saved), fn () => (bool) $this->is_saved),
            'published_at' => $this->published_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
