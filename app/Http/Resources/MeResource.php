<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Le compte connecté (données privées, uniquement pour lui-même).
 *
 * @mixin User
 */
class MeResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'pseudo' => $this->pseudo,
            'name' => $this->name,
            'email' => $this->email,
            'birthdate' => $this->birthdate?->toDateString(),
            'age' => $this->age(),
            'role' => $this->role->value,
            'profile' => $this->role->label(),
            'status' => $this->status->value,
            'bio' => $this->bio,
            'avatar_url' => $this->avatarUrl(),
            'points' => $this->points,
            'streak_days' => $this->streak_days,
            'leaderboard_opt_in' => $this->leaderboard_opt_in,
            'appearance' => $this->appearance,
            'daily_limit_min' => $this->daily_limit_min,
            'reminder_before_min' => $this->reminder_before_min,
            'daily_video_quota' => $this->daily_video_quota,
            'max_video_quota' => $this->maxVideoQuota(),
            'allow_messages' => $this->allow_messages,
            'follows_team' => $this->follows_team,
            'can_create' => $this->canCreateContent(),
            'can_have_children' => $this->role->value === 'adult',
            'themes' => $this->whenLoaded('themes', fn () => $this->themes->pluck('slug')),
        ];
    }
}
