# Shareholder Value

A satirical 3D office action game that runs in the browser. You are a new hire at a 2026 tech company.
Battle stakeholders, close tickets (which creates more tickets), get promoted, and drive Shareholder Value
to $1B before the quarter ends. Then face the Chief Vision Officer on the Executive Floor.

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
| J, K, L, U, I | Cast a skill instantly: Out of Office, Calendar Block, Delegate, Synergy Blast, Strategic Pause (each promotion unlocks one). Space also triggers Out of Office. |
| Hold E | Skill fan: the game nearly stops. Move the mouse towards a skill, then let go of E (or click) to use it. |
| Left / Right arrows | Rotate the camera |
| Scroll | Zoom |
| Esc or P | Pause |
| M | Mute |

Every time you press Clock In, a five-step tutorial (move, Hard No, Reply-All, skills, burnout) runs first. It cannot be skipped. You can reopen it from "How to play" on the pause screen.

### Phone and tablet

| Input | Action |
| --- | --- |
| Left thumb: joystick icon at the bottom left, or drag anywhere on the left side | Move |
| Right thumb, hold 👊 | Hard No |
| Right thumb, hold ✉️ | Reply-All |
| Right thumb, hold ⚡ (once you have a skill) | Skill fan: the game nearly stops. Slide towards a skill and let go to use it, or let go in the middle to cancel. You can also tap ⚡, then tap a skill. |
| II button | Pause |

The game works in portrait,
but landscape is better. Add `?touch` to the URL to force the phone layout on a desktop browser.

## Promotion perks

Every promotion, and each mini-boss you beat, offers 3 random perks. Pick one with a click, a tap or the 1 to 3 keys.
You can ask for new options once per run (R, or the button). Red perks are strong but come with a catch.
A promotion then lets you choose one of the five skills. Perks last for the run. Stakeholders get tougher with each perk you hold.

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
`.github/workflows/deploy.yml`. The game has no server and makes no network calls.

To build it yourself, run `npm run build`. This writes a static site to `dist/` that any static host can serve.

## Where things live

- `src/data/quips.js`: every joke, rank title and ending. Edit this to change the writing.
- `src/enemies/types.js` and `src/enemies/boss.js`: stakeholder stats and behaviour.
- `src/skills.js`: the five unlockable skills.
- `src/data/perks.js` and `src/perks.js`: the perks' text and odds, and what they do.
- `src/data/feedback.js` and `src/review.js`: the Performance Review's writing and drawing.
- `src/fan.js`: the skill fan and its slow motion.
- `src/economy.js`: Shareholder Value, promotions, the backlog and the quarter timer.
- `src/world/office.js`: the floor plan and furniture.

## Leaderboard

At the end of a run the player types a name and sees their rank. Score is Shareholder Value in $M, plus 500 for
beating the Chief Vision Officer and 1 point per 10 seconds left on the clock when $1B was reached.

By default scores are saved on each player's own device. To make the board shared by everyone:

1. Create a free project at https://supabase.com.
2. In its SQL Editor, run `supabase/schema.sql`.
3. Put the project URL and the publishable key (Project Settings, API Keys, the `sb_publishable_` one, never the secret key) into `src/config.js`, then push.

This repo is already connected to its own Supabase project.

The anon key is meant to be public, and the table only allows reading and adding rows. Anyone can still submit a fake
score from the browser, and you remove bad rows from the Supabase dashboard. If the global board is unreachable the
game falls back to saving the score on the device.
