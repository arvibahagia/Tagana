import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0B192C',
          900: '#07111F',
          800: '#0B192C',
          700: '#132742',
          600: '#1E3A5F',
        },
        rescue: {
          DEFAULT: '#1D4ED8',
          hover: '#1E40AF',
          soft: '#EFF6FF',
        },
        safety: {
          DEFAULT: '#EA580C',
          hover: '#C2410C',
          soft: '#FFF7ED',
        },
        gold: {
          DEFAULT: '#C5A059',
          light: '#E2C98A',
          soft: '#FAF6EE',
        },
        canvas: '#F8FAFC',
      },
      fontFamily: {
        sans: ['var(--font-plus-jakarta)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
