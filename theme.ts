export type ThemePreference = 'system' | 'light' | 'dark';

export const palettes = {
  light: {
    background: '#DAF0E9',
    surface: '#FFFFFF',
    input: '#F7FAF9',
    text: '#202C26',
    muted: '#53645A',
    border: '#B9D8CD',
    accent: '#11634F',
    onAccent: '#FFFFFF',
    highlight: '#BFE3D6',
    hero: '#C3E5D9',
    heroArt: '#DAF0E9',
    sand: '#F1E7D6',
    clay: '#735023',
  },
  dark: {
    background: '#293F34',
    surface: '#1B2A23',
    input: '#24352D',
    text: '#EFF4EC',
    muted: '#B5C5BA',
    border: '#4A6355',
    accent: '#8FE0C3',
    onAccent: '#182C20',
    highlight: '#3A5A4A',
    hero: '#365445',
    heroArt: '#456B58',
    sand: '#453A2C',
    clay: '#E6C99C',
  },
};

export type Palette = typeof palettes.light;
