<?php

namespace App\Http\Resources;

use App\Models\ChildProfile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ChildProfile */
class ChildProfileResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'age' => $this->age,
            'points' => $this->points,
            'limit_min' => $this->daily_limit_min,
            'used_min' => $this->usedMinutesToday(),
            'has_exit_code' => $this->exit_code !== null,
            'themes' => $this->whenLoaded('themes', fn () => $this->themes->pluck('slug')),
            'allowed_contents' => $this->whenLoaded('allowedContents', fn () => $this->allowedContents->map(fn ($c) => ['id' => $c->slug, 'title' => $c->title])),
            'blocked_contents' => $this->whenLoaded('blockedContents', fn () => $this->blockedContents->map(fn ($c) => ['id' => $c->slug, 'title' => $c->title])),
        ];
    }
}
