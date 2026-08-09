import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F6F7F9",
        surface: "#FFFFFF",
        ink: {
          900: "#10151C",
          700: "#2B3440",
          500: "#5B6572",
          300: "#98A2AE",
          200: "#D8DDE3",
          100: "#EDEFF2",
        },
        signal: {
          DEFAULT: "#3457D5",
          600: "#2A46B0",
          100: "#E8ECFC",
        },
        amber: {
          DEFAULT: "#E8A33D",
          100: "#FBF0DD",
        },
        rose: {
          DEFAULT: "#D65F5F",
          100: "#FBEAEA",
        },
        mint: {
          DEFAULT: "#2FA88A",
          100: "#E4F5EF",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        sans: ["var(--font-sans)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      borderRadius: {
        card: "14px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(16, 21, 28, 0.04), 0 8px 24px rgba(16, 21, 28, 0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
