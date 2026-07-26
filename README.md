# The Hegemony — Rank Bot

A discord.js bot that manages The Hegemony's rank & division roles, and
mirrors every member's tracked rank into a Postgres database (Neon) so the
website Dashboard can eventually read it directly — no need for the bot to
be online for the dashboard to show current standings.

Discord roles remain the source of truth **in Discord** (what the member
actually sees on their profile); the database is the source of truth for
anything reading from **outside** Discord.

Only whoever holds the **Sovereign** role can run any command.

---

## 1. Create the Discord roles

In your server, create one role for each of these, matching names however
you like — what matters is the **role ID**, not the label:

- Sovereign
- Legionary, Initiate, Citizen (shared entry ladder)
- Division tags: The Spear, The Bulwark, The Eye
- The Spear ranks: Vanguard, Legion Captain, Warmaster
- The Bulwark ranks: Sentinel, Shield Captain, High Warden
- The Eye ranks: Strategist, Intelligence Captain, Grand Strategos

**Role order matters.** In Server Settings → Roles, drag the bot's own role
*above* all of the roles listed here, or it won't be able to assign/remove
them.

Turn on Developer Mode (User Settings → Advanced), then right-click each
role → **Copy Role ID**.

## 2. Create the Discord application & bot

1. Go to https://discord.com/developers/applications → **New Application**.
2. **Bot** tab → **Add Bot**. Copy the token (you'll need it below).
3. Under **Privileged Gateway Intents**, enable **Server Members Intent**
   (required to fetch/update member roles).
4. **OAuth2 → URL Generator** → scopes: `bot`, `applications.commands`.
   Bot permissions: **Manage Roles** (and anything else your server needs).
   Use the generated URL to invite the bot to your server.
5. Copy your **Application ID** (this is `CLIENT_ID`) and your **Guild ID**
   (right-click your server icon → Copy Server ID).

## 3. Set up Neon (Postgres)

1. Create a free project at https://neon.tech.
2. Copy the connection string from your project dashboard (starts with
   `postgresql://...`). It already includes `sslmode=require`, which is
   what Neon needs — the bot's code handles SSL regardless.

## 4. Configure the bot

```bash
cp .env.example .env
```

Fill in every value in `.env`:
- `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID` from step 2
- `DATABASE_URL` from step 3
- Every `ROLE_ID_*` from step 1

## 5. Install & run

```bash
npm install
npm run deploy   # registers the slash commands to your server
npm start        # starts the bot
```

The database tables are created automatically the first time the bot
connects — you don't need to run any SQL by hand.

## Commands

| Command | What it does |
|---|---|
| `/setrank user rank` | Directly sets a member's rank. Also how you initialize someone the bot hasn't tracked yet, and how you appoint the Sovereign. |
| `/promote user` | Moves a tracked member one step up their current track (entry ladder, or their division's standing→officer→commander ladder). |
| `/demote user` | Moves a tracked member one step down. |
| `/assign-division user division` | Places a Citizen into The Spear / The Bulwark / The Eye at the standing rank. Requires the member to already be Citizen. |
| `/remove-division user` | Pulls a member back out of their division to plain Citizen. |
| `/rank user` | Shows what the bot has tracked for a member. |
| `/roster [division]` | Lists tracked members, optionally filtered to one division. |

## Notes on how promotion tracks work

- Before division placement, everyone climbs the same three-rank entry
  ladder: Legionary → Initiate → Citizen.
- `/promote` won't push a Citizen into a division automatically — that's a
  deliberate decision (`/assign-division`), not an automatic "next rank."
- `/promote` also won't push a division Commander into Sovereign — that's
  reserved for `/setrank`, since there's only ever one Sovereign.
- Every rank change is logged to the `rank_history` table with who made the
  change and when, in case you want an audit trail later.

## What the Dashboard can eventually read

Two tables, both queryable directly from Neon:

- `members` — current state: `discord_id`, `username`, `rank`, `division`, `updated_at`
- `rank_history` — every change ever made, with `old_rank`, `new_rank`, `old_division`, `new_division`, `changed_by`, `changed_at`

No code from this bot needs to run for the dashboard to read these — it's
just a database, standard SQL applies.
