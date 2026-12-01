const crypto = require('node:crypto');
const { sessionFrom, accessFor, response, jsonBody, text, MAX_MESSAGE, readTickets, writeTickets, notifyTicket, fail } = require('../lib');
exports.handler = async event => {
  const user = sessionFrom(event); if (!user) return response(401, { error: 'Connexion requise.' });
  try {
    const access = await accessFor(user);
    if (!access.member) return response(403, { error: 'Accès réservé aux membres du serveur Discord.' });
    const id = new URLSearchParams(event.rawQuery || '').get('id');
    if (!id || id.length > 80) return response(400, { error: 'Identifiant de ticket invalide.' });
    const tickets = await readTickets(); const ticket = tickets.find(t => t.id === id);
    if (!ticket) return response(404, { error: 'Ticket introuvable.' });
    if (!access.staff && ticket.creatorId !== user.id) return response(404, { error: 'Ticket introuvable.' });
    if (event.httpMethod === 'GET') return response(200, { ticket });
    if (event.httpMethod === 'POST') {
      const body = jsonBody(event); if (!body) return response(400, { error: 'Corps JSON invalide.' });
      if (typeof body.message !== 'string') return response(400, { error: 'La réponse doit être un texte.' });
      const content = text(body.message, MAX_MESSAGE);
      if (!content) return response(400, { error: 'La réponse ne peut pas être vide.' });
      if (body.message.trim().length > MAX_MESSAGE) return response(400, { error: 'Le message est limité à 4 000 caractères.' });
      if (ticket.status !== 'open') return response(409, { error: 'Ce ticket est fermé.' });
      const message = { id: crypto.randomUUID(), userId: user.id, username: user.username, avatar: user.avatar, staff: access.staff, content, createdAt: new Date().toISOString() };
      ticket.messages.push(message); ticket.updatedAt = message.createdAt;
      await writeTickets(tickets); await notifyTicket(ticket, { authorName: user.username, content }, 'reply');
      return response(201, { ticket });
    }
    if (event.httpMethod === 'PATCH') {
      const body = jsonBody(event); if (!body || Object.keys(body).length !== 1 || !['open', 'closed'].includes(body.status)) return response(400, { error: 'Statut invalide.' });
      if (!access.staff && (ticket.creatorId !== user.id || body.status !== 'closed')) return response(403, { error: 'Seul le staff peut rouvrir un ticket.' });
      if (ticket.status === body.status) return response(200, { ticket });
      ticket.status = body.status; ticket.updatedAt = new Date().toISOString(); await writeTickets(tickets);
      return response(200, { ticket });
    }
    return response(405, { error: 'Méthode non autorisée.' }, { Allow: 'GET, POST, PATCH' });
  } catch (e) { return fail(e); }
};
