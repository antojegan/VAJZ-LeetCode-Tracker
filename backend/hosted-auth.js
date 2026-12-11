import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const cookieOptions = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' };
const nonce = () => randomBytes(32).toString('base64url');

export function requireGoogleSignIn(app) {
  const origin = process.env.VAJZ_PUBLIC_ORIGIN;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const signingKey = process.env.VAJZ_SESSION_SECRET;
  const allowed = new Set((process.env.VAJZ_ALLOWED_EMAILS || '').split(',').map(email => email.trim().toLowerCase()).filter(Boolean));

  app.get('/healthz', (_req, res) => res.status(200).send('ok'));
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    next();
  });
  if (!origin || !clientId || !clientSecret || !signingKey || signingKey.length < 32 || !allowed.size) {
    app.use((_req, res) => res.status(503).send('VAJZ sign-in is being configured.'));
    return;
  }
  if (origin !== new URL(origin).origin || !origin.startsWith('https://')) {
    throw new Error('VAJZ_PUBLIC_ORIGIN must be an HTTPS origin without a trailing slash');
  }
  const redirectUri = origin + '/auth/google/callback';
  const sign = value => createHmac('sha256', signingKey).update(value).digest('base64url');
  const equal = (a, b) => typeof a === 'string' && typeof b === 'string'
    && Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
  const readCookie = (req, key) => req.headers.cookie?.split(/; */).find(part => part.startsWith(key + '='))?.slice(key.length + 1);
  const seal = obj => {
    const payload = Buffer.from(JSON.stringify(obj)).toString('base64url');
    return payload + '.' + sign(payload);
  };
  const open = token => {
    if (!token) return null;
    const [payload, signature] = token.split('.');
    if (!equal(signature, sign(payload))) return null;
    try {
      const value = JSON.parse(Buffer.from(payload, 'base64url').toString());
      return value.expires > Date.now() ? value : null;
    } catch {
      return null;
    }
  };

  app.get('/login', (_req, res) => {
    res.type('html').send('<!doctype html><html lang="en"><meta charset="utf-8"><title>VAJZ - LeetCode Tracker</title><h1>VAJZ - LeetCode Tracker</h1><p><a href="/auth/google">Sign in with Google</a></p></html>');
  });
  app.get('/auth/google', (_req, res) => {
    const state = nonce();
    const verifier = nonce();
    const expires = Date.now() + 10 * 60 * 1000;
    res.cookie('__Host-vajz-oauth', seal({ state, verifier, expires }), { ...cookieOptions, maxAge: 10 * 60 * 1000 });
    const params = new URLSearchParams({
      client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'openid email',
      state, prompt: 'select_account', code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url')
    });
    res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + params);
  });
  app.get('/auth/google/callback', async (req, res) => {
    const flow = open(readCookie(req, '__Host-vajz-oauth'));
    res.clearCookie('__Host-vajz-oauth', cookieOptions);
    if (!flow || !equal(req.query.state, flow.state) || typeof req.query.code !== 'string') {
      return res.status(400).send('Sign-in expired. Return to /login and try again.');
    }
    try {
      const exchange = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', signal: AbortSignal.timeout(10000),
        body: new URLSearchParams({
          code: req.query.code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri,
          grant_type: 'authorization_code', code_verifier: flow.verifier
        })
      });
      if (!exchange.ok) throw new Error('Token exchange failed');
      const tokens = await exchange.json();
      const response = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: 'Bearer ' + tokens.access_token }, signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error('User info request failed');
      const profile = await response.json();
      const email = typeof profile.email === 'string' ? profile.email.toLowerCase() : '';
      if (profile.email_verified !== true || !allowed.has(email)) {
        return res.status(403).send('This Google account is not on the VAJZ access list.');
      }
      const maxAge = 8 * 60 * 60 * 1000;
      res.cookie('__Host-vajz-session', seal({ email, expires: Date.now() + maxAge }), { ...cookieOptions, maxAge });
      return res.redirect('/');
    } catch {
      return res.status(502).send('Google sign-in did not complete. Return to /login and try again.');
    }
  });
  app.use((req, res, next) => {
    const session = open(readCookie(req, '__Host-vajz-session'));
    if (!allowed.has(session?.email)) {
      if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Sign in required' });
      return res.redirect('/login');
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('origin') !== origin) {
      return res.status(403).send('Request origin is not permitted.');
    }
    next();
  });
  app.post('/auth/logout', (_req, res) => {
    res.clearCookie('__Host-vajz-session', cookieOptions);
    res.redirect(303, '/login');
  });
}
