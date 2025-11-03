import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { toast } from 'react-hot-toast';

const useSocket = (sessionId, userId) => {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [messages, setMessages] = useState([]);
  const [connectionError, setConnectionError] = useState(null);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  
  const reconnectTimeoutRef = useRef(null);
  const maxReconnectAttempts = 5;

  // Initialize socket connection
  useEffect(() => {
    if (!sessionId || !userId) return;

    const newSocket = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:3001', {
      query: { sessionId, userId },
      transports: ['websocket', 'polling'],
      timeout: 20000,
      reconnection: true,
      reconnectionAttempts: maxReconnectAttempts,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000
    });

    setSocket(newSocket);

    // Connection events
    newSocket.on('connect', () => {
      console.log('Socket connected:', newSocket.id);
      setIsConnected(true);
      setConnectionError(null);
      setReconnectAttempts(0);
      toast.success('Connected to session');
    });

    newSocket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      setIsConnected(false);
      
      if (reason === 'io server disconnect') {
        toast.error('Disconnected by server');
      } else {
        toast.error('Connection lost');
      }
    });

    newSocket.on('connect_error', (error) => {
      console.error('Connection error:', error);
      setConnectionError(error.message);
      setReconnectAttempts(prev => prev + 1);
      
      if (reconnectAttempts >= maxReconnectAttempts) {
        toast.error('Failed to connect after multiple attempts');
      }
    });

    // Session events
    newSocket.on('session:joined', (data) => {
      console.log('Session joined:', data);
      setParticipants(data.participants || []);
      toast.success(`Joined session: ${data.sessionName || sessionId}`);
    });

    newSocket.on('session:participant-joined', (participant) => {
      console.log('Participant joined:', participant);
      setParticipants(prev => [...prev, participant]);
      toast.success(`${participant.name} joined the session`);
    });

    newSocket.on('session:participant-left', (participantId) => {
      console.log('Participant left:', participantId);
      setParticipants(prev => prev.filter(p => p.id !== participantId));
      const participant = participants.find(p => p.id === participantId);
      if (participant) {
        toast.success(`${participant.name} left the session`);
      }
    });

    newSocket.on('session:participant-updated', (updatedParticipant) => {
      setParticipants(prev => 
        prev.map(p => p.id === updatedParticipant.id ? updatedParticipant : p)
      );
    });

    // Chat events
    newSocket.on('chat:message', (message) => {
      console.log('Chat message received:', message);
      setMessages(prev => [...prev, message]);
    });

    newSocket.on('chat:typing', (data) => {
      // Handle typing indicators
      console.log('User typing:', data);
    });

    // Code collaboration events
    newSocket.on('code:change', (data) => {
      console.log('Code change:', data);
      // Handle code changes
    });

    newSocket.on('code:cursor', (data) => {
      console.log('Cursor position:', data);
      // Handle cursor position updates
    });

    newSocket.on('code:selection', (data) => {
      console.log('Selection change:', data);
      // Handle text selection changes
    });

    // Audio/Video events
    newSocket.on('media:offer', (data) => {
      console.log('Media offer:', data);
      // Handle WebRTC offer
    });

    newSocket.on('media:answer', (data) => {
      console.log('Media answer:', data);
      // Handle WebRTC answer
    });

    newSocket.on('media:ice-candidate', (data) => {
      console.log('ICE candidate:', data);
      // Handle ICE candidate
    });

    // File system events
    newSocket.on('fs:file-changed', (data) => {
      console.log('File changed:', data);
      // Handle file system changes
    });

    newSocket.on('fs:file-created', (data) => {
      console.log('File created:', data);
      // Handle file creation
    });

    newSocket.on('fs:file-deleted', (data) => {
      console.log('File deleted:', data);
      // Handle file deletion
    });

    // Error handling
    newSocket.on('error', (error) => {
      console.error('Socket error:', error);
      setConnectionError(error.message);
      toast.error(`Socket error: ${error.message}`);
    });

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      newSocket.close();
    };
  }, [sessionId, userId, reconnectAttempts]);

  // Send chat message
  const sendMessage = useCallback((message) => {
    if (!socket || !isConnected) {
      toast.error('Not connected to session');
      return false;
    }

    const messageData = {
      id: Date.now(),
      content: message,
      sender: userId,
      timestamp: new Date().toISOString(),
      type: 'text'
    };

    socket.emit('chat:send-message', messageData);
    return true;
  }, [socket, isConnected, userId]);

  // Send typing indicator
  const sendTyping = useCallback((isTyping) => {
    if (!socket || !isConnected) return;

    socket.emit('chat:typing', {
      userId,
      isTyping,
      timestamp: new Date().toISOString()
    });
  }, [socket, isConnected, userId]);

  // Send code changes
  const sendCodeChange = useCallback((fileId, changes) => {
    if (!socket || !isConnected) return false;

    socket.emit('code:change', {
      fileId,
      changes,
      userId,
      timestamp: new Date().toISOString()
    });
    return true;
  }, [socket, isConnected, userId]);

  // Send cursor position
  const sendCursorPosition = useCallback((fileId, position) => {
    if (!socket || !isConnected) return;

    socket.emit('code:cursor', {
      fileId,
      position,
      userId,
      timestamp: new Date().toISOString()
    });
  }, [socket, isConnected, userId]);

  // Send text selection
  const sendSelection = useCallback((fileId, selection) => {
    if (!socket || !isConnected) return;

    socket.emit('code:selection', {
      fileId,
      selection,
      userId,
      timestamp: new Date().toISOString()
    });
  }, [socket, isConnected, userId]);

  // Update participant status
  const updateParticipantStatus = useCallback((updates) => {
    if (!socket || !isConnected) return false;

    socket.emit('session:update-participant', {
      userId,
      updates,
      timestamp: new Date().toISOString()
    });
    return true;
  }, [socket, isConnected, userId]);

  // Join session
  const joinSession = useCallback((sessionData) => {
    if (!socket) return false;

    socket.emit('session:join', {
      sessionId,
      userId,
      ...sessionData,
      timestamp: new Date().toISOString()
    });
    return true;
  }, [socket, sessionId, userId]);

  // Leave session
  const leaveSession = useCallback(() => {
    if (!socket) return false;

    socket.emit('session:leave', {
      sessionId,
      userId,
      timestamp: new Date().toISOString()
    });
    return true;
  }, [socket, sessionId, userId]);

  // WebRTC signaling
  const sendOffer = useCallback((targetUserId, offer) => {
    if (!socket || !isConnected) return false;

    socket.emit('media:offer', {
      targetUserId,
      offer,
      senderId: userId
    });
    return true;
  }, [socket, isConnected, userId]);

  const sendAnswer = useCallback((targetUserId, answer) => {
    if (!socket || !isConnected) return false;

    socket.emit('media:answer', {
      targetUserId,
      answer,
      senderId: userId
    });
    return true;
  }, [socket, isConnected, userId]);

  const sendIceCandidate = useCallback((targetUserId, candidate) => {
    if (!socket || !isConnected) return false;

    socket.emit('media:ice-candidate', {
      targetUserId,
      candidate,
      senderId: userId
    });
    return true;
  }, [socket, isConnected, userId]);

  // Manual reconnect
  const reconnect = useCallback(() => {
    if (socket) {
      socket.connect();
    }
  }, [socket]);

  return {
    socket,
    isConnected,
    participants,
    messages,
    connectionError,
    reconnectAttempts,
    
    // Actions
    sendMessage,
    sendTyping,
    sendCodeChange,
    sendCursorPosition,
    sendSelection,
    updateParticipantStatus,
    joinSession,
    leaveSession,
    sendOffer,
    sendAnswer,
    sendIceCandidate,
    reconnect
  };
};

export default useSocket;