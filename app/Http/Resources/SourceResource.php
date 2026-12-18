<?php

namespace App\Http\Resources;

use App\Models\Source;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Source */
class SourceResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->slug,
            'name' => $this->name,
            'description' => $this->description,
            'website' => $this->website,
            'logo_url' => $this->logo_url,
            'selected_by_flow' => $this->is_verified,
            'contents_count' => $this->whenCounted('contents'),
        ];
    }
}
