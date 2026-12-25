import { fmtSV } from './util.js';
import { RANKS, ENDINGS } from './data/quips.js';
import { SKILLS } from './skills.js';
import { RARITY } from './data/perks.js';
import { JOBS, HATS, GOALS } from './data/career.js';
import { submitScore, fetchBoard, cleanName, savedName, savedTeam, MAX_NAME } from './leaderboard.js';
import { ReviewCard, reviewText } from './review.js';
import { icon } from './icons.js';
import { today, dayNumber, policyFor, jobFor, dailyResult, dailyText, dailyLink, challengeLink, cleanTeam, teamFromLink } from './run.js';

export const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtNum = (n) => Number(n).toLocaleString('en-US');
const points = (n) => `${fmtNum(n)} point${n === 1 ? '' : 's'}`;
const longDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

// Every full-screen menu. Each one is a piece of office stationery: a time card, a memo, a benefits form.
export class Screens {
  constructor(g) {
    this.g = g;
    this.on = {
      howopen: () => this.showHow(0, g.state === 'paused' ? 'pause' : 'title'),
      how: (arg) => this.howAction(arg),
      title: () => this.showTitle(),
      standup: () => this.showStandup(),
      file: () => this.showFile(),
      job: (id) => this.pickCareer('job', id),
      hat: (id) => this.pickCareer('hat', id),
      share: () => this.say(this.review.share(g.touch)),
      copytext: () => this.say(this.review.copyText()),
      saveimg: () => this.say(this.review.save()),
      challenge: () => this.say(this.send(this.challengeText())),
      copyday: () => this.say(this.send(`${dailyText(dailyResult())}\n${dailyLink(cleanTeam(savedTeam()))}`)),
      sound: () => this.flip('sound'),
      music: () => this.flip('music'),
      tab: (kind) => this.showTab(kind),
    };
  }

  show(html, cls = '') {
    this.pressed = null;
    this.screen.innerHTML = `<div class="sheet ${cls}">${html}</div>`;
    this.screen.classList.add('show');
    this.screen.scrollTop = 0;
    this.bind(this.screen);
  }

  bind(root) {
    root.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = (e) => {
        // A thumb held on an attack when the menu opened must not press a button by lifting off.
        // (e.detail is 0 for keyboard presses, which have no pointer.)
        if (e.detail > 0 && this.pressed !== b) return;
        this.on[b.dataset.act]?.(b.dataset.arg);
      };
    });
  }

  hideScreen() {
    this.screen.classList.remove('show');
    this.screen.innerHTML = '';
    this.hud.classList.remove('hidden');
  }

  // Copy or share some text. Returns a message for the player.
  async send(text) {
    if (this.g.touch && navigator.share) {
      try {
        await navigator.share({ text });
        return 'Sent.';
      } catch (e) {
        if (e.name === 'AbortError') return '';
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      return 'Copied. Paste it anywhere.';
    } catch {
      return 'Copying is blocked here.';
    }
  }

  async say(result) {
    const text = await result;
    const el = this.el('rv-msg');
    if (el) el.textContent = text;
  }

  // --- Title: a time card ---
  showTitle() {
    this.kind = 'title';
    this.hud.classList.add('hidden');
    const { career } = this.g, name = savedName(), done = dailyResult();
    const met = career.data.goals.length;
    this.show(`<div class="timecard">
      <div class="tc-hole"></div>
      <h1 class="logo">Shareholder<span>Value</span></h1>
      <div class="tc-sub">Employee time card. Do not fold. Do not dream.</div>
      <dl class="fields">
        <div><dt>Employee</dt><dd>${esc(name || 'Name pending')}</dd></div>
        <div><dt>Position</dt><dd>${career.job.name}</dd></div>
        <div><dt>Best score</dt><dd>${career.data.best ? fmtNum(career.data.best) : 'None yet'}</dd></div>
      </dl>
      <p class="brief">Battle stakeholders. Close tickets. Get more tickets. Deliver <b>$1B</b> before the quarter ends.</p>
      <div class="tc-in"><button class="btn big" data-act="begin">Clock In</button><div class="tc-stamp" id="tc-stamp"></div></div>
      <div class="ticks">
        <button class="tick${done ? ' done' : ''}" data-act="standup"><i></i><span><b>Daily Standup</b> ${done ? `${points(done.score)} today` : policyFor(today()).name}</span></button>
        <button class="tick" data-act="file"><i></i><span><b>Employee File</b> ${met} of ${GOALS.length} goals met</span></button>
      </div>
    </div>`, 'card');
  }

  // The clock stamps your card, then the day begins.
  punchIn(then) {
    const el = this.el('tc-stamp');
    if (this.g.instant || !el) return then();
    if (this.punching) return;
    this.punching = true;
    el.textContent = `IN ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    el.classList.add('hit');
    this.g.audio.init();
    this.g.audio.sfx('punch');
    setTimeout(() => {
      this.punching = false;
      then();
    }, 480);
  }

  memo(to, from, re, body, stamp = '') {
    return `<div class="memo"><h1>Memo</h1>
      <dl class="fields"><div><dt>To</dt><dd>${to}</dd></div><div><dt>From</dt><dd>${from}</dd></div><div><dt>Re</dt><dd>${re}</dd></div></dl>
      ${stamp}${body}</div>`;
  }

  // --- Daily Standup ---
  showStandup() {
    this.kind = 'standup';
    this.hud.classList.add('hidden');
    const day = today(), pol = policyFor(day), job = jobFor(day), done = dailyResult(day);
    const intro = `<h2>${pol.name}</h2><p>${pol.memo}</p>
      <ul class="terms"><li><b>Today’s policy:</b> ${pol.rule}</li><li><b>Today you are:</b> ${job.name}. ${job.plus} ${job.minus}</li>
      <li>Everyone gets the same office, the same perks and one attempt that counts.</li></ul>`;
    const body = done
      ? `${intro}<pre class="result">${dailyText(done)}</pre>
        <div class="acts"><button class="btn" data-act="copyday">${this.g.touch ? 'Share result' : 'Copy result'}</button><button class="btn plain" data-act="daily">Practice it again</button></div>
        <div class="msg" id="rv-msg" role="status"></div><p class="hand-note">New standup tomorrow. There is always a new standup tomorrow.</p>`
      : `${intro}<div class="acts"><button class="btn big" data-act="daily">Join standup</button></div>`;
    this.show(`${this.memo('All staff', 'People Operations', `Daily Standup #${dayNumber(day)}, ${longDate(day)}`, body)}<button class="link" data-act="title">Back to time card</button>`, 'paper');
  }

  // --- A colleague's challenge ---
  showChallenge() {
    this.kind = 'challenge';
    this.hud.classList.add('hidden');
    const c = this.g.challenge;
    this.show(`${this.memo('You', esc(c.name), 'Your performance', `<h2>${esc(c.name)} scored ${fmtNum(c.score)}.</h2>
      <p>They believe you cannot beat it. You will get the same office, the same perks on offer and the same job.</p>
      <ul class="terms"><li><b>Job:</b> ${c.job.name}. ${c.job.plus} ${c.job.minus}</li>${c.policy ? `<li><b>Policy:</b> ${c.policy.rule}</li>` : ''}</ul>
      <div class="acts"><button class="btn big" data-act="accept">Accept</button></div>`)}<button class="link" data-act="title">Decline politely</button>`, 'paper');
  }

  challengeText() {
    const { run, economy } = this.g, name = cleanName(this.el('lb-name')?.value || savedName());
    return `I scored ${fmtNum(this.score.total)} in Shareholder Value (${RANKS[economy.rank].title}, ${fmtSV(economy.sv)}). Same office, same perks. Beat me:\n${challengeLink(run, name, this.score.total)}`;
  }

  // --- Employee file: jobs, hats and goals ---
  showFile() {
    this.kind = 'file';
    const c = this.g.career;
    const jobs = JOBS.map((j) => {
      const open = c.unlocked('job', j.id), goal = GOALS.find((x) => x.job === j.id);
      return `<button class="bizcard${c.job.id === j.id ? ' on' : ''}" data-act="job" data-arg="${j.id}" ${open ? '' : 'disabled'}>${icon(open ? j.icon : 'lock')}
        <span><b>${j.name}</b>${open ? `<small>${j.plus}</small><small>${j.minus}</small>` : `<small>To unlock: ${goal.text}</small>`}</span></button>`;
    }).join('');
    const hats = HATS.map((h) => {
      const open = c.unlocked('hat', h.id), goal = GOALS.find((x) => x.hat === h.id);
      return `<button class="hat${c.hat === h.id ? ' on' : ''}" data-act="hat" data-arg="${h.id}" ${open ? '' : 'disabled'}>${h.name}${open ? '' : `<small>${goal.text}</small>`}</button>`;
    }).join('');
    const goals = GOALS.map((x) => {
      const met = c.met(x.id), r = c.reward(x), n = x.count?.(c.data);
      return `<li class="${met ? 'met' : ''}"><i></i><span><b>${x.name}</b> ${x.text}${n && !met ? ` (${fmtNum(Math.min(...n))} of ${n[1]})` : ''}<small>${r.label}: ${r.name}</small></span></li>`;
    }).join('');
    this.show(`<div class="memo file"><h1>Employee File</h1>
      <p>${c.data.runs ? `Reviewed ${c.data.runs} time${c.data.runs > 1 ? 's' : ''}. ${fmtNum(c.data.kills)} stakeholders managed.` : 'Nothing on record. Suspicious.'}</p>
      <h2>Position</h2><div class="bizcards">${jobs}</div>
      <h2>Goals</h2><ul class="goals">${goals}</ul>
      <h2>Approved headwear</h2><div class="hats">${hats}</div></div>
      <button class="btn" data-act="title">Back to time card</button>`, 'paper wide');
  }

  pickCareer(kind, id) {
    const at = this.screen.scrollTop;
    if (!this.g.career.choose(kind, id)) return;
    this.g.audio.init();
    this.g.audio.sfx('stamp');
    this.on.refit();
    this.showFile();
    this.screen.scrollTop = at;
  }

  // --- Pause: the sign on the door ---
  showPause() {
    this.kind = 'pause';
    this.show(`<div class="doorsign"><div class="string"></div><div class="ds-top">Out to lunch</div>
      <div class="ds-row"><div class="clockface"><i></i><i></i></div><p>The backlog will still be here when you get back.</p></div>
      <button class="btn big" data-act="resume">Back to work</button></div>
      ${this.perkList()}
      <div class="switches"><button class="link" data-act="music" id="sw-music"></button><button class="link" data-act="sound" id="sw-sound"></button>
      <button class="link" data-act="howopen">How to play</button><button class="link" data-act="home">Quit this run</button></div>`, 'sign');
    this.labelSwitches();
  }

  labelSwitches() {
    const a = this.g.audio;
    if (!this.el('sw-music')) return;
    this.el('sw-music').textContent = `Hold music: ${a.musicOn ? 'on' : 'off'}`;
    this.el('sw-sound').textContent = `Sound effects: ${a.soundOn ? 'on' : 'off'}`;
  }

  flip(kind) {
    this.g.audio.init();
    this.g.audio.toggle(kind);
    this.labelSwitches();
  }

  perkList() {
    const owned = this.g.perks.owned;
    if (!owned.length) return '';
    return `<div class="perklist"><h2>Your benefits</h2>${owned.map((p) => `<div class="${p.rarity}">${icon(p.icon)}<span><b>${p.name}</b> ${p.desc}${p.catch ? ` <em>${p.catch}</em>` : ''}</span></div>`).join('')}</div>`;
  }

  // --- Drafts: benefits forms in white, canary, goldenrod, and pink for the ones that hurt ---
  showDraft(d, hand, rerolls) {
    this.kind = 'draft';
    const cards = hand.map((p, i) => `<button type="button" class="perk ${p.rarity}" data-act="perk" data-arg="${i}" style="--i:${i}">
        <span class="p-rar">${RARITY[p.rarity].label}</span>
        ${icon(p.icon)}
        <span class="p-body"><b>${p.name}</b><span class="p-desc">${p.desc}</span>${p.catch ? `<span class="p-catch">${p.catch}</span>` : ''}<span class="p-quip">${p.quip}</span></span>
        ${this.g.touch ? '' : `<kbd>${i + 1}</kbd>`}
      </button>`).join('');
    this.show(`<div class="draft">
      <div class="d-head"><span class="stamp">${d.kicker}</span><div><h1>${d.title}</h1><p class="tag">${d.sub}</p></div></div>
      <h2>Choose one benefit for this run</h2>
      <div class="hand">${cards}</div>
      ${rerolls > 0 ? `<button class="btn plain small" data-act="reroll">Negotiate for new options${this.g.touch ? '' : ' (R)'}</button>` : '<p class="d-note">Negotiations are closed.</p>'}
    </div>`, 'desk');
  }

  showSkills(left) {
    this.kind = 'draft';
    const cards = left.map((s, i) => `<button type="button" class="perk skillcard" data-act="perk" data-arg="${i}" style="--i:${i}">
        ${icon(s.icon)}
        <span class="p-body"><b>${s.name}</b><span class="p-desc">${s.short}</span></span>
        ${this.g.touch ? '' : `<kbd>${i + 1}</kbd>`}
      </button>`).join('');
    this.show(`<div class="draft">
      <div class="d-head"><span class="stamp blue">TRAINING</span><div><h1>Choose a skill to learn</h1>
      <p class="tag">${this.g.touch ? 'Use it any time: hold Skills, slide and let go.' : 'Use it any time with its key, or hold E.'}</p></div></div>
      <div class="hand skills" style="--n:${left.length}">${cards}</div>
    </div>`, 'desk');
  }

  // APPROVED lands on the one you chose and the others are filed.
  stampPick(i) {
    this.screen.querySelectorAll('.perk').forEach((el, k) => {
      el.classList.add(k === i ? 'chosen' : 'filed');
      if (k === i) el.insertAdjacentHTML('beforeend', '<span class="stamp hit">Approved</span>');
    });
  }

  // --- Cash out or keep going ---
  showOffer() {
    this.kind = 'offer';
    const e = this.g.economy, now = (this.offered = e.score('win').total), target = Math.round(e.sv) + 1500 * (e.quarter + 1);
    this.show(`<div class="memo offer"><h1>Separation Agreement</h1><span class="stamp">Quarter survived</span>
      <p>The Chief Vision Officer is leaving to “spend more time with his podcast”. You beat the quarter. Now choose.</p>
      <div class="choices"><div><h2>Take the package</h2><p class="amount">${fmtNum(now)}</p><p>Guaranteed. Includes a ${fmtNum(e.lastBonus)}-point bonus for this quarter.</p><button class="btn" data-act="cashout">Cash out</button></div>
      <div><h2>Stay one more quarter</h2><p class="amount">+${fmtNum(500 * 2 ** (e.quarter + 1))}<small> bonus</small></p>
      <p>Reach ${fmtSV(target)} and win again. Fail and you leave with <b>${fmtNum(Math.floor(e.sv / 2))}</b>.</p><button class="btn red" data-act="gamble">Risk it</button></div></div></div>`, 'paper wide');
  }

  // --- Tutorial ---
  onEnter() {
    if (this.kind === 'title') this.on.begin();
    else if (this.kind === 'standup') this.on.daily();
    else if (this.kind === 'challenge') this.on.accept();
    else if (this.kind === 'how') this.on.how('next');
  }

  steps() {
    const t = this.g.touch;
    // A little scene: you, the attack, and someone near or far. Below it, the button that does it.
    const demo = (dist, ic, name, mouse, click) => `<div class="demo"><div class="scene ${dist}">${icon('you')}<em>${icon(ic)}</em>${icon('them')}</div>
      <div class="demo-btn">${t ? `${icon(ic)} ${name}` : `${icon(mouse)} ${click}`}</div></div>`;
    return [
      {
        title: 'How to move',
        art: t ? '<div class="mock-stick"><i>▲</i><i>▼</i><i>◀</i><i>▶</i><div class="knob"></div></div>' : '<div class="keys"><kbd>W</kbd><div><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div></div>',
        text: t ? 'Drag your <b>left thumb</b> on the left side of the screen, or use the joystick at the bottom left.' : 'Walk with <b>W A S D</b>. Turn the camera with the <b>← →</b> arrow keys.',
      },
      {
        title: 'Up close? Hard No',
        art: demo('close', 'no', 'Hard No', 'mouseL', 'Left click'),
        text: (t ? 'Hold <b>Hard No</b>' : 'Hold <b>left click</b>') + ' to lunge at people next to you and shove them back. It aims for you.',
      },
      {
        title: 'Far away? Reply-All',
        art: demo('far', 'mail', 'Reply-All', 'mouseR', 'Right click'),
        text: (t ? 'Hold <b>Reply-All</b>' : 'Hold <b>right click</b>') + ' to email people across the room. It also hits everyone standing near them.',
      },
      {
        title: 'Skills',
        art: `<div class="chips">${SKILLS.map((a) => icon(a.icon)).join('')}</div>`,
        text: t ? 'Every promotion gives you a skill. <b>Hold Skills</b>, slide to one and let go. The game nearly stops while you choose.' : 'Every promotion gives you a skill. Use them with <b>J K L U I</b>, or <b>hold E</b> to slow the game and choose with the mouse.',
      },
      {
        title: 'Reduce burnout',
        art: `<div class="burn-art"><div class="candle"><div class="wax" style="width:56%"><i></i><i></i></div></div>${icon('espresso')}</div>`,
        text: 'You are burning the candle at both ends. Every hit makes it shorter. Stand next to a <b>coffee machine</b> to get some back, or stay out of trouble for a few seconds.',
      },
    ];
  }

  // `then` is where to go afterwards: 'start' (begin the game), 'pause' or 'title'.
  showHow(step, then) {
    this.kind = 'how';
    this.howStep = step;
    this.howThen = then;
    const steps = this.steps(), st = steps[step], last = step === steps.length - 1;
    this.show(`<div class="how"><div class="how-top"><span>Employee handbook</span><span>Page ${step + 1} of ${steps.length}</span></div>
      <div class="how-art">${st.art}</div><h1>${st.title}</h1><p class="how-text">${st.text}</p>
      <div class="acts">${step > 0 ? '<button class="btn plain" data-act="how" data-arg="back">Back</button>' : ''}
      <button class="btn" data-act="how" data-arg="next">${last ? (then === 'start' ? 'Start working' : 'Got it') : 'Next'}</button></div></div>`, 'paper');
  }

  howAction(arg) {
    const n = this.steps().length;
    this.g.audio.sfx('paper');
    if (arg === 'back') return this.showHow(Math.max(0, this.howStep - 1), this.howThen);
    if (arg === 'next' && this.howStep < n - 1) return this.showHow(this.howStep + 1, this.howThen);
    // The tutorial cannot be skipped: it only finishes from "next" on the last step.
    if (arg !== 'next') return;
    if (this.howThen === 'start') {
      this.g.taught = true;
      this.on.start();
    } else if (this.howThen === 'pause') this.showPause();
    else this.showTitle();
  }

  // --- The end of a run ---
  // The one line most likely to start another run: how close that was.
  nearMiss(kind, total, best) {
    const { economy: e, run } = this.g, next = e.next();
    if (run.rival) {
      const gap = run.rival.score - total, who = esc(run.rival.name);
      return gap < 0 ? `You beat ${who} by ${points(-gap)}. Tell them. Repeatedly.` : gap ? `${points(gap)} short of ${who}.` : `Level with ${who}. Nobody is happy.`;
    }
    if (e.score(kind).gambled) return `You left ${points(this.offered)} on the table.`;
    if (!run.day && best && total > best) return `New personal best, by ${points(total - best)}.`;
    if (next && kind !== 'win' && (next.at - e.sv) / (next.at - next.from) <= 0.5) return `You were ${fmtSV(next.at - e.sv)} away from ${next.title}.`;
    if (!run.day && best && total < best) return `${points(best - total)} short of your best.`;
    if (kind === 'win') return 'You could have stayed one more quarter. Just saying.';
    return next ? `Next time: ${next.title}, at ${fmtSV(next.at)}.` : 'The Chief Vision Officer is still in your chair.';
  }

  showEnd(kind, sc, best) {
    this.kind = 'end';
    this.endKind = kind;
    const { economy: eco, run, career } = this.g, e = ENDINGS[kind], won = kind === 'win';
    this.score = { ...sc, won };
    this.review = new ReviewCard(this.g, kind);
    this.review.link = run.day ? dailyLink() : null; // normal runs get a challenge link, made when the name is known
    const parts = [`${fmtSV(eco.sv)} Shareholder Value`];
    if (won) parts.push(`+${fmtNum(sc.bonus)} bonus`);
    if (sc.gambled) parts.push('halved, because you stayed');
    const goals = career.fresh.map((x) => `<li class="met"><i></i><span><b>${x.name}</b><small>${career.reward(x).label}: ${career.reward(x).name}</small></span></li>`).join('');
    const daily = run.day && `<div class="slip"><pre class="result">${dailyText({ day: run.day, score: sc.total, marks: eco.marks, kind })}</pre>${run.practice
      ? `<p>Practice run. Your official result today is ${points(dailyResult()?.score ?? sc.total)}.</p>`
      : `<button class="btn small" type="button" data-act="copyday">${this.g.touch ? 'Share result' : 'Copy result'}</button>`}</div>`;
    this.show(`<div class="end"><div class="end-head"><h1>${e.title}</h1><p class="tag">${e.sub}</p></div>
      <div class="end-card">${this.reviewHtml(savedName())}</div>
      <div class="end-side"><div class="scorebox"><small>Final score</small><b>${fmtNum(sc.total)}</b><span>${parts.join(', ')}</span></div>
      <p class="near">${this.nearMiss(kind, sc.total, best)}</p>
      <div class="acts"><button class="btn big" type="button" data-act="restart">Reapply${this.g.touch ? '' : ' (R)'}</button>
      ${run.day ? '' : '<button class="btn plain" type="button" data-act="challenge">Challenge a colleague</button>'}</div>
      ${daily || ''}
      ${goals ? `<ul class="goals">${goals}</ul>` : ''}
      ${run.practice ? '' : this.formHtml()}
      <button class="link" type="button" data-act="home">Back to time card</button></div></div>`, 'desk wide');
    const input = this.el('lb-name');
    if (!input) return;
    // Put the name on the review as it is typed, without redrawing on every key.
    input.addEventListener('input', () => {
      clearTimeout(this.nameTimer);
      this.nameTimer = setTimeout(() => this.renderReview(input.value), 250);
    });
    this.el('lb-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      this.submitScore(input.value, this.el('lb-team').value);
    });
  }

  formHtml() {
    return `<form id="lb-form" class="lb-form" autocomplete="off">
      <div class="lb-entry"><label>Name<input id="lb-name" maxlength="${MAX_NAME}" value="${esc(savedName())}" enterkeyhint="done" autocapitalize="words"></label>
      <label>Team (optional)<input id="lb-team" maxlength="${MAX_NAME}" value="${esc(teamFromLink || savedTeam())}" placeholder="DESIGN" enterkeyhint="done" autocapitalize="characters"></label></div>
      <button class="btn small" type="submit">See where I rank</button>
      <div class="msg" id="lb-msg"></div></form>`;
  }

  reviewHtml(name) {
    const share = this.g.touch && navigator.share ? 'Share my review' : 'Copy review image';
    return `<div class="printer"><div class="slot-out"><img id="rv-img" src="${this.draw(name)}" alt="${esc(reviewText(this.review.d))}"></div></div>
      <div class="rv-btns"><button class="btn small" type="button" data-act="share">${share}</button>
      <button class="link" type="button" data-act="saveimg">Save image</button><button class="link" type="button" data-act="copytext">Copy text</button></div>
      <div class="msg" id="rv-msg" role="status"></div>`;
  }

  draw(name) {
    const n = cleanName(name), { run } = this.g;
    if (!run.day) this.review.link = challengeLink(run, n, this.score.total);
    return this.review.render(n);
  }

  renderReview(name) {
    const img = this.el('rv-img');
    if (img) img.src = this.draw(name);
  }

  async submitScore(name, team) {
    if (this.submitting) return;
    clearTimeout(this.nameTimer);
    const msg = this.el('lb-msg'), btn = this.el('lb-form').querySelector('button');
    if (!cleanName(name)) {
      msg.textContent = 'Type a name first.';
      return;
    }
    this.submitting = true;
    btn.disabled = true;
    msg.textContent = 'Submitting…';
    const { run, economy } = this.g, title = RANKS[economy.rank].title;
    const entry = { name: cleanName(name), score: this.score.total, won: this.score.won, title, team: cleanTeam(team), day: run.day };
    let res = null;
    try {
      res = await submitScore(entry);
    } catch (err) {
      msg.textContent = err.message || 'Could not save your score.';
      btn.disabled = false;
    }
    this.submitting = false;
    // They may have started another run while this was in the air.
    if (res && this.g.run === run && this.kind === 'end') this.showBoard(res, entry);
  }

  // --- Leaderboard: a printout on green-bar paper ---
  boardRow(rank, r, you) {
    const extra = r.people ? `${r.people} ${r.people === 1 ? 'person' : 'people'}` : r.title || '';
    return `<div class="lb-row${you ? ' you' : ''}"><span class="r">${fmtNum(rank)}</span><span class="n">${esc(r.name)}${r.won ? ' *' : ''}</span><span class="t">${esc(extra)}</span><span class="s">${fmtNum(r.score)}</span></div>`;
  }

  showBoard(res, entry) {
    this.kind = 'board';
    this.res = res;
    this.entry = entry;
    const { run } = this.g, where = run.day ? 'at today’s standup' : res.source === 'global' ? 'worldwide' : 'on this device';
    const above = res.above && res.above.score > entry.score ? `<p class="near">${points(res.above.score - entry.score)} behind ${esc(res.above.name)}.</p>` : '';
    const note = res.fellBack && run.day && !res.extras ? 'The worldwide standup board is not set up yet, so this score was saved on this device.'
      : res.fellBack ? 'Could not reach the global board, so this score was saved on this device only.'
        : res.source === 'local' ? 'Scores are saved on this device.' : '';
    const tabs = run.day ? '' : `<div class="tabs"><button data-act="tab" data-arg="all">Everyone</button>${entry.team ? `<button data-act="tab" data-arg="team">${esc(entry.team)}</button>` : ''}<button data-act="tab" data-arg="teams">Teams</button></div>`;
    this.show(`<div class="end"><div class="end-head"><h1>${res.rank === 1 ? 'Number one. Expect a meeting about it.' : 'Stack Ranking'}</h1></div>
      <div class="end-card">${this.reviewHtml(entry.name)}</div>
      <div class="end-side"><p class="rankline">You ranked <b>#${fmtNum(res.rank)}</b> of ${fmtNum(res.total)} ${where}.</p>${above}
      ${tabs}<div class="board" id="board"></div><p class="lb-note" id="lb-note">${note}</p>
      <div class="acts"><button class="btn big" data-act="restart">Reapply${this.g.touch ? '' : ' (R)'}</button>
      <button class="btn plain" data-act="${run.day ? 'copyday' : 'challenge'}">${run.day ? (this.g.touch ? 'Share result' : 'Copy result') : 'Challenge a colleague'}</button></div>
      <button class="link" data-act="home">Back to time card</button></div></div>`, 'desk wide');
    this.showTab('all');
  }

  async showTab(kind) {
    const board = this.el('board'), { res, entry } = this;
    this.screen.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.arg === kind));
    if (kind === 'all') {
      const mine = res.rank > res.top.length ? `<div class="lb-gap">- - -</div>${this.boardRow(res.rank, entry, true)}` : '';
      board.innerHTML = res.top.map((r, i) => this.boardRow(i + 1, r, r.id === res.id)).join('') + mine;
      return;
    }
    board.innerHTML = '<div class="lb-gap">Printing…</div>';
    const b = await fetchBoard(kind, entry.team);
    if (this.el('board') !== board || !this.screen.querySelector(`.tabs .on[data-arg="${kind}"]`)) return; // they moved on
    const rows = b.top.map((r, i) => this.boardRow(i + 1, r, kind === 'teams' ? r.name === entry.team : r.name === entry.name)).join('');
    board.innerHTML = rows || '<div class="lb-gap">No teams yet. Add yours when you submit a score.</div>';
    if (b.source === 'local') this.el('lb-note').textContent = 'Team scores are from this device only for now.';
  }
}
