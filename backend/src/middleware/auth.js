const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

// Simple authentication middleware for demo purposes
// In production, you would integrate with proper authentication providers

class AuthMiddleware {
  // Generate a simple session token
  generateSessionToken(participantId, sessionId) {
    return jwt.sign(
      { 
        participantId, 
        sessionId, 
        timestamp: Date.now() 
      },
      process.env.JWT_SECRET || 'default-secret-change-in-production',
      { expiresIn: '24h' }
    );
  }

  // Verify session token
  verifyToken(req, res, next) {
    try {
      const token = req.header('Authorization')?.replace('Bearer ', '') || 
                   req.cookies?.sessionToken ||
                   req.body?.token ||
                   req.query?.token;

      if (!token) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret-change-in-production');
      req.user = decoded;
      next();

    } catch (error) {
      logger.error('Token verification failed:', error);
      res.status(400).json({ error: 'Invalid token.' });
    }
  }

  // Optional authentication - allows both authenticated and guest users
  optionalAuth(req, res, next) {
    try {
      const token = req.header('Authorization')?.replace('Bearer ', '') || 
                   req.cookies?.sessionToken ||
                   req.body?.token ||
                   req.query?.token;

      if (token) {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret-change-in-production');
        req.user = decoded;
      } else {
        // Create a temporary guest user
        req.user = {
          participantId: `guest_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          isGuest: true,
          timestamp: Date.now()
        };
      }
      
      next();

    } catch (error) {
      logger.error('Optional auth failed:', error);
      // Still allow access but as guest
      req.user = {
        participantId: `guest_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        isGuest: true,
        timestamp: Date.now()
      };
      next();
    }
  }

  // Session-specific authentication
  verifySessionAccess(req, res, next) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required.' });
      }

      const sessionId = req.params.sessionId || req.body.sessionId || req.query.sessionId;
      
      if (!sessionId) {
        return res.status(400).json({ error: 'Session ID is required.' });
      }

      // Verify user has access to this session
      // In a real app, you'd check against a database of session participants
      if (req.user.sessionId && req.user.sessionId !== sessionId) {
        logger.warn(`User ${req.user.participantId} attempted to access unauthorized session ${sessionId}`);
        return res.status(403).json({ error: 'Access denied to this session.' });
      }

      // Add sessionId to user context if not present
      if (!req.user.sessionId) {
        req.user.sessionId = sessionId;
      }

      next();

    } catch (error) {
      logger.error('Session access verification failed:', error);
      res.status(500).json({ error: 'Failed to verify session access.' });
    }
  }

  // Rate limiting middleware
  createRateLimit(windowMs = 15 * 60 * 1000, maxRequests = 100) {
    const requests = new Map();

    return (req, res, next) => {
      const key = req.user?.participantId || req.ip;
      const now = Date.now();
      const windowStart = now - windowMs;

      // Clean old entries
      if (requests.has(key)) {
        const userRequests = requests.get(key).filter(time => time > windowStart);
        requests.set(key, userRequests);
      } else {
        requests.set(key, []);
      }

      const userRequests = requests.get(key);

      if (userRequests.length >= maxRequests) {
        logger.warn(`Rate limit exceeded for ${key}`);
        return res.status(429).json({ 
          error: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil(windowMs / 1000)
        });
      }

      userRequests.push(now);
      next();
    };
  }

  // Validate participant permissions
  validatePermissions(requiredPermissions = []) {
    return (req, res, next) => {
      try {
        if (!req.user) {
          return res.status(401).json({ error: 'Authentication required.' });
        }

        // For demo purposes, all authenticated users have all permissions
        // In production, you'd check against user roles/permissions
        const userPermissions = req.user.permissions || ['read', 'write', 'audio', 'ai_assist'];

        const hasPermission = requiredPermissions.every(permission => 
          userPermissions.includes(permission)
        );

        if (!hasPermission) {
          logger.warn(`User ${req.user.participantId} lacks required permissions: ${requiredPermissions.join(', ')}`);
          return res.status(403).json({ 
            error: 'Insufficient permissions.',
            required: requiredPermissions
          });
        }

        next();

      } catch (error) {
        logger.error('Permission validation failed:', error);
        res.status(500).json({ error: 'Failed to validate permissions.' });
      }
    };
  }

  // WebSocket authentication
  authenticateSocket(socket, next) {
    try {
      const token = socket.handshake.auth.token || 
                   socket.handshake.headers.authorization?.replace('Bearer ', '');

      if (!token) {
        // Allow guest connections
        socket.user = {
          participantId: `guest_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          isGuest: true,
          timestamp: Date.now()
        };
        return next();
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret-change-in-production');
      socket.user = decoded;
      next();

    } catch (error) {
      logger.error('Socket authentication failed:', error);
      // Still allow connection but as guest
      socket.user = {
        participantId: `guest_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        isGuest: true,
        timestamp: Date.now()
      };
      next();
    }
  }

  // Create session endpoint
  async createSession(req, res) {
    try {
      const { participantName, sessionName } = req.body;
      
      const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`;
      const participantId = `participant_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`;

      const token = this.generateSessionToken(participantId, sessionId);

      res.json({
        sessionId,
        participantId,
        token,
        participantName: participantName || 'Anonymous',
        sessionName: sessionName || 'Untitled Session',
        success: true
      });

    } catch (error) {
      logger.error('Error creating session:', error);
      res.status(500).json({ error: 'Failed to create session.' });
    }
  }

  // Join existing session
  async joinSession(req, res) {
    try {
      const { sessionId, participantName } = req.body;

      if (!sessionId) {
        return res.status(400).json({ error: 'Session ID is required.' });
      }

      const participantId = `participant_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`;
      const token = this.generateSessionToken(participantId, sessionId);

      res.json({
        sessionId,
        participantId,
        token,
        participantName: participantName || 'Anonymous',
        success: true
      });

    } catch (error) {
      logger.error('Error joining session:', error);
      res.status(500).json({ error: 'Failed to join session.' });
    }
  }

  // Refresh token
  async refreshToken(req, res) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required.' });
      }

      const newToken = this.generateSessionToken(req.user.participantId, req.user.sessionId);

      res.json({
        token: newToken,
        participantId: req.user.participantId,
        sessionId: req.user.sessionId,
        success: true
      });

    } catch (error) {
      logger.error('Error refreshing token:', error);
      res.status(500).json({ error: 'Failed to refresh token.' });
    }
  }
}

module.exports = new AuthMiddleware();