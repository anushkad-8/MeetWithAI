const crypto = require('crypto');
const path = require('path');
const fs = require('fs').promises;

/**
 * Utility helper functions for the AI Pairing Platform
 */

/**
 * Generate unique session ID
 */
const generateSessionId = () => {
  return crypto.randomBytes(16).toString('hex');
};

/**
 * Generate unique room ID
 */
const generateRoomId = () => {
  const adjectives = ['bright', 'calm', 'dynamic', 'eager', 'focused', 'gentle', 'happy', 'intense', 'joyful', 'keen'];
  const nouns = ['falcon', 'galaxy', 'harbor', 'island', 'jungle', 'knight', 'lagoon', 'mountain', 'nebula', 'ocean'];
  
  const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const number = Math.floor(Math.random() * 1000);
  
  return `${adjective}-${noun}-${number}`;
};

/**
 * Validate email format
 */
const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Sanitize filename for safe storage
 */
const sanitizeFilename = (filename) => {
  return filename
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '');
};

/**
 * Get file extension from filename
 */
const getFileExtension = (filename) => {
  return path.extname(filename).toLowerCase().slice(1);
};

/**
 * Check if file is a supported code file
 */
const isSupportedCodeFile = (filename) => {
  const supportedExtensions = [
    'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'cpp', 'c', 'h', 'cs',
    'php', 'rb', 'go', 'rs', 'swift', 'kt', 'scala', 'html', 'css',
    'scss', 'sass', 'less', 'vue', 'svelte', 'json', 'xml', 'yaml', 'yml'
  ];
  
  const extension = getFileExtension(filename);
  return supportedExtensions.includes(extension);
};

/**
 * Format file size in human readable format
 */
const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

/**
 * Debounce function to limit function calls
 */
const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

/**
 * Throttle function to limit function calls
 */
const throttle = (func, limit) => {
  let inThrottle;
  return function() {
    const args = arguments;
    const context = this;
    if (!inThrottle) {
      func.apply(context, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
};

/**
 * Deep clone an object
 */
const deepClone = (obj) => {
  if (obj === null || typeof obj !== 'object') return obj;
  if (obj instanceof Date) return new Date(obj.getTime());
  if (obj instanceof Array) return obj.map(item => deepClone(item));
  if (typeof obj === 'object') {
    const clonedObj = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        clonedObj[key] = deepClone(obj[key]);
      }
    }
    return clonedObj;
  }
};

/**
 * Check if object is empty
 */
const isEmpty = (obj) => {
  if (obj == null) return true;
  if (Array.isArray(obj) || typeof obj === 'string') return obj.length === 0;
  if (obj instanceof Map || obj instanceof Set) return obj.size === 0;
  return Object.keys(obj).length === 0;
};

/**
 * Convert string to camelCase
 */
const toCamelCase = (str) => {
  return str
    .replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) => {
      return index === 0 ? word.toLowerCase() : word.toUpperCase();
    })
    .replace(/\s+/g, '');
};

/**
 * Convert string to PascalCase
 */
const toPascalCase = (str) => {
  return str
    .replace(/(?:^\w|[A-Z]|\b\w)/g, (word) => word.toUpperCase())
    .replace(/\s+/g, '');
};

/**
 * Generate random color (hex)
 */
const generateRandomColor = () => {
  return '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
};

/**
 * Calculate time difference in human readable format
 */
const getTimeDifference = (date1, date2 = new Date()) => {
  const diffMs = Math.abs(date2 - date1);
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffDays > 0) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  if (diffHours > 0) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  if (diffMins > 0) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
  return `${diffSecs} second${diffSecs > 1 ? 's' : ''} ago`;
};

/**
 * Parse repository URL to extract owner and repo name
 */
const parseRepoUrl = (url) => {
  try {
    // Handle GitHub URLs
    const githubMatch = url.match(/github\.com[/:]([\w-]+)\/([\w-]+)/);
    if (githubMatch) {
      return {
        platform: 'github',
        owner: githubMatch[1],
        repo: githubMatch[2].replace('.git', ''),
        url: url
      };
    }

    // Handle GitLab URLs
    const gitlabMatch = url.match(/gitlab\.com[/:]([\w-]+)\/([\w-]+)/);
    if (gitlabMatch) {
      return {
        platform: 'gitlab',
        owner: gitlabMatch[1],
        repo: gitlabMatch[2].replace('.git', ''),
        url: url
      };
    }

    // Handle Bitbucket URLs
    const bitbucketMatch = url.match(/bitbucket\.org[/:]([\w-]+)\/([\w-]+)/);
    if (bitbucketMatch) {
      return {
        platform: 'bitbucket',
        owner: bitbucketMatch[1],
        repo: bitbucketMatch[2].replace('.git', ''),
        url: url
      };
    }

    return {
      platform: 'unknown',
      owner: null,
      repo: null,
      url: url
    };
  } catch (error) {
    return {
      platform: 'unknown',
      owner: null,
      repo: null,
      url: url
    };
  }
};

/**
 * Extract programming language from file extension
 */
const getLanguageFromExtension = (extension) => {
  const languageMap = {
    'js': 'javascript',
    'jsx': 'javascript',
    'ts': 'typescript',
    'tsx': 'typescript',
    'py': 'python',
    'java': 'java',
    'cpp': 'cpp',
    'c': 'c',
    'h': 'c',
    'cs': 'csharp',
    'php': 'php',
    'rb': 'ruby',
    'go': 'go',
    'rs': 'rust',
    'swift': 'swift',
    'kt': 'kotlin',
    'scala': 'scala',
    'html': 'html',
    'css': 'css',
    'scss': 'scss',
    'sass': 'sass',
    'less': 'less',
    'vue': 'vue',
    'svelte': 'svelte',
    'json': 'json',
    'xml': 'xml',
    'yaml': 'yaml',
    'yml': 'yaml'
  };
  
  return languageMap[extension.toLowerCase()] || 'text';
};

/**
 * Validate session configuration
 */
const validateSessionConfig = (config) => {
  const errors = [];
  
  if (!config.name || typeof config.name !== 'string') {
    errors.push('Session name is required and must be a string');
  }
  
  if (config.name && config.name.length > 100) {
    errors.push('Session name must be less than 100 characters');
  }
  
  if (config.maxParticipants && (typeof config.maxParticipants !== 'number' || config.maxParticipants < 2 || config.maxParticipants > 10)) {
    errors.push('Max participants must be a number between 2 and 10');
  }
  
  if (config.repositoryUrl && typeof config.repositoryUrl !== 'string') {
    errors.push('Repository URL must be a string');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Generate unique avatar color based on user ID
 */
const generateAvatarColor = (userId) => {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
    '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'
  ];
  
  const hash = crypto.createHash('md5').update(userId).digest('hex');
  const index = parseInt(hash.substring(0, 2), 16) % colors.length;
  return colors[index];
};

/**
 * Rate limiting helper
 */
const createRateLimiter = (maxRequests, windowMs) => {
  const requests = new Map();
  
  return (identifier) => {
    const now = Date.now();
    const windowStart = now - windowMs;
    
    if (!requests.has(identifier)) {
      requests.set(identifier, []);
    }
    
    const userRequests = requests.get(identifier);
    
    // Remove old requests outside the window
    const validRequests = userRequests.filter(timestamp => timestamp > windowStart);
    requests.set(identifier, validRequests);
    
    if (validRequests.length >= maxRequests) {
      return false; // Rate limit exceeded
    }
    
    validRequests.push(now);
    return true; // Request allowed
  };
};

/**
 * Safe JSON parse with fallback
 */
const safeJsonParse = (str, fallback = null) => {
  try {
    return JSON.parse(str);
  } catch (error) {
    return fallback;
  }
};

/**
 * Async retry function
 */
const retry = async (fn, maxAttempts = 3, delay = 1000) => {
  let lastError;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      if (attempt === maxAttempts) {
        throw lastError;
      }
      
      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, delay * attempt));
    }
  }
};

/**
 * Create safe file path
 */
const createSafeFilePath = (basePath, filename) => {
  const safeName = sanitizeFilename(filename);
  return path.join(basePath, safeName);
};

/**
 * Check if directory exists, create if not
 */
const ensureDirectoryExists = async (dirPath) => {
  try {
    await fs.access(dirPath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      await fs.mkdir(dirPath, { recursive: true });
    } else {
      throw error;
    }
  }
};

module.exports = {
  generateSessionId,
  generateRoomId,
  isValidEmail,
  sanitizeFilename,
  getFileExtension,
  isSupportedCodeFile,
  formatFileSize,
  debounce,
  throttle,
  deepClone,
  isEmpty,
  toCamelCase,
  toPascalCase,
  generateRandomColor,
  getTimeDifference,
  parseRepoUrl,
  getLanguageFromExtension,
  validateSessionConfig,
  generateAvatarColor,
  createRateLimiter,
  safeJsonParse,
  retry,
  createSafeFilePath,
  ensureDirectoryExists
};