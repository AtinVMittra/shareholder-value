// The perks offered at every promotion, and the writing on the draft screen.
// `tag` decides your work style on the Performance Review. Effects live in src/perks.js and the systems that ask it.
//
// Optional fields:
//   not: [ids]      never offered together with these perks
//   needsSkill      only offered once a skill has been unlocked
//   goal            joins the pool once this career goal is met (see career.js)

export const RARITY = {
  common: { label: 'Standard Benefit', weight: 5 },
  rare: { label: 'Rare Benefit', weight: 3 },
  legendary: { label: 'Executive Benefit', weight: 1.2 },
  cursed: { label: 'Pink Slip', weight: 2 },
};

export const PERKS = [
  // Reply-All
  { id: 'cc', name: 'CC Everyone', icon: 'cc', rarity: 'rare', tag: 'mail', desc: 'Reply-All sends 3 emails at once.', quip: 'Adding a few folks for visibility.' },
  { id: 'storm', name: 'Reply Storm', icon: 'storm', rarity: 'rare', tag: 'mail', desc: 'Reply-All bounces to 2 more stakeholders.', quip: 'Please remove me from this thread.' },
  // Hard No
  { id: 'hardstop', name: 'Hard Stop', icon: 'hardstop', rarity: 'common', tag: 'no', desc: 'Hard No reaches 50% further and hits 35% harder.', quip: 'I have a hard stop at now.' },
  { id: 'boundaries', name: 'Healthy Boundaries', icon: 'boundaries', rarity: 'rare', tag: 'no', desc: 'Every stakeholder hit by Hard No removes 2 Burnout.', quip: 'No is a complete sentence.' },
  // Any attack
  { id: 'perlast', name: 'Per My Last Email', icon: 'perlast', rarity: 'common', tag: 'rage', desc: 'Every 4th attack deals triple damage.', quip: 'As I have already stated.' },
  { id: 'inboxzero', name: 'Inbox Zero', icon: 'inboxzero', rarity: 'common', tag: 'rage', desc: 'Hard No and Reply-All are 35% faster.', quip: 'Reached for eleven seconds in 2023.' },
  { id: 'exit', name: 'Exit Interview', icon: 'exit', rarity: 'legendary', tag: 'rage', desc: 'Defeated stakeholders explode and damage the ones nearby.', quip: 'Any feedback before you go?' },
  // Helpers
  { id: 'copilot', name: 'AI Copilot', icon: 'copilot', rarity: 'rare', tag: 'bots', desc: 'A drone follows you and fires on its own.', quip: 'It wrote this description too.' },
  { id: 'intern', name: 'Your Own Intern', icon: 'intern', rarity: 'legendary', tag: 'bots', desc: 'A permanent ally who fights beside you.', quip: 'Paid in exposure, like you were.' },
  // Money
  { id: 'options', name: 'Stock Options', icon: 'options', rarity: 'common', tag: 'money', desc: '+35% Shareholder Value from everything.', quip: 'Vests in four years, or never.' },
  { id: 'backlog', name: 'Backlog Bonus', icon: 'backlog', rarity: 'rare', tag: 'money', desc: '+2% Shareholder Value per open ticket, up to +100%.', quip: 'It is not debt. It is a pipeline.' },
  { id: 'automation', name: 'Workflow Automation', icon: 'automation', rarity: 'common', tag: 'money', desc: 'Nearby tickets fly to you.', quip: 'It took nine weeks to set up.' },
  { id: 'dopamine', name: 'Checkbox Dopamine', icon: 'dopamine', rarity: 'common', tag: 'money', desc: 'Closing a ticket removes 5 Burnout.', quip: 'You add done tasks just to tick them.' },
  // Survival
  { id: 'headphones', name: 'Noise-Cancelling', icon: 'headphones', rarity: 'common', tag: 'life', desc: 'Every hit causes 30% less Burnout.', quip: 'They still tap you on the shoulder.' },
  { id: 'webinar', name: 'Wellness Webinar', icon: 'webinar', rarity: 'common', tag: 'life', desc: 'Each stakeholder you defeat removes 3 Burnout.', quip: 'Camera on, please.' },
  { id: 'espresso', name: 'Quadruple Espresso', icon: 'espresso', rarity: 'rare', tag: 'life', not: ['handcuffs'], desc: 'Coffee removes all Burnout, sets off a shockwave and refills twice as fast.', quip: 'Your heart is now agile.' },
  { id: 'parachute', name: 'Golden Parachute', icon: 'parachute', rarity: 'legendary', tag: 'life', desc: 'Once per run, survive burning out.', quip: 'Failure, but for executives.' },
  { id: 'quiet', name: 'Quiet Quitting', icon: 'couch', rarity: 'rare', tag: 'life', desc: 'Stand still to lose 5 Burnout per second.', quip: 'Technically at your desk.' },
  { id: 'walking', name: 'Walking Meetings', icon: 'walking', rarity: 'common', tag: 'life', desc: 'Move 20% faster, and nothing can slow you.', quip: 'Same meeting, more sweat.' },
  { id: 'flex', name: 'Flexible Hours', icon: 'flex', rarity: 'common', tag: 'life', needsSkill: true, desc: 'Skills recharge 40% faster.', quip: 'All 24 of them.' },
  // Cursed: a big upside with a catch
  { id: 'openoffice', name: 'Open Office Plan', icon: 'openoffice', rarity: 'cursed', tag: 'cursed', desc: 'Stakeholders are worth 60% more.', catch: 'Far more of them show up.', quip: 'We removed the walls. And the quiet.' },
  { id: 'handcuffs', name: 'Golden Handcuffs', icon: 'handcuffs', rarity: 'cursed', tag: 'cursed', not: ['espresso'], desc: 'Stakeholders are worth double.', catch: 'Coffee machines stop working for you.', quip: 'You can leave any time after 2031.' },
  { id: 'scope', name: 'Scope Creep', icon: 'scope', rarity: 'cursed', tag: 'cursed', desc: 'Tickets are worth triple.', catch: 'Each one creates 2 extra follow-ups.', quip: 'While you are in there...' },
  { id: 'alwayson', name: 'Always On', icon: 'alwayson', rarity: 'cursed', tag: 'cursed', desc: 'Move 25% faster and attack 35% faster.', catch: 'Every hit causes 35% more Burnout.', quip: 'Sent from my shower.' },
  { id: 'hustle', name: 'Hustle Culture', icon: 'hustle', rarity: 'cursed', tag: 'cursed', desc: 'Attack damage rises with Burnout, up to double.', catch: 'Burnout no longer fades by itself.', quip: 'Sleep is a competitor.' },
  // Earned through career goals
  { id: 'teflon', goal: 'synergy', name: 'Teflon Management', icon: 'teflon', rarity: 'rare', tag: 'money', desc: 'Getting hit costs 1 point of Synergy instead of half.', quip: 'Nothing sticks. Nothing ever has.' },
  { id: 'pto', goal: 'sober', name: 'Unlimited PTO', icon: 'pto', rarity: 'cursed', tag: 'cursed', not: ['hustle'], desc: 'Burnout fades three times as fast.', catch: 'You deal 20% less damage.', quip: 'Nobody has ever used it.' },
  { id: 'firsttouch', goal: 'paper', name: 'First Touch', icon: 'firsttouch', rarity: 'rare', tag: 'rage', desc: 'Your first hit on each stakeholder deals double damage.', quip: 'Just wanted to put a face to the name.' },
  { id: 'standing', goal: 'asleep', name: 'Standing Desk', icon: 'standing', rarity: 'common', tag: 'no', desc: 'Stakeholders who bump into you take 25 damage.', quip: 'You will hear about it at lunch.' },
  { id: 'bankruptcy', goal: 'hoarder', name: 'Inbox Bankruptcy', icon: 'bankruptcy', rarity: 'legendary', tag: 'mail', desc: 'Every 12 tickets closed sets off a shockwave.', quip: 'If it matters, they will email again.' },
  { id: 'signing', goal: 'rival', name: 'Signing Bonus', icon: 'signing', rarity: 'common', tag: 'life', desc: 'Every promotion clears all Burnout.', quip: 'Repayable if you leave. Or stay.' },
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
