export type ThemePreference = 'system' | 'light' | 'dark';

export const palettes = {
  light: {
    background: '#F3F7F6',
    surface: '#FFFFFF',
    input: '#F7FAF9',
    text: '#202C26',
    muted: '#53645A',
    border: '#D5E3DF',
    accent: '#11634F',
    onAccent: '#FFFFFF',
    highlight: '#D8EFE7',
    hero: '#DAF0E9',
    heroArt: '#CADFCE',
    sand: '#F1E7D6',
    clay: '#735023',
  },
  dark: {
    background: '#101E1B',
    surface: '#222F29',
    input: '#1C2822',
    text: '#EFF4EC',
    muted: '#B5C5BA',
    border: '#394A40',
    accent: '#8FE0C3',
    onAccent: '#182C20',
    highlight: '#314D3E',
    hero: '#293F34',
    heroArt: '#385848',
    sand: '#453A2C',
    clay: '#E6C99C',
  },
};

export type Palette = typeof palettes.light;
