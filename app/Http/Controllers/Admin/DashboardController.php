<?php

namespace App\Http\Controllers\Admin;

use App\Models\ActivityLog;
use App\Models\ChildProfile;
use App\Models\Comment;
use App\Models\Content;
use App\Models\ContentView;
use App\Models\Message;
use App\Models\ParentalConsent;
use App\Models\QuizAttempt;
use App\Models\Report;
use App\Models\User;
use App\Services\YouTube;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/** Tableau de bord : chiffres clés et éléments à traiter. */
class DashboardController extends AdminController
{
    /** Tableau de bord : chiffres clés, contenus à valider et derniers signalements. */
    public function __invoke(YouTube $youtube): Response
    {
        $days = collect(range(13, 0))->map(fn ($d) => today()->subDays($d));

        $signups = User::where('created_at', '>=', today()->subDays(13))
            ->selectRaw('DATE(created_at) as d, COUNT(*) as n')->groupBy('d')->pluck('n', 'd');
        $views = ContentView::where('viewed_on', '>=', today()->subDays(13))
            ->selectRaw('viewed_on as d, COUNT(*) as n')->groupBy('d')->pluck('n', 'd');

        return Inertia::render('admin/dashboard', [
            'stats' => [
                'users' => User::whereIn('role', ['adult', 'teen'])->count(),
                'adults' => User::where('role', 'adult')->count(),
                'teens' => User::where('role', 'teen')->count(),
                'children' => ChildProfile::count(),
                'contents' => Content::count(),
                'published' => Content::where('status', 'published')->count(),
                'pending' => Content::where('status', 'pending')->count(),
                'reports_open' => Report::whereIn('status', ['new', 'in_progress'])->count(),
                'consents_pending' => ParentalConsent::where('status', 'pending')->where('expires_at', '>', now())->count(),
                'comments' => Comment::count(),
                'messages' => Message::count(),
                'quiz_attempts' => QuizAttempt::count(),
                'views_today' => ContentView::whereDate('viewed_on', today())->count(),
                'suspended' => User::where('status', 'suspended')->count(),
            ],
            'series' => $days->map(fn ($d) => [
                'date' => $d->format('d/m'),
                'signups' => (int) ($signups[$d->toDateString()] ?? 0),
                'views' => (int) ($views[$d->toDateString()] ?? 0),
            ])->values(),
            'top_contents' => Content::where('status', 'published')->orderByDesc('views_count')->limit(5)
                ->get(['slug', 'title', 'views_count', 'likes_count']),
            'by_theme' => Content::join('themes', 'themes.id', '=', 'contents.theme_id')
                ->groupBy('themes.label', 'themes.color')->select('themes.label', 'themes.color', DB::raw('COUNT(*) as total'))
                ->orderByDesc('total')->get(),
            'recent_activity' => ActivityLog::with('user:id,pseudo')->latest('id')->limit(8)->get()
                ->map(fn ($l) => ['action' => $l->action, 'user' => $l->user?->pseudo, 'at' => $l->created_at?->diffForHumans()]),
            'youtube_configured' => $youtube->isConfigured(),
        ]);
    }
}
