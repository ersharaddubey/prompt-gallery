const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

export const api = {
  async request(endpoint, options = {}) {
    const token = localStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Something went wrong');
    return data;
  },

  signup: (b) => api.request('/auth/signup', { method: 'POST', body: JSON.stringify(b) }),
  login: (b) => api.request('/auth/login', { method: 'POST', body: JSON.stringify(b) }),
  getMe: () => api.request('/auth/me'),

  getPrompts: (p = {}) => api.request(`/prompts?${new URLSearchParams(p)}`),
  getPrompt: (id) => api.request(`/prompts/${id}`),
  createPrompt: (b) => api.request('/prompts', { method: 'POST', body: JSON.stringify(b) }),
  updatePrompt: (id, b) => api.request(`/prompts/${id}`, { method: 'PUT', body: JSON.stringify(b) }),
  deletePrompt: (id) => api.request(`/prompts/${id}`, { method: 'DELETE' }),
  getVersions: (id) => api.request(`/prompts/${id}/versions`),

  getImages: (p = {}) => api.request(`/images?${new URLSearchParams(p)}`),
  createImage: (b) => api.request('/images', { method: 'POST', body: JSON.stringify(b) }),
  deleteImage: (id) => api.request(`/images/${id}`, { method: 'DELETE' }),

  uploadThumbnail: (image, isTemporary = false, ttlMinutes = 30) =>
    api.request('/upload/thumbnail', { method: 'POST', body: JSON.stringify({ image, isTemporary, ttlMinutes }) }),

  generatePrompt: (image, saveThumbnail = true, options = {}) =>
    api.request('/generate/prompt', {
      method: 'POST',
      body: JSON.stringify({
        image,
        saveThumbnail,
        mode: options.mode || 'full',
        closedLoop: !!options.closedLoop,
        targetQuality: options.targetQuality ?? 95,
        maxQualityLoops: options.maxQualityLoops ?? 3,
      }),
    }),
  generateImage: (
    promptText,
    resolution = 'Full HD',
    promptId = null,
    generationMode = 'image-to-image',
    referenceImageUrl = null
  ) =>
    api.request('/generate/image', {
      method: 'POST',
      body: JSON.stringify({
        promptText,
        resolution,
        promptId,
        generationMode,
        referenceImageUrl,
      }),
    }),
  enhancePrompt: (promptText) =>
    api.request('/generate/enhance', { method: 'POST', body: JSON.stringify({ promptText }) }),
  tweakPrompt: (promptText, instruction, fields = {}) =>
    api.request('/generate/tweak', {
      method: 'POST',
      body: JSON.stringify({ promptText, instruction, fields }),
    }),
  batchGenerate: (images) =>
    api.request('/generate/batch', { method: 'POST', body: JSON.stringify({ images }) }),
  styleReference: (body) =>
    api.request('/generate/style-reference', { method: 'POST', body: JSON.stringify(body) }),

  getTemplates: (category = '') =>
    api.request(`/templates${category ? `?category=${category}` : ''}`),
  getTemplate: (id) => api.request(`/templates/${id}`),
};
