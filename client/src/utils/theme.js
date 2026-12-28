// Accent colour + light/dark theme, applied to <html>.

export const ACCENT_PRESETS = [
  { name: "Itqan Gold", hex: "#fbb72a" },
  { name: "Blue", hex: "#2563eb" },
  { name: "Emerald", hex: "#059669" },
  { name: "Violet", hex: "#7c3aed" },
  { name: "Rose", hex: "#e11d48" },
  { name: "Orange", hex: "#ea580c" },
  { name: "Teal", hex: "#0d9488" },
  { name: "Slate", hex: "#475569" },
];

export const DEFAULT_ACCENT = "#fbb72a";

export const isHex = (s) => /^#([0-9a-f]{6})$/i.test(String(s || "").trim());

const toRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// Shade 600 is the chosen colour; lighter shades mix toward white, darker
// toward black (roughly matching Tailwind's scale).
const SCALE = {
  50: ["w", 0.95], 100: ["w", 0.9], 200: ["w", 0.75], 300: ["w", 0.6],
  400: ["w", 0.35], 500: ["w", 0.15], 600: ["w", 0], 700: ["b", 0.15],
  800: ["b", 0.3], 900: ["b", 0.45], 950: ["b", 0.6],
};

// Itqan navy: text on light accents such as gold, where white is unreadable.
const NAVY = [0, 11, 45];
const WHITE = [255, 255, 255];

const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const onAccent = (rgb) => (contrast(rgb, WHITE) < 3 ? NAVY : WHITE);
export const onAccentColor = (hex) => `rgb(${onAccent(toRgb(hex)).join(" ")})`;

// Light accents are darkened until they read as text on a white card.
const readable = (rgb) => {
  if (onAccent(rgb) === WHITE) return rgb;
  let t = 0;
  while (contrast(mix(rgb, [0, 0, 0], t), WHITE) < 5 && t < 1) t += 0.05;
  return mix(rgb, [0, 0, 0], t);
};

export const applyAccent = (hex) => {
  const base = toRgb(isHex(hex) ? hex : DEFAULT_ACCENT);
  const root = document.documentElement.style;
  for (const [shade, [dir, t]] of Object.entries(SCALE)) {
    const rgb = mix(base, dir === "w" ? [255, 255, 255] : [0, 0, 0], t);
    root.setProperty(`--accent-${shade}`, rgb.join(" "));
    if (["500", "600", "700"].includes(shade)) {
      root.setProperty(`--accent-ink-${shade}`, readable(rgb).join(" "));
    }
  }
  root.setProperty("--on-accent", onAccent(base).join(" "));
};

export const applyTheme = (theme) => {
  document.documentElement.classList.toggle("dark", theme === "dark");
};
