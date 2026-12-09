/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: '#111315',
        muted: '#6c7370',
        mint: '#d7ecd9',
        move: '#16a34a',
        fuel: '#f97316',
        protein: '#3b82f6',
        carbs: '#eab308',
        fat: '#ec4899',
        sleep: '#8b5cf6',
        heart: '#ef4444',
      },
      boxShadow: {
        card: '0 12px 32px -12px rgba(16, 24, 20, 0.08), 0 0 0 1px rgba(16, 24, 20, 0.04)',
        'card-dark': '0 14px 36px -12px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.07)',
        dock: '0 18px 40px -12px rgba(16, 24, 20, 0.14), 0 0 0 1px rgba(255, 255, 255, 0.8) inset',
      },
    },
  },
  plugins: [],
};
