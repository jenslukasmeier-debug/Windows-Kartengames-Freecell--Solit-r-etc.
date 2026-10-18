/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Segoe UI Variable Display"', '"Segoe UI Variable Text"', '"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Cascadia Code"', '"Consolas"', 'monospace'],
      },
      boxShadow: {
        'win-card': '0 2px 6px rgba(0, 0, 0, 0.14), 0 0 1px rgba(0, 0, 0, 0.24)',
        'win-card-hover': '0 8px 20px rgba(0, 0, 0, 0.24), 0 0 1px rgba(0, 0, 0, 0.3)',
        'win-flyout': '0 16px 36px rgba(0, 0, 0, 0.28), 0 0 1px rgba(0, 0, 0, 0.25)',
      },
      colors: {
        win: {
          accent: '#0067C0',
          accentDark: '#60CDFF',
          micaLight: '#F3F3F3',
          micaDark: '#202020',
          surfaceLight: 'rgba(255, 255, 255, 0.72)',
          surfaceDark: 'rgba(44, 44, 44, 0.72)',
        }
      }
    },
  },
  plugins: [],
};

