/**
 * Portfolio API Client
 * Communicates with the Express backend
 */

const API_BASE = '/api';

const PortfolioAPI = {
  /**
   * Fetch all projects, optionally filtered by category
   */
  async getProjects(category = 'all') {
    const params = category !== 'all' ? `?category=${category}` : '';
    const res = await fetch(`${API_BASE}/projects${params}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  /**
   * Submit contact form
   */
  async sendContact(data) {
    const res = await fetch(`${API_BASE}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw { status: res.status, ...json };
    return json;
  },

  /**
   * Check backend health
   */
  async healthCheck() {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error('API offline');
    return res.json();
  },
};

window.PortfolioAPI = PortfolioAPI;