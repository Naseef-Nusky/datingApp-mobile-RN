import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_BASE_URL, toMobileApiPath } from '../config';

const TOKEN_KEY = 'vantage_auth_token';

export async function getToken() {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setToken(token: string | null) {
  if (!token) {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use(async (config) => {
  if (config.url) {
    config.url = toMobileApiPath(config.url.startsWith('/') ? config.url : `/${config.url}`);
  }
  const token = await getToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
