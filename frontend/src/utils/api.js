// frontend/src/utils/api.js
import axios from 'axios';

// Create a custom axios instance
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000',
});

// Request Interceptor: Automatically attach the token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Watch for 401 Unauthorized errors globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // The token is dead or invalid.
      console.warn("Session expired. Redirecting to login.");
      
      // Clear the bad data
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      
      // Force reload to the login screen. 
      // Using window.location guarantees a hard reset of React state.
      window.location.href = '/login'; 
    }
    return Promise.reject(error);
  }
);

export default api;