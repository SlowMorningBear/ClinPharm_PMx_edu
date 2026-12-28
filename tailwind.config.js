/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./web/src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Inter"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', '"Noto Sans SC"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"SF Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        // Authentic Google Material Design 3 Blue Primary Ramp
        pharma: {
          50: '#e8f0fe',
          100: '#d3e3fd',
          200: '#a8c7fa',
          300: '#7cacf8',
          400: '#4c8df6',
          500: '#1a73e8',
          600: '#1967d2',
          700: '#0b57d0',
          800: '#0842a0',
          900: '#062e6f',
          950: '#041e49',
        },
        gSurface: {
          canvas: '#f8f9fa',
          low: '#f0f4f9',
          container: '#e9eef6',
          border: '#dadce0',
          ink: '#1f1f1f',
          muted: '#444746',
          subtle: '#5f6368',
        },
      },
      boxShadow: {
        'm3-1': '0 1px 2px rgba(60, 64, 67, 0.08), 0 1px 3px 1px rgba(60, 64, 67, 0.06)',
        'm3-2': '0 1px 2px rgba(60, 64, 67, 0.12), 0 2px 6px 2px rgba(60, 64, 67, 0.08)',
      },
    },
  },
  plugins: [],
};
