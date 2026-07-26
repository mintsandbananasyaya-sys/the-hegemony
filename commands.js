// ==========================================================================
// THE HEGEMONY — Bot Commands
// /promote, /demote, /setrank, /assign-division, /remove-division, /rank,
// /roster — all gated to holders of the Sovereign role.
// ==========================================================================

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('./config');
const db = require('./db');

const CRIMSON = 0xc41e3a;

// ------------------------------ Permission -------------------------------
function isSovereign(guildMember) {
  const sovereignRoleId = config.rankRoleId(config.getRank('sovereign'));
  if (!sovereignRoleId) return false;
  return guildMember.roles.cache.has(sovereignRoleId);
}

// -------------------------------- Helpers ---------------------------------

// Sync a guild member's Discord roles to match a target rank key.
// Only touches roles this bot manages (config.allManagedRoleIds()) so it
// never interferes with unrelated server roles.
async function syncRolesToRank(guildMember, rankKey) {
  const rank = config.getRank(rankKey);
  if (!rank) throw new Error(`Unknown rank key: ${rankKey}`);

  const managed = config.allManagedRoleIds();
  const toKeepOrAdd = new Set();

  const rankRole = config.rankRoleId(rank);
  if (rankRole) toKeepOrAdd.add(rankRole);

  if (rank.division) {
    const divRole = config.divisionRoleId(rank.division);
    if (divRole) toKeepOrAdd.add(divRole);
  }

  const current = guildMember.roles.cache;

  const toRemove = managed.filter((id) => current.has(id) && !toKeepOrAdd.has(id));
  const toAdd = [...toKeepOrAdd].filter((id) => !current.has(id));

  if (toRemove.length) await guildMember.roles.remove(toRemove);
  if (toAdd.length) await guildMember.roles.add(toAdd);
}

function formatRank(row) {
  if (!row) return 'Not tracked';
  const rank = config.getRank(row.rank);
  const label = rank ? rank.label : row.rank;
  const division = row.division ? config.DIVISIONS[row.division]?.label : null;
  return division ? `${label} — ${division}` : label;
}

// --------------------------------- Commands --------------------------------

const commandDefs = [
  new SlashCommandBuilder()
    .setName('promote')
    .setDescription('Promote a tracked member to the next rank in their current track')
    .addUserOption((o) => o.setName('user').setDescription('Member to promote').setRequired(true)),

  new SlashCommandBuilder()
    .setName('demote')
    .setDescription('Demote a tracked member to the previous rank in their current track')
    .addUserOption((o) => o.setName('user').setDescription('Member to demote').setRequired(true)),

  new SlashCommandBuilder()
    .setName('setrank')
    .setDescription('Directly set a member\u2019s rank (also initializes new members)')
    .addUserOption((o) => o.setName('user').setDescription('Member to set').setRequired(true))
    .addStringOption((o) => {
      o.setName('rank').setDescription('Rank to assign').setRequired(true);
      config.RANKS.forEach((r) => o.addChoices({ name: r.label, value: r.key }));
      return o;
    }),

  new SlashCommandBuilder()
    .setName('assign-division')
    .setDescription('Place a Citizen into a division at the standing rank')
    .addUserOption((o) => o.setName('user').setDescription('Member to place').setRequired(true))
    .addStringOption((o) =>
      o
        .setName('division')
        .setDescription('Division to assign')
        .setRequired(true)
        .addChoices(
          { name: 'The Spear (Offense)', value: 'spear' },
          { name: 'The Bulwark (Defense)', value: 'bulwark' },
          { name: 'The Eye (Strategy & Intelligence)', value: 'eye' }
        )
    ),

  new SlashCommandBuilder()
    .setName('remove-division')
    .setDescription('Remove a member from their division, returning them to Citizen')
    .addUserOption((o) => o.setName('user').setDescription('Member to reset').setRequired(true)),

  new SlashCommandBuilder()
    .setName('rank')
    .setDescription('Show a member\u2019s tracked rank')
    .addUserOption((o) => o.setName('user').setDescription('Member to look up').setRequired(true)),

  new SlashCommandBuilder()
    .setName('roster')
    .setDescription('List tracked members, optionally filtered by division')
    .addStringOption((o) =>
      o
        .setName('division')
        .setDescription('Filter by division')
        .setRequired(false)
        .addChoices(
          { name: 'The Spear', value: 'spear' },
          { name: 'The Bulwark', value: 'bulwark' },
          { name: 'The Eye', value: 'eye' }
        )
    ),
].map((b) => b.toJSON());

// --------------------------------- Handlers ---------------------------------

async function handlePromote(interaction) {
  const target = interaction.options.getUser('user');
  const row = await db.getMember(target.id);

  if (!row) {
    return interaction.reply({
      content: `${target} isn't tracked yet. Use \`/setrank\` first to initialize them.`,
      ephemeral: true,
    });
  }
  if (row.rank === 'sovereign') {
    return interaction.reply({ content: 'The Sovereign has no higher rank.', ephemeral: true });
  }

  const track = row.division ? config.divisionTrack(row.division) : config.entryLadder();
  const currentIndex = track.findIndex((r) => r.key === row.rank);
  const isTopOfEntryLadder = !row.division && currentIndex === track.length - 1;
  const isTopOfDivision = row.division && currentIndex === track.length - 1;

  if (isTopOfEntryLadder) {
    return interaction.reply({
      content: `${target} is already a Citizen. Use \`/assign-division\` to place them into a division.`,
      ephemeral: true,
    });
  }
  if (isTopOfDivision) {
    return interaction.reply({
      content: `${target} is already at Commander rank in their division. Only \`/setrank\` can make someone Sovereign.`,
      ephemeral: true,
    });
  }

  const nextRank = track[currentIndex + 1];
  const guildMember = await interaction.guild.members.fetch(target.id);
  await syncRolesToRank(guildMember, nextRank.key);
  await db.upsertMember({ discordId: target.id, username: target.username, rank: nextRank.key, division: row.division });
  await db.logRankChange({
    discordId: target.id,
    oldRank: row.rank,
    newRank: nextRank.key,
    oldDivision: row.division,
    newDivision: row.division,
    changedBy: interaction.user.id,
  });

  const embed = new EmbedBuilder()
    .setColor(CRIMSON)
    .setTitle('Promotion')
    .setDescription(`${target} has been promoted.`)
    .addFields(
      { name: 'From', value: config.getRank(row.rank).label, inline: true },
      { name: 'To', value: nextRank.label, inline: true }
    );
  return interaction.reply({ embeds: [embed] });
}

async function handleDemote(interaction) {
  const target = interaction.options.getUser('user');
  const row = await db.getMember(target.id);

  if (!row) {
    return interaction.reply({
      content: `${target} isn't tracked yet. Use \`/setrank\` first to initialize them.`,
      ephemeral: true,
    });
  }
  if (row.rank === 'sovereign') {
    return interaction.reply({ content: 'Use `/setrank` to move the Sovereign to a different rank.', ephemeral: true });
  }

  const track = row.division ? config.divisionTrack(row.division) : config.entryLadder();
  const currentIndex = track.findIndex((r) => r.key === row.rank);

  if (currentIndex === 0) {
    const where = row.division ? 'standing rank of their division' : 'the bottom of the entry ladder';
    return interaction.reply({
      content: `${target} is already at ${where}. Use \`/remove-division\` if you want to send them back to Citizen entirely.`,
      ephemeral: true,
    });
  }

  const prevRank = track[currentIndex - 1];
  const guildMember = await interaction.guild.members.fetch(target.id);
  await syncRolesToRank(guildMember, prevRank.key);
  await db.upsertMember({ discordId: target.id, username: target.username, rank: prevRank.key, division: row.division });
  await db.logRankChange({
    discordId: target.id,
    oldRank: row.rank,
    newRank: prevRank.key,
    oldDivision: row.division,
    newDivision: row.division,
    changedBy: interaction.user.id,
  });

  const embed = new EmbedBuilder()
    .setColor(CRIMSON)
    .setTitle('Demotion')
    .setDescription(`${target} has been demoted.`)
    .addFields(
      { name: 'From', value: config.getRank(row.rank).label, inline: true },
      { name: 'To', value: prevRank.label, inline: true }
    );
  return interaction.reply({ embeds: [embed] });
}

async function handleSetRank(interaction) {
  const target = interaction.options.getUser('user');
  const rankKey = interaction.options.getString('rank');
  const rank = config.getRank(rankKey);
  const existing = await db.getMember(target.id);

  const guildMember = await interaction.guild.members.fetch(target.id);
  await syncRolesToRank(guildMember, rank.key);
  await db.upsertMember({ discordId: target.id, username: target.username, rank: rank.key, division: rank.division });
  await db.logRankChange({
    discordId: target.id,
    oldRank: existing?.rank,
    newRank: rank.key,
    oldDivision: existing?.division,
    newDivision: rank.division,
    changedBy: interaction.user.id,
  });

  const embed = new EmbedBuilder()
    .setColor(CRIMSON)
    .setTitle('Rank Set')
    .setDescription(`${target} is now **${rank.label}**${rank.division ? ` (${config.DIVISIONS[rank.division].label})` : ''}.`);
  return interaction.reply({ embeds: [embed] });
}

async function handleAssignDivision(interaction) {
  const target = interaction.options.getUser('user');
  const divisionKey = interaction.options.getString('division');
  const row = await db.getMember(target.id);

  if (!row || row.rank !== 'citizen') {
    return interaction.reply({
      content: `${target} must be a Citizen before division placement. Current status: ${formatRank(row)}.`,
      ephemeral: true,
    });
  }

  const track = config.divisionTrack(divisionKey);
  const standingRank = track[0];
  const guildMember = await interaction.guild.members.fetch(target.id);
  await syncRolesToRank(guildMember, standingRank.key);
  await db.upsertMember({ discordId: target.id, username: target.username, rank: standingRank.key, division: divisionKey });
  await db.logRankChange({
    discordId: target.id,
    oldRank: row.rank,
    newRank: standingRank.key,
    oldDivision: null,
    newDivision: divisionKey,
    changedBy: interaction.user.id,
  });

  const embed = new EmbedBuilder()
    .setColor(CRIMSON)
    .setTitle('Division Assigned')
    .setDescription(`${target} has been placed into **${config.DIVISIONS[divisionKey].label}** as ${standingRank.label}.`);
  return interaction.reply({ embeds: [embed] });
}

async function handleRemoveDivision(interaction) {
  const target = interaction.options.getUser('user');
  const row = await db.getMember(target.id);

  if (!row || !row.division) {
    return interaction.reply({ content: `${target} isn't currently placed in a division.`, ephemeral: true });
  }

  const guildMember = await interaction.guild.members.fetch(target.id);
  await syncRolesToRank(guildMember, 'citizen');
  await db.upsertMember({ discordId: target.id, username: target.username, rank: 'citizen', division: null });
  await db.logRankChange({
    discordId: target.id,
    oldRank: row.rank,
    newRank: 'citizen',
    oldDivision: row.division,
    newDivision: null,
    changedBy: interaction.user.id,
  });

  const embed = new EmbedBuilder()
    .setColor(CRIMSON)
    .setTitle('Division Removed')
    .setDescription(`${target} has been returned to Citizen, outside any division.`);
  return interaction.reply({ embeds: [embed] });
}

async function handleRankLookup(interaction) {
  const target = interaction.options.getUser('user');
  const row = await db.getMember(target.id);
  const embed = new EmbedBuilder()
    .setColor(CRIMSON)
    .setTitle(`${target.username}`)
    .setDescription(formatRank(row));
  return interaction.reply({ embeds: [embed] });
}

async function handleRoster(interaction) {
  const divisionKey = interaction.options.getString('division');
  const rows = await db.listRoster(divisionKey);

  if (!rows.length) {
    return interaction.reply({ content: 'No tracked members found.', ephemeral: true });
  }

  const title = divisionKey ? `Roster — ${config.DIVISIONS[divisionKey].label}` : 'Roster — All Tracked Members';
  const lines = rows.map((r) => `<@${r.discord_id}> — ${formatRank(r)}`);

  const embed = new EmbedBuilder().setColor(CRIMSON).setTitle(title).setDescription(lines.join('\n').slice(0, 4000));
  return interaction.reply({ embeds: [embed] });
}

const handlers = {
  promote: handlePromote,
  demote: handleDemote,
  setrank: handleSetRank,
  'assign-division': handleAssignDivision,
  'remove-division': handleRemoveDivision,
  rank: handleRankLookup,
  roster: handleRoster,
};

module.exports = { commandDefs, handlers, isSovereign };
