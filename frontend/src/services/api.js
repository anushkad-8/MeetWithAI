import axios from 'axios';
import { toast } from 'react-hot-toast';

// Create axios instance with default config
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3001/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add auth token if available
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    // Add session ID if available
    const sessionId = localStorage.getItem('currentSessionId');
    if (sessionId) {
      config.headers['X-Session-ID'] = sessionId;
    }

    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    console.log(`API Response: ${response.status} ${response.config.url}`);
    return response;
  },
  (error) => {
    console.error('API Response Error:', error);
    
    if (error.response) {
      // Server responded with error status
      const { status, data } = error.response;
      
      switch (status) {
        case 401:
          toast.error('Authentication required');
          // Handle logout
          localStorage.removeItem('authToken');
          window.location.href = '/login';
          break;
        case 403:
          toast.error('Access denied');
          break;
        case 404:
          toast.error('Resource not found');
          break;
        case 429:
          toast.error('Too many requests. Please try again later.');
          break;
        case 500:
          toast.error('Server error. Please try again.');
          break;
        default:
          toast.error(data?.message || 'An error occurred');
      }
    } else if (error.request) {
      // Network error
      toast.error('Network error. Please check your connection.');
    } else {
      toast.error('Request failed');
    }
    
    return Promise.reject(error);
  }
);

// Session API
export const sessionAPI = {
  // Create new session
  create: async (sessionData) => {
    const response = await api.post('/sessions', sessionData);
    return response.data;
  },

  // Get session details
  get: async (sessionId) => {
    const response = await api.get(`/sessions/${sessionId}`);
    return response.data;
  },

  // Join session
  join: async (sessionId, userData) => {
    const response = await api.post(`/sessions/${sessionId}/join`, userData);
    return response.data;
  },

  // Leave session
  leave: async (sessionId, userId) => {
    const response = await api.post(`/sessions/${sessionId}/leave`, { userId });
    return response.data;
  },

  // Update session settings
  update: async (sessionId, updates) => {
    const response = await api.patch(`/sessions/${sessionId}`, updates);
    return response.data;
  },

  // Delete session
  delete: async (sessionId) => {
    const response = await api.delete(`/sessions/${sessionId}`);
    return response.data;
  },

  // Get session participants
  getParticipants: async (sessionId) => {
    const response = await api.get(`/sessions/${sessionId}/participants`);
    return response.data;
  },

  // Get session history
  getHistory: async (sessionId) => {
    const response = await api.get(`/sessions/${sessionId}/history`);
    return response.data;
  }
};

// File System API
export const fileAPI = {
  // Get file tree
  getTree: async (sessionId) => {
    const response = await api.get(`/sessions/${sessionId}/files`);
    return response.data;
  },

  // Get file content
  getContent: async (sessionId, filePath) => {
    const response = await api.get(`/sessions/${sessionId}/files/content`, {
      params: { path: filePath }
    });
    return response.data;
  },

  // Save file content
  saveContent: async (sessionId, filePath, content) => {
    const response = await api.post(`/sessions/${sessionId}/files/content`, {
      path: filePath,
      content
    });
    return response.data;
  },

  // Create file
  create: async (sessionId, filePath, content = '') => {
    const response = await api.post(`/sessions/${sessionId}/files`, {
      path: filePath,
      content
    });
    return response.data;
  },

  // Delete file
  delete: async (sessionId, filePath) => {
    const response = await api.delete(`/sessions/${sessionId}/files`, {
      params: { path: filePath }
    });
    return response.data;
  },

  // Rename file
  rename: async (sessionId, oldPath, newPath) => {
    const response = await api.patch(`/sessions/${sessionId}/files/rename`, {
      oldPath,
      newPath
    });
    return response.data;
  },

  // Upload file
  upload: async (sessionId, file, path) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('path', path);

    const response = await api.post(`/sessions/${sessionId}/files/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }
};

// AI API
export const aiAPI = {
  // Get AI suggestions
  getSuggestions: async (sessionId, context) => {
    const response = await api.post(`/sessions/${sessionId}/ai/suggestions`, context);
    return response.data;
  },

  // Process AI chat
  chat: async (sessionId, message, context) => {
    const response = await api.post(`/sessions/${sessionId}/ai/chat`, {
      message,
      context
    });
    return response.data;
  },

  // Code review
  reviewCode: async (sessionId, code, language) => {
    const response = await api.post(`/sessions/${sessionId}/ai/review`, {
      code,
      language
    });
    return response.data;
  },

  // Explain code
  explainCode: async (sessionId, code, language) => {
    const response = await api.post(`/sessions/${sessionId}/ai/explain`, {
      code,
      language
    });
    return response.data;
  },

  // Debug assistance
  debug: async (sessionId, code, error, language) => {
    const response = await api.post(`/sessions/${sessionId}/ai/debug`, {
      code,
      error,
      language
    });
    return response.data;
  },

  // Generate code
  generateCode: async (sessionId, prompt, language, context) => {
    const response = await api.post(`/sessions/${sessionId}/ai/generate`, {
      prompt,
      language,
      context
    });
    return response.data;
  }
};

// Chat API
export const chatAPI = {
  // Get chat history
  getHistory: async (sessionId, limit = 50, offset = 0) => {
    const response = await api.get(`/sessions/${sessionId}/chat`, {
      params: { limit, offset }
    });
    return response.data;
  },

  // Send message (typically handled via WebSocket, but backup)
  sendMessage: async (sessionId, message) => {
    const response = await api.post(`/sessions/${sessionId}/chat`, message);
    return response.data;
  },

  // Delete message
  deleteMessage: async (sessionId, messageId) => {
    const response = await api.delete(`/sessions/${sessionId}/chat/${messageId}`);
    return response.data;
  }
};

// Audio API
export const audioAPI = {
  // Upload audio for transcription
  transcribe: async (sessionId, audioBlob) => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'audio.wav');

    const response = await api.post(`/sessions/${sessionId}/audio/transcribe`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // Text to speech
  synthesize: async (sessionId, text, voice = 'default') => {
    const response = await api.post(`/sessions/${sessionId}/audio/synthesize`, {
      text,
      voice
    }, {
      responseType: 'blob'
    });
    return response.data;
  }
};

// Analytics API
export const analyticsAPI = {
  // Get session analytics
  getSessionAnalytics: async (sessionId) => {
    const response = await api.get(`/sessions/${sessionId}/analytics`);
    return response.data;
  },

  // Track event
  trackEvent: async (sessionId, event, data) => {
    const response = await api.post(`/sessions/${sessionId}/analytics/events`, {
      event,
      data,
      timestamp: new Date().toISOString()
    });
    return response.data;
  }
};

// Utility functions
export const handleAPIError = (error, defaultMessage = 'An error occurred') => {
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  if (error.message) {
    return error.message;
  }
  return defaultMessage;
};

export const isNetworkError = (error) => {
  return !error.response && error.request;
};

export const getErrorStatus = (error) => {
  return error.response?.status;
};

// Export default api instance
export default api;