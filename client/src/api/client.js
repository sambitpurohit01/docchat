// Shared axios instance for talking to the DocChat API.
// - Attaches the JWT (read from localStorage) to every request.
// - On a 401 response, clears the stored token and redirects to /login,
//   so an expired/invalid token doesn't leave the user stuck on a
//   broken page.

import axios from "axios";

export const TOKEN_STORAGE_KEY = "docchat_token";

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      // Avoid a redirect loop if we're already on the login page.
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
