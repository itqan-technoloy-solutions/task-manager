/** @type {import('tailwindcss').Config} */

// The app's "blue" is the user's accent colour: every shade reads a CSS
// variable set in src/utils/theme.js (defaults to Tailwind blue).
const accent = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((shade) => [
    shade,
    `rgb(var(--accent-${shade}) / <alpha-value>)`,
  ])
);

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        blue: accent,
        page: "rgb(var(--page) / <alpha-value>)",
        card: "rgb(var(--card) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
      },
      borderColor: { DEFAULT: "rgb(var(--line))" },
    },
  },
  plugins: [],
};
