import { RANKS } from './data/quips.js';
import { RATINGS, FEEDBACK } from './data/feedback.js';
import { GAME_URL } from './config.js';
import { fmtSV, pick, FONT } from './util.js';
import { iconImage } from './icons.js';
import { dayNumber } from './run.js';
import { drawSmear } from './smear.js';

// The Performance Review: a shareable picture of the run that just ended.
const W = 1080, H = 1350, M = 72;
const INK = '#0e0e10', SANS = FONT.print, HAND = FONT.hand;
const shortUrl = GAME_URL.replace(/^https?:\/\//, '').replace(/\/$/, '');

// Collect everything the card shows. Called once per run, so the comments do not change while you type your name.
export function buildReview(g, kind) {
  const eco = g.economy, p = g.player, won = kind === 'win';
  const blame = Object.entries(p.blame).sort((a, b) => b[1] - a[1]);
  const total = blame.reduce((s, b) => s + b[1], 0);
  const d = {
    kind, won,
    sv: eco.sv,
    title: RANKS[eco.rank].title,
    rank: eco.rank,
    kills: eco.kills,
    closed: eco.closed,
    backlog: eco.backlog,
    seconds: Math.round(g.time),
    perks: g.perks.owned,
    style: g.perks.style(),
    killer: kind === 'burnout' ? p.lastHitBy : null,
    nemesis: total > 0 ? { name: blame[0][0], pct: Math.round((blame[0][1] / total) * 100) } : null,
    combo: eco.comboMult.call({ combo: eco.bestCombo }),
    job: g.run.job.name,
    when: g.run.day ? `Daily Standup #${dayNumber(g.run.day)}` : `${eco.quarterName()} ${2026 + (eco.quarter > 0 ? 1 : 0)}`,
    badge: 1000 + Math.floor(Math.random() * 9000),
  };
  d.rating = RATINGS.find((r) => (r.won ? won : d.sv >= r.sv)).text;
  // Prefer a comment about something this player actually did.
  const fits = FEEDBACK.filter((f) => f.when && f.when(d));
  d.comment = pick(fits.length ? fits : FEEDBACK.filter((f) => !f.when)).text;
  return d;
}

const article = (n) => (n.startsWith('The ') ? 'the ' + n.slice(4) : n.startsWith('Unclear') ? n : `${/^[AEIOU]/.test(n) ? 'an' : 'a'} ${n}`);

export function reviewText(d) {
  const how = d.won ? 'Defeated the Chief Vision Officer.' : d.killer ? `Burned out by ${article(d.killer)}.` : 'Missed the quarter.';
  return `My performance review is in: ${d.title}, ${fmtSV(d.sv)} of Shareholder Value. ${how}\nRating: "${d.rating}". Can you outperform me?`;
}

function fit(c, text, font, size, max, min = 14) {
  do c.font = font.replace('$', size);
  while (c.measureText(text).width > max && (size -= 2) >= min);
  return size;
}

function wrap(c, text, max) {
  const lines = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const t = cur ? `${cur} ${w}` : w;
    if (cur && c.measureText(t).width > max) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  return cur ? [...lines, cur] : lines;
}

export const PHOTO = { w: 936, h: 420 };

export function drawReview(canvas, d, name, photo) {
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  const page = d.won ? '#00e676' : '#ff4f97', inner = W - M * 2;
  const text = (s, x, y, font, color = INK, align = 'left') => {
    c.font = font;
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(s, x, y);
  };
  // Type squeezed or stretched to an exact box.
  const fill = (s, x, y, w, h, color = INK, face = 'extra-condensed') => {
    c.font = `900 ${face} 200px ${SANS}`;
    c.textAlign = 'left';
    const m = c.measureText(s);
    c.save();
    c.translate(x, y + h);
    c.scale(w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight), h / m.actualBoundingBoxAscent);
    c.fillStyle = color;
    c.fillText(s, m.actualBoundingBoxLeft, 0);
    c.restore();
  };
  c.textBaseline = 'alphabetic';
  c.fillStyle = page;
  c.fillRect(0, 0, W, H);

  // The headline slipped on the glass
  const head = document.createElement('canvas');
  drawSmear(head, [['PERFORMANCE REVIEW', 'extra-condensed', 1.05]], W - 88, 2.6);
  c.drawImage(head, 44, 26);

  // Employee photo, taken at the worst possible moment
  const py = 212;
  c.fillStyle = INK;
  c.fillRect(M - 8, py - 8, PHOTO.w + 16, PHOTO.h + 16);
  c.drawImage(photo, M, py);
  const who = name || `Employee #${d.badge}`, job = d.job === 'New Hire' ? d.title : `${d.title}, ${d.job}`;
  const ns = fit(c, who, `900 condensed $px ${SANS}`, 58, 560);
  const nw = c.measureText(who).width;
  const js = fit(c, job, `700 $px ${SANS}`, 25, 600);
  c.fillStyle = INK;
  c.fillRect(M, py + PHOTO.h - 100, Math.max(nw, c.measureText(job).width) + 40, 100);
  text(who, M + 18, py + PHOTO.h - 48, `900 condensed ${ns}px ${SANS}`, '#eaff00');
  text(job, M + 18, py + PHOTO.h - 17, `700 ${js}px ${SANS}`, '#fbfbf6');

  // The verdict, highlighted across the corner of the photo
  c.save();
  c.translate(W - M - 150, py + 74);
  c.rotate(-0.07);
  c.font = `900 condensed 42px ${SANS}`;
  const st = wrap(c, d.rating, 330), sw = Math.max(...st.map((l) => c.measureText(l).width)) + 44, sh = st.length * 42 + 24;
  c.fillStyle = '#eaff00';
  c.beginPath();
  c.moveTo(-sw / 2 - 6, -sh / 2 + 5);
  c.lineTo(sw / 2, -sh / 2 - 4);
  c.lineTo(sw / 2 + 6, sh / 2 - 2);
  c.lineTo(-sw / 2, sh / 2 + 5);
  c.fill();
  st.forEach((l, i) => text(l, 0, -sh / 2 + 47 + i * 42, `900 condensed 42px ${SANS}`, INK, 'center'));
  c.restore();

  // The only number anybody upstairs will read
  fill(fmtSV(d.sv), M, 676, inner, 236);
  text(`of Shareholder Value. ${d.when}.`, M, 956, `800 32px ${SANS}`);

  const half = inner / 2 - 14, col = M + half + 28;
  c.fillRect(M, 978, inner, 6);
  const fact = (lab, val, sub, x) => {
    text(lab, x, 1016, `700 24px ${SANS}`);
    const s = fit(c, val, `900 condensed $px ${SANS}`, 50, half);
    text(val, x, 1062, `900 condensed ${s}px ${SANS}`);
    text(sub, x, 1093, `500 ${fit(c, sub, `500 $px ${SANS}`, 23, half)}px ${SANS}`);
  };
  if (d.won) fact('Reason for leaving', 'Took the CVO’s job', 'Pizza party pending', M);
  else fact('Terminated by', d.killer || 'The calendar', d.killer ? 'Cause: burnout' : 'Guidance missed', M);
  fact('Work style', d.style, d.nemesis ? `${d.nemesis.pct}% of burnout: ${d.nemesis.name}` : 'No recorded burnout', col);
  c.fillRect(M, 1112, inner, 6);

  // Numbers on the left, what they were relying on on the right
  const mm = `${Math.floor(d.seconds / 60)}:${String(d.seconds % 60).padStart(2, '0')}`;
  [[d.kills, 'Defeated'], [d.closed, 'Tickets'], [`×${d.combo.toFixed(1)}`, 'Synergy'], [mm, 'Clock']].forEach(([v, l], i) => {
    const x = M + i * 128;
    text(Number.isFinite(v) ? v.toLocaleString('en-US') : v, x, 1168, `900 extra-condensed 58px ${SANS}`);
    text(l, x, 1196, `600 22px ${SANS}`);
  });
  d.perks.slice(0, 6).forEach((p, i) => {
    const x = W - M - (Math.min(6, d.perks.length) - i) * 70 + 6, im = iconImage(p.icon);
    c.fillStyle = '#fbfbf6';
    c.fillRect(x, 1132, 64, 64);
    if (im) c.drawImage(im, x + 6, 1137, 52, 52);
  });

  // Manager comment, in ballpoint
  const hs = fit(c, d.comment, `$px ${HAND}`, 54, inner, 34);
  text(d.comment, M, 1252, `${hs}px ${HAND}`);

  c.fillStyle = INK;
  c.fillRect(0, H - 72, W, 72);
  text('Can you outperform me?', M, H - 24, `900 condensed 36px ${SANS}`, '#eaff00');
  const us = fit(c, shortUrl, `700 $px ${SANS}`, 25, 500);
  text(shortUrl, W - M, H - 26, `700 ${us}px ${SANS}`, '#fbfbf6', 'right');
}

// Keeps one rendered card ready to go: browsers only allow share and copy straight from a tap, so nothing can be drawn at that point.
export class ReviewCard {
  constructor(g, kind, photo) {
    this.photo = photo;
    this.d = buildReview(g, kind);
    this.canvas = document.createElement('canvas');
    this.src = '';
    this.blob = null;
  }

  render(name) {
    drawReview(this.canvas, this.d, name, this.photo);
    this.src = this.canvas.toDataURL('image/png');
    // Decoded right here rather than with toBlob, which finishes later and could miss a quick tap.
    const bytes = Uint8Array.from(atob(this.src.split(',')[1]), (ch) => ch.charCodeAt(0));
    this.blob = new Blob([bytes], { type: 'image/png' });
    return this.src;
  }

  get text() {
    return `${reviewText(this.d)}\n${this.link || GAME_URL}`;
  }

  // Opens the phone's share sheet, or copies the review on a computer. Returns a message for the player.
  async share(touch) {
    if (touch && navigator.share) {
      const file = new File([this.blob], 'performance-review.png', { type: 'image/png' });
      try {
        await navigator.share(navigator.canShare?.({ files: [file] }) ? { files: [file], text: this.text } : { text: this.text });
        return 'Shared. HR has been notified.';
      } catch (e) {
        if (e.name === 'AbortError') return ''; // they closed the share sheet
      }
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': this.blob })]);
      return 'Image copied. Paste it anywhere.';
    } catch {
      return this.copyText('Image copying is blocked here, so the text was copied instead.');
    }
  }

  async copyText(ok = 'Text and link copied.') {
    try {
      await navigator.clipboard.writeText(this.text);
      return ok;
    } catch {
      return 'Copying is blocked here. Press and hold, or right-click, the review to save it.';
    }
  }

  save() {
    const a = document.createElement('a');
    a.href = this.src;
    a.download = 'performance-review.png';
    a.click();
    return 'Saved to your downloads. If nothing happened, right-click or press and hold the review.';
  }
}
