/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    screens: {
      '3xl': { 'max': '2047px' },
      '2xl': { 'max': '1535px' },
      'xl': { 'min': '1024px' },
      'lg': { 'max': '1023px' },
      'md': { 'max': '820px' },
      'sm': { 'max': '639px' }
    },
    extend: {
      colors: {
        daoshu: {
          dark: '#0f172a', // Slate 900
          light: '#f8fafc', // Slate 50
          primary: '#6366f1', // Indigo 500
          secondary: '#8b5cf6', // Violet 500
          accent: '#06b6d4', // Cyan 500
        }
      }
    }
  },
  plugins: [],
}

