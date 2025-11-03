const winston = require('winston');
const path = require('path');

// Create logs directory if it doesn't exist
const logsDir = path.join(__dirname, '../../logs');

// Custom format for console output
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let log = `${timestamp} [${level}]: ${message}`;
    
    // Add metadata if present
    if (Object.keys(meta).length > 0) {
      log += ` ${JSON.stringify(meta, null, 2)}`;
    }
    
    return log;
  })
);

// Custom format for file output
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  defaultMeta: {
    service: 'ai-pairing-platform'
  },
  transports: [
    // Console transport for development
    new winston.transports.Console({
      format: consoleFormat,
      silent: process.env.NODE_ENV === 'test'
    }),
    
    // File transport for all logs
    new winston.transports.File({
      filename: path.join(logsDir, 'app.log'),
      format: fileFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      tailable: true
    }),
    
    // Separate file for errors
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
      format: fileFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      tailable: true
    })
  ],
  
  // Handle uncaught exceptions
  exceptionHandlers: [
    new winston.transports.File({
      filename: path.join(logsDir, 'exceptions.log'),
      format: fileFormat
    })
  ],
  
  // Handle unhandled promise rejections
  rejectionHandlers: [
    new winston.transports.File({
      filename: path.join(logsDir, 'rejections.log'),
      format: fileFormat
    })
  ]
});

// Create specialized loggers for different modules
const createModuleLogger = (moduleName) => {
  return logger.child({ module: moduleName });
};

// Session-specific logging
const sessionLogger = createModuleLogger('session');
const audioLogger = createModuleLogger('audio');
const aiLogger = createModuleLogger('ai');
const socketLogger = createModuleLogger('socket');
const dbLogger = createModuleLogger('database');

// Performance logging helper
const logPerformance = (operation, startTime, metadata = {}) => {
  const duration = Date.now() - startTime;
  logger.info('Performance', {
    operation,
    duration: `${duration}ms`,
    ...metadata
  });
};

// HTTP request logging middleware
const httpLogger = (req, res, next) => {
  const startTime = Date.now();
  
  // Log request
  logger.info('HTTP Request', {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    sessionId: req.headers['x-session-id'] || 'unknown'
  });
  
  // Override end to log response
  const originalEnd = res.end;
  res.end = function(...args) {
    const duration = Date.now() - startTime;
    
    logger.info('HTTP Response', {
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      contentLength: res.get('Content-Length') || 0
    });
    
    originalEnd.apply(this, args);
  };
  
  next();
};

// Socket event logging helper
const logSocketEvent = (event, socketId, data = {}) => {
  socketLogger.info('Socket Event', {
    event,
    socketId,
    timestamp: new Date().toISOString(),
    ...data
  });
};

// AI operation logging helper
const logAIOperation = (operation, sessionId, metadata = {}) => {
  aiLogger.info('AI Operation', {
    operation,
    sessionId,
    timestamp: new Date().toISOString(),
    ...metadata
  });
};

// Audio processing logging helper
const logAudioEvent = (event, sessionId, metadata = {}) => {
  audioLogger.info('Audio Event', {
    event,
    sessionId,
    timestamp: new Date().toISOString(),
    ...metadata
  });
};

// Database operation logging helper
const logDatabaseOperation = (operation, collection, duration, metadata = {}) => {
  dbLogger.info('Database Operation', {
    operation,
    collection,
    duration: `${duration}ms`,
    ...metadata
  });
};

// Error logging helpers with context
const logError = (error, context = {}) => {
  logger.error('Application Error', {
    message: error.message,
    stack: error.stack,
    ...context
  });
};

const logSocketError = (error, socketId, event = null) => {
  socketLogger.error('Socket Error', {
    message: error.message,
    stack: error.stack,
    socketId,
    event
  });
};

const logAIError = (error, sessionId, operation = null) => {
  aiLogger.error('AI Error', {
    message: error.message,
    stack: error.stack,
    sessionId,
    operation
  });
};

const logDatabaseError = (error, operation, collection = null) => {
  dbLogger.error('Database Error', {
    message: error.message,
    stack: error.stack,
    operation,
    collection
  });
};

// Security logging
const logSecurityEvent = (event, details = {}) => {
  logger.warn('Security Event', {
    event,
    timestamp: new Date().toISOString(),
    ...details
  });
};

// Rate limiting logging
const logRateLimit = (identifier, limit, window) => {
  logger.warn('Rate Limit Exceeded', {
    identifier,
    limit,
    window,
    timestamp: new Date().toISOString()
  });
};

// Session lifecycle logging
const logSessionEvent = (event, sessionId, metadata = {}) => {
  sessionLogger.info('Session Event', {
    event,
    sessionId,
    timestamp: new Date().toISOString(),
    ...metadata
  });
};

// Code analysis logging
const logCodeAnalysis = (sessionId, fileCount, analysisTime, metadata = {}) => {
  logger.info('Code Analysis', {
    sessionId,
    fileCount,
    analysisTime: `${analysisTime}ms`,
    ...metadata
  });
};

// Repository operation logging
const logRepositoryOperation = (operation, repoUrl, metadata = {}) => {
  logger.info('Repository Operation', {
    operation,
    repoUrl,
    timestamp: new Date().toISOString(),
    ...metadata
  });
};

// Clean up logs on process exit
process.on('exit', () => {
  logger.info('Application shutting down');
});

process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down gracefully');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down gracefully');
  process.exit(0);
});

// Export main logger and specialized loggers
module.exports = {
  // Main logger
  logger,
  
  // Specialized loggers
  sessionLogger,
  audioLogger,
  aiLogger,
  socketLogger,
  dbLogger,
  
  // Helper functions
  createModuleLogger,
  logPerformance,
  httpLogger,
  
  // Event logging helpers
  logSocketEvent,
  logAIOperation,
  logAudioEvent,
  logDatabaseOperation,
  logSessionEvent,
  logCodeAnalysis,
  logRepositoryOperation,
  
  // Error logging helpers
  logError,
  logSocketError,
  logAIError,
  logDatabaseError,
  
  // Security and rate limiting
  logSecurityEvent,
  logRateLimit,
  
  // Convenience methods (backward compatibility)
  info: (message, meta) => logger.info(message, meta),
  error: (message, meta) => logger.error(message, meta),
  warn: (message, meta) => logger.warn(message, meta),
  debug: (message, meta) => logger.debug(message, meta)
};