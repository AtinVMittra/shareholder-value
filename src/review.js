import { RANKS } from './data/quips.js';
import { RATINGS, FEEDBACK } from './data/feedback.js';
import { GAME_URL } from './config.js';
import { fmtSV, pick } from './util.js';

// The Performance Review: a shareable picture of the run that just ended.
const W = 1080, H = 1350, M = 72;
const INK = '#1b2230', SOFT = '#6a7385', LINE = '#d5d0c2', PAPER = '#fbf8ef', RED = '#d62839', GREEN = '#12854a';
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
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
    log: [...eco.log, eco.sv],
    perks: g.perks.owned,
    style: g.perks.style(),
    killer: kind === 'burnout' ? p.lastHitBy : null,
    nemesis: total > 0 ? { name: blame[0][0], pct: Math.round((blame[0][1] / total) * 100) } : null,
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

export function drawReview(canvas, d, name) {
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  const text = (s, x, y, font, color = INK, align = 'left') => {
    c.font = font;
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(s, x, y);
  };
  const label = (s, x, y, align) => text(s.toUpperCase(), x, y, `700 20px ${SANS}`, SOFT, align);
  const rule = (y) => {
    c.fillStyle = LINE;
    c.fillRect(M, y, W - M * 2, 2);
  };
  c.textBaseline = 'alphabetic';
  c.fillStyle = PAPER;
  c.fillRect(0, 0, W, H);

  // Letterhead
  c.fillStyle = INK;
  c.fillRect(0, 0, W, 132);
  text('SHAREHOLDER', M, 62, `900 36px ${SANS}`, '#fff');
  text('VALUE', M, 102, `900 36px ${SANS}`, '#3ddc84');
  text('Performance Review', W - M, 66, `800 38px ${SANS}`, '#fff', 'right');
  text('Q4 2026. Confidential, so please share.', W - M, 102, `400 23px ${SANS}`, '#aeb7c8', 'right');

  // Who
  label('Employee', M, 186);
  const who = name || `Employee #${d.badge}`;
  const ns = fit(c, who, `900 $px ${SANS}`, 64, 545); // stops short of the stamp
  text(who, M, 246, `900 ${ns}px ${SANS}`);
  text(d.title, M, 288, `600 30px ${SANS}`, SOFT);
  rule(318);

  // The number, over a chart of the run
  label('Shareholder Value delivered', M, 364);
  const cx = M, cw = W - M * 2, cy = 384, ch = 236;
  const max = Math.max(1, ...d.log);
  c.beginPath();
  d.log.forEach((v, i) => {
    const x = cx + (i / Math.max(1, d.log.length - 1)) * cw, y = cy + ch - (v / max) * (ch - 24);
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  });
  c.strokeStyle = GREEN;
  c.lineWidth = 6;
  c.lineJoin = 'round';
  c.stroke();
  c.lineTo(cx + cw, cy + ch);
  c.lineTo(cx, cy + ch);
  c.closePath();
  c.fillStyle = 'rgba(18,133,74,.13)';
  c.fill();
  c.lineWidth = 16;
  c.strokeStyle = PAPER;
  c.font = `900 112px ${SANS}`;
  c.textAlign = 'left';
  c.strokeText(fmtSV(d.sv), M, 480);
  text(fmtSV(d.sv), M, 480, `900 112px ${SANS}`, GREEN);
  rule(cy + ch);

  // Two answers everyone wants to know
  const col = W / 2 + 14, half = W / 2 - M - 14;
  const fact = (lab, val, sub, x, color = INK) => {
    label(lab, x, 668);
    const s = fit(c, val, `800 $px ${SANS}`, 36, half);
    text(val, x, 710, `800 ${s}px ${SANS}`, color);
    if (sub) {
      const q = fit(c, sub, `400 $px ${SANS}`, 23, half);
      text(sub, x, 744, `400 ${q}px ${SANS}`, SOFT);
    }
  };
  if (d.won) fact('Reason for leaving', 'Took the CVO’s job', 'Pizza party pending', M, GREEN);
  else fact('Terminated by', d.killer || 'The calendar', d.killer ? 'Cause: burnout' : 'Guidance missed', M, RED);
  fact('Work style', d.style, d.nemesis ? `${d.nemesis.pct}% of burnout: ${d.nemesis.name}` : 'No recorded burnout', col);
  rule(772);

  // Numbers
  const mm = `${Math.floor(d.seconds / 60)}:${String(d.seconds % 60).padStart(2, '0')}`;
  [[d.kills, 'Stakeholders'], [d.closed, 'Tickets closed'], [d.backlog, 'Still open'], [mm, 'On the clock']].forEach(([v, l], i) => {
    const x = M + (i + 0.5) * ((W - M * 2) / 4);
    text(Number.isFinite(v) ? v.toLocaleString('en-US') : v, x, 832, `900 46px ${SANS}`, INK, 'center');
    text(l, x, 864, `400 22px ${SANS}`, SOFT, 'center');
  });
  rule(890);

  // The build
  label('Benefits package', M, 932);
  if (!d.perks.length) text('None. Not even dental.', M, 984, `italic 400 28px ${SERIF}`, SOFT);
  let px = M, py = 950;
  for (const p of d.perks) {
    c.font = `700 23px ${SANS}`;
    const w = c.measureText(p.name).width + 66;
    if (px + w > W - M) {
      px = M;
      py += 56;
    }
    c.beginPath();
    c.roundRect(px, py, w, 46, 10);
    c.fillStyle = p.rarity === 'cursed' ? '#f8dfe1' : p.rarity === 'legendary' ? '#fbe9b7' : '#e9e6da';
    c.fill();
    text(p.icon, px + 12, py + 32, `24px ${SANS}`);
    text(p.name, px + 50, py + 31, `700 23px ${SANS}`);
    px += w + 12;
  }

  // Manager comment
  label('Manager comments', M, 1144);
  c.font = `italic 400 32px ${SERIF}`;
  const quote = wrap(c, `“${d.comment}”`, W - M * 2).slice(0, 3);
  quote.forEach((ln, i) => text(ln, M, 1186 + i * 40, `italic 400 32px ${SERIF}`));

  // The stamp, over everything
  c.save();
  c.translate(W - M - 190, 246);
  c.rotate(-0.11);
  c.globalAlpha = 0.9;
  c.font = `900 30px ${SANS}`;
  const st = wrap(c, d.rating.toUpperCase(), 330);
  const sw = Math.max(...st.map((l) => c.measureText(l).width)) + 44, sh = st.length * 36 + 30;
  c.fillStyle = 'rgba(251,248,239,.86)';
  c.fillRect(-sw / 2, -sh / 2, sw, sh);
  c.strokeStyle = d.won ? GREEN : RED;
  c.lineWidth = 6;
  c.strokeRect(-sw / 2, -sh / 2, sw, sh);
  st.forEach((l, i) => text(l, 0, -sh / 2 + 44 + i * 36, `900 30px ${SANS}`, d.won ? GREEN : RED, 'center'));
  c.restore();

  // Footer
  c.fillStyle = '#3ddc84';
  c.fillRect(0, H - 66, W, 66);
  text('Can you outperform me?', M, H - 23, `900 28px ${SANS}`, INK);
  const us = fit(c, shortUrl, `700 $px ${SANS}`, 25, 500);
  text(shortUrl, W - M, H - 24, `700 ${us}px ${SANS}`, INK, 'right');
}

// Keeps one rendered card ready to go: browsers only allow share and copy straight from a tap, so nothing can be drawn at that point.
export class ReviewCard {
  constructor(g, kind) {
    this.d = buildReview(g, kind);
    this.canvas = document.createElement('canvas');
    this.src = '';
    this.blob = null;
  }

  render(name) {
    drawReview(this.canvas, this.d, name);
    this.src = this.canvas.toDataURL('image/png');
    // Decoded right here rather than with toBlob, which finishes later and could miss a quick tap.
    const bytes = Uint8Array.from(atob(this.src.split(',')[1]), (ch) => ch.charCodeAt(0));
    this.blob = new Blob([bytes], { type: 'image/png' });
    return this.src;
  }

  get text() {
    return `${reviewText(this.d)}\n${GAME_URL}`;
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
