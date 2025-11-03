const aiService = require('../services/aiService');
const ChatLog = require('../models/ChatLog');
const logger = require('../utils/logger');

const socketHandlers = (io) => {
  io.on('connection', (socket) => {
    logger.info(`User connected: ${socket.id}`);

    socket.on('join-session', async (data) => {
      const { sessionId, userId, username } = data;
      
      socket.join(sessionId);
      socket.sessionId = sessionId;
      socket.userId = userId;
      socket.username = username;

      // Notify others in the session
      socket.to(sessionId).emit('participant-joined', {
        userId,
        username,
        socketId: socket.id
      });

      // Send current participants list
      const room = io.sockets.adapter.rooms.get(sessionId);
      const participants = [];
      
      if (room) {
        for (const socketId of room) {
          const participantSocket = io.sockets.sockets.get(socketId);
          if (participantSocket) {
            participants.push({
              userId: participantSocket.userId,
              username: participantSocket.username,
              socketId: socketId
            });
          }
        }
      }

      socket.emit('session-participants', participants);
    });

    socket.on('audio-data', (data) => {
      // Forward audio data to other participants
      socket.to(socket.sessionId).emit('audio-data', {
        userId: socket.userId,
        username: socket.username,
        audioData: data.audioData
      });
    });

    socket.on('transcript-update', async (data) => {
      try {
        const { sessionId, transcript, speaker, codeContext } = data;

        // Save to chat log
        const chatLog = new ChatLog({
          sessionId,
          speaker,
          content: transcript,
          timestamp: new Date(),
          type: 'transcript'
        });
        await chatLog.save();

        // Analyze with AI for contextual help
        const analysis = await aiService.analyzeConversation(transcript, codeContext);
        
        // Broadcast transcript and AI insights
        io.to(sessionId).emit('transcript-update', {
          speaker,
          content: transcript,
          timestamp: new Date(),
          aiAnalysis: analysis
        });

        // Send contextual help if references found
        if (analysis.references && analysis.references.length > 0) {
          for (const reference of analysis.references) {
            const help = await aiService.generateContextualHelp(reference.name, codeContext);
            
            io.to(sessionId).emit('contextual-help', {
              reference: reference.name,
              type: reference.type,
              help,
              timestamp: new Date()
            });
          }
        }

      } catch (error) {
        logger.error('Transcript processing error:', error);
      }
    });

    socket.on('code-file-opened', (data) => {
      socket.to(socket.sessionId).emit('code-file-opened', {
        userId: socket.userId,
        username: socket.username,
        filePath: data.filePath,
        content: data.content
      });
    });

    socket.on('cursor-position', (data) => {
      socket.to(socket.sessionId).emit('cursor-position', {
        userId: socket.userId,
        username: socket.username,
        position: data.position,
        filePath: data.filePath
      });
    });

    socket.on('webrtc-signal', (data) => {
      socket.to(data.to).emit('webrtc-signal', {
        from: socket.id,
        signal: data.signal
      });
    });

    socket.on('disconnect', () => {
      if (socket.sessionId) {
        socket.to(socket.sessionId).emit('participant-left', {
          userId: socket.userId,
          username: socket.username,
          socketId: socket.id
        });
      }
      logger.info(`User disconnected: ${socket.id}`);
    });
  });
};

module.exports = socketHandlers;