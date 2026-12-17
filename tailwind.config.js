const tokens = require('./src/theme/tokens.json');

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: tokens.colors,
      spacing: tokens.spacing,
      borderRadius: tokens.radii,
      fontFamily: Object.fromEntries(
        Object.entries(tokens.fonts).map(([weight, family]) => [
          `jakarta-${weight}`,
          [family],
        ]),
      ),
      fontSize: tokens.fontSizes,
    },
  },
  plugins: [require('tailwindcss-animate')],
};
