@extends('public.layout')

@section('title', $content->title)

@section('content')
    @if ($content->thumbnail())
        <img src="{{ $content->thumbnail() }}" alt="">
    @endif
    <p>{{ $content->theme?->label }} · {{ $content->audience->label() }} · {{ $content->durationLabel() }}</p>
    <h1>{{ $content->title }}</h1>
    @if ($content->summary)
        <p>{{ \Illuminate\Support\Str::limit($content->summary, 280) }}</p>
    @endif
    <a class="btn btn-primary" href="{{ $appUrl }}">Ouvrir dans l’application</a>
@endsection
