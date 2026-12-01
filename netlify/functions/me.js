const { sessionFrom, accessFor, publicUser, response, fail } = require('../lib');
exports.handler = async event => {
  const user = sessionFrom(event); if (!user) return response(401, { error: 'Connexion requise.' });
  try {
    const access = await accessFor(user);
    if (!access.member) return response(401, { error: 'Vous devez être membre du serveur Discord.' });
    return response(200, { user: publicUser(user, access.staff) });
  } catch (e) { return fail(e); }
};
