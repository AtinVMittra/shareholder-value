// Global leaderboard settings (Supabase). See the README for the three-step setup.
// The publishable (or legacy anon) key is meant to be public: what it can do is limited by the table's row-level security.
// Leave both empty and scores are kept on each player's own device instead.
export const SUPABASE = {
  url: 'https://jyaezwnyjvryfhsvrsck.supabase.co',
  anonKey: 'sb_publishable_IDdlY_lQw3N9DPl3z8z5Pw_1YsrvG8i',
};

// Where shared Performance Reviews send people.
export const GAME_URL = 'https://atinvmittra.github.io/shareholder-value/';
