import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        bg: {
          DEFAULT: '#07090d',
          panel: '#0d1117',
          elev: '#11161d',
          hover: '#161c25',
        },
        border: {
          DEFAULT: '#1f2632',
          strong: '#2a3340',
        },
        fg: {
          DEFAULT: '#e6edf3',
          dim: '#8b949e',
          mute: '#6e7681',
        },
        accent: {
          DEFAULT: '#7c5cff',
          glow: '#a78bff',
        },
        bull: {
          DEFAULT: '#22c55e',
          dim: '#16a34a',
          glow: 'rgba(34,197,94,0.18)',
        },
        bear: {
          DEFAULT: '#ef4444',
          dim: '#dc2626',
          glow: 'rgba(239,68,68,0.18)',
        },
        warn: '#f59e0b',
        info: '#38bdf8',
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(124,92,255,0.4), 0 8px 30px rgba(124,92,255,0.18)',
        panel: '0 1px 0 0 rgba(255,255,255,0.03) inset, 0 12px 40px rgba(0,0,0,0.45)',
      },
      backgroundImage: {
        'grid-fade':
          'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0)',
      },
      keyframes: {
        pulseGlow: {
          '0%,100%': { opacity: '0.6' },
          '50%': { opacity: '1' },
        },
        flashGreen: {
          '0%': { backgroundColor: 'rgba(34,197,94,0.35)' },
          '100%': { backgroundColor: 'transparent' },
        },
        flashRed: {
          '0%': { backgroundColor: 'rgba(239,68,68,0.35)' },
          '100%': { backgroundColor: 'transparent' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        pulseGlow: 'pulseGlow 2.4s ease-in-out infinite',
        flashGreen: 'flashGreen 0.9s ease-out 1',
        flashRed: 'flashRed 0.9s ease-out 1',
        shimmer: 'shimmer 2.5s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
