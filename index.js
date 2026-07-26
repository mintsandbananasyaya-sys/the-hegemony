// ==========================================================================
// THE HEGEMONY — Bot Entry Point
// ==========================================================================

require('dotenv').config();
const { Client, GatewayIntentBits, Events } = require('discord.js');
const db = require('./db');
const { handlers, isSovereign } = require('./commands');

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
