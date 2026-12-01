const crypto = require('node:crypto');
const { CLIENT_ID, STATE_COOKIE, signCookie, cookieHeader, redirect, response } = require('../lib');
exports.handler = async () => {
  try {
    const state = crypto.randomBytes(24).toString('hex');
    const stateCookie = cookieHeader(STATE_COOKIE, signCookie({ state, exp: Date.now() + 10 * 60 * 1000 }), 600);
    const redirectUri = `${(process.env.SITE_URL || '').replace(/\/$/, '')}/api/auth-callback`;
    if (!process.env.SITE_URL) return response(500, { error: 'SITE_URL non configuré.' });
    const url = new URL('https://discord.com/oauth2/authorize');
    url.search = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: redirectUri, response_type: 'code', scope: 'identify', state }).toString();
    return redirect(url.toString(), { 'Set-Cookie': stateCookie });
  } catch (e) { console.error(e); return response(500, { error: 'Connexion indisponible.' }); }
};
