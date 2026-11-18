/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        forest: '#173D2D',
        sage: '#58745B',
        'sage-light': '#E5EEE4',
        muted: '#69756B',
        line: '#DDE5DB',
      },
    },
  },
  plugins: [],
};
