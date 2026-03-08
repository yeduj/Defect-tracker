/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef6ff',
          100: '#d8eafd',
          200: '#b9dbfb',
          500: '#2c72d6',
          700: '#235bb0',
          900: '#1d3f73'
        },
      },
      boxShadow: {
        card: '0 8px 24px rgba(17, 24, 39, 0.08)',
      },
    },
  },
  plugins: [],
};
