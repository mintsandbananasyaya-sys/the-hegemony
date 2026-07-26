// ==========================================================================
// THE HEGEMONY — Bot Entry Point
// ==========================================================================

require('dotenv').config();
const http = require('http');
const { Client, GatewayIntentBits, Events } = require('discord.js');
const db = require('./db');
const { handlers, isSovereign } = require('./commands');

// ---------------------------------------------------------------------------
// Keep-alive HTTP server
// Render's free tier only offers Web Services, which sleep after 15 minutes
// with no HTTP traffic. This tiny server gives an external pinger (e.g.
// UptimeRobot, cron-job.org) something to hit every 10-15 minutes so the
// service — and the Discord bot running alongside it — never sleeps.
// Not needed if you're running this as a paid Background Worker instead.
// ---------------------------------------------------------------------------
const PORT = process.env.PORT || 3000;
http
  .createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('The Hegemony bot is online.');
  })
  .listen(PORT, () => console.log(`Keep-alive server listening on port ${PORT}`));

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