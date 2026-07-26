// ==========================================================================
// THE HEGEMONY — Bot Entry Point
// ==========================================================================

require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const { Client, GatewayIntentBits, Events } = require('discord.js');
const db = require('./db');
const { handlers, isSovereign } = require('./commands');
const { registerAuthRoutes } = require('./oauth');

if (!process.env.SESSION_SECRET) {
  console.warn('[auth] SESSION_SECRET is not set — using an insecure default. Set it in .env before going live.');
}
if (!process.env.DISCORD_CLIENT_SECRET) {
  console.warn('[auth] DISCORD_CLIENT_SECRET is not set — Discord login will fail until you add it to .env.');
}

// ---------------------------------------------------------------------------
// Web app: serves the website (public/) and handles Discord OAuth2 login.
// This same process doubles as the keep-alive target for Render's free tier
// — an external pinger hitting any page keeps the service (and the bot
// connection running alongside it) from sleeping.
// ---------------------------------------------------------------------------
const app = express();
const isHttps = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '').startsWith('https');
app.set('trust proxy', 1); // required on Render for secure cookies to work correctly

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dev-only-insecure-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: isHttps,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 24 * 7, // 1 week
    },
  })
);

registerAuthRoutes(app);
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Web server listening on port ${PORT}`));

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

client.once(Events.ClientReady, async (c) => {
  console.log(`Logged in as ${c.user.tag}`);
  try {
    await db.initDb();
    console.log('Database ready.');
  } catch (err) {
    console.error('Failed to initialize database — check DATABASE_URL in .env:', err);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const handler = handlers[interaction.commandName];
  if (!handler) return;

  // Every command in this bot is a Sovereign-only rank-management action.
  if (!interaction.inGuild()) {
    return interaction.reply({ content: 'This command only works inside the server.', ephemeral: true });
  }

  const member = interaction.member;
  if (!isSovereign(member)) {
    return interaction.reply({
      content: 'Only the Sovereign can use this command.',
      ephemeral: true,
    });
  }

  try {
    await handler(interaction);
  } catch (err) {
    console.error(`Error running /${interaction.commandName}:`, err);
    const payload = { content: 'Something went wrong running that command. Check the bot logs.', ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(payload);
    } else {
      await interaction.reply(payload);
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
