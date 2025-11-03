import { io } from 'socket.io-client';

class WebSocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    this.listeners = new Map();
    this.sessionId = null;
    this.userId = null;
    this.heartbeatInterval = null;
  }

  // Initialize connection
  connect(serverUrl = process.env.REACT_APP_WEBSOCKET_URL || 'ws://localhost:3001') {
    if (this.socket?.connected) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      try {
        this.socket = io(serverUrl, {
          transports: ['websocket', 'polling'],
          upgrade: true,
          rememberUpgrade: true,
          timeout: 20000,
          forceNew: true,
          reconnection: true,
          reconnectionAttempts: this.maxReconnectAttempts,
          reconnectionDelay: this.reconnectDelay,
          reconnectionDelayMax: 5000,
          maxHttpBufferSize: 1e8, // 100MB for large code files
        });

        this.setupEventHandlers();
        
        this.socket.on('connect', () => {
          console.log('WebSocket connected:', this.socket.id);
          this.isConnected = true;
          this.reconnectAttempts = 0;
          this.startHeartbeat();
          resolve();
        });

        this.socket.on('connect_error', (error) => {
          console.error('WebSocket connection error:', error);
          this.isConnected = false;
          reject(error);
        });

      } catch (error) {
        console.error('Failed to initialize WebSocket:', error);
        reject(error);
      }
    });
  }

  // Set up core event handlers
  setupEventHandlers() {
    if (!this.socket) return;

    // Connection events
    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
      this.isConnected = false;
      this.stopHeartbeat();
      this.handleDisconnection(reason);
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log('WebSocket reconnected after', attemptNumber, 'attempts');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.startHeartbeat();
    });

    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log('WebSocket reconnection attempt:', attemptNumber);
      this.reconnectAttempts = attemptNumber;
    });

    this.socket.on('reconnect_failed', () => {
      console.error('WebSocket reconnection failed');
      this.isConnected = false;
    });

    // Session events
    this.socket.on('session:joined', (data) => {
      console.log('Joined session:', data);
      this.sessionId = data.sessionId;
      this.emit('session:joined', data);
    });

    this.socket.on('session:left', (data) => {
      console.log('Left session:', data);
      if (data.userId === this.userId) {
        this.sessionId = null;
      }
      this.emit('session:left', data);
    });

    this.socket.on('session:participant-joined', (data) => {
      console.log('Participant joined:', data);
      this.emit('session:participant-joined', data);
    });

    this.socket.on('session:participant-left', (data) => {
      console.log('Participant left:', data);
      this.emit('session:participant-left', data);
    });

    // Audio/WebRTC events
    this.socket.on('webrtc:offer', (data) => {
      this.emit('webrtc:offer', data);
    });

    this.socket.on('webrtc:answer', (data) => {
      this.emit('webrtc:answer', data);
    });

    this.socket.on('webrtc:ice-candidate', (data) => {
      this.emit('webrtc:ice-candidate', data);
    });

    // AI and transcript events
    this.socket.on('transcript:update', (data) => {
      this.emit('transcript:update', data);
    });

    this.socket.on('ai:context-help', (data) => {
      this.emit('ai:context-help', data);
    });

    this.socket.on('ai:code-reference', (data) => {
      this.emit('ai:code-reference', data);
    });

    this.socket.on('ai:insights', (data) => {
      this.emit('ai:insights', data);
    });

    // Code sharing events
    this.socket.on('code:file-shared', (data) => {
      this.emit('code:file-shared', data);
    });

    this.socket.on('code:file-updated', (data) => {
      this.emit('code:file-updated', data);
    });

    this.socket.on('code:cursor-position', (data) => {
      this.emit('code:cursor-position', data);
    });

    // Error handling
    this.socket.on('error', (error) => {
      console.error('WebSocket error:', error);
      this.emit('error', error);
    });

    // Heartbeat
    this.socket.on('pong', () => {
      // Server responded to ping
    });
  }

  // Start heartbeat to keep connection alive
  startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      if (this.socket?.connected) {
        this.socket.emit('ping');
      }
    }, 30000); // 30 seconds
  }

  // Stop heartbeat
  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  // Handle disconnection
  handleDisconnection(reason) {
    if (reason === 'io server disconnect') {
      // Server disconnected us, try to reconnect
      this.socket?.connect();
    }
    this.emit('disconnected', { reason });
  }

  // Session Management
  joinSession(sessionId, userInfo) {
    if (!this.isConnected || !this.socket) {
      throw new Error('WebSocket not connected');
    }

    this.userId = userInfo.id;
    this.socket.emit('session:join', {
      sessionId,
      userInfo
    });
  }

  leaveSession() {
    if (!this.isConnected || !this.socket || !this.sessionId) return;

    this.socket.emit('session:leave', {
      sessionId: this.sessionId,
      userId: this.userId
    });
  }

  // WebRTC Signaling
  sendWebRTCOffer(targetUserId, offer) {
    if (!this.isConnected || !this.socket) return;

    this.socket.emit('webrtc:offer', {
      targetUserId,
      offer,
      sessionId: this.sessionId
    });
  }

  sendWebRTCAnswer(targetUserId, answer) {
    if (!this.isConnected || !this.socket) return;

    this.socket.emit('webrtc:answer', {
      targetUserId,
      answer,
      sessionId: this.sessionId
    });
  }

  sendICECandidate(targetUserId, candidate) {
    if (!this.isConnected || !this.socket) return;

    this.socket.emit('webrtc:ice-candidate', {
      targetUserId,
      candidate,
      sessionId: this.sessionId
    });
  }

  // Transcript and AI
  sendTranscript(transcript) {
    if (!this.isConnected || !this.socket) return;

    this.socket.emit('transcript:send', {
      sessionId: this.sessionId,
      userId: this.userId,
      transcript,
      timestamp: Date.now()
    });
  }

  requestAIHelp(context) {
    if (!this.isConnected || !this.socket) return;

    this.socket.emit('ai:request-help', {
      sessionId: this.sessionId,
      userId: this.userId,
      context,
      timestamp: Date.now()
    });
  }

  sendCodeReference(reference) {
    if (!this.isConnected || !this.socket) return;

    this.socket.emit('ai:code-reference', {
      sessionId: this.sessionId,
      userId: this.userId,
      reference,
      timestamp: Date.now()
    });
  }

  // Code Sharing
  shareFile(fileContent, fileName, filePath) {
    if (!this.isConnected || !this.socket) return;

    this.socket.emit('code:share-file', {
      sessionId: this.sessionId,
      userId: this.userId,
      fileContent,
      fileName,
      filePath,
      timestamp: Date.now()
    });
  }

  updateFile(fileContent, fileName, filePath, changes) {
    if (!this.isConnected || !this.socket) return;

    this.socket.emit('code:update-file', {
      sessionId: this.sessionId,
      userId: this.userId,
      fileContent,
      fileName,
      filePath,
      changes,
      timestamp: Date.now()
    });
  }

  sendCursorPosition(fileName, position, selection) {
    if (!this.isConnected || !this.socket) return;

    this.socket.emit('code:cursor-position', {
      sessionId: this.sessionId,
      userId: this.userId,
      fileName,
      position,
      selection,
      timestamp: Date.now()
    });
  }

  // Event listener management
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
    }
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('Error in event listener:', error);
        }
      });
    }
  }

  // Utility methods
  getConnectionState() {
    return {
      isConnected: this.isConnected,
      socketId: this.socket?.id,
      sessionId: this.sessionId,
      userId: this.userId,
      reconnectAttempts: this.reconnectAttempts
    };
  }

  // Send custom event
  send(event, data) {
    if (!this.isConnected || !this.socket) {
      console.warn('Cannot send event, WebSocket not connected:', event);
      return;
    }

    this.socket.emit(event, {
      ...data,
      sessionId: this.sessionId,
      userId: this.userId,
      timestamp: Date.now()
    });
  }

  // Disconnect and cleanup
  disconnect() {
    this.stopHeartbeat();
    
    if (this.sessionId) {
      this.leaveSession();
    }

    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }

    this.isConnected = false;
    this.sessionId = null;
    this.userId = null;
    this.listeners.clear();
  }

  // Reconnect manually
  reconnect() {
    if (this.socket) {
      this.socket.connect();
    }
  }

  // Check if connected to specific session
  isInSession(sessionId) {
    return this.isConnected && this.sessionId === sessionId;
  }

  // Get room participants
  getParticipants() {
    return new Promise((resolve, reject) => {
      if (!this.isConnected || !this.socket) {
        reject(new Error('WebSocket not connected'));
        return;
      }

      this.socket.emit('session:get-participants', {
        sessionId: this.sessionId
      });

      const timeout = setTimeout(() => {
        reject(new Error('Timeout getting participants'));
      }, 5000);

      this.socket.once('session:participants', (data) => {
        clearTimeout(timeout);
        resolve(data.participants);
      });
    });
  }
}

// Export singleton instance
export default new WebSocketService();