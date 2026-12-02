import { apiRequest, setMemoryAuthToken } from './api.js';

export const authService = {
  async getCurrentUser() {
    try {
      const data = await apiRequest('/api/auth/me');
      return data.user;
    } catch {
      return null;
    }
  },

  async login(email, password, rememberMe) {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, rememberMe }),
    });
    if (data.token) setMemoryAuthToken(data.token);
    return data.user;
  },

  async demoLogin(accountKey, rememberMe = true) {
    const data = await apiRequest('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ accountKey, rememberMe }),
    });
    if (data.token) setMemoryAuthToken(data.token);
    return data.user;
  },

  async signup(params) {
    const data = await apiRequest('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    if (data.token) setMemoryAuthToken(data.token);
    return data.user;
  },

  async forgotPassword(email) {
    const data = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return data.message;
  },

  async logout() {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setMemoryAuthToken(null);
  },

  async updateProfile(updates) {
    const data = await apiRequest('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return data.user;
  },

  async changePassword(currentPassword, newPassword) {
    const data = await apiRequest('/api/profile/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    return data.message;
  },
};
