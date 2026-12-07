import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#0f172a',
          muted: '#64748b',
          subtle: '#94a3b8',
        },
        paper: {
          DEFAULT: '#f8fafc',
          subtle: '#f1f5f9',
          card: '#ffffff',
        },
        edge: {
          DEFAULT: '#e2e8f0',
          subtle: '#cbd5e1',
          strong: '#94a3b8',
        },
        accent: {
          DEFAULT: '#3b82f6',
          hover: '#2563eb',
          subtle: '#eff6ff',
          ring: 'rgba(59, 130, 246, 0.25)',
        },
        success: {
          DEFAULT: '#10b981',
          subtle: '#ecfdf5',
          border: '#a7f3d0',
        },
        warn: {
          DEFAULT: '#f59e0b',
          subtle: '#fffbeb',
          border: '#fde68a',
        },
        danger: {
          DEFAULT: '#ef4444',
          subtle: '#fef2f2',
          border: '#fecaca',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      boxShadow: {
        '2xs': '0 1px 2px 0 rgba(0, 0, 0, 0.02)',
        sm: '0 1px 2px 0 rgba(0, 0, 0, 0.03)',
        DEFAULT: '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)',
        md: '0 4px 6px -1px rgba(0, 0, 0, 0.06), 0 2px 4px -2px rgba(0, 0, 0, 0.04)',
        lg: '0 10px 15px -3px rgba(0, 0, 0, 0.08), 0 4px 6px -4px rgba(0, 0, 0, 0.04)',
        glow: '0 0 20px -3px rgba(59, 130, 246, 0.15)',
        'tab-active': '0 2px 8px -1px rgba(15, 23, 42, 0.08), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
};

export default config;
