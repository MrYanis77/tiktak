<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>@yield('title') · Tik Tak</title>
    <style>
        :root { --bg:#ffffff; --surface:#f5f5f3; --ink:#111111; --muted:#6b6b6b; --accent:#2453ff; --ok:#14866d; --danger:#c8283b; }
        @media (prefers-color-scheme: dark) { :root { --bg:#0c0c0e; --surface:#1a1a1d; --ink:#f4f4f5; --muted:#a1a1aa; --accent:#6d8bff; --ok:#4ce3b0; --danger:#ff7b8a; } }
        * { box-sizing: border-box; }
        body { margin:0; background:var(--bg); color:var(--ink); font:16px/1.5 Inter, system-ui, -apple-system, sans-serif; }
        main { max-width:480px; margin:0 auto; padding:40px 16px; display:flex; flex-direction:column; gap:20px; }
        .brand { font-weight:700; font-size:24px; letter-spacing:-.5px; }
        h1 { font-size:26px; line-height:1.2; letter-spacing:-.6px; margin:0; }
        p { margin:0; color:var(--muted); }
        .card { background:var(--surface); border-radius:18px; padding:16px; display:flex; flex-direction:column; gap:10px; }
        .btn { display:block; width:100%; text-align:center; border:0; border-radius:14px; padding:15px; font:600 16px Inter, system-ui, sans-serif; cursor:pointer; text-decoration:none; }
        .btn-primary { background:var(--ink); color:var(--bg); }
        .btn-ghost { background:transparent; color:var(--ink); }
        label { display:flex; gap:10px; align-items:flex-start; color:var(--ink); }
        input[type=checkbox] { width:20px; height:20px; margin-top:2px; accent-color: var(--ink); }
        .ok { color:var(--ok); font-weight:600; } .error { color:var(--danger); }
        img { width:100%; border-radius:18px; aspect-ratio:16/9; object-fit:cover; background:var(--surface); }
        ul { margin:0; padding-left:20px; }
    </style>
</head>
<body>
<main>
    <div class="brand">Tik Tak</div>
    @yield('content')
</main>
</body>
</html>
