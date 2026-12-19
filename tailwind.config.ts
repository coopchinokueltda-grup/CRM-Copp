import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#faf9f6',
          raised: '#ffffff',
          sunken: '#f3f1ec',
        },
        ink: {
          DEFAULT: '#1c1914',
          secondary: '#5c574d',
          muted: '#8a8478',
        },
        line: {
          DEFAULT: 'rgba(28, 25, 20, 0.09)',
          strong: 'rgba(28, 25, 20, 0.16)',
        },
        accent: {
          DEFAULT: '#1f5c3d',
          hover: '#174a31',
          soft: '#eaf1ec',
          ink: '#1f5c3d',
        },
        success: { DEFAULT: '#2f6b4f', soft: '#eaf1ec' },
        warning: { DEFAULT: '#8a6d1f', soft: '#f6f1e3' },
        danger: { DEFAULT: '#9c3b2e', soft: '#f7ece9' },
      },
      fontFamily: {
        sans: ['var(--font-plex-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-plex-mono)', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        control: '8px',
        card: '12px',
        panel: '16px',
      },
      maxWidth: {
        app: '1600px',
      },
      keyframes: {
        'fade-rise': {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-rise': 'fade-rise 240ms ease-out',
      },
    },
  },
  plugins: [],
}
export default config
