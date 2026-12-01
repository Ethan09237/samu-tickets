# Centre de tickets SAMU — NolyaRP

Site en français pour créer et suivre les tickets du SAMU. Le site utilise Netlify Functions, Netlify Blobs et la connexion Discord. Aucun secret n'est enregistré dans les fichiers du projet.

## 1. Préparer Discord

1. Ouvrez le [Portail développeur Discord](https://discord.com/developers/applications) et sélectionnez votre application (Client ID fourni par le projet).
2. Dans **OAuth2 → General**, copiez le **Client Secret**. Ne le partagez pas.
3. Dans **OAuth2 → Redirects**, ajoutez exactement l'adresse du site suivie de `/api/auth-callback`, par exemple `https://monsite.netlify.app/api/auth-callback`. L'adresse doit être identique à `SITE_URL` dans Netlify, sans slash final.
4. Dans le serveur NolyaRP, créez ou choisissez un rôle autorisé au staff. Le rôle par défaut fourni dans le projet est `1563225271472230503`.
5. Créez un bot dans l'application, ajoutez-le au serveur avec la permission **Voir les membres** (intent Gateway privilégié non requis). Copiez son token de bot.

Le site demande uniquement la permission OAuth **identify**. La présence et le rôle du membre sont vérifiés côté serveur avec le bot, à chaque accès aux fonctions.

## 2. Publier avec GitHub et Netlify (recommandé)

1. Décompressez ce projet, créez un dépôt GitHub et envoyez-y **tout le contenu** du dossier (y compris `netlify.toml` et `netlify/functions`).
2. Dans [Netlify](https://app.netlify.com/), choisissez **Add new site → Import an existing project**, connectez GitHub puis sélectionnez ce dépôt.
3. Laissez le dossier de publication `.` et le dossier des fonctions `netlify/functions` (ils sont définis dans `netlify.toml`). Déployez le site.
4. Dans **Site configuration → Environment variables**, ajoutez les variables suivantes :
   - `DISCORD_CLIENT_SECRET` : secret OAuth2 de l'application.
   - `DISCORD_BOT_TOKEN` : token du bot Discord.
   - `SESSION_SECRET` : chaîne aléatoire secrète d'au moins 32 caractères. Exemple pour en générer une : `openssl rand -hex 32`.
   - `SITE_URL` : adresse publique complète du site, par exemple `https://monsite.netlify.app` (sans slash final).
   - `DISCORD_WEBHOOK_URL` : facultatif. URL d'un webhook Discord pour recevoir les notifications. Si absent, aucune notification n'est envoyée.
   - `GUILD_ID` : facultatif, défaut `1563211187716497488`.
   - `CLIENT_ID` : facultatif, défaut `1577422683631521875`.
   - `STAFF_ROLE_IDS` : facultatif, IDs des rôles staff autorisés, séparés par des virgules. Défaut `1563225271472230503`.
5. Après avoir ajouté ou changé les variables, déclenchez un nouveau déploiement (**Deploys → Trigger deploy**). Ajoutez ensuite, si nécessaire, l'URL de production `/api/auth-callback` à la liste **OAuth2 → Redirects** de Discord.

**Important :** le glisser-déposer de fichiers sur Netlify ne déploie pas correctement les Netlify Functions. Utilisez l'import GitHub décrit ci-dessus ou la CLI.

## 3. Option : Netlify CLI

Installez Node.js 18 ou plus récent, puis depuis ce dossier exécutez :

```sh
npm install
npx netlify login
npx netlify link    # ou npx netlify init pour créer le site
npx netlify env:set DISCORD_CLIENT_SECRET "votre-secret-oauth"
npx netlify env:set DISCORD_BOT_TOKEN "votre-token-bot"
npx netlify env:set SESSION_SECRET "votre-secret-aleatoire-de-32-caracteres-minimum"
npx netlify env:set SITE_URL "https://monsite.netlify.app"
npx netlify env:set DISCORD_WEBHOOK_URL "https://discord.com/api/webhooks/..."  # facultatif
npx netlify deploy --prod
```

Ajoutez également le Redirect URI final à Discord OAuth2. Les options `GUILD_ID`, `CLIENT_ID` et `STAFF_ROLE_IDS` peuvent être définies dans Netlify si vous souhaitez remplacer les valeurs par défaut.

## 4. Fonctionnement et sécurité

- Les comptes doivent être membres du serveur Discord. Les utilisateurs ordinaires ne lisent que leurs propres tickets. Le rôle staff configuré peut voir tous les tickets, répondre, fermer et rouvrir.
- Le créateur peut fermer son ticket, mais seul le staff peut le rouvrir. Les tickets fermés ne peuvent recevoir de nouvelle réponse tant qu'ils ne sont pas rouverts.
- Les pages se rafraîchissent automatiquement environ toutes les cinq secondes. Les textes utilisateur sont affichés comme du texte échappé, et les longueurs sont contrôlées côté serveur.
- La session est portée par un cookie HttpOnly, SameSite=Lax, signé HMAC. En production HTTPS, le cookie est Secure.
- Le webhook facultatif reçoit un embed bleu pour la création d'un ticket et chaque réponse. Il ne reçoit rien si la variable n'est pas définie.
- Les tickets sont conservés dans Netlify Blobs. Ce projet convient à un serveur de taille modeste; le stockage initial utilise un document JSON partagé, donc il peut nécessiter une évolution (stockage par ticket) si le volume ou le nombre d'écritures simultanées devient important.

## 5. Dépannage rapide

- Vérifiez que `SITE_URL` correspond au domaine Netlify sans slash final et que le Redirect URI Discord est exactement `SITE_URL/api/auth-callback`.
- Vérifiez que le bot est toujours membre du bon serveur et que les variables Netlify ne contiennent pas d'espaces ajoutés.
- Vérifiez que le rôle staff indiqué dans `STAFF_ROLE_IDS` est bien attribué au membre concerné. Pour plusieurs rôles, utilisez par exemple `111111111111111111,222222222222222222`.
- Après toute modification des variables, redéployez le site.
