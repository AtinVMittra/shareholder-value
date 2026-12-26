// All of the game's satirical text lives here so it is easy to edit.

export const RANKS = [
  { title: 'Intern', at: 0 },
  { title: 'Associate', at: 25 },
  { title: 'Senior Associate', at: 100 },
  { title: 'Staff Value Driver', at: 250 },
  { title: 'Principal Synergist', at: 500 },
  { title: 'Distinguished Thought Leader', at: 1000 },
];

export const Q = {
  quickask: [
    'Got a sec? It is a quick one.',
    'Can you just quickly rebuild the whole thing?',
    'Not urgent! But by end of day.',
    'Pinging you here since you ignored my ping.',
    'Small ask. Tiny. Two sprints, tops.',
    'Did you see my message? I sent it eleven seconds ago.',
    'Looping you in for visibility.',
  ],
  evangelist: [
    'We are piloting a new tool!',
    'It is like the old tool, but with AI.',
    'Adoption is mandatory. Enjoyment is optional.',
    'Migrate everything by Friday.',
    'This replaces the thing that replaced the last thing.',
    'There is a 40-minute onboarding video.',
  ],
  process: [
    'Did you file a request to file that request?',
    'This needs sign-off from the sign-off committee.',
    'We have a process for changing the process.',
    'Please use the correct template.',
    'That is out of scope for the scope document.',
  ],
  processDrop: ['Form incoming!', 'Fill this out in triplicate.', 'Approval workflow initiated.'],
  magnet: [
    'Let us hop on a quick sync.',
    'This could have been an email. It will not be.',
    'I blocked two hours for alignment.',
    'Can everyone see my screen?',
    'Let us take it offline. Into another meeting.',
    'You are on mute.',
  ],
  auditor: ['Badge, please.', 'You badged in at 9:01.', 'Coffee-badging is a crime.', 'I will wait while you find it.', 'Your presence is being measured.'],
  calibrator: ['We can only have one Exceeds.', 'Let us level-set on levels.', 'You are a strong Meets.', 'It is a curve. You are under it.'],
  aibot: ['Scheduling a meeting about that.', 'I have automated your lunch break.', 'Summarizing your summary.'],
  // Performance reviews: what each reviewer throws at you. Two or three words, they are read in flight.
  feedback: {
    reorg: ['Not aligned', 'Wrong team', 'Be more agile', 'Role unclear', 'Off strategy'],
    meeting: ['You were on mute', 'Where is the deck?', 'Missing context', 'Not on the agenda'],
    people: ['Smile more', 'Low energy', 'Not a culture fit', 'Skipped karaoke'],
    legacy: ['ERROR 500', 'ACCESS DENIED', 'NOT DOCUMENTED', 'TRY AGAIN'],
    cvo: ['Think bigger', 'Why not 10x?', 'Not visionary', 'No wow factor', 'Do more with less'],
  },
  replies: ['Already done', 'See page 4', 'You approved it', 'As discussed', 'Up 40%', 'It shipped'],
  swayed: ['Hm. Go on.', 'Fair point.'],
  cvoPhases: ['Think bigger', 'Do more with less'],
  ally: ['On it!', 'Happy to take that off your plate.', 'I will circle back with myself.'],
};

export const POSTERS = [
  ['We are a family.', 'Terms apply.'],
  ['Move fast and', 'file tickets.'],
  ['You are here', 'because you are here.'],
  ['Humans second.'],
  ['The work', 'enjoys you too.'],
  ['This meeting is', 'a safe space.'],
  ['Hustle mindfully.'],
  ['Every ticket', 'is special.'],
];

export const ROOM_NAMES = ['Synergy', 'Alignment', 'Circle Back', 'Deep Dive'];

export const ENDINGS = {
  burnout: {
    title: 'You burned out',
  },
  missed: {
    title: 'Guidance missed',
  },
  win: {
    title: 'Shareholder Value delivered',
  },
};
