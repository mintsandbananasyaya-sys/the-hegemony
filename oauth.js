// ==========================================================================
// THE HEGEMONY — Discord OAuth2 Login
// Flow: /auth/discord -> Discord consent screen -> /auth/discord/callback
// We request 'identify' (who they are) and 'guilds.members.read' (their
// actual roles in our server) so login also proves they're really a member
// of The Hegemony's Discord — not just any Discord account.
// ==========================================================================

const config = require('./config');

function redirectUri() {
  const base = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000';
  return `${base.replace(/\/$/, '')}/auth/discord/callback`;
}

function registerAuthRoutes(app) {
  app.get('/auth/discord', (req, res) => {
    const params = new URLSearchParams({
      client_id: process.env.CLIENT_ID,
      redirect_uri: redirectUri(),
      response_type: 'code',
      scope: 'identify guilds.members.read',
      prompt: 'consent',
    });
    res.redirect(`https://discord.com/api/oauth2/authorize?${params.toString()}`);
  });

  app.get('/auth/discord/callback', async (req, res) => {
    const { code, error } = req.query;
    if (error || !code) {
      return res.redirect('/dashboard.html?login=denied');
    }

    try {
      const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: process.env.CLIENT_ID,
          client_secret: process.env.DISCORD_CLIENT_SECRET,
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri(),
        }),
      });
      if (!tokenRes.ok) throw new Error(`Token exchange failed: ${tokenRes.status}`);
      const tokenData = await tokenRes.json();

      const userRes = await fetch('https://discord.com/api/users/@me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (!userRes.ok) throw new Error(`Failed to fetch user: ${userRes.status}`);
      const user = await userRes.json();

      // This call only succeeds if the person is actually a member of the
      // guild — that's what makes login also a membership check.
      const memberRes = await fetch(
        `https://discord.com/api/users/@me/guilds/${process.env.GUILD_ID}/member`,
        { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
      );

      if (!memberRes.ok) {
        return res.redirect('/dashboard.html?login=not-a-member');
      }
      const member = await memberRes.json();
      const rank = config.deriveRankFromRoleIds(member.roles || []);

      req.session.user = {
        id: user.id,
        username: user.username,
        nickname: member.nick || user.global_name || user.username,
        rankLabel: rank ? rank.label : 'Foreign',
        division: rank && rank.division ? config.DIVISIONS[rank.division].label : null,
      };

      return res.redirect('/dashboard.html?login=success');
    } catch (err) {
      console.error('OAuth callback error:', err);
      return res.redirect('/dashboard.html?login=error');
    }
  });

  app.post('/auth/logout', (req, res) => {
    req.session.destroy(() => res.json({ ok: true }));
  });

  app.get('/api/me', (req, res) => {
    if (!req.session.user) return res.json({ loggedIn: false });
    res.json({ loggedIn: true, ...req.session.user });
  });
}

module.exports = { registerAuthRoutes };
