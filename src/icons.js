// Every icon in the game, drawn for it: black ink over one spot of colour that is printed slightly off register,
// like a cheap office leaflet. 48 x 48. Each entry is [colour, spot shapes, ink lines, solid ink (optional)].
const R = '#e8483b', Y = '#ffc629', B = '#57a5e0', G = '#58b06c', P = '#f28fb0', T = '#c9a26b', V = '#a98bd8';

const ART = {
  // Attacks and skills
  no: [R, 'M13 25V12h5V7h5V5h5v3h6v16l5-3 3 3-9 17H20z', 'M13 27V13a2.5 2.5 0 0 1 5 0v9M18 21V8.500a2.500 2.500 0 0 1 5 0V21M23 20V7.500a2.500 2.500 0 0 1 5 0V21M28 21V11a2.500 2.500 0 0 1 5 0v15l4-4c3-2 6 1 4 4l-7 11c-2 4-5 6-10 6-7 0-11-4-11-11v-5'],
  mail: [B, 'M6 12h36v25H6z', 'M6 12h36v25H6zM6 13l18 14 18-14M6 36l13-13M42 36 29 23'],
  suitcase: [Y, 'M6 17h36v22H6z', 'M6 17h36v22H6zM17 17v-6h14v6M6 26h15M27 26h15M21 23h6v6h-6z'],
  calendar: [R, 'M7 9h34v9H7z', 'M7 9h34v31H7zM7 18h34M15 5v8M33 5v8M14 25h5M22 25h5M30 25h5M14 32h5M22 32h5'],
  handoff: [Y, 'M5 15h13l3 4h16v20H5z', 'M5 39V15h13l3 4h16v7M5 39h20M28 33h15M37 27l6 6-6 6'],
  megaphone: [R, 'M8 19h10l18-9v26l-18-9H8z', 'M8 19h10l18-9v26l-18-9H8zM13 28l3 12h6l-3-11M41 17l4-3M42 23h5M41 29l4 3'],
  clock: [B, 'M24 7a17 17 0 1 0 .1 0z', 'M24 7a17 17 0 1 0 .1 0zM24 14v10l7 5M10 41l3-4M38 41l-3-4'],
  skills: [Y, 'M9 17h30v23H9z', 'M9 17h30v23H9zM12 17l2-6h20l2 6M16 11l1-5h14l1 5M15 25h18M15 32h11'],
  // Reply-All and Hard No perks
  cc: [B, 'M14 18h29v21H14z', 'M14 18h29v21H14zM14 19l14.500 11L43 19M9 33V13h27M4 28V8h27'],
  storm: [B, 'M8 9h32v6H8zM17 27h17v5H17z', 'M7 9h34M10 15h29M14 21h22M17 27h16M21 33h9M24 39h4'],
  hardstop: [R, 'M16 5h16l11 11v16L32 43H16L5 32V16z', 'M16 5h16l11 11v16L32 43H16L5 32V16zM14 24h20'],
  boundaries: [G, 'M6 21h36v7H6z', 'M10 41V13l4-5 4 5v28zM30 41V13l4-5 4 5v28zM18 21h12M18 28h12M6 21h4M6 28h4M38 21h4M38 28h4'],
  perlast: [R, 'M5 8h38v24H22L12 41v-9H5z', 'M5 8h38v24H22L12 41v-9H5zM24 13v9M24 26.500v.5'],
  inboxzero: [G, 'M6 26h11l3 5h8l3-5h11v13H6z', 'M6 26h11l3 5h8l3-5h11v13H6zM6 26l6-15h24l6 15'],
  exit: [Y, 'M11 6h21v36H11z', 'M11 6h21v36H11zM26 23v3M32 12h8v5M40 31v5h-8M32 24h13M41 19l5 5-5 5'],
  // Helpers and money
  copilot: [B, 'M9 17h30v20H9z', 'M9 17h30v20H9zM24 17V9M17 25v4M31 25v4M19 34h10M9 24H4v7h5M39 24h5v7h-5', 'M21 6h6v5h-6z'],
  intern: [G, 'M14 5h20l-3 5H17zM12 14h24v28H12z', 'M12 14h24v28H12zM24 14v-4M17 5l7 5 7-5M24 19.500a4 4 0 1 0 .1 0zM17 36c1-6 13-6 14 0'],
  options: [G, 'M6 41V33l10-8 8 6 17-19v29z', 'M6 6v35h37M10 32l8-8 7 6L41 11M31 10h11v11'],
  backlog: [T, 'M8 27h32v13H8z', 'M8 27h32v13H8zM10 21h29M12 15h25M14 9h21M19 34h10'],
  automation: [R, 'M8 8h10v11H8zM30 8h10v11H30z', 'M8 8h10v15a6 6 0 0 0 12 0V8h10v15a16 16 0 0 1-32 0zM8 18h10M30 18h10'],
  dopamine: [G, 'M8 9h28v31H8z', 'M36 23v17H8V9h22M15 22l8 9L43 8'],
  // Survival
  headphones: [V, 'M6 25h9v14H6zM33 25h9v14h-9z', 'M6 25h9v14H6zM33 25h9v14h-9zM8 25v-3a16 16 0 0 1 32 0v3'],
  webinar: [G, 'M6 8h36v25H6z', 'M6 8h36v25H6zM24 33v7M14 41h20M24 28c-8-4-7-11-7-13 6 0 9 4 7 13zM24 28c6-3 7-8 7-10-4 0-7 2-7 6'],
  espresso: [T, 'M8 19h26v14a7 7 0 0 1-7 7H15a7 7 0 0 1-7-7z', 'M8 19h26v14a7 7 0 0 1-7 7H15a7 7 0 0 1-7-7zM34 22h4a5 5 0 0 1 0 11h-4M15 13c-3-4 3-4 0-8M22 13c-3-4 3-4 0-8M29 13c-3-4 3-4 0-8'],
  parachute: [Y, 'M5 22a19 16 0 0 1 38 0z', 'M5 22a19 16 0 0 1 38 0zM17 22c0-9 3-14 7-16 4 2 7 7 7 16M5 22l15 14M43 22 28 36M17 22l4 14M31 22l-4 14', 'M19 35h10v8H19z'],
  couch: [V, 'M8 14h32v12H8zM4 23h7v15H4zM37 23h7v15h-7z', 'M10 23v-9h28v9M4 23h7v9h26v-9h7v15H4zM24 14v18M9 38v4M39 38v4'],
  walking: [R, 'M5 28l14-2 6-14 5 4 13 15v7H5z', 'M5 38V27c5 1 11-2 13-7l3-9 6 4c1 7 7 13 16 15v8zM5 33h38M23 20l5-2M26 25l5-2'],
  flex: [Y, 'M12 6h24l-9 18 9 18H12l9-18z', 'M10 6h28M10 42h28M13 6c0 12 9 13 9 18s-9 6-9 18M35 6c0 12-9 13-9 18s9 6 9 18M18 38h12'],
  // Pink slips
  openoffice: [P, 'M7 7h34v34H7z', 'M7 41V7h34v34M4 41h40M14 14h5M29 14h5M14 22h5M29 22h5M14 30h5M29 30h5M21 41v-9h6v9'],
  handcuffs: [Y, 'M14 19a10 10 0 1 0 .1 0zM34 19a10 10 0 1 0 .1 0z', 'M14 19a10 10 0 1 0 .1 0zM34 19a10 10 0 1 0 .1 0zM14 24a5 5 0 1 0 .1 0zM34 24a5 5 0 1 0 .1 0zM18 20l2-8h8l2 8'],
  scope: [P, 'M24 6a11 11 0 0 1 11 11v9H13v-9A11 11 0 0 1 24 6z', 'M13 25v-8a11 11 0 0 1 22 0v8M13 25c0 7-8 5-8 12M19 26c0 8-4 9-4 15M29 26c0 8 4 9 4 15M35 25c0 7 8 5 8 12M24 27v15M20 17v2M28 17v2'],
  alwayson: [P, 'M14 5h20v38H14z', 'M14 5h20v38H14zM14 11h20M14 35h20M23 39h2M7 16c-3 5-3 11 0 16M41 16c3 5 3 11 0 16'],
  hustle: [R, 'M24 4c3 8 13 12 13 24a13 14 0 0 1-26 0c0-6 4-8 5-14 4 2 5 5 5 8 4-5 4-11 3-18z', 'M24 4c3 8 13 12 13 24a13 14 0 0 1-26 0c0-6 4-8 5-14 4 2 5 5 5 8 4-5 4-11 3-18zM24 28c2 4 5 5 5 9a5 5 0 0 1-10 0c0-4 4-5 5-9z'],
  pto: [P, 'M24 7c12 0 18 8 19 15H5C6 15 12 7 24 7z', 'M5 22C6 14 13 7 24 7s18 7 19 15zM17 22c0-8 3-12 7-15 4 3 7 7 7 15M24 22v15M9 41c5-5 9 2 15-2s10 3 15-1'],
  // Perks you have to earn
  standing: [T, 'M4 18h40v6H4z', 'M4 18h40v6H4zM12 24v17M36 24v17M7 41h10M31 41h10M17 18V8h14v10'],
  bankruptcy: [P, 'M9 15h30l-3 28H12z', 'M9 15h30l-3 28H12zM6 15h36M18 15V9h12v6M19 22l1 14M29 22l-1 14M24 22v14'],
  firsttouch: [G, 'M24 9a15 15 0 1 0 .1 0z', 'M24 9a15 15 0 1 0 .1 0zM24 16a8 8 0 1 0 .1 0zM24 3v9M24 36v9M3 24h9M36 24h9'],
  teflon: [B, 'M4 17h26v8a9 9 0 0 1-9 9h-8a9 9 0 0 1-9-9z', 'M4 17h26v8a9 9 0 0 1-9 9h-8a9 9 0 0 1-9-9zM30 20h15v5H30M10 11l-3-5M18 11V5M26 11l3-5'],
  signing: [G, 'M6 12h36v23H6z', 'M6 12h36v23H6zM24 17a6.500 6.500 0 1 0 .1 0zM12 18v11M36 18v11M11 40h26'],
  // Jobs and everything else
  badge: [B, 'M11 16h26v26H11z', 'M11 16h26v26H11zM19 16 14 4M29 16l5-12M24 21a4.500 4.500 0 1 0 .1 0zM16 37c1-6 15-6 16 0'],
  pager: [G, 'M11 14h26v9H11z', 'M7 9h34v30H7zM11 14h26v9H11zM13 31h5M22 31h5M31 31h4'],
  crown: [Y, 'M6 37V14l10 9 8-14 8 14 10-9v23z', 'M6 37V14l10 9 8-14 8 14 10-9v23zM6 31h36'],
  trophy: [Y, 'M14 7h20v12a10 10 0 0 1-20 0z', 'M14 7h20v12a10 10 0 0 1-20 0zM14 11H7c0 7 3 10 8 11M34 11h7c0 7-3 10-8 11M24 29v7M15 41h18M19 36h10'],
  lock: [T, 'M10 21h28v21H10z', 'M10 21h28v21H10zM16 21v-6a8 8 0 0 1 16 0v6M24 29v6'],
  standup: [G, 'M6 8h36v23H26l-8 9v-9H6z', 'M6 8h36v23H26l-8 9v-9H6zM13 16h22M13 23h14'],
  folder: [T, 'M5 12h14l4 5h20v23H5z', 'M5 12h14l4 5h20v23H5zM5 23h38'],
  duel: [R, 'M6 11h19v14H6z', 'M6 11h19v14H6zM23 23h19v14H23zM11 31v7h7M37 17v-7h-7M8 35l3 3 3-3M34 13l3-3 3 3', ''],
  team: [B, 'M8 33c0-9 14-9 14 0v7H8zM26 33c0-9 14-9 14 0v7H26z', 'M15 13a5.500 5.500 0 1 0 .1 0zM33 13a5.500 5.500 0 1 0 .1 0zM6 40v-6c0-10 18-10 18 0v6M24 34c0-10 18-10 18 0v6M4 40h40'],
  you: [B, 'M10 28h28v14H10z', 'M16 8h16v14H16zM10 42V28h28v14M20 28l4 6 4-6M21 14v2M27 14v2'],
  them: [Y, 'M10 28h28v14H10z', 'M16 8h16v14H16zM10 42V28h28v14M21 14v2M27 14v2M20 19h8M33 27l9-9'],
  mouseL: [B, 'M12 6h12v15H12z', 'M12 6h24v36H12zM12 21h24M24 6v15'],
  mouseR: [B, 'M24 6h12v15H24z', 'M12 6h24v36H12zM12 21h24M24 6v15'],
};

const INK = '#17191e';
export function svg(name, size = 48) {
  const [color, spot, lines, solid] = ART[name] || ART.badge;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">` +
    `<path d="${spot}" fill="${color}" transform="translate(2.200 2)"/>` +
    `<path d="${lines}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="square" stroke-linejoin="round"/>` +
    `${solid ? `<path d="${solid}" fill="${INK}"/>` : ''}</svg>`;
}

// In the page: <span class="ic">, sized by the font size around it.
export const icon = (name) => `<span class="ic">${svg(name, '100%')}</span>`;

// On the Performance Review: images, loaded up front so the picture can be drawn in one go.
const images = {};
export function preloadIcons() {
  for (const name of Object.keys(ART)) {
    images[name] = new Image();
    images[name].src = `data:image/svg+xml,${encodeURIComponent(svg(name, 96))}`;
  }
}
export const iconImage = (name) => (images[name]?.complete && images[name].naturalWidth ? images[name] : null);
export const ICONS = Object.keys(ART);
