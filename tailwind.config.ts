import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./hooks/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Figtree Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        ink: "#0b0b0d",
        brand: {
          DEFAULT: "#1d4ed8",
          50: "#eff4ff",
          100: "#dbe6ff",
          500: "#2f63f0",
          600: "#1d4ed8",
          700: "#1a41b5",
        },
      },
    },
  },
  plugins: [],
};
export default config;
