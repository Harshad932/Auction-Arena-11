import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  accessToken: null,
  user: null,
  isAuthenticated: false,
  isSessionChecked: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action) {
      const { accessToken, user } = action.payload;
      state.accessToken = accessToken || null;
      state.user = user || null;
      state.isAuthenticated = Boolean(accessToken && user);
      state.isSessionChecked = true;
    },
    clearCredentials(state) {
      state.accessToken = null;
      state.user = null;
      state.isAuthenticated = false;
      state.isSessionChecked = true;
    },
    setSessionChecked(state) {
      state.isSessionChecked = true;
    },
  },
});

export const { setCredentials, clearCredentials, setSessionChecked } = authSlice.actions;

export const selectCurrentUser = (state) => state.auth.user;
export const selectAccessToken = (state) => state.auth.accessToken;
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated;
export const selectIsSessionChecked = (state) => state.auth.isSessionChecked;

export default authSlice.reducer;
