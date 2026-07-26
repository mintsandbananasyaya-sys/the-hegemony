// Registers slash commands to your guild. Guild-scoped commands update
// almost instantly, which is what you want for a single-nation bot.
// Run this once at first setup, and again any time commands.js changes.

require('dotenv').config();
const { REST, Routes } = require('discord.js');
const { commandDefs } = require('./commands');

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error('Missing DISCORD_TOKEN, CLIENT_ID, or GUILD_ID in .env — cannot deploy commands.');
  process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);

(async () => {
  try {
    console.log(`Deploying ${commandDefs.length} slash commands to guild ${GUILD_ID}...`);
    await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commandDefs });
    console.log('Done. Commands should appear in Discord immediately.');
  } catch (err) {
    console.error('Failed to deploy commands:', err);
    process.exit(1);
  }
})();
