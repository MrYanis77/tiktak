@extends('public.layout')

@section('title', 'Accord du parent')

@section('content')
    <h1>Autoriser le compte de {{ $consent->teen->pseudo }}</h1>

    @if ($consent->status->value === 'accepted')
        <p class="ok">Merci, votre accord a été enregistré : le compte est activé.</p>
    @elseif ($consent->status->value === 'refused')
        <p>Vous avez refusé la demande. Le compte reste inactif.</p>
    @elseif (! $consent->isOpen())
        <p class="error">Ce lien a expiré. Votre enfant peut vous renvoyer une demande depuis l’application.</p>
    @else
        <p>{{ $consent->teen->pseudo }}, {{ $consent->teen->age() }} ans, souhaite utiliser Tik Tak et vous a demandé votre accord.</p>
        <div class="card">
            <ul>
                <li>Un espace adapté aux 13–17 ans, vidéos classées par âge</li>
                <li>Aucun contenu 18+</li>
                <li>Pseudonyme public sans photo, retrait possible à tout moment</li>
                <li>Pas de messages privés avec des adultes</li>
            </ul>
        </div>

        <form method="POST" action="{{ route('parental-consent.answer', $token) }}" style="display:flex;flex-direction:column;gap:14px">
            @csrf
            <label><input type="checkbox" name="legal_guardian" value="1" required> Je suis son représentant légal</label>
            @error('legal_guardian') <p class="error">{{ $message }}</p> @enderror
            <button class="btn btn-primary" name="decision" value="accept">Donner mon accord</button>
        </form>
        <form method="POST" action="{{ route('parental-consent.answer', $token) }}">
            @csrf
            <button class="btn btn-ghost" name="decision" value="refuse">Refuser la demande</button>
        </form>
        <p style="text-align:center">Sans accord, le compte reste inactif.</p>
    @endif
@endsection
