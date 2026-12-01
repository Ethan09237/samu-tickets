const { getStore } = require('@netlify/blobs');
const crypto = require('node:crypto');

const GUILD_ID = process.env.GUILD_ID || '1563211187716497488';
const CLIENT_ID = process.env.CLIENT_ID || '1577422683631521875';
const STAFF_ROLE_IDS = (process.env.STAFF_ROLE_IDS || '1563225271472230503').split(',').map(x => x.trim()).filter(Boolean);
const COOKIE = 'samu_session';
const STATE_COOKIE = 'samu_oauth_state';
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const MAX_SUBJECT = 120;
const MAX_MESSAGE = 4000;

function response(statusCode, body, headers = {}) {
  return { statusCode, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }, body: JSON.stringify(body) };
}
function redirect(location, headers = {}) {
  const regular = { Location: location, 'Cache-Control': 'no-store' };
  const multiValueHeaders = {};
  for (const [key, value] of Object.entries(headers)) {
    if (Array.isArray(value)) multiValueHeaders[key] = value;
    else regular[key] = value;
  }
  return { statusCode: 302, headers: regular, ...(Object.keys(multiValueHeaders).length ? { multiValueHeaders } : {}), body: '' };
}
function secret() { if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) throw new Error('SESSION_SECRET doit contenir au moins 32 caractères.'); return process.env.SESSION_SECRET; }
function base64url(input) { return Buffer.from(input).toString('base64url'); }
function signature(encoded) { return crypto.createHmac('sha256', secret()).update(encoded).digest('base64url'); }
function signCookie(value) { const encoded = base64url(JSON.stringify(value)); return `${encoded}.${signature(encoded)}`; }
function verifyCookie(value) {
  if (!value || typeof value !== 'string') return null;
  const parts = value.split('.'); if (parts.length !== 2) return null;
  const expected = Buffer.from(signature(parts[0])); const got = Buffer.from(parts[1]);
  if (expected.length !== got.length || !crypto.timingSafeEqual(expected, got)) return null;
  try { const data = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')); return data.exp > Date.now() ? data : null; } catch { return null; }
}
function cookieHeader(name, value, maxAge) {
  const secure = (process.env.SITE_URL || '').startsWith('https://') ? '; Secure' : '';
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
function parseCookies(event) {
  const raw = event.headers?.cookie || event.headers?.Cookie || '';
  const pairs = [];
  for (const part of raw.split(';')) {
    const match = part.trim().match(/^([^=]+)=(.*)$/s);
    if (!match) continue;
    try { pairs.push([match[1], decodeURIComponent(match[2])]); } catch { /* cookie illisible ignoré */ }
  }
  return Object.fromEntries(pairs);
}
function setSessionCookie(user) { return cookieHeader(COOKIE, signCookie({ ...user, exp: Date.now() + SESSION_SECONDS * 1000 }), SESSION_SECONDS); }
function clearSessionCookie() { return cookieHeader(COOKIE, '', 0); }
function clearStateCookie() { return cookieHeader(STATE_COOKIE, '', 0); }
function sessionFrom(event) { const parsed = verifyCookie(parseCookies(event)[COOKIE]); return parsed?.id ? parsed : null; }
function jsonBody(event) { try { return JSON.parse(event.body || '{}'); } catch { return null; } }
function text(value, max) { return typeof value === 'string' ? value.trim().slice(0, max) : ''; }

async function discordMember(userId) {
  if (!process.env.DISCORD_BOT_TOKEN) throw new Error('DISCORD_BOT_TOKEN non configuré.');
  const res = await fetch(`https://discord.com/api/v10/guilds/${GUILD_ID}/members/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` }, signal: AbortSignal.timeout(10000)
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Discord API indisponible (${res.status}).`);
  return res.json();
}
async function accessFor(user) {
  const member = await discordMember(user.id);
  if (!member) return { member: false, staff: false };
  const roles = Array.isArray(member.roles) ? member.roles : [];
  return { member: true, staff: STAFF_ROLE_IDS.some(id => roles.includes(id)) };
}
function store() { return getStore('samu-tickets'); }
async function readTickets() {
  const data = await store().get('tickets-v1', { type: 'json' });
  return Array.isArray(data) ? data : [];
}
async function writeTickets(tickets) { await store().setJSON('tickets-v1', tickets); }
function publicUser(user, staff) { return { id: user.id, username: user.username, avatar: user.avatar, staff }; }
function fail(error) {
  console.error('[samu-tickets]', error);
  return response(500, { error: 'Une erreur serveur est survenue.' });
}
async function notifyTicket(ticket, message, eventType) {
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url) return;
  const safe = (v, max) => String(v || '').slice(0, max);
  const title = eventType === 'new' ? 'Nouveau ticket SAMU' : 'Nouvelle réponse à un ticket';
  const embed = {
    title, color: 0x1677d2,
    description: `**${safe(ticket.subject, 120)}**\n${safe(message.content, 900)}`,
    fields: [
      { name: 'Ticket', value: `#${safe(ticket.id, 50)}`, inline: true },
      { name: 'Auteur', value: safe(message.authorName, 100) || safe(ticket.creatorName, 100), inline: true },
      { name: 'État', value: ticket.status === 'open' ? 'Ouvert' : 'Fermé', inline: true }
    ], timestamp: new Date().toISOString(), footer: { text: 'SAMU • NolyaRP' }
  };
  try { await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ embeds: [embed], allowed_mentions: { parse: [] } }), signal: AbortSignal.timeout(5000) }); }
  catch (error) { console.warn('[samu-tickets] Notification webhook ignorée:', error.message); }
}
module.exports = { GUILD_ID, CLIENT_ID, STAFF_ROLE_IDS, COOKIE, STATE_COOKIE, MAX_SUBJECT, MAX_MESSAGE, response, redirect, secret, signCookie, verifyCookie, cookieHeader, parseCookies, setSessionCookie, clearSessionCookie, clearStateCookie, sessionFrom, jsonBody, text, discordMember, accessFor, readTickets, writeTickets, publicUser, fail, notifyTicket };
