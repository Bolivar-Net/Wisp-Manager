// tailwind.config.ts
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      screens: {
        'xs': '480px',   // Extra small
        'sm': '640px',   // Small (tablets)
        'md': '768px',   // Medium (tablets landscape)
        'lg': '1024px',  // Large (desktop)
        'xl': '1280px',  // Extra large
        '2xl': '1536px', // 2x large
      },
      colors: {
        // ... tus colores
      },
    },
  },
  plugins: [],
};

export default config;