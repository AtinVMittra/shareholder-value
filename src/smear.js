import { FONT } from './util.js';

// Huge type that somebody moved while it was being photocopied. Lines are set to the full width of `w`.
// `t` runs the scanner: the smear drifts up and down the page.
const pages = new WeakMap();
export function drawSmear(canvas, lines, w, t = 0, { marker = -1, color = '#0e0e10', gap = 0.02, squash = 1 } = {}) {
  const key = lines.join() + w + color + squash;
  let page = pages.get(canvas);
  if (page?.key !== key) {
    page = page || document.createElement('canvas');
    page.key = key;
    pages.set(canvas, page);
    const c = page.getContext('2d');
    const rows = lines.map(([text, face, tall]) => {
      c.font = `900 ${face} 200px ${FONT.print}`;
      const m = c.measureText(text), sx = (w * 0.94) / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft);
      return { text, face, m, sx, h: m.actualBoundingBoxAscent * sx * tall * squash, tall };
    });
    page.width = w;
    page.height = Math.ceil(rows.reduce((s, r) => s + r.h + w * gap, w * 0.05));
    page.rows = [];
    let y = w * 0.025;
    for (const r of rows) {
      c.save();
      c.font = `900 ${r.face} 200px ${FONT.print}`;
      c.fillStyle = color;
      c.translate(w * 0.03 + r.m.actualBoundingBoxLeft * r.sx, y + r.h);
      c.scale(r.sx, r.h / r.m.actualBoundingBoxAscent);
      c.fillText(r.text, 0, 0);
      c.restore();
      page.rows.push([y, r.h]);
      y += r.h + w * gap;
    }
  }
  const h = page.height, c = canvas.getContext('2d');
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  c.clearRect(0, 0, w, h);
  if (marker >= 0) {
    const [y, rh] = page.rows[marker];
    c.fillStyle = '#eaff00';
    c.beginPath();
    c.moveTo(0, y + rh * 0.1);
    c.lineTo(w * 0.99, y - rh * 0.04);
    c.lineTo(w, y + rh * 0.92);
    c.lineTo(w * 0.012, y + rh * 1.06);
    c.fill();
  }
  // Around `at`, the paper slips: rows repeat (so letters stretch) and slide sideways.
  const at = 0.48 + Math.sin(t * 0.5) * 0.2, step = Math.max(1, Math.round(h / 260));
  for (let y = 0; y < h; y += step) {
    const d = (y / h - at) / 0.1, bump = Math.exp(-d * d);
    const from = y - d * 0.1 * h * bump * 0.75;
    const slide = bump * w * 0.035 * Math.sin(d * 2.1 + t * 0.9);
    c.drawImage(page, 0, Math.max(0, Math.min(h - 1, from)), w, step, slide, y, w, step);
  }
}
