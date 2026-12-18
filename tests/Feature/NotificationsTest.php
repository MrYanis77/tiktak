<?php

use App\Enums\Audience;
use App\Enums\ContentFormat;
use App\Enums\ContentStatus;
use App\Enums\VideoProvider;
use App\Models\AppSetting;
use App\Models\Comment;
use App\Models\Content;
use App\Models\Report;
use App\Models\Theme;
use App\Models\User;
use Database\Seeders\ThemeSeeder;
use Illuminate\Routing\Middleware\ThrottleRequests;

beforeEach(function () {
    $this->seed(ThemeSeeder::class);
    $this->withoutMiddleware(ThrottleRequests::class);
});

function apiToken(User $user): string
{
    app('auth')->forgetGuards();

    return $user->createToken('test', ['account'])->plainTextToken;
}

function userVideo(User $creator, array $attrs = []): Content
{
    $content = new Content(array_merge([
        'title' => 'Ma vidéo sur les volcans', 'format' => ContentFormat::Video, 'provider' => VideoProvider::YouTube,
        'youtube_id' => 'SKEI-PmFMtE', 'audience' => Audience::All, 'theme_id' => Theme::where('slug', 'sciences')->value('id'), 'duration_seconds' => 60,
    ], $attrs));
    $content->creator()->associate($creator);
    $content->save();

    return $content;
}

/** @return list<array<string, mixed>> */
function notificationsOf(User $user): array
{
    return test()->withToken(apiToken($user))->getJson('/api/me/notifications')->assertOk()->json('data');
}

test('admin decisions on a video notify its creator with the reason and keep a history', function () {
    $admin = User::factory()->admin()->create();
    $creator = User::factory()->create();
    $content = userVideo($creator);

    $this->actingAs($admin)->post("/admin/contenus/{$content->slug}/reject", ['reason' => 'Sources manquantes'])->assertSessionHasNoErrors();
    expect($content->fresh()->status)->toBe(ContentStatus::Rejected);

    $this->actingAs($admin)->post("/admin/contenus/{$content->slug}/publish", ['audience' => '13']);
    $this->actingAs($admin)->post("/admin/contenus/{$content->slug}/hide", ['reason' => 'Signalée à plusieurs reprises']);

    $list = notificationsOf($creator);
    expect(collect($list)->pluck('title')->all())->toBe(['Ta vidéo a été masquée', 'Ta vidéo est publiée', 'Ta vidéo a été refusée'])
        ->and($list[2]['reason'])->toBe('Sources manquantes')
        ->and($list[0]['link'])->toBe(['type' => 'creation', 'id' => $content->slug]);

    // Statut et motif visibles dans « Mes créations », avec l'historique des décisions.
    $this->withToken(apiToken($creator))->getJson("/api/me/contents/{$content->slug}")->assertOk()
        ->assertJsonPath('data.status', 'hidden')
        ->assertJsonPath('data.rejection_reason', 'Signalée à plusieurs reprises')
        ->assertJsonPath('data.history.0.action', 'Masquée')
        ->assertJsonPath('data.history.2.reason', 'Sources manquantes');

    $this->actingAs($admin)->delete("/admin/contenus/{$content->slug}", ['reason' => 'Contenu dangereux']);
    expect(notificationsOf($creator)[0])->toMatchArray(['title' => 'Ta vidéo a été supprimée', 'reason' => 'Contenu dangereux', 'link' => null]);
});

test('moderated comments and profile changes notify the user', function () {
    $admin = User::factory()->admin()->create();
    $user = User::factory()->create(['daily_video_quota' => 20]);
    $content = userVideo(User::factory()->create());
    $content->publish();
    $comment = new Comment(['body' => 'Un commentaire limite']);
    $comment->user()->associate($user);
    $content->comments()->save($comment);

    $this->actingAs($admin)->post("/admin/commentaires/{$comment->id}/toggle", ['reason' => 'Propos insultants']);
    $this->actingAs($admin)->put("/admin/comptes/{$user->id}", [
        'pseudo' => 'NouveauPseudo', 'email' => $user->email, 'role' => 'adult', 'daily_video_quota' => 8,
        'leaderboard_opt_in' => true, 'allow_messages' => true,
    ])->assertSessionHasNoErrors();

    $list = notificationsOf($user);
    expect($list[0]['title'])->toBe('Ton profil a été modifié par l’équipe Tik Tak')
        ->and($list[0]['body'])->toContain('pseudonyme')->toContain('quota de vidéos par jour')->toContain('de 20 à 8')
        ->and($list[1])->toMatchArray(['title' => 'Ton commentaire a été masqué', 'reason' => 'Propos insultants']);
    expect($user->fresh()->daily_video_quota)->toBe(8);
});

test('the admin cannot set a video quota above the profile maximum', function () {
    $admin = User::factory()->admin()->create();
    $teen = User::factory()->teen()->create();

    $this->actingAs($admin)->put("/admin/comptes/{$teen->id}", [
        'pseudo' => $teen->pseudo, 'email' => $teen->email, 'role' => 'teen', 'daily_video_quota' => 45,
        'leaderboard_opt_in' => true, 'allow_messages' => true,
    ])->assertSessionHasErrors(['daily_video_quota' => 'Le quota ne peut pas dépasser 30 vidéos par jour pour ce profil.']);

    $this->actingAs($admin)->put('/admin/parametres', ['digest_size' => 0] + array_map(fn ($d) => $d['value'], AppSetting::DEFAULTS))
        ->assertSessionHasErrors('digest_size');
    $this->actingAs($admin)->put('/admin/parametres', ['digest_size' => 6] + array_map(fn ($d) => $d['value'], AppSetting::DEFAULTS))
        ->assertSessionHasNoErrors();
    expect(AppSetting::get('digest_size'))->toBe(6);
});

test('comments, replies, messages and new followers notify the right people', function () {
    $creator = User::factory()->create(['pseudo' => 'Createur']);
    $fan = User::factory()->create(['pseudo' => 'Fan']);
    $content = userVideo($creator);
    $content->publish();

    $commentId = $this->withToken(apiToken($fan))->postJson("/api/contents/{$content->slug}/comments", ['body' => 'Super vidéo !'])->assertCreated()->json('data.id');
    $this->withToken(apiToken($creator))->postJson("/api/contents/{$content->slug}/comments", ['body' => 'Merci !', 'parent_id' => $commentId])->assertCreated();

    expect(notificationsOf($creator)[0])->toMatchArray(['kind' => 'comment', 'title' => '@Fan a commenté ta vidéo', 'link' => ['type' => 'content', 'id' => $content->slug]]);
    expect(notificationsOf($fan)[0])->toMatchArray(['kind' => 'reply', 'title' => '@Createur a répondu à ton commentaire']);

    // Abonnement mutuel puis message privé.
    $this->withToken(apiToken($fan))->postJson("/api/users/{$creator->id}/follow")->assertOk();
    $this->withToken(apiToken($creator))->postJson("/api/users/{$fan->id}/follow")->assertOk();
    expect(notificationsOf($creator)[0]['title'])->toBe('@Fan te suit');

    $conv = $this->withToken(apiToken($fan))->postJson('/api/conversations', ['user_id' => $creator->id])->json('data.id');
    $this->withToken(apiToken($fan))->postJson("/api/conversations/{$conv}/messages", ['body' => 'Coucou'])->assertCreated();

    $token = apiToken($creator);
    $this->withToken($token)->getJson('/api/me/notifications/unread-count')->assertOk()->assertJsonPath('data.unread', 3);
    $first = $this->withToken($token)->getJson('/api/me/notifications')->json('data.0');
    expect($first)->toMatchArray(['kind' => 'message', 'read' => false, 'link' => ['type' => 'conversation', 'id' => $conv]]);

    // Ouvrir la conversation marque la notification du message comme lue.
    $this->withToken($token)->getJson("/api/conversations/{$conv}/messages")->assertOk();
    $this->withToken($token)->getJson('/api/me/notifications/unread-count')->assertJsonPath('data.unread', 2);

    $other = $this->withToken($token)->getJson('/api/me/notifications')->json('data.1.id');
    $this->withToken($token)->postJson("/api/me/notifications/{$other}/read")->assertOk()->assertJsonPath('data.read', true);
    $this->withToken($token)->deleteJson("/api/me/notifications/{$other}/read")->assertOk()->assertJsonPath('data.read', false);
    $this->withToken($token)->postJson('/api/me/notifications/read-all')->assertOk();
    $this->withToken($token)->getJson('/api/me/notifications/unread-count')->assertJsonPath('data.unread', 0);

    // Les notifications des autres comptes ne sont pas accessibles.
    $this->withToken(apiToken($fan))->postJson("/api/me/notifications/{$other}/read")->assertNotFound();
});

test('a blocked account can no longer message nor follow the person who blocked it', function () {
    $lina = User::factory()->create();
    $troll = User::factory()->create();
    $lina->following()->attach($troll->id);
    $troll->following()->attach($lina->id);
    $conv = $this->withToken(apiToken($troll))->postJson('/api/conversations', ['user_id' => $lina->id])->json('data.id');

    $this->withToken(apiToken($lina))->postJson("/api/users/{$troll->id}/reports", ['reason' => 'harassment', 'details' => 'Messages insistants'])->assertCreated();
    $this->withToken(apiToken($lina))->postJson("/api/users/{$troll->id}/block")->assertOk()->assertJsonPath('data.blocked', true);

    $this->withToken(apiToken($troll))->postJson("/api/conversations/{$conv}/messages", ['body' => 'Réponds !'])->assertForbidden()
        ->assertJsonPath('message', 'Tu ne peux pas écrire à ce compte.');
    $this->withToken(apiToken($troll))->postJson("/api/users/{$lina->id}/follow")->assertForbidden();
    $this->withToken(apiToken($lina))->getJson("/api/conversations/{$conv}/messages")->assertOk()->assertJsonPath('data.blocked_by_me', true);
    $this->withToken(apiToken($lina))->getJson('/api/me/blocks')->assertOk()->assertJsonPath('data.0.id', $troll->id);

    // Le signalement apparaît dans le back-office.
    expect(Report::where('reportable_type', 'user')->where('reportable_id', $troll->id)->value('details'))->toBe('Messages insistants');

    $this->withToken(apiToken($lina))->deleteJson("/api/users/{$troll->id}/block")->assertOk();
    $this->withToken(apiToken($lina))->getJson("/api/users/{$troll->id}")->assertOk()->assertJsonPath('data.is_blocked', false);
});

test('registration reports an e-mail or pseudonym already in use', function () {
    User::factory()->create(['email' => 'lina@x.fr', 'pseudo' => 'LinaCurieuse']);

    $this->postJson('/api/auth/check', ['email' => 'LINA@x.fr', 'pseudo' => 'LinaCurieuse'])->assertUnprocessable()
        ->assertJsonPath('errors.email.0', 'Cette adresse e-mail est déjà utilisée par un compte Tik Tak. Connecte-toi ou utilise une autre adresse.')
        ->assertJsonPath('errors.pseudo.0', 'Ce pseudonyme est déjà utilisé. Choisis-en un autre.');
    $this->postJson('/api/auth/check', ['email' => 'nouveau@x.fr', 'pseudo' => 'Nouveau'])->assertOk();

    $this->postJson('/api/auth/register', [
        'email' => 'lina@x.fr', 'pseudo' => 'LinaCurieuse', 'password' => 'MotDePasse12!', 'birthdate' => '1990-01-01',
        'themes' => ['sciences', 'actus', 'tech'], 'accept_terms' => true,
    ])->assertJsonValidationErrors(['email', 'pseudo']);
    expect(User::count())->toBe(1);
});

test('a view is counted once a day and returned to the app', function () {
    $user = User::factory()->create();
    $content = userVideo(User::factory()->create());
    $content->publish();
    $token = apiToken($user);

    $this->withToken($token)->postJson("/api/contents/{$content->slug}/progress", ['seconds' => 3])->assertOk()->assertJsonPath('data.views', 1);
    $this->withToken($token)->postJson("/api/contents/{$content->slug}/progress", ['seconds' => 15])->assertOk()->assertJsonPath('data.views', 1);
});
