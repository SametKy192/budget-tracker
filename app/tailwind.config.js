/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        card: 'var(--card)',
        subtle: 'var(--subtle)',
        line: 'var(--border)',
        ink: 'var(--text)',
        muted: 'var(--muted)',
        primary: 'var(--primary)',
        'primary-fg': 'var(--primary-fg)',
        income: 'var(--income)',
        expense: 'var(--expense)',
        warn: 'var(--warn)',
      },
      fontFamily: { sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(16, 24, 40, 0.04)' },
      borderRadius: { card: '12px', ctl: '8px' },
    },
  },
  plugins: [],
};
