export const THEME_STORAGE_KEY = "tsw-dashboard-theme";

const readSavedTheme = () => {
  if (typeof window === "undefined") return "dark";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
    return "dark";
  } catch {
    return "dark";
  }
};

const persistTheme = (mode) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota errors
  }
};

export const themeInitialState = {
  mode: "dark",
  hydrated: false,
};

export const hydrateThemeReducer = (state) => {
  state.mode = readSavedTheme();
  state.hydrated = true;
};

export const setThemeReducer = (state, action) => {
  const next = action.payload === "dark" ? "dark" : "light";
  state.mode = next;
  state.hydrated = true;
  persistTheme(next);
};

export const toggleThemeReducer = (state) => {
  const next = state.mode === "dark" ? "light" : "dark";
  state.mode = next;
  state.hydrated = true;
  persistTheme(next);
};
