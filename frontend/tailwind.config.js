/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["'Syne'", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
        body: ["'DM Sans'", "sans-serif"],
      },
      colors: {
        surface: {
          0: "#0a0b0e",
          1: "#11131a",
          2: "#181b25",
          3: "#1f2333",
        },
        accent: {
          green: "#00e5a0",
          red: "#ff4757",
          amber: "#ffa726",
          blue: "#448aff",
        },
        border: "#ffffff0f",
      },
      boxShadow: {
        card: "0 0 0 1px rgba(255,255,255,0.06), 0 4px 24px rgba(0,0,0,0.4)",
        glow: "0 0 20px rgba(0,229,160,0.15)",
      },
    },
  },
  plugins: [],
};
