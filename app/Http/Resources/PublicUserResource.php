<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Profil public d'un créateur : jamais d'e-mail, de date de naissance ni de nom réel.
 *
 * @mixin User
 */
class PublicUserResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'pseudo' => $this->pseudo,
            'bio' => $this->bio,
            'avatar_url' => $this->avatarUrl(),
            'is_teen' => $this->role->value === 'teen',
            'followers_count' => $this->whenCounted('followers'),
            'following_count' => $this->whenCounted('following'),
            'contents_count' => $this->whenCounted('contents'),
            'is_following' => $this->when(isset($this->is_following), fn () => (bool) $this->is_following),
        ];
    }
}
