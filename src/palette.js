// The whole game uses five colours. Red is you and everything you do; everybody else wears the same dark suit.
export const C = {
  you: 0xf0432a,
  suit: 0x1f2927,
  white: 0xf7f5ee,
  screen: 0xa9f0d8, // terminals, and coffee that is ready
  off: 0x2c3634,
};

// Each room is one flat carpet, wall to wall. `css` is how it looks once lit, for the menus and the HUD.
export const CARPET = {
  pit: { hex: 0x2c664b, css: '#2a6044', ink: '#ffffff' },
  meet: { hex: 0x3f6f88, css: '#3d697c', ink: '#ffffff' },
  break: { hex: 0xc6953a, css: '#c08d34', ink: '#17201e' },
  server: { hex: 0x56676d, css: '#536163', ink: '#ffffff' },
  exec: { hex: 0xb7a27d, css: '#b19972', ink: '#17201e' },
};
