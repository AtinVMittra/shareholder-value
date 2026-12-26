import { RANKS } from './data/quips.js';
import { RATINGS, FEEDBACK } from './data/feedback.js';
import { GAME_URL } from './config.js';
import { fmtSV, pick, FONT } from './util.js';
import { iconImage } from './icons.js';
import { CARPET } from './palette.js';
import { dayNumber } from './run.js';

// The Performance Review: a shareable picture of the run that just ended.
const W = 1080, H = 1350, M = 64, WHITE = '#ffffff';
export const PHOTO = { w: 1080, h: 640 };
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
  const how = d.won ? 'Convinced the Chief Vision Officer.' : d.killer ? `Burned out by ${article(d.killer)}.` : 'Missed the quarter.';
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

// The picture on top, then your number, then what it says about you.
export function drawReview(canvas, d, name, photo) {
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  c.fillStyle = CARPET.pit.css;
  c.fillRect(0, 0, W, H);
  // Match the page to the carpet in the photo exactly, so there is no edge between them.
  c.drawImage(photo, 0, 0);
  const [r, g, b] = c.getImageData(24, PHOTO.h - 12, 1, 1).data;
  c.fillStyle = `rgb(${r},${g},${b})`;
  c.fillRect(0, PHOTO.h - 1, W, H);
  c.textBaseline = 'alphabetic';
  const text = (s, x, y, weight, size, align = 'left', gap = -0.02) => {
    c.font = `${weight} ${size}px ${FONT}`;
    c.letterSpacing = `${(size * gap).toFixed(1)}px`;
    c.fillStyle = WHITE;
    c.textAlign = align;
    c.fillText(s, x, y);
  };
  const full = W - M * 2;
  const rule = (y) => {
    c.fillStyle = 'rgba(255,255,255,.35)';
    c.fillRect(M, y, full, 2);
  };

  const who = name || `Employee #${d.badge}`, line = `${who}, ${d.job === 'New Hire' ? d.title : `${d.title} (${d.job})`}`;
  text(line, M, 698, 500, fit(c, line, `500 $px ${FONT}`, 32, full));
  text(fmtSV(d.sv), M - 8, 880, 600, 200, 'left', -0.06);
  text(`${d.rating}.`, M, 956, 600, fit(c, `${d.rating}.`, `600 $px ${FONT}`, 50, full), 'left', -0.035);
  c.font = `400 30px ${FONT}`;
  c.letterSpacing = '0px';
  wrap(c, d.comment, full).slice(0, 2).forEach((ln, i) => text(ln, M, 1004 + i * 40, 400, 30, 'left', 0));

  // Two columns of facts
  rule(1078);
  const mm = `${Math.floor(d.seconds / 60)}:${String(d.seconds % 60).padStart(2, '0')}`, half = full / 2 - 20;
  const ended = d.won ? 'Took the CVO’s job' : d.killer ? `Burned out by ${article(d.killer)}` : 'Missed the quarter';
  [[ended, `${d.kills.toLocaleString('en-US')} stakeholders, ${d.closed.toLocaleString('en-US')} tickets`], [d.style, `${mm} on the clock, ×${d.combo.toFixed(1)} synergy`]].forEach(([top, sub], i) => {
    const x = M + i * (half + 40);
    text(top, x, 1126, 600, fit(c, top, `600 $px ${FONT}`, 30, half));
    text(sub, x, 1164, 400, fit(c, sub, `400 $px ${FONT}`, 26, half), 'left', 0);
  });

  // Every perk you picked, as one row of icons
  d.perks.slice(0, 14).forEach((p, i) => {
    const im = iconImage(p.icon);
    if (im) c.drawImage(im, M + i * 68, 1182, 64, 64);
  });
  rule(1262);
  text('Can you outperform me?', M, 1312, 600, 28);
  text(shortUrl, W - M, 1312, 400, fit(c, shortUrl, `400 $px ${FONT}`, 26, 500), 'right', 0);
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
