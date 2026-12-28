/** @type {import('tailwindcss').Config} */

// The app's "blue" is the user's accent colour: every shade reads a CSS
// variable set in src/utils/theme.js (defaults to Tailwind blue).
const accent = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((shade) => [
    shade,
    `rgb(var(--accent-${shade}) / <alpha-value>)`,
  ])
);

// Accent used as text: readable shades that differ between light and dark mode.
const accentText = {
  ...accent,
  500: "rgb(var(--accent-text-500) / <alpha-value>)",
  600: "rgb(var(--accent-text-600) / <alpha-value>)",
  700: "rgb(var(--accent-text-700) / <alpha-value>)",
};

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        blue: accent,
        navy: "#000b2d", // Itqan logo background
        page: "rgb(var(--page) / <alpha-value>)",
        card: "rgb(var(--card) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
      },
      textColor: { blue: accentText },
      borderColor: { DEFAULT: "rgb(var(--line))" },
    },
  },
  plugins: [],
};
