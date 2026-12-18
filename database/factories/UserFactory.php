<?php

namespace Database\Factories;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    protected static ?string $password;

    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'pseudo' => Str::limit(preg_replace('/[^A-Za-z0-9]/', '', fake()->unique()->userName()), 20, '').fake()->numberBetween(10, 999),
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password1'),
            'birthdate' => fake()->dateTimeBetween('-60 years', '-18 years')->format('Y-m-d'),
            'remember_token' => Str::random(10),
        ];
    }

    public function configure(): static
    {
        return $this->afterMaking(function (User $user) {
            $user->role ??= UserRole::Adult;
            $user->status ??= UserStatus::Active;
        });
    }

    public function teen(int $age = 16): static
    {
        return $this->state(fn () => ['birthdate' => now()->subYears($age)->subDays(10)->format('Y-m-d')])
            ->afterMaking(fn (User $u) => $u->role = UserRole::Teen);
    }

    public function admin(bool $super = false): static
    {
        return $this->afterMaking(function (User $u) use ($super) {
            $u->role = UserRole::Admin;
            $u->is_super_admin = $super;
        });
    }

    public function status(UserStatus $status): static
    {
        return $this->afterMaking(fn (User $u) => $u->status = $status);
    }

    public function unverified(): static
    {
        return $this->state(fn () => ['email_verified_at' => null]);
    }
}
