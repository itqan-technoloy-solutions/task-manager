import { createSlice } from "@reduxjs/toolkit";
import { DEFAULT_ACCENT, isHex } from "../../utils/theme";

// Appearance preferences, saved per browser.
const read = (key, fallback, valid) => {
  const v = localStorage.getItem(key);
  return v && valid(v) ? v : fallback;
};

const initialState = {
  theme: read("theme", "light", (v) => ["light", "dark"].includes(v)),
  accent: read("accent", DEFAULT_ACCENT, isHex),
  language: read("language", "en", (v) => ["en", "so"].includes(v)),
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setTheme: (state, { payload }) => {
      state.theme = payload;
      localStorage.setItem("theme", payload);
    },
    setAccent: (state, { payload }) => {
      if (!isHex(payload)) return;
      state.accent = payload;
      localStorage.setItem("accent", payload);
    },
    setLanguage: (state, { payload }) => {
      state.language = payload;
      localStorage.setItem("language", payload);
    },
  },
});

export const { setTheme, setAccent, setLanguage } = uiSlice.actions;
export default uiSlice.reducer;
