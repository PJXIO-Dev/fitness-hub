/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Sora Variable', 'system-ui', 'sans-serif'],
        sans: ['Manrope Variable', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: 'var(--ink)', muted: 'var(--muted)', surface: 'var(--surface)', tint: 'var(--tint)',
        accent: 'var(--accent)', move: 'var(--move)', fuel: 'var(--fuel)',
      },
    },
  },
  plugins: [],
};
