import { fmtSV } from './util.js';
import { RANKS, ENDINGS } from './data/quips.js';
import { JOBS, HATS, GOALS } from './data/career.js';
import { submitScore, fetchBoard, cleanName, savedName, savedTeam, MAX_NAME } from './leaderboard.js';
import { ReviewCard, PHOTO, reviewText } from './review.js';
import { icon } from './icons.js';
import { today, dayNumber, policyFor, jobFor, dailyResult, dailyText, dailyLink, challengeLink, cleanTeam, teamFromLink } from './run.js';

export const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtNum = (n) => Number(n).toLocaleString('en-US');
const points = (n) => `${fmtNum(n)} point${n === 1 ? '' : 's'}`;
const longDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

// Every full-screen menu: a few words on the carpet, and one red button.
export class Screens {
  constructor(g) {
    this.g = g;
    this.on = {
      howopen: () => this.showHow(g.state === 'paused' ? 'pause' : 'title'),
      how: () => this.howDone(),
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
    this.screen.dataset.kind = this.kind;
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

  // --- Title: you, and everybody else ---
  showTitle() {
    this.kind = 'title';
    this.hud.classList.add('hidden');
    this.show(`<div class="title"><h1 class="logo">Shareholder<br>Value</h1>
      <div class="t-go"><button class="btn go" data-act="begin">Clock in</button>
      <div class="links"><button class="link" data-act="standup">Daily Standup${dailyResult() ? ': done' : ''}</button><button class="link" data-act="file">Employee File</button></div></div></div>`);
  }

  // The time you clocked in, and the crowd takes a step towards you.
  punchIn(then) {
    const btn = this.screen.querySelector('[data-act=begin]');
    if (this.g.instant || !btn) return then();
    if (this.punching) return;
    this.punching = true;
    btn.textContent = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    this.g.walkIn();
    this.g.audio.init();
    this.g.audio.sfx('punch');
    setTimeout(() => {
      this.punching = false;
      then();
    }, 480);
  }

  // --- Daily Standup ---
  showStandup() {
    this.kind = 'standup';
    this.hud.classList.add('hidden');
    const day = today(), pol = policyFor(day), job = jobFor(day), done = dailyResult(day);
    const again = done ? `<pre class="result">${dailyText(done)}</pre>
        <div class="acts"><button class="btn go" data-act="copyday">${this.g.touch ? 'Share result' : 'Copy result'}</button><button class="btn" data-act="daily">Practice it again</button></div><div class="msg" id="rv-msg" role="status"></div>`
      : '<div class="acts"><button class="btn go" data-act="daily">Join standup</button></div>';
    this.show(`<h1>${pol.name}</h1><p>${pol.memo}</p>
      <ul class="lines"><li>${pol.rule}</li><li>Today you are: ${job.name}. ${job.plus} ${job.minus}</li><li>Daily Standup #${dayNumber(day)}, ${longDate(day)}. Same run for everyone. One attempt counts.</li></ul>
      ${again}<div class="links"><button class="link" data-act="title">Back</button></div>`);
  }

  // --- A colleague's challenge ---
  showChallenge() {
    this.kind = 'challenge';
    this.hud.classList.add('hidden');
    const c = this.g.challenge;
    this.show(`<h1>${esc(c.name)} scored ${fmtNum(c.score)}.</h1><p>Same run, same perks. Beat it.</p>
      <ul class="lines"><li>You are: ${c.job.name}. ${c.job.plus} ${c.job.minus}</li>${c.policy ? `<li>${c.policy.rule}</li>` : ''}</ul>
      <button class="btn go" data-act="accept">Accept</button><div class="links"><button class="link" data-act="title">Decline politely</button></div>`);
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
      return `<button class="job${c.job.id === j.id ? ' on' : ''}" data-act="job" data-arg="${j.id}" ${open ? '' : 'disabled'}>${icon(open ? j.icon : 'lock')}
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
    this.show(`<h1>Employee File</h1>
      <p>${c.data.runs ? `${c.data.best ? `Best score ${fmtNum(c.data.best)}. ` : ''}Reviewed ${c.data.runs} time${c.data.runs > 1 ? 's' : ''}. ${fmtNum(c.data.kills)} stakeholders managed.` : 'Nothing on record. Suspicious.'}</p>
      <h2>Position</h2><div class="jobs">${jobs}</div>
      <h2>Goals</h2><ul class="goals">${goals}</ul>
      <h2>Approved headwear</h2><div class="hats">${hats}</div>
      <button class="btn go" data-act="title">Done</button>`, 'wide');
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

  // --- Pause ---
  showPause() {
    this.kind = 'pause';
    this.show(`<h1>Out to lunch</h1><p>The backlog will still be here when you get back.</p>
      <button class="btn go" data-act="resume">Back to work</button>
      <div class="links"><button class="link" data-act="music" id="sw-music"></button><button class="link" data-act="sound" id="sw-sound"></button>
      <button class="link" data-act="howopen">How to play</button><button class="link" data-act="home">Quit this run</button></div>${this.perkList()}`);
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
    return `<div class="perklist">${owned.map((p) => `<div>${icon(p.icon)}<span><b>${p.name}</b> ${p.desc}${p.catch ? `. <em>${p.catch}</em>` : ''}</span></div>`).join('')}</div>`;
  }

  // --- Promotions: three cards, a few words each, one tap ---
  showDraft(d, hand) {
    this.kind = 'draft';
    const cards = hand.map((p, i) => `<button type="button" class="perk" data-act="perk" data-arg="${i}" style="--i:${i}">
        <span class="p-art">${icon(p.icon)}</span><span class="p-body"><b>${p.name}</b><span class="p-desc">${p.short || p.desc}</span>${p.catch ? `<span class="p-catch">${p.catch}</span>` : ''}</span>
        <span class="p-go">${this.g.touch ? 'Pick' : `Pick (${i + 1})`}</span></button>`).join('');
    this.show(`<div class="draft"><p>${d.kicker}</p><h1>${d.title}</h1><div class="hand">${cards}</div></div>`, 'wide');
  }

  // The one you chose turns red and the others leave.
  stampPick(i) {
    this.screen.querySelectorAll('.perk').forEach((el, k) => el.classList.add(k === i ? 'chosen' : 'filed'));
  }

  // --- Cash out or keep going ---
  showOffer() {
    this.kind = 'offer';
    const e = this.g.economy, now = (this.offered = e.score('win').total), target = Math.round(e.sv) + 1500 * (e.quarter + 1);
    this.show(`<h1>Quarter survived</h1><div class="choices">
      <div><h2>Take his job</h2><p class="amount">${fmtNum(now)}</p><p>Put on the suit.</p><button class="btn" data-act="cashout">Cash out</button></div>
      <div><h2>Keep your red</h2><p class="amount">+${fmtNum(500 * 2 ** (e.quarter + 1))}</p><p>One more quarter. Reach ${fmtSV(target)}. Fail and keep only ${fmtNum(Math.floor(e.sv / 2))}.</p><button class="btn go" data-act="gamble">Risk it</button></div></div>`, 'wide');
  }

  // --- Tutorial ---
  onEnter() {
    if (this.kind === 'title') this.on.begin();
    else if (this.kind === 'standup') this.on.daily();
    else if (this.kind === 'challenge') this.on.accept();
    else if (this.kind === 'how') this.on.how();
  }

  // Everything you need on one page, mostly pictures. `then` is where to go afterwards: 'start', 'pause' or 'title'.
  showHow(then) {
    this.kind = 'how';
    this.howThen = then;
    const t = this.g.touch;
    const scene = (dist, ic) => `<div class="scene ${dist}"><i class="guy me"></i><em>${icon(ic)}</em><i class="guy"></i></div>`;
    const tile = (art, what, how) => `<div class="tile"><div class="t-art">${art}</div><b>${what}</b><span>${how}</span></div>`;
    this.show(`<div class="how"><h2>Get rid of problems to raise shareholder value. Then convince your boss it was enough.</h2><div class="tiles">
      ${tile(t ? '<div class="mock-stick"><i>▲</i><i>▼</i><i>◀</i><i>▶</i><div class="knob"></div></div>' : '<div class="keys"><kbd>W</kbd><div><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div></div>', 'Move', t ? 'Left thumb' : 'W A S D')}
      ${tile(scene('close', 'no'), 'Close: Hard No', t ? 'Hold the hand' : 'Hold left click')}
      ${tile(scene('far', 'mail'), 'Far: Reply-All', t ? 'Hold the envelope' : 'Hold right click')}
      ${tile(`<div class="burn-art"><div class="bar burn"><div></div></div>${icon('espresso')}</div>`, 'Burnout', 'Hits fill it. Coffee empties it.')}
      </div><button class="btn go" data-act="how">${then === 'start' ? 'Start working' : 'Got it'}</button></div>`, 'wide');
  }

  howDone() {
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
    this.review = new ReviewCard(this.g, kind, this.g.snapshot(PHOTO.w, PHOTO.h, kind));
    this.review.link = run.day ? dailyLink() : null; // normal runs get a challenge link, made when the name is known
    const parts = [];
    if (won) parts.push(`${fmtSV(eco.sv)} and a bonus of ${fmtNum(sc.bonus)}`);
    if (sc.gambled) parts.push('halved, because you stayed');
    const goals = career.fresh.map((x) => `<li class="met"><i></i><span><b>${x.name}</b><small>${career.reward(x).label}: ${career.reward(x).name}</small></span></li>`).join('');
    const daily = run.day && `<div class="slip"><pre class="result">${dailyText({ day: run.day, score: sc.total, marks: eco.marks, kind })}</pre>${run.practice
      ? `<p>Practice run. Your official result today is ${points(dailyResult()?.score ?? sc.total)}.</p>`
      : `<button class="btn" type="button" data-act="copyday">${this.g.touch ? 'Share result' : 'Copy result'}</button>`}</div>`;
    this.show(`<div class="end"><div class="end-card">${this.reviewHtml(savedName())}</div>
      <div class="end-side"><h1>${e.title}</h1><p class="big">${fmtNum(sc.total)}</p>${parts.length ? `<p>${parts.join(', ')}</p>` : ''}
      <p class="near">${this.nearMiss(kind, sc.total, best)}</p>
      <div class="acts"><button class="btn go" type="button" data-act="restart">Reapply${this.g.touch ? '' : ' (R)'}</button>
      ${run.day ? '' : '<button class="btn" type="button" data-act="challenge">Challenge a colleague</button>'}</div>
      ${daily || ''}
      ${goals ? `<ul class="goals">${goals}</ul>` : ''}
      ${run.practice ? '' : this.formHtml()}
      <button class="link" type="button" data-act="home">Back to the lift</button></div></div>`, 'wide');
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
      <button class="btn" type="submit">See where I rank</button>
      <div class="msg" id="lb-msg"></div></form>`;
  }

  reviewHtml(name) {
    const share = this.g.touch && navigator.share ? 'Share my review' : 'Copy review image';
    return `<img id="rv-img" src="${this.draw(name)}" alt="${esc(reviewText(this.review.d))}">
      <div class="rv-btns"><button class="btn" type="button" data-act="share">${share}</button>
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

  // --- Leaderboard: plain rows, with you in red ---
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
    this.show(`<div class="end"><div class="end-card">${this.reviewHtml(entry.name)}</div>
      <div class="end-side"><p class="big">#${fmtNum(res.rank)}</p><p class="near">${res.rank === 1 ? 'First' : 'Out'} of ${fmtNum(res.total)} ${where}.${res.rank === 1 ? ' Expect a meeting about it.' : ''}</p>${above}
      ${tabs}<div class="board" id="board"></div><p class="lb-note" id="lb-note">${note}</p>
      <div class="acts"><button class="btn go" data-act="restart">Reapply${this.g.touch ? '' : ' (R)'}</button>
      <button class="btn" data-act="${run.day ? 'copyday' : 'challenge'}">${run.day ? (this.g.touch ? 'Share result' : 'Copy result') : 'Challenge a colleague'}</button></div>
      <button class="link" data-act="home">Back to the lift</button></div></div>`, 'wide');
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
    board.innerHTML = '<div class="lb-gap">One moment…</div>';
    const b = await fetchBoard(kind, entry.team);
    if (this.el('board') !== board || !this.screen.querySelector(`.tabs .on[data-arg="${kind}"]`)) return; // they moved on
    const rows = b.top.map((r, i) => this.boardRow(i + 1, r, kind === 'teams' ? r.name === entry.team : r.name === entry.name)).join('');
    board.innerHTML = rows || '<div class="lb-gap">No teams yet. Add yours when you submit a score.</div>';
    if (b.source === 'local') this.el('lb-note').textContent = 'Team scores are from this device only for now.';
  }
}
