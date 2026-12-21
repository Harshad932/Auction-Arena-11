import { combineReducers } from '@reduxjs/toolkit';
import { baseApi } from '../services/api/baseApi';

const rootReducer = combineReducers({
  [baseApi.reducerPath]: baseApi.reducer,
});

export default rootReducer;
