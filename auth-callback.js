const { CLIENT_ID, STATE_COOKIE, verifyCookie, parseCookies, discordMember, setSessionCookie, clearStateCookie, redirect, response } = require('../lib');
exports.handler = async event => {
  try {
    const params = new URLSearchParams(event.rawQuery || '');
    const code = params.get('code'); const state = params.get('state');
    const stateData = verifyCookie(parseCookies(event)[STATE_COOKIE]);
    if (!code || !state || !stateData || stateData.state !== state) return redirect('/?auth_error=state', { 'Set-Cookie': clearStateCookie() });
    if (!process.env.DISCORD_CLIENT_SECRET || !process.env.SITE_URL) return response(500, { error: 'Configuration OAuth incomplète.' }, { 'Set-Cookie': clearStateCookie() });
    const redirectUri = `${process.env.SITE_URL.replace(/\/$/, '')}/api/auth-callback`;
    const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: process.env.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code, redirect_uri: redirectUri }), signal: AbortSignal.timeout(10000)
    });
    if (!tokenRes.ok) return redirect('/?auth_error=oauth', { 'Set-Cookie': clearStateCookie() });
    const token = await tokenRes.json();
    const userRes = await fetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: `Bearer ${token.access_token}` }, signal: AbortSignal.timeout(10000) });
    if (!userRes.ok) return redirect('/?auth_error=profile', { 'Set-Cookie': clearStateCookie() });
    const profile = await userRes.json();
    const member = await discordMember(profile.id);
    if (!member) return redirect('/?auth_error=not_member', { 'Set-Cookie': clearStateCookie() });
    const user = { id: profile.id, username: profile.global_name || profile.username, avatar: profile.avatar ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png?size=96` : null };
    return redirect('/', { 'Set-Cookie': [setSessionCookie(user), clearStateCookie()] });
  } catch (e) { console.error('[auth-callback]', e); return redirect('/?auth_error=server', { 'Set-Cookie': clearStateCookie() }); }
};
