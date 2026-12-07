/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        cream: {
          50: 'var(--ff-bg-surface)',
          100: 'var(--ff-bg-canvas)',
          200: 'var(--ff-bg-muted)',
          300: 'var(--ff-border)',
          400: 'var(--ff-border-strong)',
        },
        ink: {
          950: '#121110',
          900: 'var(--ff-text-primary)',
          700: 'var(--ff-text-secondary)',
          500: 'var(--ff-text-muted)',
          400: '#A69C90',
        },
        brand: {
          50: 'var(--ff-accent-soft)',
          100: '#FFEDD5',
          200: '#FED7AA',
          300: '#FDBA74',
          400: '#FB923C',
          500: 'var(--ff-accent)',
          600: 'var(--ff-accent-hover)',
          700: '#C2410C',
          900: '#7C2D12',
        },
        pastel: {
          purple: '#EDE9FE',
          blue: '#E0F2FE',
          yellow: '#FEF3C7',
          green: '#DCFCE7',
          rose: '#FFE4E6',
        },
        slate: {
          50: '#FAF6EF',
          100: '#F3ECE1',
          200: '#EAE1D3',
          300: '#D8CCBA',
          400: '#9A9086',
          500: '#6E655D',
          600: '#575049',
          700: '#3D3731',
          800: '#26221E',
          900: '#181512',
          950: '#121110',
        },
      },
      borderRadius: {
        card: 'var(--ff-radius-card)',
        pill: 'var(--ff-radius-pill)',
      },
      boxShadow: {
        soft: 'var(--ff-shadow-card)',
        elevated: 'var(--ff-shadow-modal)',
      },
    },
  },
  plugins: [],
};
