export type ThemePreference = 'system' | 'light' | 'dark';

export const palettes = {
  light: {
    background: '#F5F6F0',
    surface: '#FFFFFF',
    input: '#F9FAF6',
    text: '#202C26',
    muted: '#53645A',
    border: '#DFE5DB',
    accent: '#275C46',
    onAccent: '#FFFFFF',
    highlight: '#DFEEE2',
    hero: '#E3EEE1',
    heroArt: '#CADFCE',
    sand: '#F1E7D6',
    clay: '#735023',
  },
  dark: {
    background: '#19231F',
    surface: '#222F29',
    input: '#1C2822',
    text: '#EFF4EC',
    muted: '#B5C5BA',
    border: '#394A40',
    accent: '#A9D6B8',
    onAccent: '#182C20',
    highlight: '#314D3E',
    hero: '#293F34',
    heroArt: '#385848',
    sand: '#453A2C',
    clay: '#E6C99C',
  },
};

export type Palette = typeof palettes.light;
