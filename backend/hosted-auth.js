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
    res.type('html').send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f05136">
<title>Sign in · VAJZ - LeetCode Tracker</title>
<style>
:root{color-scheme:light;--ink:#332e2a;--muted:#615651;--accent:#f05136;--cta:#ad311d}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:28px;background:radial-gradient(ellipse at 15% 14%,#ffe8dd,transparent 55%),#f5f0ea;color:var(--ink);font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.login{width:min(100%,880px);display:grid;grid-template-columns: .95fr 1.05fr;border:1px solid #e9d9d0;border-radius:26px;overflow:hidden;background:#fff;box-shadow:0 25px 70px #332e2a1a}
.emblem{display:grid;place-items:center;min-height:452px;padding:36px;background:radial-gradient(circle at 32% 22%,#ffece4,transparent 53%),linear-gradient(155deg,#fff5f1 8%,#ffc3b0 100%)}
.emblem img{display:block;width:min(100%,220px);height:auto;border-radius:50%;box-shadow:0 18px 46px #782e2138}
.content{align-self:center;padding:52px clamp(30px,6vw,68px)}
.company{display:block;width:185px;max-width:100%;height:auto;margin:0 0 32px}
h1{font-size:clamp(2rem,4vw,3rem);line-height:1.08;letter-spacing:-.038em;margin:0}
p{line-height:1.55;color:var(--muted);margin:18px 0 26px}
.button{display:inline-flex;justify-content:center;align-items:center;min-height:50px;padding:12px 22px;border-radius:12px;background:var(--cta);color:#fff;text-decoration:none;font-weight:700}
.button:hover{background:#8f2919}
.button:focus-visible{outline:3px solid var(--accent);outline-offset:4px}
@media(max-width:640px){body{padding:18px}.login{grid-template-columns:1fr}.emblem{min-height:0;padding:25px}.emblem img{width:105px}.content{padding:32px 26px}.company{margin-bottom:23px}.button{width:100%}}
</style>
</head>
<body>
<main class="login" aria-labelledby="login-title">
  <div class="emblem"><img src="data:image/webp;base64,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" width="220" height="220" alt="VAJZ logo"></div>
  <section class="content">
    <img class="company" src="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iOTc4IiBoZWlnaHQ9IjEyNCIgdmlld0JveD0iMCAwIDk3OCAxMjQiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGZpbGwtcnVsZT0iZXZlbm9kZCIgY2xpcC1ydWxlPSJldmVub2RkIiBkPSJNMTY0IDNIMjQzLjA3VjI3SDE4OS45NjhWNTFIMjM5LjA3NVY3NUgxODkuOTY4VjEyMUgxNjRWM1pNMjkxLjM0NSAzSDMxMi44MTlMMzY0LjA4OSAxMjFIMzM0Ljc5MkwzMjQuNjM3IDk2SDI3OC44NkwyNjkuMDM5IDEyMUgyNDAuNDA3TDI5MS4zNDUgM1pNMzAxLjMzMyAzNy4zMzMzTDI4Ny4wMTcgNzRIMzE1LjgxNUwzMDEuMzMzIDM3LjMzMzNaTTQ1Mi45ODEgMzMuNjY2N0M0NTAuNDI4IDMwLjU1NTUgNDQ3LjI5MyAyOC4xNjY3IDQ0My41NzYgMjYuNUM0MzkuODU4IDI0LjgzMzMgNDM1LjU1OCAyNCA0MzAuNjc1IDI0QzQyNS43OTIgMjQgNDIxLjI3IDI0Ljk0NDQgNDE3LjEwOCAyNi44MzMzQzQxMi45NDYgMjguNzIyMiA0MDkuMzQgMzEuMzYxMSA0MDYuMjg4IDM0Ljc1QzQwMy4yMzYgMzguMTM4OSA0MDAuODUgNDIuMTY2NiAzOTkuMTMgNDYuODMzM0MzOTcuNDEgNTEuNSAzOTYuNTUgNTYuNTU1NSAzOTYuNTUgNjJDMzk2LjU1IDY3LjU1NTYgMzk3LjQxIDcyLjYzODkgMzk5LjEzIDc3LjI1QzQwMC44NSA4MS44NjExIDQwMy4yMDggODUuODYxMSA0MDYuMjA1IDg5LjI1QzQwOS4yMDEgOTIuNjM4OSA0MTIuNzI0IDk1LjI3NzggNDE2Ljc3NSA5Ny4xNjY3QzQyMC44MjYgOTkuMDU1NiA0MjUuMTgxIDEwMCA0MjkuODQyIDEwMEM0MzUuMTY5IDEwMCA0MzkuODg2IDk4Ljg4ODkgNDQzLjk5MiA5Ni42NjY3QzQ0OC4wOTggOTQuNDQ0NCA0NTEuNDgzIDkxLjMzMzQgNDU0LjE0NiA4Ny4zMzMzTDQ3NS43ODYgMTAzLjVDNDcwLjc5MyAxMTAuNSA0NjQuNDY3IDExNS42NjcgNDU2LjgxIDExOUM0NDkuMTUyIDEyMi4zMzMgNDQxLjI3MyAxMjQgNDMzLjE3MiAxMjRDNDIzLjk2MSAxMjQgNDE1LjQ3MSAxMjIuNTU2IDQwNy43MDMgMTE5LjY2N0MzOTkuOTM0IDExNi43NzggMzkzLjIyIDExMi42MzkgMzg3LjU2MSAxMDcuMjVDMzgxLjkwMSAxMDEuODYxIDM3Ny40OSA5NS4zMzM0IDM3NC4zMjcgODcuNjY2N0MzNzEuMTY0IDgwIDM2OS41ODMgNzEuNDQ0NSAzNjkuNTgzIDYyQzM2OS41ODMgNTIuNTU1NSAzNzEuMTY0IDQ0IDM3NC4zMjcgMzYuMzMzM0MzNzcuNDkgMjguNjY2NiAzODEuOTAxIDIyLjEzODkgMzg3LjU2MSAxNi43NUMzOTMuMjIgMTEuMzYxMSAzOTkuOTM0IDcuMjIyMjQgNDA3LjcwMyA0LjMzMzMzQzQxNS40NzEgMS40NDQ0MyA0MjMuOTYxIDAgNDMzLjE3MiAwQzQzNi41MDEgMCA0MzkuOTY5IDAuMzA1NTUzIDQ0My41NzYgMC45MTY2NjdDNDQ3LjE4MiAxLjUyNzc4IDQ1MC43MzQgMi40OTk5OSA0NTQuMjI5IDMuODMzMzNDNDU3LjcyNSA1LjE2NjY3IDQ2MS4wODIgNi45NDQ0MyA0NjQuMyA5LjE2NjY3QzQ2Ny41MTkgMTEuMzg4OSA0NzAuNDA0IDE0LjExMTEgNDcyLjk1NyAxNy4zMzMzTDQ1Mi45ODEgMzMuNjY2N1pNNDkwLjkzNSAzSDU3MS4wMDRWMjdINTE2LjkwM1Y0OUg1NjguMDA3VjczSDUxNi45MDNWOTdINTc0VjEyMUg0OTAuOTM1VjNaIiBmaWxsPSJibGFjayIvPgo8cGF0aCBmaWxsLXJ1bGU9ImV2ZW5vZGQiIGNsaXAtcnVsZT0iZXZlbm9kZCIgZD0iTTI2IDBIMFYyNlY1MlY3OEgyNlY1Mkg1MlYyNkg3OFYwSDUySDI2WiIgZmlsbD0iI0YwNTEzNiIvPgo8cGF0aCBmaWxsLXJ1bGU9ImV2ZW5vZGQiIGNsaXAtcnVsZT0iZXZlbm9kZCIgZD0iTTEyNCAyMEg5OFY0Nkg3MlY3Mkg0NlY5OEgyMFYxMjRINDZINzJIOThIMTI0Vjk4VjcyVjQ2VjIwWiIgZmlsbD0iI0YwNTEzNiIvPgo8cGF0aCBmaWxsLXJ1bGU9ImV2ZW5vZGQiIGNsaXAtcnVsZT0iZXZlbm9kZCIgZD0iTTYxNCAwSDk3OEw5MjQuNjY2IDEyNEg2MTRMNjE0IDBaIiBmaWxsPSIjRjA1MTM2Ii8+CjxtYXNrIGlkPSJtYXNrMF8wXzQ2MiIgc3R5bGU9Im1hc2stdHlwZTpsdW1pbmFuY2UiIG1hc2tVbml0cz0idXNlclNwYWNlT25Vc2UiIHg9IjYxNCIgeT0iMCIgd2lkdGg9IjM2NCIgaGVpZ2h0PSIxMjQiPgo8cGF0aCBmaWxsLXJ1bGU9ImV2ZW5vZGQiIGNsaXAtcnVsZT0iZXZlbm9kZCIgZD0iTTYxNCAwSDk3OEw5MjQuNjY2IDEyNEg2MTRMNjE0IDBaIiBmaWxsPSJ3aGl0ZSIvPgo8L21hc2s+CjxnIG1hc2s9InVybCgjbWFzazBfMF80NjIpIj4KPHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiBjbGlwLXJ1bGU9ImV2ZW5vZGQiIGQ9Ik02MjkuOTkyIDE0SDY2NS40ODFDNjcwLjQyOCAxNCA2NzUuMTA2IDE0LjQ1IDY3OS41MTQgMTUuMzVDNjgzLjkyMiAxNi4yNSA2ODcuNzY3IDE3LjgwMjUgNjkxLjA1MSAyMC4wMDc1QzY5NC4zMzQgMjIuMjEyNSA2OTYuOTQzIDI1LjE4MjUgNjk4Ljg3NyAyOC45MTc1QzcwMC44MTEgMzIuNjUyNSA3MDEuNzc4IDM3LjM1NSA3MDEuNzc4IDQzLjAyNUM3MDEuNzc4IDQ4LjYwNSA3MDAuODc5IDUzLjI4NSA2OTkuMDggNTcuMDY1QzY5Ny4yOCA2MC44NDUgNjk0LjgwNyA2My44NiA2OTEuNjU4IDY2LjExQzY4OC41MSA2OC4zNiA2ODQuNzc2IDY5Ljk1NzUgNjgwLjQ1OCA3MC45MDI1QzY3Ni4xNCA3MS44NDc1IDY3MS40NjMgNzIuMzIgNjY2LjQyNSA3Mi4zMkg2NTEuMDQyVjEwOS41OEg2MjkuOTkyVjE0Wk02NTEuMDQyIDU0LjVINjY1LjA3NkM2NjYuOTY1IDU0LjUgNjY4Ljc4NiA1NC4zMiA2NzAuNTQxIDUzLjk2QzY3Mi4yOTUgNTMuNiA2NzMuODY5IDUyLjk5MjUgNjc1LjI2MyA1Mi4xMzc1QzY3Ni42NTggNTEuMjgyNSA2NzcuNzgyIDUwLjExMjUgNjc4LjYzNyA0OC42Mjc1QzY3OS40OTEgNDcuMTQyNSA2NzkuOTE5IDQ1LjI3NSA2NzkuOTE5IDQzLjAyNUM2NzkuOTE5IDQwLjU5NSA2NzkuMzU2IDM4LjYzNzUgNjc4LjIzMiAzNy4xNTI1QzY3Ny4xMDggMzUuNjY3NSA2NzUuNjY4IDM0LjUyIDY3My45MTQgMzMuNzFDNjcyLjE2IDMyLjkgNjcwLjIwMyAzMi4zODI1IDY2OC4wNDQgMzIuMTU3NUM2NjUuODg1IDMxLjkzMjUgNjYzLjgxNiAzMS44MiA2NjEuODM3IDMxLjgySDY1MS4wNDJWNTQuNVpNNzMyLjY3OSA0My45N0g3MTIuNDM4VjEwOS41OEg3MzIuNjc5VjgyLjE3NUM3MzIuNjc5IDc4LjkzNSA3MzIuODU5IDc1Ljk2NSA3MzMuMjE4IDczLjI2NUM3MzMuNTc4IDcwLjU2NSA3MzQuMzY1IDY4LjI0NzUgNzM1LjU4IDY2LjMxMjVDNzM2Ljc5NCA2NC4zNzc1IDczOC41MjYgNjIuODcgNzQwLjc3NSA2MS43OUM3NDMuMDI0IDYwLjcxIDc0Ni4wODIgNjAuMTcgNzQ5Ljk1IDYwLjE3Qzc1MS40OCA2MC4xNyA3NTIuOTQyIDYwLjI4MjUgNzU0LjMzNiA2MC41MDc1Qzc1NS43MyA2MC43MzI1IDc1Ny4xNDcgNjEuMDcgNzU4LjU4NiA2MS41MlY0My4wMjVDNzU3LjU5NyA0Mi43NTUgNzU2LjUxNyA0Mi41NzUgNzU1LjM0OCA0Mi40ODVDNzU0LjE3OCA0Mi4zOTUgNzUzLjAwOSA0Mi4zNSA3NTEuODQgNDIuMzVDNzQ3LjM0MiA0Mi4zNSA3NDMuNjA4IDQzLjM2MjUgNzQwLjY0IDQ1LjM4NzVDNzM3LjY3MSA0Ny40MTI1IDczNS4xMDggNTAuNDUgNzMyLjk0OSA1NC41SDczMi42NzlWNDMuOTdaTTgyNi45OTkgOTguMjRDODIzLjc2IDEwMi4zOCA4MTkuNjY3IDEwNS41NzUgODE0LjcyIDEwNy44MjVDODA5Ljc3MiAxMTAuMDc1IDgwNC42NDUgMTExLjIgNzk5LjMzNyAxMTEuMkM3OTQuMjk5IDExMS4yIDc4OS41NTQgMTEwLjM5IDc4NS4xMDEgMTA4Ljc3Qzc4MC42NDggMTA3LjE1IDc3Ni43OCAxMDQuODMzIDc3My40OTcgMTAxLjgxN0M3NzAuMjEzIDk4LjgwMjUgNzY3LjYyNyA5NS4xOCA3NjUuNzM4IDkwLjk1Qzc2My44NDkgODYuNzIgNzYyLjkwNCA4MS45OTUgNzYyLjkwNCA3Ni43NzVDNzYyLjkwNCA3MS41NTUgNzYzLjg0OSA2Ni44MyA3NjUuNzM4IDYyLjZDNzY3LjYyNyA1OC4zNyA3NzAuMjEzIDU0Ljc0NzUgNzczLjQ5NyA1MS43MzI1Qzc3Ni43OCA0OC43MTc1IDc4MC42NDggNDYuNCA3ODUuMTAxIDQ0Ljc4Qzc4OS41NTQgNDMuMTYgNzk0LjI5OSA0Mi4zNSA3OTkuMzM3IDQyLjM1QzgwNC4wMTUgNDIuMzUgODA4LjI2NSA0My4xNiA4MTIuMDg4IDQ0Ljc4QzgxNS45MTIgNDYuNCA4MTkuMTUgNDguNzE3NSA4MjEuODA0IDUxLjczMjVDODI0LjQ1OCA1NC43NDc1IDgyNi41MDQgNTguMzcgODI3Ljk0MyA2Mi42QzgyOS4zODMgNjYuODMgODMwLjEwMiA3MS41NTUgODMwLjEwMiA3Ni43NzVWODMuMTJINzgzLjE0NUM3ODMuOTU0IDg2Ljk5IDc4NS43MDggOTAuMDcyNSA3ODguNDA3IDkyLjM2NzVDNzkxLjEwNiA5NC42NjI1IDc5NC40MzQgOTUuODEgNzk4LjM5MiA5NS44MUM4MDEuNzIxIDk1LjgxIDgwNC41MzIgOTUuMDY3NSA4MDYuODI2IDkzLjU4MjVDODA5LjEyIDkyLjA5NzUgODExLjEyMSA5MC4xODUgODEyLjgzMSA4Ny44NDVMODI2Ljk5OSA5OC4yNFpNODA2LjQ4OSA2MC41NzVDODA4LjgyOCA2My4wMDUgODA5Ljk1MiA2NS45MyA4MDkuODYyIDY5LjM1SDc4My4xNDVDNzgzLjIzNSA2Ny43MyA3ODMuNjE3IDY2LjE3NzUgNzg0LjI5MiA2NC42OTI1Qzc4NC45NjYgNjMuMjA3NSA3ODUuOTExIDYxLjkwMjUgNzg3LjEyNSA2MC43Nzc1Qzc4OC4zNCA1OS42NTI1IDc4OS44MDIgNTguNzMgNzkxLjUxMSA1OC4wMUM3OTMuMjIgNTcuMjkgNzk1LjE5OSA1Ni45MyA3OTcuNDQ4IDU2LjkzQzgwMS4xMzYgNTYuOTMgODA0LjE1IDU4LjE0NSA4MDYuNDg5IDYwLjU3NVpNODQ0LjI3MSA0My45N0g4NjIuODkyVjUyLjYxSDg2My4xNjJDODYzLjk3MSA1MS40NCA4NjUuMDI4IDUwLjI0NzUgODY2LjMzMyA0OS4wMzI1Qzg2Ny42MzcgNDcuODE3NSA4NjkuMTY2IDQ2LjcxNSA4NzAuOTIxIDQ1LjcyNUM4NzIuNjc1IDQ0LjczNSA4NzQuNTg2IDQzLjkyNSA4NzYuNjU1IDQzLjI5NUM4NzguNzI0IDQyLjY2NSA4ODAuOTI4IDQyLjM1IDg4My4yNjcgNDIuMzVDODg4LjEyNSA0Mi4zNSA4OTIuNTMzIDQzLjE4MjUgODk2LjQ5MSA0NC44NDc1QzkwMC40NDkgNDYuNTEyNSA5MDMuODQ1IDQ4Ljg1MjUgOTA2LjY3OSA1MS44Njc1QzkwOS41MTIgNTQuODgyNSA5MTEuNjk0IDU4LjQ2IDkxMy4yMjMgNjIuNkM5MTQuNzUyIDY2Ljc0IDkxNS41MTcgNzEuMjg1IDkxNS41MTcgNzYuMjM1QzkxNS41MTcgODAuODI1IDkxNC44MiA4NS4yMTI1IDkxMy40MjUgODkuMzk3NUM5MTIuMDMxIDkzLjU4MjUgOTEwLjA1MiA5Ny4yOTUgOTA3LjQ4OCAxMDAuNTM1QzkwNC45MjQgMTAzLjc3NSA5MDEuNzk4IDEwNi4zNjIgODk4LjExIDEwOC4yOThDODk0LjQyMiAxMTAuMjMzIDg5MC4yMzkgMTExLjIgODg1LjU2MSAxMTEuMkM4ODEuMzMzIDExMS4yIDg3Ny4zOTcgMTEwLjU0OCA4NzMuNzU0IDEwOS4yNDNDODcwLjExMSAxMDcuOTM3IDg2Ny4xMiAxMDUuNzEgODY0Ljc4MSAxMDIuNTZIODY0LjUxMVYxNDAuMzZIODQ0LjI3MVY0My45N1pNODY3LjE0MiA4OC43OUM4NjQuMzA5IDg1LjczIDg2Mi44OTIgODEuNzI1IDg2Mi44OTIgNzYuNzc1Qzg2Mi44OTIgNzEuODI1IDg2NC4zMDkgNjcuODIgODY3LjE0MiA2NC43NkM4NjkuOTc2IDYxLjcgODczLjk1NyA2MC4xNyA4NzkuMDg0IDYwLjE3Qzg4NC4yMTIgNjAuMTcgODg4LjE5MiA2MS43IDg5MS4wMjYgNjQuNzZDODkzLjg2IDY3LjgyIDg5NS4yNzYgNzEuODI1IDg5NS4yNzYgNzYuNzc1Qzg5NS4yNzYgODEuNzI1IDg5My44NiA4NS43MyA4OTEuMDI2IDg4Ljc5Qzg4OC4xOTIgOTEuODUgODg0LjIxMiA5My4zOCA4NzkuMDg0IDkzLjM4Qzg3My45NTcgOTMuMzggODY5Ljk3NiA5MS44NSA4NjcuMTQyIDg4Ljc5WiIgZmlsbD0id2hpdGUiLz4KPC9nPgo8L3N2Zz4K" width="185" height="24" alt="FACE Prep">
    <h1 id="login-title">VAJZ - LeetCode Tracker</h1>
    <p>Use your approved Google account to access the tracker.</p>
    <a class="button" href="/auth/google">Sign in with Google</a>
  </section>
</main>
</body>
</html>`);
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
