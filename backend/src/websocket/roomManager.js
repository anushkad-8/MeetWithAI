const { logSocketEvent, logError, sessionLogger } = require('../utils/logger');
const { generateRoomId } = require('../utils/helpers');

class RoomManager {
  constructor() {
    this.rooms = new Map(); // roomId -> room data
    this.userRooms = new Map(); // userId -> roomId
    this.socketRooms = new Map(); // socketId -> roomId
    this.roomTimeouts = new Map(); // roomId -> timeout handle
    
    // Room cleanup interval (every 5 minutes)
    setInterval(() => {
      this.cleanupInactiveRooms();
    }, 5 * 60 * 1000);
  }

  /**
   * Create a new room
   */
  createRoom(sessionId, creatorId, options = {}) {
    const roomId = options.roomId || generateRoomId();
    
    const room = {
      id: roomId,
      sessionId,
      creatorId,
      participants: new Map(), // socketId -> user data
      maxParticipants: options.maxParticipants || 4,
      isPrivate: options.isPrivate || false,
      createdAt: new Date(),
      lastActivity: new Date(),
      settings: {
        audioEnabled: true,
        codeShareEnabled: true,
        aiAssistanceEnabled: true,
        ...options.settings
      },
      state: {
        currentFile: null,
        sharedCursor: null,
        audioConnections: new Map(), // socketId -> peer connection data
        transcripts: [],
        aiInterventions: []
      }
    };

    this.rooms.set(roomId, room);
    
    logSocketEvent('room_created', null, {
      roomId,
      sessionId,
      creatorId,
      maxParticipants: room.maxParticipants
    });

    return room;
  }

  /**
   * Join a room
   */
  joinRoom(roomId, socketId, userData) {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      throw new Error(`Room ${roomId} not found`);
    }

    if (room.participants.size >= room.maxParticipants) {
      throw new Error(`Room ${roomId} is full`);
    }

    // Check if user is already in another room
    const existingRoomId = this.userRooms.get(userData.userId);
    if (existingRoomId && existingRoomId !== roomId) {
      this.leaveRoom(existingRoomId, socketId);
    }

    // Add participant to room
    const participant = {
      socketId,
      userId: userData.userId,
      name: userData.name,
      avatar: userData.avatar,
      role: userData.role || 'participant',
      joinedAt: new Date(),
      isAudioEnabled: true,
      isMuted: false,
      permissions: {
        canEditCode: true,
        canShareScreen: true,
        canManageRoom: userData.userId === room.creatorId
      }
    };

    room.participants.set(socketId, participant);
    room.lastActivity = new Date();

    // Update mappings
    this.userRooms.set(userData.userId, roomId);
    this.socketRooms.set(socketId, roomId);

    // Clear any existing timeout for this room
    if (this.roomTimeouts.has(roomId)) {
      clearTimeout(this.roomTimeouts.get(roomId));
      this.roomTimeouts.delete(roomId);
    }

    logSocketEvent('room_joined', socketId, {
      roomId,
      userId: userData.userId,
      participantCount: room.participants.size
    });

    return {
      room: this.getRoomData(room),
      participant
    };
  }

  /**
   * Leave a room
   */
  leaveRoom(roomId, socketId) {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      return false;
    }

    const participant = room.participants.get(socketId);
    if (!participant) {
      return false;
    }

    // Remove participant
    room.participants.delete(socketId);
    room.lastActivity = new Date();

    // Clean up audio connections
    room.state.audioConnections.delete(socketId);

    // Update mappings
    this.userRooms.delete(participant.userId);
    this.socketRooms.delete(socketId);

    logSocketEvent('room_left', socketId, {
      roomId,
      userId: participant.userId,
      participantCount: room.participants.size
    });

    // If room is empty, schedule for cleanup
    if (room.participants.size === 0) {
      this.scheduleRoomCleanup(roomId);
    }
    // If creator left and there are other participants, transfer ownership
    else if (participant.userId === room.creatorId) {
      this.transferRoomOwnership(room);
    }

    return true;
  }

  /**
   * Get room by ID
   */
  getRoom(roomId) {
    return this.rooms.get(roomId);
  }

  /**
   * Get room data for client (without sensitive info)
   */
  getRoomData(room) {
    return {
      id: room.id,
      sessionId: room.sessionId,
      participantCount: room.participants.size,
      maxParticipants: room.maxParticipants,
      isPrivate: room.isPrivate,
      createdAt: room.createdAt,
      settings: room.settings,
      participants: Array.from(room.participants.values()).map(p => ({
        userId: p.userId,
        name: p.name,
        avatar: p.avatar,
        role: p.role,
        joinedAt: p.joinedAt,
        isAudioEnabled: p.isAudioEnabled,
        isMuted: p.isMuted,
        permissions: p.permissions
      })),
      state: {
        currentFile: room.state.currentFile,
        transcriptCount: room.state.transcripts.length,
        interventionCount: room.state.aiInterventions.length
      }
    };
  }

  /**
   * Get room by socket ID
   */
  getRoomBySocket(socketId) {
    const roomId = this.socketRooms.get(socketId);
    return roomId ? this.rooms.get(roomId) : null;
  }

  /**
   * Get participant by socket ID
   */
  getParticipant(socketId) {
    const room = this.getRoomBySocket(socketId);
    return room ? room.participants.get(socketId) : null;
  }

  /**
   * Update room settings
   */
  updateRoomSettings(roomId, socketId, settings) {
    const room = this.rooms.get(roomId);
    const participant = room?.participants.get(socketId);

    if (!room || !participant) {
      throw new Error('Room or participant not found');
    }

    if (!participant.permissions.canManageRoom) {
      throw new Error('Insufficient permissions to update room settings');
    }

    room.settings = { ...room.settings, ...settings };
    room.lastActivity = new Date();

    logSocketEvent('room_settings_updated', socketId, {
      roomId,
      settings
    });

    return room.settings;
  }

  /**
   * Update participant settings
   */
  updateParticipant(socketId, updates) {
    const room = this.getRoomBySocket(socketId);
    const participant = room?.participants.get(socketId);

    if (!room || !participant) {
      return false;
    }

    // Update allowed fields
    const allowedUpdates = ['isAudioEnabled', 'isMuted', 'name', 'avatar'];
    allowedUpdates.forEach(field => {
      if (updates.hasOwnProperty(field)) {
        participant[field] = updates[field];
      }
    });

    room.lastActivity = new Date();

    logSocketEvent('participant_updated', socketId, {
      roomId: room.id,
      userId: participant.userId,
      updates
    });

    return true;
  }

  /**
   * Set current file being viewed
   */
  setCurrentFile(roomId, socketId, filePath) {
    const room = this.rooms.get(roomId);
    const participant = room?.participants.get(socketId);

    if (!room || !participant) {
      return false;
    }

    room.state.currentFile = filePath;
    room.lastActivity = new Date();

    logSocketEvent('current_file_changed', socketId, {
      roomId,
      filePath
    });

    return true;
  }

  /**
   * Add transcript entry
   */
  addTranscript(roomId, transcript) {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      return false;
    }

    const transcriptEntry = {
      id: Date.now().toString(),
      timestamp: new Date(),
      ...transcript
    };

    room.state.transcripts.push(transcriptEntry);
    room.lastActivity = new Date();

    // Keep only last 100 transcript entries
    if (room.state.transcripts.length > 100) {
      room.state.transcripts = room.state.transcripts.slice(-100);
    }

    return transcriptEntry;
  }

  /**
   * Add AI intervention
   */
  addAIIntervention(roomId, intervention) {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      return false;
    }

    const interventionEntry = {
      id: Date.now().toString(),
      timestamp: new Date(),
      ...intervention
    };

    room.state.aiInterventions.push(interventionEntry);
    room.lastActivity = new Date();

    // Keep only last 50 intervention entries
    if (room.state.aiInterventions.length > 50) {
      room.state.aiInterventions = room.state.aiInterventions.slice(-50);
    }

    return interventionEntry;
  }

  /**
   * Set up audio connection between participants
   */
  setupAudioConnection(roomId, socketId, peerSocketId, connectionData) {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      return false;
    }

    const connectionKey = `${socketId}-${peerSocketId}`;
    room.state.audioConnections.set(connectionKey, {
      initiator: socketId,
      receiver: peerSocketId,
      connectionData,
      establishedAt: new Date()
    });

    room.lastActivity = new Date();

    logSocketEvent('audio_connection_setup', socketId, {
      roomId,
      peerSocketId,
      connectionKey
    });

    return true;
  }

  /**
   * Get all rooms (for admin/monitoring)
   */
  getAllRooms() {
    return Array.from(this.rooms.values()).map(room => this.getRoomData(room));
  }

  /**
   * Get room statistics
   */
  getRoomStats(roomId) {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      return null;
    }

    const now = new Date();
    const sessionDuration = now - room.createdAt;

    return {
      roomId,
      sessionId: room.sessionId,
      participantCount: room.participants.size,
      sessionDuration: Math.floor(sessionDuration / 1000), // in seconds
      transcriptCount: room.state.transcripts.length,
      interventionCount: room.state.aiInterventions.length,
      audioConnections: room.state.audioConnections.size,
      lastActivity: room.lastActivity,
      isActive: (now - room.lastActivity) < 5 * 60 * 1000 // active if used in last 5 minutes
    };
  }

  /**
   * Transfer room ownership to another participant
   */
  transferRoomOwnership(room) {
    if (room.participants.size === 0) {
      return false;
    }

    // Find the participant who joined earliest
    let newOwner = null;
    let earliestJoinTime = new Date();

    for (const participant of room.participants.values()) {
      if (participant.joinedAt < earliestJoinTime) {
        earliestJoinTime = participant.joinedAt;
        newOwner = participant;
      }
    }

    if (newOwner) {
      room.creatorId = newOwner.userId;
      newOwner.permissions.canManageRoom = true;
      newOwner.role = 'creator';

      logSocketEvent('room_ownership_transferred', newOwner.socketId, {
        roomId: room.id,
        newOwnerId: newOwner.userId
      });

      return true;
    }

    return false;
  }

  /**
   * Schedule room cleanup
   */
  scheduleRoomCleanup(roomId, delayMs = 5 * 60 * 1000) { // 5 minutes default
    if (this.roomTimeouts.has(roomId)) {
      clearTimeout(this.roomTimeouts.get(roomId));
    }

    const timeout = setTimeout(() => {
      this.cleanupRoom(roomId);
    }, delayMs);

    this.roomTimeouts.set(roomId, timeout);
  }

  /**
   * Clean up a specific room
   */
  cleanupRoom(roomId) {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      return false;
    }

    // Clean up all participants
    for (const participant of room.participants.values()) {
      this.userRooms.delete(participant.userId);
      this.socketRooms.delete(participant.socketId);
    }

    // Clean up timeouts
    if (this.roomTimeouts.has(roomId)) {
      clearTimeout(this.roomTimeouts.get(roomId));
      this.roomTimeouts.delete(roomId);
    }

    // Remove the room
    this.rooms.delete(roomId);

    sessionLogger.info('Room cleaned up', {
      roomId,
      sessionId: room.sessionId,
      duration: Date.now() - room.createdAt.getTime()
    });

    return true;
  }

  /**
   * Clean up inactive rooms
   */
  cleanupInactiveRooms() {
    const now = new Date();
    const inactiveThreshold = 30 * 60 * 1000; // 30 minutes
    const roomsToCleanup = [];

    for (const [roomId, room] of this.rooms.entries()) {
      const timeSinceLastActivity = now - room.lastActivity;
      
      if (timeSinceLastActivity > inactiveThreshold || room.participants.size === 0) {
        roomsToCleanup.push(roomId);
      }
    }

    roomsToCleanup.forEach(roomId => {
      this.cleanupRoom(roomId);
    });

    if (roomsToCleanup.length > 0) {
      sessionLogger.info('Inactive rooms cleaned up', {
        count: roomsToCleanup.length,
        roomIds: roomsToCleanup
      });
    }
  }

  /**
   * Get room count
   */
  getRoomCount() {
    return this.rooms.size;
  }

  /**
   * Get total participant count across all rooms
   */
  getTotalParticipantCount() {
    let total = 0;
    for (const room of this.rooms.values()) {
      total += room.participants.size;
    }
    return total;
  }
}

// Create singleton instance
const roomManager = new RoomManager();

module.exports = roomManager;