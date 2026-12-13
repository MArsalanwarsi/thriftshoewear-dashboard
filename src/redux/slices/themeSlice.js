import { createSlice } from "@reduxjs/toolkit";
import {
  THEME_STORAGE_KEY,
  hydrateThemeReducer,
  setThemeReducer,
  themeInitialState,
  toggleThemeReducer,
} from "../reducers/themeReducer";

const themeSlice = createSlice({
  name: "theme",
  initialState: themeInitialState,
  reducers: {
    hydrateTheme: hydrateThemeReducer,
    setTheme: setThemeReducer,
    toggleTheme: toggleThemeReducer,
  },
});

export { THEME_STORAGE_KEY };
export const { hydrateTheme, setTheme, toggleTheme } = themeSlice.actions;
export const selectThemeMode = (state) => state.theme?.mode || "dark";
export default themeSlice.reducer;
