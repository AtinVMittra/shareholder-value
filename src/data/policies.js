// Company policies: one odd rule for each Daily Standup. They take turns by date.
//
// Optional fields, all multipliers unless noted:
//   hp, spawn (rate), cap (extra stakeholders), value (stakeholders), ticket, seconds (length of the quarter),
//   noCoffee, pool (extra stakeholder types, weighted by repetition), perk (one to start with)
export const POLICIES = [
  { id: 'layoffs', name: 'Layoff Season', rule: 'Twice as many stakeholders, half as tough.', memo: 'We are saying goodbye to some friends. Please hit your number anyway.', hp: 0.5, spawn: 0.5, cap: 6, value: 0.7 },
  { id: 'rto', name: 'Return-to-Office Week', rule: 'Badge Auditors patrol. Skills will not recharge near them.', memo: 'Culture happens in person. So do the audits.', pool: ['auditor', 'auditor'] },
  { id: 'costs', name: 'Cost-Cutting Week', rule: 'Coffee is cancelled. Stakeholders pay 50% more.', memo: 'The machines are resting. You may not.', noCoffee: true, value: 1.5 },
  { id: 'reviews', name: 'Performance Review Week', rule: 'Calibrators heal everyone around them. Get them first.', memo: 'Everyone is above average. Please rank them.', pool: ['calibrator', 'calibrator'] },
  { id: 'crunch', name: 'Crunch Time', rule: 'Three minutes on the clock. Everything pays double.', memo: 'It is not a deadline. It is a lifestyle.', seconds: 180, value: 2, ticket: 2 },
  { id: 'allhands', name: 'All-Hands Week', rule: 'Meeting Magnets everywhere, from the first minute.', memo: 'Attendance is optional and will be recorded.', pool: ['magnet', 'magnet', 'magnet'] },
  { id: 'freeze', name: 'Hiring Freeze', rule: 'Fewer, tougher stakeholders. Tickets pay triple.', memo: 'Do the work of three people. We checked: it was three.', hp: 1.6, spawn: 1.7, cap: -3, ticket: 3 },
  { id: 'aifirst', name: 'AI-First Mandate', rule: 'AI Agents swarm you. You start with a Copilot.', memo: 'This memo was summarized from a shorter memo.', pool: ['agent', 'agent', 'agent'], perk: 'copilot' },
];
