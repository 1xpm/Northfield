// Edit the rules here. Each section becomes one card, and the rules inside it are lettered automatically:
// Section 1A, 1B, 1C and so on. Add, remove or reorder freely, then run /rulespanel again to repost them.
//
// COLORS are the stripe colours of the cards, in order. They repeat if you have more sections than colours.

const COLORS = [0xe03a3a, 0xe8603c, 0xf2803c, 0xf3c23c, 0x8ad94f, 0xa9e8d4, 0xb65bd6, 0xc233d8];

const game = [
  { title: 'Avatars', rules: [
    'It is required to have a realistic avatar. Unrealistic avatars are not allowed on the server.',
  ] },
  { title: 'Firearms Motion', rules: [
    'You must perform actions with your weapons, including melee weapons and large firearms. For example, you should say -slings- or -grabs knife-.',
  ] },
  { title: 'Fail Roleplay', rules: [
    'Cuff Rushing is forbidden; you should say -cuffs- when handcuffing someone.',
    'After your character dies, you cannot return to the same location or situation. You must roleplay as a new character. This is known as NLR.',
    'Cop baiting is not allowed; roleplay interactions should be natural.',
    'Avoid disrupting or joining a roleplay scenario without a valid reason.',
    'Unrealistic driving is not permitted; you should drive as you would in a real-life scenario.',
    'When initiating priorities, you must have a valid reason for doing so.',
    'Your character must act as if their life is in danger. This is known as Fear Roleplay.',
  ] },
  { title: 'Death Matches', rules: [
    'Random Deathmatch (RDM) is strictly prohibited. This means you cannot harm or kill another player without a valid reason.',
    'Vehicle Deathmatch (VDM) is also strictly prohibited. All collisions above 25 MPH must be roleplayed. You can choose to roleplay collisions below that speed if you wish. Shooting at another player\'s vehicle without reason is also considered VDM.',
  ] },
  { title: 'Restricted Vehicles', rules: [
    'Vehicles labeled with "Staff" are exclusively for staff members.',
    'Exotic vehicles are reserved for server boosters and VIP members.',
  ] },
  { title: 'Banned Roleplays', rules: [
    'Hitman and suicide roleplays are not permitted.',
  ] },
  { title: 'Safe Zones', rules: [
    'Safe zones are areas where no criminal activities are allowed. These areas include Civilian Spawn, Police and Sheriff Spawns, and all other spawn locations.',
  ] },
  { title: 'Departments', rules: [
    'Unofficial departments like FBI and CIA are strictly prohibited. If interested, applications for official departments are available.',
  ] },
];

const discord = [
  { title: 'Respect', rules: [
    'Treat every member with respect. Harassment, bullying, discrimination and hate speech are not tolerated.',
    'Do not argue with or disrespect staff. If you have a concern, raise it politely through a ticket.',
    'Keep disputes out of public channels.',
  ] },
  { title: 'Content', rules: [
    'NSFW, graphic or otherwise inappropriate content is prohibited.',
    'Do not share content that promotes violence, self-harm or illegal activity.',
    'Keep discussions and usernames suitable for all ages.',
  ] },
  { title: 'Chat Conduct', rules: [
    'Do not spam, flood the chat, use excessive capitals or mention people unnecessarily.',
    'Use each channel for its intended purpose.',
    'Do not beg for roles, sessions or staff positions.',
  ] },
  { title: 'Advertising and Privacy', rules: [
    'Advertising other servers, communities or services is prohibited, including in direct messages.',
    'Do not share personal information about yourself or others.',
    'Do not share messages or screenshots from private channels or tickets without permission.',
  ] },
  { title: 'Identity', rules: [
    'Do not impersonate staff, other members or public figures.',
    'Your nickname must match your Roblox username. Do not change it to something misleading.',
  ] },
  { title: 'Discord Terms', rules: [
    'You must follow Discord\'s Terms of Service and Community Guidelines.',
    'Using alternate accounts to avoid a punishment is prohibited.',
  ] },
  { title: 'Staff and Punishments', rules: [
    'Follow all reasonable instructions from staff.',
    'Punishments depend on how serious the behaviour is and your history: a warning, a mute or kick, a temporary ban, or a permanent ban. Serious offences may skip straight to a ban.',
    'To appeal a punishment, open a ticket and explain what happened. Do not argue about it in public channels.',
  ] },
];

module.exports = { COLORS, game, discord };
