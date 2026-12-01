const { clearSessionCookie, response } = require('../lib');
exports.handler = async () => response(200, { ok: true }, { 'Set-Cookie': clearSessionCookie() });
