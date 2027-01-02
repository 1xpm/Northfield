# Northfield City Roleplay bot

A Discord bot for an ER:LC community. Node.js 20+, discord.js 14, PostgreSQL.

## What it does
- ER:LC status, players, queue, vehicle and plate lookup, join and kill logs
- Sessions: votes, start, end and restart announcements, and a live status panel
- Tickets with four types, claiming, automatic categories and live stats
- Verification with a code and Roblox account check, nicknames set to the Roblox username, and category access control
- Session and rules panels, welcome messages, booster role, Server Info channels
- Promotions, demotions and strikes with DMs, plus role sync from a partner server
- Giveaways and polls
- A counting game
- A log of deleted messages
- One command to change the colour of every embed
- A password-protected dashboard

## 1. Create the Discord bot
1. https://discord.com/developers/applications > New Application > Bot > Reset Token. Save the token.
2. On the Bot page turn on **Server Members Intent**. If you use the counting game or the deleted message log, also turn on **Message Content Intent**.
3. Invite the bot, replacing YOUR_APP_ID:
   `https://discord.com/oauth2/authorize?client_id=YOUR_APP_ID&scope=bot%20applications.commands&permissions=402902096`
4. In Server Settings > Roles, drag the bot's role above every role it will give or remove.

## 2. Deploy on Railway
1. Upload this repository to GitHub (private). Never upload a `.env` file.
2. Railway > New Project > Deploy from GitHub repo. Then New > Database > PostgreSQL.
3. Open the bot service > Variables and add the required variables below.
4. Settings > Networking > Generate Domain to open the dashboard.

Run only one copy of the bot.

## Railway variables
In Discord turn on Developer Mode (User Settings > Advanced), then right-click a server, channel or role and choose **Copy ID**.

### Required
| Variable | What it does |
|---|---|
| DISCORD_TOKEN | The bot's password, from the Developer Portal (Bot > Reset Token). Keep it secret. |
| GUILD_ID | The ID of your Discord server. The bot only works in this server. |
| ERLC_SERVER_KEY | The key from your ER:LC private server (Server Settings > ER:LC API). It lets the bot read players, the queue, logs and vehicles. |
| DATABASE_URL | Where the bot saves its data. Enter exactly `${{Postgres.DATABASE_URL}}`. If your database service is not named Postgres, use its name instead. |
| DASHBOARD_PASSWORD | The password for the web dashboard. Use a long random one. |

### Branding
| Variable | What it does |
|---|---|
| SERVER_NAME | The name shown on every panel, message and the dashboard. Default: Northfield City Roleplay. Repost panels after changing it. |

### Staff
| Variable | What it does |
|---|---|
| STAFF_ROLE_ID | Members with this role can use staff commands. People with the Manage Server permission always can. |

### Logs and sessions
| Variable | What it does |
|---|---|
| JOIN_LOG_CHANNEL_ID | Channel where players joining and leaving the ER:LC server are posted. |
| KILL_LOG_CHANNEL_ID | Channel where kills in the ER:LC server are posted. |
| SSU_PING_ROLE_ID | Role pinged when `/session vote`, `/session start` or `/session restart` posts. |

### Tickets
| Variable | What it does |
|---|---|
| TICKET_CATEGORY_ID | One category that holds all tickets. If empty, the bot creates a category for each ticket type. |
| TICKET_CATEGORY_GENERAL_ID, TICKET_CATEGORY_STAFF_ID, TICKET_CATEGORY_PLAYER_ID, TICKET_CATEGORY_APPLICATION_ID | A separate category for one ticket type. Overrides TICKET_CATEGORY_ID for that type. |
| TICKET_ROLE_GENERAL_ID, TICKET_ROLE_PLAYER_ID, TICKET_ROLE_APPLICATION_ID | The role that can see and claim tickets of that type. If empty, STAFF_ROLE_ID is used. |
| TICKET_ROLE_STAFF_REPORT_ID | The role that can see Staff Report tickets. There is no fallback, so ordinary staff cannot read reports about staff. |

### Verification
| Variable | What it does |
|---|---|
| VERIFIED_ROLE_ID | The role members get after they verify. This is the role that unlocks the server. |
| UNVERIFIED_ROLE_ID | The role new members get when they join. It is removed when they verify. |

### Welcome and boosters
| Variable | What it does |
|---|---|
| WELCOME_CHANNEL_ID | Channel where the welcome message is posted. Needs Server Members Intent. |
| INFO_CHANNEL_ID | The channel the Information button on the welcome message opens. |
| BOOSTER_ROLE_ID | Role given to people who boost the server, removed when they stop. Run `/syncboosters` once for existing boosters. |

### Rules panel
| Variable | What it does |
|---|---|
| ABOUT_CHANNEL_ID | Channel linked as the information channel in the rules panel. |
| SUPPORT_CHANNEL_ID | Channel linked as the support channel. |
| SESSION_CHANNEL_ID | Channel linked as the sessions channel. |
| ROBLOX_GROUP_URL | Adds an Our Roblox Group button. Must start with `https://`. |

### Sign in with Roblox (optional)
| Variable | What it does |
|---|---|
| ROBLOX_CLIENT_ID | The client ID of your Roblox OAuth 2.0 app. With the secret below, it turns on one-click Roblox sign-in. |
| ROBLOX_CLIENT_SECRET | The client secret of that app. Keep it secret. |
| PUBLIC_URL | The public address of the bot, such as `https://your-app.up.railway.app`. Usually not needed on Railway. |
| RAILWAY_PUBLIC_DOMAIN | Set automatically by Railway when you generate a domain. You normally do not touch it. |

### Counting game
| Variable | What it does |
|---|---|
| COUNTING_CHANNEL_ID | The counting channel. Turn on Message Content Intent in the Developer Portal first, or the bot will not start. |
| COUNTING_EMOJI | Optional. The emoji the bot reacts with on every correct count. Staff can change it any time with `/counting emoji`, which takes priority. Default: a check mark. |

### Deleted message log
| Variable | What it does |
|---|---|
| DELETE_LOG_CHANNEL_ID | Channel where deleted messages are posted with the author, channel, time and text. Turn on Message Content Intent first. Make it a staff-only channel. |

### Partner server (optional)
| Variable | What it does |
|---|---|
| PARTNER_GUILD_ID | A second Discord server the bot is also in. |
| ROLE_SYNC | Pairs written as `partnerRoleId:mainRoleId`, separated by commas. When someone gains or loses the partner role, the matching main server role is added or removed. |
| PARTNER_STAFF_ROLE_ID | The partner server role allowed to use `/promote`, `/demote` and `/strike` there. |
| PROMO_LOG_CHANNEL_ID | Main server channel where promotions, demotions and strikes are logged. |
| PARTNER_PROMO_LOG_CHANNEL_ID | The same, for the partner server. |

### Hosting (usually leave alone)
| Variable | What it does |
|---|---|
| PGSSL | Set to `true` only if your database requires SSL. Railway's built-in database does not. |
| PORT | The port the dashboard uses. Railway sets this for you. |

## Verification
Members press **Verify**, type a 4-digit code, and then link their Roblox account. When that is done they get the verified role, lose the Unverified role, and their nickname becomes their Roblox username.

There are two ways to link Roblox, and the bot picks one for you:

**Sign in with Roblox (fast).** Used when `ROBLOX_CLIENT_ID` and `ROBLOX_CLIENT_SECRET` are set. The member presses **Sign In With Roblox**, approves, and is verified automatically. No password is shared with the bot. A **Use My Profile Instead** button is also offered, in case they would rather use the other method.

**Profile phrase (no setup).** Used when those variables are empty. The member types their Roblox username, adds a short phrase to their Roblox profile description, and presses **Confirm**.

### Setting up Sign in with Roblox
1. Your Roblox account must be ID verified. Go to https://create.roblox.com/dashboard/credentials and open **OAuth 2.0 Apps**, then create an app.
2. Set the redirect URL to `https://YOUR-DOMAIN/roblox/callback`, where YOUR-DOMAIN is the domain Railway gave you (Settings > Networking > Generate Domain).
3. Add the scopes `openid` and `profile`. Copy the client ID and the client secret.
4. In Railway, add `ROBLOX_CLIENT_ID` and `ROBLOX_CLIENT_SECRET`. `PUBLIC_URL` is usually not needed, because Railway provides the domain itself.
5. **Important:** a new Roblox app is in private mode, and only 10 different people can sign in with it. To open it to everyone, press **Edit and Publish** on the app and submit it for review (Roblox asks for a short demo video and a description, and replies within a few days). Until it is approved, leave the two variables empty and members will use the profile phrase method.

Roblox accounts must be 13 or older to approve a sign-in.

### Other details
One Roblox account can only be linked to one Discord account. `/roblox lookup user` shows a member's linked account, and `/roblox unlink user` lets them verify again with a different one. The bot needs **Manage Nicknames** and a role above the members it renames. It cannot rename the server owner.

## Counting game
1. Create a channel for counting and set `COUNTING_CHANNEL_ID`.
2. Give the bot View Channel, Send Messages, Read Message History, Add Reactions and **Manage Messages** in that channel.
3. Members count 1, 2, 3 in order. Anyone who says the wrong number, or counts twice in a row, resets the count to 0.
4. A correct number only gets a reaction from the bot, with no message. A wrong number gets a Wrong message, and the bot deletes its previous message each time, so only one bot message is ever left in the channel.
5. Anything that is not a number is deleted and does not break the count.
6. `/counting stats` shows the current and highest count. `/counting reset` (staff) restarts it.
7. `/counting emoji emoji:<emoji>` (staff) picks the reaction. Use any emoji, or one from your server. `default` goes back to the check mark.

## Rules
`/rulespanel` posts three things in the channel you run it in, and deletes the rules messages it posted last time:
1. An introduction with your banner, useful channel links and the Roblox group button.
2. The **Discord Rules**, one card per section with a coloured stripe.
3. The **Game Rules**, in the same style.

The rules live in `src/rulesdata.js`. Each section is a title and a list of rules, and the bot letters them automatically (Section 1A, 1B and so on). To change a rule, edit that file on GitHub and run `/rulespanel` again. The stripe colours are listed at the top of the same file. Only the introduction follows `/embedcolor`. The cards keep their own colours.

## Sessions
Everything session related is one command, `/session`, for staff.

| Command | What it posts |
|---|---|
| `/session vote [votes]` | A vote with a progress bar and buttons. When enough people vote to attend, attendees are pinged. |
| `/session start [peacetime] [note]` | A Session Started announcement with the join code, a Join Server button and the host. Only one session can run at a time. |
| `/session end [note]` | A Session Ended announcement with the duration and peak players. The start announcement switches to Ended. |
| `/session restart [reason]` | A Session Restarting announcement with the current join code and a Join Server button. |
| `/session panel` | A live status panel (players, queue, staff on duty, join code) that updates itself every minute. |

Every panel has a banner slot at the top. Upload the images listed in `assets/README.md` and they appear. A missing image is left out.

## Deleted message log
Set `DELETE_LOG_CHANNEL_ID` and every deleted message is posted there with its author, channel, time, text and attachment names.
- The bot can only show messages it saw while it was online. It keeps the last 500 per channel for 24 hours.
- Messages from bots, the counting channel, ticket channels and the log channel itself are never logged.
- Keep the log channel staff-only, because it repeats what people wrote.

## Embed colour
`/embedcolor hex:#565eab` changes the colour of every embed, panel, giveaway and poll, and updates the ones already posted. `/embedcolor hex:default` restores the original. Leave `hex` empty to see the current colour.

## Commands
| Command | Who |
|---|---|
| /status /players /queue /vehicles /plate /discord /counting stats | everyone |
| /joinlogs /killlogs /session | staff |
| /ticketpanel /verifypanel /rulespanel | staff |
| /promote /demote /strike | staff |
| /giveaway /poll | staff |
| /embedcolor /counting reset /counting emoji | staff |
| /statschannels /syncboosters /syncroles /roblox | staff |
| /setupverification /verifyrole /categoryaccess | administrators |

Staff means Manage Server or the `STAFF_ROLE_ID` role.

## Images
See `assets/README.md`. All images are optional.

## Run locally
    npm install
    node --env-file=.env src/index.js
