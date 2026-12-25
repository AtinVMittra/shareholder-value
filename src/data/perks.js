// The perks you can pick at a promotion. Keep `desc` and `catch` to a few words: they are read mid-fight.
// `tag` decides your work style on the Performance Review. Effects live in src/perks.js and the systems that ask it.
//
// Optional fields:
//   not: [ids]      never offered together with these perks
//   needsSkill      only offered once a skill has been unlocked
//   goal            joins the pool once this career goal is met (see career.js)

export const RARITY = {
  common: { weight: 5 },
  rare: { weight: 3 },
  legendary: { weight: 1.2 },
  cursed: { weight: 2 },
};

export const PERKS = [
  // Reply-All
  { id: 'cc', name: 'CC Everyone', icon: 'cc', rarity: 'rare', tag: 'mail', desc: '3 emails at once', quip: 'Adding a few folks for visibility.' },
  { id: 'storm', name: 'Reply Storm', icon: 'storm', rarity: 'rare', tag: 'mail', desc: 'Emails bounce to 2 more people', quip: 'Please remove me from this thread.' },
  // Hard No
  { id: 'hardstop', name: 'Hard Stop', icon: 'hardstop', rarity: 'common', tag: 'no', desc: 'Hard No: longer and stronger', quip: 'I have a hard stop at now.' },
  { id: 'boundaries', name: 'Healthy Boundaries', icon: 'boundaries', rarity: 'rare', tag: 'no', desc: 'Hard No removes Burnout', quip: 'No is a complete sentence.' },
  // Any attack
  { id: 'perlast', name: 'Per My Last Email', icon: 'perlast', rarity: 'common', tag: 'rage', desc: 'Every 4th attack: ×3 damage', quip: 'As I have already stated.' },
  { id: 'inboxzero', name: 'Inbox Zero', icon: 'inboxzero', rarity: 'common', tag: 'rage', desc: 'Attack 35% faster', quip: 'Reached for eleven seconds in 2023.' },
  { id: 'exit', name: 'Exit Interview', icon: 'exit', rarity: 'legendary', tag: 'rage', desc: 'Stakeholders explode', quip: 'Any feedback before you go?' },
  // Helpers
  { id: 'copilot', name: 'AI Copilot', icon: 'copilot', rarity: 'rare', tag: 'bots', desc: 'A drone fights for you', quip: 'It wrote this description too.' },
  { id: 'intern', name: 'Your Own Intern', icon: 'intern', rarity: 'legendary', tag: 'bots', desc: 'A permanent ally', quip: 'Paid in exposure, like you were.' },
  // Money
  { id: 'options', name: 'Stock Options', icon: 'options', rarity: 'common', tag: 'money', desc: '+35% money', quip: 'Vests in four years, or never.' },
  { id: 'backlog', name: 'Backlog Bonus', icon: 'backlog', rarity: 'rare', tag: 'money', desc: 'Big backlog, up to double pay', quip: 'It is not debt. It is a pipeline.' },
  { id: 'automation', name: 'Workflow Automation', icon: 'automation', rarity: 'common', tag: 'money', desc: 'Tickets fly to you', quip: 'It took nine weeks to set up.' },
  { id: 'dopamine', name: 'Checkbox Dopamine', icon: 'dopamine', rarity: 'common', tag: 'money', desc: 'Tickets remove Burnout', quip: 'You add done tasks just to tick them.' },
  // Survival
  { id: 'headphones', name: 'Noise-Cancelling', icon: 'headphones', rarity: 'common', tag: 'life', desc: 'Hits hurt 30% less', quip: 'They still tap you on the shoulder.' },
  { id: 'webinar', name: 'Wellness Webinar', icon: 'webinar', rarity: 'common', tag: 'life', desc: 'Kills remove Burnout', quip: 'Camera on, please.' },
  { id: 'espresso', name: 'Quadruple Espresso', icon: 'espresso', rarity: 'rare', tag: 'life', not: ['handcuffs'], desc: 'Coffee clears all Burnout', quip: 'Your heart is now agile.' },
  { id: 'parachute', name: 'Golden Parachute', icon: 'parachute', rarity: 'legendary', tag: 'life', desc: 'Survive burning out once', quip: 'Failure, but for executives.' },
  { id: 'quiet', name: 'Quiet Quitting', icon: 'couch', rarity: 'rare', tag: 'life', desc: 'Stand still to recover', quip: 'Technically at your desk.' },
  { id: 'walking', name: 'Walking Meetings', icon: 'walking', rarity: 'common', tag: 'life', desc: 'Move 20% faster', quip: 'Same meeting, more sweat.' },
  { id: 'flex', name: 'Flexible Hours', icon: 'flex', rarity: 'common', tag: 'life', needsSkill: true, desc: 'Skills recharge 40% faster', quip: 'All 24 of them.' },
  // Cursed: a big upside with a catch
  { id: 'openoffice', name: 'Open Office Plan', icon: 'openoffice', rarity: 'cursed', tag: 'cursed', desc: '+60% money per person', catch: 'Far more people', quip: 'We removed the walls. And the quiet.' },
  { id: 'handcuffs', name: 'Golden Handcuffs', icon: 'handcuffs', rarity: 'cursed', tag: 'cursed', not: ['espresso'], desc: 'Double money per person', catch: 'No coffee', quip: 'You can leave any time after 2031.' },
  { id: 'scope', name: 'Scope Creep', icon: 'scope', rarity: 'cursed', tag: 'cursed', desc: 'Triple money per ticket', catch: '2 extra follow-ups each', quip: 'While you are in there...' },
  { id: 'alwayson', name: 'Always On', icon: 'alwayson', rarity: 'cursed', tag: 'cursed', desc: 'Move and attack faster', catch: 'Hits hurt 35% more', quip: 'Sent from my shower.' },
  { id: 'hustle', name: 'Hustle Culture', icon: 'hustle', rarity: 'cursed', tag: 'cursed', desc: 'More Burnout, more damage', catch: 'Burnout never fades', quip: 'Sleep is a competitor.' },
  // Earned through career goals
  { id: 'teflon', goal: 'synergy', name: 'Teflon Management', icon: 'teflon', rarity: 'rare', tag: 'money', desc: 'Hits barely dent Synergy', quip: 'Nothing sticks. Nothing ever has.' },
  { id: 'pto', goal: 'sober', name: 'Unlimited PTO', icon: 'pto', rarity: 'cursed', tag: 'cursed', not: ['hustle'], desc: 'Burnout fades ×3 faster', catch: '20% less damage', quip: 'Nobody has ever used it.' },
  { id: 'firsttouch', goal: 'paper', name: 'First Touch', icon: 'firsttouch', rarity: 'rare', tag: 'rage', desc: 'First hit: double damage', quip: 'Just wanted to put a face to the name.' },
  { id: 'standing', goal: 'asleep', name: 'Standing Desk', icon: 'standing', rarity: 'common', tag: 'no', desc: 'Bumping into you hurts them', quip: 'You will hear about it at lunch.' },
  { id: 'bankruptcy', goal: 'hoarder', name: 'Inbox Bankruptcy', icon: 'bankruptcy', rarity: 'legendary', tag: 'mail', desc: '12 tickets: shockwave', quip: 'If it matters, they will email again.' },
  { id: 'signing', goal: 'rival', name: 'Signing Bonus', icon: 'signing', rarity: 'common', tag: 'life', desc: 'Promotions clear Burnout', quip: 'Repayable if you leave. Or stay.' },
];

// Work styles for the Performance Review, keyed by the tag you leaned on most.
export const STYLES = {
  mail: 'Weaponized Inbox',
  no: 'Boundary Enforcer',
  rage: 'Passive-Aggressive Powerhouse',
  bots: 'Middle Manager of Machines',
  money: 'Spreadsheet Goblin',
  life: 'Work-Life Balance Extremist',
  cursed: 'Walking HR Incident',
  none: 'Unshaped Potential',
};
