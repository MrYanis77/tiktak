<?php

use App\Enums\Audience;
use App\Enums\ContentFormat;
use App\Enums\UserStatus;
use App\Enums\VideoProvider;
use App\Models\AppSetting;
use App\Models\ChildProfile;
use App\Models\Content;
use App\Models\ParentalConsent;
use App\Models\Theme;
use App\Models\User;
use App\Services\ContentWriter;
use App\Services\YouTube;
use Database\Seeders\ThemeSeeder;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->seed(ThemeSeeder::class);
});

function publishedContent(array $attrs = [], ?array $quiz = null): Content
{
    $content = new Content(array_merge([
        // Par défaut : un short YouTube (le flux n'affiche que les formats courts).
        'title' => 'Pourquoi notre cerveau oublie-t-il ?', 'format' => ContentFormat::Video, 'provider' => VideoProvider::YouTube,
        'youtube_id' => 'SKEI-PmFMtE', 'audience' => Audience::All, 'theme_id' => Theme::where('slug', 'sciences')->value('id'), 'duration_seconds' => 80,
    ], $attrs));
    $content->save();
    $content->publish();
    if ($quiz) {
        app(ContentWriter::class)->syncQuiz($content, $quiz);
    }

    return $content;
}

function tokenFor(User $user): string
{
    // Le garde Sanctum garde l'utilisateur en mémoire entre deux requêtes d'un même test.
    app('auth')->forgetGuards();

    return $user->createToken('test', ['account'])->plainTextToken;
}

test('themes are public', function () {
    $this->getJson('/api/themes')->assertOk()->assertJsonCount(9, 'data');
});

test('protected endpoints require a token', function () {
    $this->getJson('/api/feed')->assertUnauthorized();
    $this->getJson('/api/me')->assertUnauthorized();
});

test('an adult can register and log in', function () {
    $this->postJson('/api/auth/register', [
        'email' => 'Lina@Email.fr', 'password' => 'MotDePasse12!', 'pseudo' => 'LinaCurieuse',
        'birthdate' => '1992-04-12', 'themes' => ['sciences', 'actus', 'tech'], 'accept_terms' => true,
    ])->assertCreated()->assertJsonPath('data.user.role', 'adult')->assertJsonPath('data.user.can_create', true);

    $this->postJson('/api/auth/login', ['email' => 'lina@email.fr', 'password' => 'mauvais'])->assertUnprocessable();
    $token = $this->postJson('/api/auth/login', ['email' => 'lina@email.fr', 'password' => 'MotDePasse12!'])
        ->assertOk()->json('data.token');

    $this->withToken($token)->getJson('/api/me')->assertOk()->assertJsonPath('data.pseudo', 'LinaCurieuse');
});

test('passwords need uppercase, lowercase, digits and special characters', function () {
    $this->withoutMiddleware(ThrottleRequests::class);
    $base = ['email' => 'weak@x.fr', 'pseudo' => 'weakpass', 'birthdate' => '1990-01-01', 'themes' => ['sciences', 'actus', 'tech']];

    foreach (['motdepasse12', 'MOTDEPASSE12!', 'MotDePasse12', 'MotDePasse!!', 'Court1!'] as $weak) {
        $this->postJson('/api/auth/register', $base + ['password' => $weak, 'accept_terms' => true])->assertJsonValidationErrors('password');
    }
    // Consentement RGPD obligatoire.
    $this->postJson('/api/auth/register', $base + ['password' => 'MotDePasse12!'])->assertJsonValidationErrors('accept_terms');
    $this->postJson('/api/auth/register', $base + ['password' => 'MotDePasse12!', 'accept_terms' => true])->assertCreated();
    expect(User::where('email', 'weak@x.fr')->value('terms_accepted_at'))->not->toBeNull();
});

test('the feed stops once the daily video quota is reached and the quota can be raised', function () {
    foreach (range(1, 5) as $i) {
        publishedContent(['title' => "Short {$i}"]);
    }
    $user = User::factory()->create(['daily_video_quota' => 3]);
    $this->withToken(tokenFor($user));

    $this->getJson('/api/feed')->assertOk()->assertJsonCount(3, 'data')->assertJsonPath('digest.finished', false);

    foreach (Content::limit(3)->get() as $content) {
        $this->postJson("/api/contents/{$content->slug}/progress", ['seconds' => 15])->assertOk();
    }
    $this->getJson('/api/feed')->assertOk()->assertJsonCount(0, 'data')->assertJsonPath('digest.finished', true);

    // Le quota est plafonné (prévention) mais peut être augmenté.
    $this->patchJson('/api/me/settings', ['daily_video_quota' => 500])->assertJsonValidationErrors('daily_video_quota');
    $this->patchJson('/api/me/settings', ['daily_video_quota' => 5])->assertOk()->assertJsonPath('data.daily_video_quota', 5);
    $titles = collect($this->getJson('/api/feed')->assertOk()->json('data'))->pluck('title');
    // Les vidéos pas encore vues passent en premier.
    expect($titles)->toHaveCount(2)->not->toContain(...Content::limit(3)->pluck('title'));
});

test('adults see the videos of the minors they follow, including uploads of unknown duration', function () {
    $teen = User::factory()->teen()->create();
    $upload = publishedContent(['title' => 'Vidéo filmée par une mineure', 'provider' => VideoProvider::Upload, 'youtube_id' => null, 'video_path' => 'videos/x.mp4', 'duration_seconds' => 0]);
    $upload->creator()->associate($teen)->save();
    $adult = User::factory()->create();
    $adult->following()->attach($teen->id);
    $this->withToken(tokenFor($adult));

    expect(collect($this->getJson('/api/feed')->assertOk()->json('data'))->pluck('title'))->toContain('Vidéo filmée par une mineure');
    expect(collect($this->getJson('/api/feed?feed=abonnements')->assertOk()->json('data'))->pluck('title'))->toContain('Vidéo filmée par une mineure');
    $this->getJson("/api/users/{$teen->id}")->assertOk()->assertJsonPath('data.contents.0.title', 'Vidéo filmée par une mineure');
});

test('following Admin brings the team videos into the Abonnements feed', function () {
    $content = publishedContent(['title' => 'Vidéo de l’équipe']);
    $content->origin = 'admin';
    $content->save();
    $user = User::factory()->create();
    $this->withToken(tokenFor($user));

    $this->getJson('/api/feed?feed=abonnements')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/feed')->assertOk()->assertJsonPath('data.0.team_followed', false);

    $this->postJson('/api/team/follow')->assertOk()->assertJsonPath('data.following', true);
    $this->getJson('/api/feed?feed=abonnements')->assertOk()->assertJsonPath('data.0.title', 'Vidéo de l’équipe')->assertJsonPath('data.0.team_followed', true);
    $this->getJson('/api/me')->assertJsonPath('data.follows_team', true)->assertJsonPath('data.following_count', 1);

    $this->deleteJson('/api/team/follow')->assertOk();
    $this->getJson('/api/feed?feed=abonnements')->assertOk()->assertJsonCount(0, 'data');
});

test('admin imported videos show Admin as their source', function () {
    $content = publishedContent(['title' => 'Import admin', 'author' => 'Une chaîne']);
    $content->origin = 'import';
    $content->save();
    $this->withToken(tokenFor(User::factory()->create()));

    $this->getJson('/api/feed')->assertOk()->assertJsonPath('data.0.by_admin', true)->assertJsonPath('data.0.creator', null);
});

test('a user sees the status of the contents they reported', function () {
    $content = publishedContent();
    $user = User::factory()->create();
    $this->withToken(tokenFor($user));

    $this->postJson("/api/contents/{$content->slug}/reports", ['reason' => 'misleading'])->assertCreated();
    $this->getJson('/api/me/reports')->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.title', $content->title)
        ->assertJsonPath('data.0.status', 'new')
        ->assertJsonPath('data.0.status_label', 'Nouveau');
});

test('under 13 cannot register and 13-14 need parental consent', function () {
    Notification::fake();
    $base = ['password' => 'MotDePasse12!', 'themes' => ['sciences', 'actus', 'tech'], 'accept_terms' => true];

    $this->postJson('/api/auth/register', $base + ['email' => 'kid@x.fr', 'pseudo' => 'kid', 'birthdate' => now()->subYears(10)->toDateString()])
        ->assertUnprocessable()->assertJsonPath('code', 'under_13');

    $this->postJson('/api/auth/register', $base + ['email' => 'teen@x.fr', 'pseudo' => 'teen13', 'birthdate' => now()->subYears(13)->subDay()->toDateString()])
        ->assertUnprocessable()->assertJsonValidationErrors('parent_email');

    $this->postJson('/api/auth/register', $base + ['email' => 'teen@x.fr', 'pseudo' => 'teen13', 'birthdate' => now()->subYears(13)->subDay()->toDateString(), 'parent_email' => 'parent@x.fr'])
        ->assertCreated()->assertJsonPath('data.status', 'pending_consent');

    $this->postJson('/api/auth/login', ['email' => 'teen@x.fr', 'password' => 'MotDePasse12!'])->assertForbidden()->assertJsonPath('code', 'consent_pending');

    // Le parent accepte avec le lien reçu.
    $token = 'jeton-de-test';
    $consent = ParentalConsent::first();
    $consent->forceFill(['token_hash' => hash('sha256', $token)])->save();
    $this->postJson("/api/parental-consents/{$token}/accept", ['legal_guardian' => true])->assertOk();

    expect(User::where('email', 'teen@x.fr')->first()->status)->toBe(UserStatus::Active);
    $this->postJson('/api/auth/login', ['email' => 'teen@x.fr', 'password' => 'MotDePasse12!'])->assertOk();
});

test('teens never see 18+ contents', function () {
    publishedContent(['title' => 'Tous publics']);
    publishedContent(['title' => 'Réservé aux majeurs', 'audience' => Audience::Adult]);
    $teen = User::factory()->teen()->create();

    $titles = collect($this->withToken(tokenFor($teen))->getJson('/api/feed')->assertOk()->json('data'))->pluck('title');
    expect($titles)->toContain('Tous publics')->not->toContain('Réservé aux majeurs');
});

test('the feed only shows short formats unless the setting is turned off', function () {
    publishedContent(['title' => 'Un short']);
    publishedContent(['title' => 'Vidéo longue', 'duration_seconds' => 900]);
    publishedContent(['title' => 'Un article', 'format' => ContentFormat::Article, 'provider' => VideoProvider::None]);
    $token = tokenFor(User::factory()->create());

    $titles = collect($this->withToken($token)->getJson('/api/feed')->assertOk()->json('data'))->pluck('title');
    expect($titles->all())->toBe(['Un short'])
        ->and($this->getJson('/api/feed')->json('data.0.is_short'))->toBeTrue();

    AppSetting::put('shorts_only_feed', false);
    expect($this->getJson('/api/feed')->json('data'))->toHaveCount(3);
});

test('like, save and quiz points are awarded once', function () {
    $content = publishedContent([], ['points' => 20, 'questions' => [['question' => 'Dormir aide-t-il ?', 'options' => ['Oui', 'Non'], 'correct_option' => 0]]]);
    $user = User::factory()->create();
    $this->withToken(tokenFor($user));

    $this->postJson("/api/contents/{$content->slug}/like")->assertOk()->assertJsonPath('data.count', 1);
    $this->postJson("/api/contents/{$content->slug}/like")->assertOk()->assertJsonPath('data.count', 1);
    $this->postJson("/api/contents/{$content->slug}/save")->assertOk();
    $this->getJson('/api/me/saved')->assertOk()->assertJsonCount(1, 'data');

    $this->getJson("/api/contents/{$content->slug}/quiz")->assertOk()->assertJsonPath('data.questions.0.correct_option', null);
    $this->postJson("/api/contents/{$content->slug}/quiz/answers", ['answers' => [0]])->assertOk()->assertJsonPath('data.points_awarded', 20);
    $this->postJson("/api/contents/{$content->slug}/quiz/answers", ['answers' => [0]])->assertOk()->assertJsonPath('data.points_awarded', 0);
    expect($user->fresh()->points)->toBe(20);
});

test('adults and teens can create a YouTube video with a quiz, sent for review', function () {
    Http::fake(['www.googleapis.com/*' => Http::response(['items' => [[
        'id' => 'dQw4w9WgXcQ',
        'snippet' => ['title' => 'Vidéo test', 'description' => 'Desc', 'channelId' => 'UC1', 'channelTitle' => 'Chaîne', 'thumbnails' => ['high' => ['url' => 'https://i.ytimg.com/x.jpg']]],
        'contentDetails' => ['duration' => 'PT1M30S'],
        'status' => ['embeddable' => true, 'privacyStatus' => 'public'],
        'statistics' => ['viewCount' => '10'],
    ]]])]);
    config(['services.youtube.key' => 'test']);
    app()->forgetInstance(YouTube::class);

    foreach ([User::factory()->create(), User::factory()->teen()->create()] as $creator) {
        $this->withToken(tokenFor($creator))->postJson('/api/contents', [
            'provider' => 'youtube', 'youtube_url' => 'https://youtu.be/dQw4w9WgXcQ', 'theme' => 'sciences', 'audience' => 'all',
            'quiz' => ['questions' => [['question' => 'Question ?', 'options' => ['A', 'B'], 'correct_option' => 1]]],
        ])->assertCreated()->assertJsonPath('data.status', 'pending')->assertJsonPath('data.duration_seconds', 90);
    }

    // Un mineur ne peut pas publier en 18+.
    $this->withToken(tokenFor(User::factory()->teen()->create()))->postJson('/api/contents', [
        'provider' => 'youtube', 'youtube_url' => 'dQw4w9WgXcQ', 'theme' => 'sciences', 'audience' => '18',
    ])->assertUnprocessable()->assertJsonValidationErrors('audience');

    expect(Content::count())->toBe(2)->and(Content::first()->quiz->questions)->toHaveCount(1);
});

test('a child session cannot create content nor reach account features', function () {
    $parent = User::factory()->create();
    $this->withToken(tokenFor($parent));
    $childId = $this->postJson('/api/children', ['name' => 'Camille', 'age' => 8, 'exit_code' => '1234', 'exit_code_confirmation' => '1234', 'themes' => ['sciences']])
        ->assertCreated()->json('data.id');

    $childToken = $this->postJson("/api/children/{$childId}/session")->assertCreated()->json('data.token');
    publishedContent();
    publishedContent(['title' => 'Pour les ados', 'audience' => Audience::Teen]);

    $this->app['auth']->forgetGuards();
    $this->withToken($childToken);
    $this->postJson('/api/contents', ['provider' => 'none', 'title' => 'x', 'theme' => 'sciences', 'audience' => 'all'])->assertForbidden()->assertJsonPath('code', 'child_session');
    $this->getJson('/api/me')->assertForbidden();
    $this->getJson('/api/conversations')->assertForbidden();
    $feed = $this->getJson('/api/child-session/feed')->assertOk()->json('data.items');
    expect(collect($feed)->pluck('title')->all())->toBe(['Pourquoi notre cerveau oublie-t-il ?']);

    $this->postJson('/api/child-session/exit', ['code' => '0000'])->assertUnprocessable();
    $this->postJson('/api/child-session/exit', ['code' => '1234'])->assertOk();
    $this->app['auth']->forgetGuards();
    $this->getJson('/api/child-session/feed')->assertUnauthorized();
});

test('parents cannot see other families children', function () {
    $other = User::factory()->create();
    $child = new ChildProfile(['name' => 'Noé', 'age' => 11]);
    $other->children()->save($child);

    $this->withToken(tokenFor(User::factory()->create()))->getJson("/api/children/{$child->id}")->assertNotFound();
});

test('teens cannot manage child profiles', function () {
    $this->withToken(tokenFor(User::factory()->teen()->create()))->getJson('/api/children')->assertForbidden();
});

test('messages require a mutual follow and no adult-minor contact', function () {
    $a = User::factory()->create();
    $b = User::factory()->create();
    $teen = User::factory()->teen()->create();

    $this->withToken(tokenFor($a))->postJson('/api/conversations', ['user_id' => $b->id])->assertForbidden();

    $a->following()->attach([$b->id, $teen->id]);
    $b->following()->attach($a->id);
    $teen->following()->attach($a->id);

    $this->postJson('/api/conversations', ['user_id' => $teen->id])->assertForbidden();
    $id = $this->postJson('/api/conversations', ['user_id' => $b->id])->assertCreated()->json('data.id');
    $this->postJson("/api/conversations/{$id}/messages", ['body' => 'Salut !'])->assertCreated();

    $this->app['auth']->forgetGuards();
    $this->withToken(tokenFor($b))->getJson('/api/conversations')->assertOk()->assertJsonPath('meta.unread_total', 1);
    $this->withToken(tokenFor($teen))->getJson("/api/conversations/{$id}/messages")->assertNotFound();
});

test('suspended accounts are rejected and lose their token', function () {
    $user = User::factory()->create();
    $token = tokenFor($user);
    $user->status = UserStatus::Suspended;
    $user->save();

    $this->withToken($token)->getJson('/api/me')->assertForbidden();
    expect($user->tokens()->count())->toBe(0);
});

test('account deletion requires the password', function () {
    $user = User::factory()->create();
    $this->withToken(tokenFor($user))->deleteJson('/api/me', ['password' => 'faux'])->assertUnprocessable();
    $this->deleteJson('/api/me', ['password' => 'password1'])->assertOk();
    expect(User::find($user->id))->toBeNull();
});

test('YouTube ids are extracted from common URLs', function (string $url) {
    expect(YouTube::extractId($url))->toBe('dQw4w9WgXcQ');
})->with([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://m.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'dQw4w9WgXcQ',
]);
