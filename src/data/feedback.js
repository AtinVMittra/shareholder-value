// The writing on the Performance Review.

// Best rating first. The first one that fits is stamped on the review.
export const RATINGS = [
  { won: true, text: 'Exceeds all expectations' },
  { sv: 1000, text: 'Peaked too early' },
  { sv: 500, text: 'Nearly promotable' },
  { sv: 250, text: 'Meets most expectations' },
  { sv: 100, text: 'Meets some expectations' },
  { sv: 25, text: 'Needs improvement' },
  { sv: 0, text: 'Was employed here' },
];

const has = (d, id) => d.perks.some((p) => p.id === id);

// A comment with `when` is used if it matches the run. Those without are the fallback.
export const FEEDBACK = [
  { when: (d) => d.won, text: 'Delivered a billion dollars. We have rounded the bonus down to a tote bag.' },
  { when: (d) => d.won, text: 'Outstanding. We are raising next quarter’s target to reflect this.' },
  { when: (d) => d.kind === 'missed', text: 'Worked right up to the deadline. The deadline was not impressed.' },
  { when: (d) => d.kind === 'missed', text: 'Great energy. Terrible math.' },
  { when: (d) => d.killer === 'Quick-Ask Colleague', text: 'Lost to someone who ‘just had a quick one’. Growth area: the word no.' },
  { when: (d) => d.killer === 'Tool Evangelist', text: 'Did not survive the onboarding for the tool that replaces onboarding.' },
  { when: (d) => d.killer === 'Process Owner', text: 'Passed away in an approval queue. The request is still pending.' },
  { when: (d) => d.killer === 'Meeting Magnet', text: 'Was pulled into a meeting and never came back. The meeting is still going.' },
  { when: (d) => d.killer === 'The Reorg Consultant', text: 'Was reorganized into a role that does not exist.' },
  { when: (d) => d.killer === 'The Meeting Host', text: 'Is still in the meeting. We could not find a slot to tell them.' },
  { when: (d) => d.killer === 'The Head of People', text: 'Did not survive the mandatory hug.' },
  { when: (d) => d.killer === 'The Legacy System', text: 'Touched the thing nobody is supposed to touch.' },
  { when: (d) => d.killer === 'The Chief Vision Officer', text: 'Challenged leadership’s vision. Leadership’s vision won.' },
  { when: (d) => d.killer === 'AI Agent', text: 'Replaced by the agent they were asked to train.' },
  { when: (d) => d.sv < 25 && !d.won, text: 'Still had the lanyard in its plastic wrap.' },
  { when: (d) => d.seconds < 60 && !d.won, text: 'We had not finished setting up your laptop.' },
  { when: (d) => d.backlog >= 60, text: 'Leaves behind a backlog that archaeologists will one day study.' },
  { when: (d) => d.closed >= 60, text: 'Closed an extraordinary number of tickets. Created more. A natural leader.' },
  { when: (d) => d.closed === 0, text: 'Closed zero tickets. Strategic, or asleep. We could not tell.' },
  { when: (d) => has(d, 'handcuffs'), text: 'Gave up coffee for equity. Received neither.' },
  { when: (d) => has(d, 'intern'), text: 'Their intern did most of this. The intern has been let go.' },
  { when: (d) => has(d, 'quiet'), text: 'Spent much of the quarter standing perfectly still. Two managers copied it.' },
  { when: (d) => has(d, 'hustle'), text: 'Performed best while visibly on fire. We have shared this as a case study.' },
  { when: (d) => has(d, 'copilot') && !d.won, text: 'The drone is staying. The drone asked us to say hello.' },
  { text: 'A real team player. The team has asked not to be named.' },
  { text: 'Feedback from peers was mixed, in that some of it was printable.' },
  { text: 'Has a bright future, which we wish them elsewhere.' },
  { text: 'We will circle back on this never.' },
];
