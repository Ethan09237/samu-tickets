const crypto = require('node:crypto');
const { sessionFrom, accessFor, response, jsonBody, text, MAX_SUBJECT, MAX_MESSAGE, readTickets, writeTickets, notifyTicket, fail } = require('../lib');
exports.handler = async event => {
  const user = sessionFrom(event); if (!user) return response(401, { error: 'Connexion requise.' });
  try {
    const access = await accessFor(user);
    if (!access.member) return response(403, { error: 'Accès réservé aux membres du serveur Discord.' });
    if (event.httpMethod === 'GET') {
      const status = new URLSearchParams(event.rawQuery || '').get('status');
      if (status && !['open', 'closed', 'all'].includes(status)) return response(400, { error: 'Filtre invalide.' });
      let tickets = await readTickets();
      if (!access.staff) tickets = tickets.filter(t => t.creatorId === user.id);
      if (status && status !== 'all') tickets = tickets.filter(t => t.status === status);
      tickets.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      const summaries = tickets.map(t => ({ id: t.id, subject: t.subject, creatorId: t.creatorId, creatorName: t.creatorName, status: t.status, createdAt: t.createdAt, updatedAt: t.updatedAt, messageCount: Array.isArray(t.messages) ? t.messages.length : 0 }));
      return response(200, { tickets: summaries });
    }
    if (event.httpMethod !== 'POST') return response(405, { error: 'Méthode non autorisée.' }, { Allow: 'GET, POST' });
    const body = jsonBody(event); if (!body) return response(400, { error: 'Corps JSON invalide.' });
    if (typeof body.subject !== 'string' || typeof body.message !== 'string') return response(400, { error: 'Le sujet et le message doivent être du texte.' });
    const subject = text(body.subject, MAX_SUBJECT); const content = text(body.message, MAX_MESSAGE);
    if (!subject || !content) return response(400, { error: 'Le sujet et le message sont obligatoires.' });
    if (body.subject.trim().length > MAX_SUBJECT || body.message.trim().length > MAX_MESSAGE) return response(400, { error: 'Le sujet est limité à 120 caractères et le message à 4 000.' });
    const now = new Date().toISOString();
    const ticket = { id: crypto.randomUUID(), subject, creatorId: user.id, creatorName: user.username, creatorAvatar: user.avatar, status: 'open', createdAt: now, updatedAt: now, messages: [{ id: crypto.randomUUID(), userId: user.id, username: user.username, avatar: user.avatar, staff: false, content, createdAt: now }] };
    const tickets = await readTickets(); tickets.push(ticket); await writeTickets(tickets);
    await notifyTicket(ticket, { authorName: user.username, content }, 'new');
    return response(201, { ticket });
  } catch (e) { return fail(e); }
};
