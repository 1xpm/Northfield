# Northfield City Roleplay bot

A Discord bot for an ER:LC community. Node.js 20+, discord.js 14, PostgreSQL.

## What it does
- ER:LC status, players, queue, vehicle and plate lookup, join and kill logs
- SSU voting with buttons
- Tickets with four types, claiming, automatic categories and live stats
- Verification, Unverified and verified roles, and category access control
- Session and rules panels, welcome messages, booster role, Server Info channels
- Promotions, demotions and strikes with DMs, plus role sync from a partner server
- Giveaways and polls
- A counting game
- One command to change the colour of every embed
- A password-protected dashboard

## 1. Create the Discord bot
1. https://discord.com/developers/applications > New Application > Bot > Reset Token. Save the token.
2. On the Bot page turn on **Server Members Intent**. If you use the counting game, also turn on **Message Content Intent**.
3. Invite the bot, replacing YOUR_APP_ID:
   `https://discord.com/oauth2/authorize?client_id=YOUR_APP_ID&scope=bot%20applications.commands&permissions=268684368`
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
| SSU_PING_ROLE_ID | Role pinged when `/ssu` starts a start-up vote. |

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

### Counting game
| Variable | What it does |
|---|---|
| COUNTING_CHANNEL_ID | The counting channel. Turn on Message Content Intent in the Developer Portal first, or the bot will not start. |
| COUNTING_EMOJI | Optional. The emoji the bot reacts with on every correct count. Staff can change it any time with `/counting emoji`, which takes priority. Default: a check mark. |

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

## Counting game
1. Create a channel for counting and set `COUNTING_CHANNEL_ID`.
2. Give the bot View Channel, Send Messages, Read Message History, Add Reactions and **Manage Messages** in that channel.
3. Members count 1, 2, 3 in order. Anyone who says the wrong number, or counts twice in a row, resets the count to 0.
4. Every correct number gets a reaction. After every number the bot also posts whether it was right or wrong, and deletes its previous message, so its latest message is always at the bottom.
5. Anything that is not a number is deleted and does not break the count.
6. `/counting stats` shows the current and highest count. `/counting reset` (staff) restarts it.
7. `/counting emoji emoji:<emoji>` (staff) picks the reaction. Use any emoji, or one from your server. `default` goes back to the check mark.

## Embed colour
`/embedcolor hex:#565eab` changes the colour of every embed, panel, giveaway and poll, and updates the ones already posted. `/embedcolor hex:default` restores the original. Leave `hex` empty to see the current colour.

## Commands
| Command | Who |
|---|---|
| /status /players /queue /vehicles /plate /discord /counting stats | everyone |
| /joinlogs /killlogs /ssu | staff |
| /ticketpanel /verifypanel /sessionpanel /rulespanel | staff |
| /promote /demote /strike | staff |
| /giveaway /poll | staff |
| /embedcolor /counting reset /counting emoji | staff |
| /statschannels /syncboosters /syncroles | staff |
| /setupverification /verifyrole /categoryaccess | administrators |

Staff means Manage Server or the `STAFF_ROLE_ID` role.

## Images
See `assets/README.md`. All images are optional.

## Run locally
    npm install
    node --env-file=.env src/index.js
