# Shareholder Value

A satirical 3D office action game that runs in the browser. You are a new hire at a 2026 tech company.
Battle stakeholders, close tickets (which creates more tickets), get promoted, and drive Shareholder Value
to $1B before the quarter ends. Every floor ends in a performance review: a 1:1 with your boss, who needs convincing.

## Controls

You have two attacks from the start, and both auto-aim. **Hard No** lunges at people up close and shoves them back.
**Reply-All** hits people across the room and anyone standing near them, and Tool Evangelists take double damage from it.
Holding both uses whichever you pressed last.

### Keyboard and mouse

| Input | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Aim (used when nothing is in sight) |
| Left click or 1 (hold to repeat) | Hard No |
| Right click or 2 (hold to repeat) | Reply-All |
| 3 to 7, or click the icon bar | Use a skill |
| J, K, L, U, I | Cast a skill instantly: Out of Office, Calendar Block, Delegate, Synergy Blast, Strategic Pause (promotions unlock them). Space also triggers Out of Office. |
| Hold E | Skill fan: the game nearly stops. Move the mouse towards a skill, then let go of E (or click) to use it. |
| Left / Right arrows | Rotate the camera |
| Scroll | Zoom |
| Esc or P | Pause |
| M | Mute everything (music and effects also have separate switches on the pause screen) |
| R | Reapply, on the end screen |

Every time you press Clock In, a one-page tutorial (move, Hard No, Reply-All, burnout) comes first. It cannot be skipped.
**Reapply** on the end screen goes straight into another run. You can reopen it from "How to play" on the pause screen.

### Phone and tablet

| Input | Action |
| --- | --- |
| Left thumb: joystick icon at the bottom left, or drag anywhere on the left side | Move |
| Right thumb, hold Hard No (the hand) | Hard No |
| Right thumb, hold Reply-All (the envelope) | Reply-All |
| Right thumb, hold Skills (once you have a skill) | Skill fan: the game nearly stops. Slide towards a skill and let go to use it, or let go in the middle to cancel. You can also tap Skills, then tap a skill. |
| II button | Pause |

The game works in portrait,
but landscape is better. Add `?touch` to the URL to force the phone layout on a desktop browser.

## A quarter

A quarter is 4 minutes, and each promotion adds 20 seconds. Each of the five floors has a target. Reach it and your performance review starts: a 1:1 with that floor's boss, in a separate room, with the clock stopped. They throw feedback at you. Dodge it, email it away, or punch it back, until they are 100% convinced and you are promoted to the next floor. The last review is with the Chief Vision Officer.
Then you choose: cash out with your bonus, or risk another quarter. Fail that one and you leave with half your Shareholder Value.

- **Synergy**: every defeated stakeholder and closed ticket pays more than the last, up to ×3. It runs out if you slow down, and a hit costs you half of it.
- **Backlog**: every open ticket adds 1% to your pay, up to double, and brings more stakeholders.

## Daily Standup, challenges and teams

- **Daily Standup**: everyone gets the same policy, job, perks and stakeholders for the day (it changes at midnight, local time), and one attempt that counts. The result can be shared as text without spoilers.
- **Challenge a colleague**: copies a link to the run you just played, with your score to beat. `?c=` in the link holds the run.
- **Teams**: type a team name with your score. `?team=DESIGN` fills it in, and `?standup` opens the Daily Standup.
- **Employee File**: goals unlock other jobs, extra perks and hats. It is saved on the device.

Standups and challenges use only the perks everybody has. The deals are the same for everyone, but the fight itself still plays out differently each time.

## Promotion perks

Every promotion is one quick choice of 3 cards, by click, tap or the 1 to 3 keys. The first and third teach a skill, the others give
a perk that lasts for the run. Pink slips are strong but come with a catch. Promotions also make you hit harder and shrug off more,
while stakeholders toughen up with each perk you hold. Each review starts with a little Burnout taken off.

## Performance Review

Every run ends with a shareable review: your title, Shareholder Value, who burned you out, your perks and a manager comment.
On a phone the button opens the share sheet. On a computer it copies the image. The link on it is `GAME_URL` in
`src/config.js`, and link previews use `public/og.png` and the tags in `index.html`.

## Run it locally

```bash
npm install
npm run dev
```

Then open http://localhost:5183.

## Build and deploy

Every push to `main` builds the game and publishes it to GitHub Pages through
`.github/workflows/deploy.yml`. The game has no server. The only network calls are to the leaderboard.

To build it yourself, run `npm run build`. This writes a static site to `dist/` that any static host can serve.

## Where things live

- `src/data/quips.js`: every joke, rank title and ending. Edit this to change the writing.
- `src/enemies/types.js` and `src/enemies/boss.js`: stakeholder stats and behaviour.
- `src/skills.js`: the five unlockable skills.
- `src/data/perks.js` and `src/perks.js`: the perks' text and odds, and what they do.
- `src/data/feedback.js` and `src/review.js`: the Performance Review's writing and drawing.
- `src/data/career.js` and `src/career.js`: jobs, hats and goals.
- `src/data/policies.js` and `src/run.js`: Daily Standup policies, challenge links and shared randomness.
- `src/screens.js`, `src/hud.js` and `src/styles.css`: the paperwork. `src/props.js` builds the 3D objects on perks, skills and buttons; `src/icons.js` holds the few line icons.
- `src/audio.js`: sound effects and the hold music, all synthesized.
- `src/fan.js`: the skill fan and its slow motion.
- `src/economy.js`: Shareholder Value, promotions, the backlog and the quarter timer.
- `src/world/office.js`: the floor plan and furniture. `src/world/rooms.js`: the review rooms.
- `src/meeting.js`: performance reviews, their entrances and the ending.

## Leaderboard

At the end of a run the player types a name and sees their rank. Score is Shareholder Value in $M. Cashing out
adds 500 for the first quarter beaten, 1,000 for the second and so on, plus 1 point per 5 seconds left on each clock.

By default scores are saved on each player's own device. To make the board shared by everyone:

1. Create a free project at https://supabase.com.
2. In its SQL Editor, run `supabase/schema.sql`, then `supabase/teams-and-standups.sql`.
3. Put the project URL and the publishable key (Project Settings, API Keys, the `sb_publishable_` one, never the secret key) into `src/config.js`, then push.

This repo is already connected to its own Supabase project. Until `teams-and-standups.sql` has been run there, normal scores
work as before, and standup and team boards are kept on each device.

The anon key is meant to be public, and the table only allows reading and adding rows. Anyone can still submit a fake
score from the browser, and you remove bad rows from the Supabase dashboard. If the global board is unreachable the
game falls back to saving the score on the device.

## The look

Minimal: one flat carpet per room, white desks, late-afternoon light and very little on top. Everyone wears the same dark suit and you are the only person in red, so red always means you: your allies, your attacks, your Burnout and your next button. Stakeholders are told apart by shape and by what they carry. The colours are in `src/palette.js`, and the crowd on the title and the Performance Review is in `src/stage.js`.

## Fonts

Libre Franklin, under the SIL Open Font License, bundled through Fontsource.
