// ==========================================================================
// THE HEGEMONY — Rank & Division Configuration
// This is the single source of truth for the chain of command. It mirrors
// the structure used on the website (nation.html / military.html):
//   Sovereign (supreme)
//   -> Shared entry ladder: Legionary -> Initiate -> Citizen
//   -> Division placement into The Spear / The Bulwark / The Eye
//   -> Standing -> Officer -> Commander within that division
// ==========================================================================

require('dotenv').config();

const DIVISIONS = {
  spear: { label: 'The Spear', roleEnv: 'ROLE_ID_DIVISION_SPEAR' },
  bulwark: { label: 'The Bulwark', roleEnv: 'ROLE_ID_DIVISION_BULWARK' },
  eye: { label: 'The Eye', roleEnv: 'ROLE_ID_DIVISION_EYE' },
};

// order: position within its track (entry ladder, or a division's standing->officer->commander ladder)
const RANKS = [
  { key: 'sovereign', label: 'Sovereign', division: null, tier: 'supreme', order: 0, roleEnv: 'ROLE_ID_SOVEREIGN' },

  { key: 'legionary', label: 'Legionary', division: null, tier: 'entry', order: 0, roleEnv: 'ROLE_ID_LEGIONARY' },
  { key: 'initiate', label: 'Initiate', division: null, tier: 'entry', order: 1, roleEnv: 'ROLE_ID_INITIATE' },
  { key: 'citizen', label: 'Citizen', division: null, tier: 'entry', order: 2, roleEnv: 'ROLE_ID_CITIZEN' },

  { key: 'vanguard', label: 'Vanguard', division: 'spear', tier: 'standing', order: 0, roleEnv: 'ROLE_ID_VANGUARD' },
  { key: 'legionCaptain', label: 'Legion Captain', division: 'spear', tier: 'officer', order: 1, roleEnv: 'ROLE_ID_LEGION_CAPTAIN' },
  { key: 'warmaster', label: 'Warmaster', division: 'spear', tier: 'commander', order: 2, roleEnv: 'ROLE_ID_WARMASTER' },

  { key: 'sentinel', label: 'Sentinel', division: 'bulwark', tier: 'standing', order: 0, roleEnv: 'ROLE_ID_SENTINEL' },
  { key: 'shieldCaptain', label: 'Shield Captain', division: 'bulwark', tier: 'officer', order: 1, roleEnv: 'ROLE_ID_SHIELD_CAPTAIN' },
  { key: 'highWarden', label: 'High Warden', division: 'bulwark', tier: 'commander', order: 2, roleEnv: 'ROLE_ID_HIGH_WARDEN' },

  { key: 'strategist', label: 'Strategist', division: 'eye', tier: 'standing', order: 0, roleEnv: 'ROLE_ID_STRATEGIST' },
  { key: 'intelligenceCaptain', label: 'Intelligence Captain', division: 'eye', tier: 'officer', order: 1, roleEnv: 'ROLE_ID_INTELLIGENCE_CAPTAIN' },
  { key: 'grandStrategos', label: 'Grand Strategos', division: 'eye', tier: 'commander', order: 2, roleEnv: 'ROLE_ID_GRAND_STRATEGOS' },
];

function rankRoleId(rank) {
  return process.env[rank.roleEnv] || null;
}
function divisionRoleId(divisionKey) {
  const div = DIVISIONS[divisionKey];
  return div ? process.env[div.roleEnv] || null : null;
}

function getRank(key) {
  return RANKS.find((r) => r.key === key) || null;
}

// Entry ladder, sorted (Legionary -> Initiate -> Citizen)
function entryLadder() {
  return RANKS.filter((r) => r.tier === 'entry').sort((a, b) => a.order - b.order);
}

// A division's standing->officer->commander ladder
function divisionTrack(divisionKey) {
  return RANKS.filter((r) => r.division === divisionKey).sort((a, b) => a.order - b.order);
}

// Every role ID this bot is allowed to manage (used to know what to strip
// off a member when changing their rank, without touching unrelated roles)
function allManagedRoleIds() {
  const rankIds = RANKS.map(rankRoleId).filter(Boolean);
  const divisionIds = Object.keys(DIVISIONS).map(divisionRoleId).filter(Boolean);
  return [...new Set([...rankIds, ...divisionIds])];
}

// Given a member's Discord role IDs (as returned by the OAuth2 "get guild
// member" endpoint, or by discord.js), figure out their highest tracked
// rank. Sovereign wins outright; otherwise the highest-order division rank
// wins over entry-ladder ranks (a member shouldn't hold both, but this stays
// safe if roles were ever edited by hand outside the bot).
function deriveRankFromRoleIds(roleIds) {
  const idSet = new Set(roleIds || []);

  const sovereign = getRank('sovereign');
  if (rankRoleId(sovereign) && idSet.has(rankRoleId(sovereign))) return sovereign;

  const divisionMatches = RANKS.filter((r) => r.division && idSet.has(rankRoleId(r)));
  if (divisionMatches.length) {
    return divisionMatches.sort((a, b) => b.order - a.order)[0];
  }

  const entryMatches = entryLadder().filter((r) => idSet.has(rankRoleId(r)));
  if (entryMatches.length) {
    return entryMatches.sort((a, b) => b.order - a.order)[0];
  }

  return null;
}

module.exports = {
  DIVISIONS,
  RANKS,
  rankRoleId,
  divisionRoleId,
  getRank,
  entryLadder,
  divisionTrack,
  allManagedRoleIds,
  deriveRankFromRoleIds,
};
