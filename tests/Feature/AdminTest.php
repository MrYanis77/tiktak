<?php

use App\Enums\Audience;
use App\Enums\ContentFormat;
use App\Enums\ContentStatus;
use App\Enums\UserStatus;
use App\Enums\VideoProvider;
use App\Models\ActivityLog;
use App\Models\Content;
use App\Models\ParentalConsent;
use App\Models\Report;
use App\Models\Theme;
use App\Models\User;
use Database\Seeders\ThemeSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => $this->seed(ThemeSeeder::class));

test('guests are redirected to the admin login', function () {
    $this->get('/admin')->assertRedirect('/admin/login');
    $this->get('/admin/login')->assertOk()->assertInertia(fn (Assert $p) => $p->component('admin/login'));
});

test('non-admin accounts cannot log in nor reach the back-office', function () {
    $user = User::factory()->create(['email' => 'lina@x.fr']);
    $this->post('/admin/login', ['email' => 'lina@x.fr', 'password' => 'password1'])->assertSessionHasErrors('email');
    $this->actingAs($user)->get('/admin')->assertForbidden();
});

test('admins log in and every page renders', function (string $uri, string $component) {
    $admin = User::factory()->admin(super: true)->create(['email' => 'admin@x.fr']);
    $this->post('/admin/login', ['email' => 'admin@x.fr', 'password' => 'password1'])->assertRedirect('/admin');
    $this->actingAs($admin)->get($uri)->assertOk()->assertInertia(fn (Assert $p) => $p->component($component));
})->with([
    ['/admin', 'admin/dashboard'],
    ['/admin/contenus', 'admin/contenus'],
    ['/admin/categories', 'admin/categories'],
    ['/admin/sources', 'admin/sources'],
    ['/admin/signalements', 'admin/signalements'],
    ['/admin/commentaires', 'admin/commentaires'],
    ['/admin/messages', 'admin/messages'],
    ['/admin/comptes', 'admin/comptes'],
    ['/admin/enfants', 'admin/enfants'],
    ['/admin/accords', 'admin/accords'],
    ['/admin/administrateurs', 'admin/administrateurs'],
    ['/admin/parametres', 'admin/parametres'],
    ['/admin/journal', 'admin/journal'],
]);

test('only super admins manage administrators', function () {
    $this->actingAs(User::factory()->admin()->create())->get('/admin/administrateurs')->assertForbidden();
});

test('admins moderate contents and the action is logged', function () {
    $admin = User::factory()->admin()->create();
    $creator = User::factory()->teen()->create();
    $content = new Content(['title' => 'Ma vidéo', 'format' => ContentFormat::Article, 'provider' => VideoProvider::None, 'audience' => Audience::All, 'theme_id' => Theme::first()->id]);
    $content->creator()->associate($creator);
    $content->save();

    $this->actingAs($admin)->post("/admin/contenus/{$content->slug}/publish", ['audience' => '13'])->assertRedirect();
    expect($content->fresh())->status->toBe(ContentStatus::Published)->audience->toBe(Audience::Teen);

    $this->post("/admin/contenus/{$content->slug}/reject", ['reason' => 'Sources absentes'])->assertRedirect();
    expect($content->fresh()->rejection_reason)->toBe('Sources absentes');

    $this->put("/admin/contenus/{$content->slug}/quiz", ['quiz' => ['points' => 30, 'questions' => [['question' => 'Vrai ?', 'options' => ['Oui', 'Non'], 'correct_option' => 0]]]])->assertSessionHasNoErrors();
    expect($content->fresh()->quiz->points)->toBe(30);
    expect(ActivityLog::where('action', 'content.publish')->exists())->toBeTrue();
});

test('handling a report can suspend the author', function () {
    $admin = User::factory()->admin()->create();
    $author = User::factory()->create();
    $content = new Content(['title' => 'Contenu', 'format' => ContentFormat::Article, 'provider' => VideoProvider::None, 'audience' => Audience::All]);
    $content->creator()->associate($author);
    $content->save();
    $report = new Report(['type' => 'report', 'reason' => 'misleading']);
    $content->reports()->save($report);

    $this->actingAs($admin)->put("/admin/signalements/{$report->id}", ['status' => 'resolved', 'action' => 'suspend'])->assertRedirect();
    expect($author->fresh()->status)->toBe(UserStatus::Suspended);
});

test('the public consent page lets a parent accept', function () {
    $teen = User::factory()->teen(13)->status(UserStatus::PendingConsent)->create();
    $token = 'abc123';
    $consent = new ParentalConsent(['parent_email' => 'p@x.fr', 'token_hash' => hash('sha256', $token), 'status' => 'pending', 'expires_at' => now()->addDay()]);
    $teen->parentalConsents()->save($consent);

    $this->get("/accord-parental/{$token}")->assertOk()->assertSee($teen->pseudo);
    $this->post("/accord-parental/{$token}", ['decision' => 'accept'])->assertSessionHasErrors('legal_guardian');
    $this->post("/accord-parental/{$token}", ['decision' => 'accept', 'legal_guardian' => '1'])->assertRedirect();
    expect($teen->fresh()->status)->toBe(UserStatus::Active);
});
