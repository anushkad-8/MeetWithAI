import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import AudioChat from '../AudioChat/AudioChat';
import CodeViewer from '../CodeViewer/CodeViewer';
import AIContextualHelp from '../AIAssistant/AIContextualHelp';
import ChatTranscript from '../AIAssistant/ChatTranscript';
import ParticipantsList from './ParticipantsList';
import useSocket from '../../hooks/useSocket';
import useWebRTC from '../../hooks/useWebRTC';

const SessionRoom = () => {
  const { id: sessionId } = useParams();
  const [participants, setParticipants] = useState([]);
  const [currentFile, setCurrentFile] = useState(null);
  const [transcript, setTranscript] = useState([]);
  const [aiInsights, setAiInsights] = useState([]);
  const [codeContext, setCodeContext] = useState({});

  const socket = useSocket();
  const { startCall, endCall, isConnected } = useWebRTC(socket);

  useEffect(() => {
    if (socket) {
      // Join session
      socket.emit('join-session', {
        sessionId,
        userId: 'user123', // Replace with actual user ID
        username: 'Developer' // Replace with actual username
      });

      // Socket event handlers
      socket.on('session-participants', setParticipants);
      socket.on('participant-joined', (participant) => {
        setParticipants(prev => [...prev, participant]);
      });
      socket.on('participant-left', (participant) => {
        setParticipants(prev => prev.filter(p => p.socketId !== participant.socketId));
      });
      socket.on('transcript-update', (data) => {
        setTranscript(prev => [...prev, data]);
        if (data.aiAnalysis) {
          setAiInsights(prev => [...prev, data.aiAnalysis]);
        }
      });
      socket.on('contextual-help', (data) => {
        setAiInsights(prev => [...prev, {
          type: 'contextual-help',
          ...data
        }]);
      });
      socket.on('code-file-opened', (data) => {
        setCurrentFile(data);
      });

      return () => {
        socket.off('session-participants');
        socket.off('participant-joined');
        socket.off('participant-left');
        socket.off('transcript-update');
        socket.off('contextual-help');
        socket.off('code-file-opened');
      };
    }
  }, [socket, sessionId]);

  const handleFileSelect = (file) => {
    setCurrentFile(file);
    if (socket) {
      socket.emit('code-file-opened', {
        filePath: file.path,
        content: file.content
      });
    }
  };

  const updateCodeContext = (context) => {
    setCodeContext(context);
  };

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-4">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-semibold text-gray-900">
            Pair Programming Session
          </h2>
          <div className="flex items-center space-x-4">
            <ParticipantsList participants={participants} />
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
              <span className="text-sm text-gray-600">
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex">
        {/* Left Panel - Code Viewer */}
        <div className="flex-1 border-r border-gray-200">
          <CodeViewer
            currentFile={currentFile}
            onFileSelect={handleFileSelect}
            onCodeContextUpdate={updateCodeContext}
            socket={socket}
          />
        </div>

        {/* Right Panel - AI Assistant & Audio */}
        <div className="w-96 flex flex-col">
          {/* Audio Chat */}
          <div className="border-b border-gray-200 p-4">
            <AudioChat
              socket={socket}
              sessionId={sessionId}
              codeContext={codeContext}
            />
          </div>

          {/* Chat Transcript */}
          <div className="flex-1 overflow-hidden">
            <ChatTranscript transcript={transcript} />
          </div>

          {/* AI Contextual Help */}
          <div className="border-t border-gray-200 max-h-64 overflow-y-auto">
            <AIContextualHelp insights={aiInsights} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default SessionRoom;