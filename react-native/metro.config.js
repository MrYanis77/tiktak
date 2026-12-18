const http = require('node:http');

const { getDefaultConfig } = require('expo/metro-config');
const { withUniwindConfig } = require('uniwind/metro');

const config = getDefaultConfig(__dirname);

/**
 * Relais de développement : Metro transmet au serveur Laravel local
 *  - /api/* et /storage/* (l'API de l'application),
 *  - /admin, /build/* (le back-office et ses fichiers compilés), /accord-parental/* et /c/* (pages publiques).
 * L'application et le back-office sont ainsi joignables à la même adresse que celle qui sert l'app — y compris
 * à travers le tunnel Expo (`expo start --tunnel`) depuis le téléphone, quand le Wi-Fi isole le téléphone du PC.
 * Cible : LARAVEL_URL (par défaut http://127.0.0.1:8000). Redémarrer Metro après toute modification de ce fichier.
 */
const LARAVEL = new URL(process.env.LARAVEL_URL || 'http://127.0.0.1:8000');
const PROXIED = /^\/(api\/|storage\/|admin(\/|\?|$)|build\/|accord-parental\/|c\/)/;

const previousEnhance = config.server?.enhanceMiddleware;

config.server = {
  ...config.server,
  enhanceMiddleware: (metroMiddleware, server) => {
    const base = previousEnhance ? previousEnhance(metroMiddleware, server) : metroMiddleware;

    return (req, res, next) => {
      if (!PROXIED.test(req.url || '')) return base(req, res, next);

      // Adresse d'origine transmise à Laravel (X-Forwarded-*) : redirections et liens restent sur l'adresse de l'app.
      const headers = {
        ...req.headers,
        host: LARAVEL.host,
        'x-forwarded-host': req.headers['x-forwarded-host'] || req.headers.host,
        'x-forwarded-proto': req.headers['x-forwarded-proto'] || 'http',
      };
      const upstream = http.request(
        { hostname: LARAVEL.hostname, port: LARAVEL.port || 80, path: req.url, method: req.method, headers },
        (response) => {
          res.writeHead(response.statusCode || 502, response.headers);
          response.pipe(res);
        },
      );
      upstream.on('error', () => {
        if (res.headersSent) return res.end();
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Le serveur Laravel ne répond pas. Lance « php artisan serve » dans C:\\AppPHP.', code: 'laravel_down' }));
      });
      req.pipe(upstream);
    };
  },
};

// withUniwindConfig doit rester le wrapper le plus externe.
module.exports = withUniwindConfig(config, {
  cssEntryFile: './src/global.css',
  dtsFile: './src/uniwind-types.d.ts',
});
