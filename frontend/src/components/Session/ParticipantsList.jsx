import React from 'react';
import { User, Mic, MicOff, Video, VideoOff, Crown, Bot } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const ParticipantsList = ({ 
  participants = [], 
  currentUserId, 
  onToggleAudio, 
  onToggleVideo,
  aiAssistantActive = false 
}) => {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        type: 'spring',
        stiffness: 100
      }
    },
    exit: {
      y: -20,
      opacity: 0,
      transition: { duration: 0.2 }
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'bg-green-500';
      case 'away': return 'bg-yellow-500';
      case 'busy': return 'bg-red-500';
      default: return 'bg-gray-400';
    }
  };

  const ParticipantItem = ({ participant, isCurrentUser }) => (
    <motion.div
      variants={itemVariants}
      className={`flex items-center justify-between p-3 rounded-lg transition-colors ${
        isCurrentUser ? 'bg-blue-50 border border-blue-200' : 'hover:bg-gray-50'
      }`}
    >
      <div className="flex items-center space-x-3">
        <div className="relative">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
            <User className="w-5 h-5 text-white" />
          </div>
          <div className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white ${getStatusColor(participant.status)}`} />
          {participant.isHost && (
            <Crown className="absolute -top-1 -right-1 w-4 h-4 text-yellow-500" />
          )}
        </div>
        
        <div>
          <p className="font-medium text-gray-900">
            {participant.name}
            {isCurrentUser && <span className="text-xs text-blue-600 ml-1">(You)</span>}
          </p>
          <p className="text-sm text-gray-500 capitalize">{participant.status}</p>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        {isCurrentUser ? (
          <>
            <button
              onClick={() => onToggleAudio(!participant.audioEnabled)}
              className={`p-2 rounded-full transition-colors ${
                participant.audioEnabled
                  ? 'bg-green-100 text-green-600 hover:bg-green-200'
                  : 'bg-red-100 text-red-600 hover:bg-red-200'
              }`}
            >
              {participant.audioEnabled ? <Mic size={16} /> : <MicOff size={16} />}
            </button>
            <button
              onClick={() => onToggleVideo(!participant.videoEnabled)}
              className={`p-2 rounded-full transition-colors ${
                participant.videoEnabled
                  ? 'bg-green-100 text-green-600 hover:bg-green-200'
                  : 'bg-red-100 text-red-600 hover:bg-red-200'
              }`}
            >
              {participant.videoEnabled ? <Video size={16} /> : <VideoOff size={16} />}
            </button>
          </>
        ) : (
          <div className="flex items-center space-x-1">
            <div className={`p-1 rounded ${
              participant.audioEnabled ? 'text-green-600' : 'text-gray-400'
            }`}>
              {participant.audioEnabled ? <Mic size={14} /> : <MicOff size={14} />}
            </div>
            <div className={`p-1 rounded ${
              participant.videoEnabled ? 'text-green-600' : 'text-gray-400'
            }`}>
              {participant.videoEnabled ? <Video size={14} /> : <VideoOff size={14} />}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );

  const AIAssistant = () => (
    <motion.div
      variants={itemVariants}
      className={`flex items-center justify-between p-3 rounded-lg border-2 transition-colors ${
        aiAssistantActive 
          ? 'bg-purple-50 border-purple-200' 
          : 'bg-gray-50 border-gray-200'
      }`}
    >
      <div className="flex items-center space-x-3">
        <div className="relative">
          <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white ${
            aiAssistantActive ? 'bg-green-500' : 'bg-gray-400'
          }`} />
        </div>
        
        <div>
          <p className="font-medium text-gray-900">AI Assistant</p>
          <p className="text-sm text-gray-500">
            {aiAssistantActive ? 'Active' : 'Standby'}
          </p>
        </div>
      </div>

      {aiAssistantActive && (
        <div className="flex items-center">
          <div className="flex space-x-1">
            <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse" />
            <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
            <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
          </div>
        </div>
      )}
    </motion.div>
  );

  return (
    <div className="h-full bg-white border-l border-gray-200 flex flex-col">
      <div className="p-4 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-800">
          Participants ({participants.length + (aiAssistantActive ? 1 : 0)})
        </h3>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-3"
        >
          <AnimatePresence mode="popLayout">
            <AIAssistant />
            
            {participants.map((participant) => (
              <ParticipantItem
                key={participant.id}
                participant={participant}
                isCurrentUser={participant.id === currentUserId}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      </div>

      <div className="p-4 border-t border-gray-200 bg-gray-50">
        <div className="text-center text-sm text-gray-600">
          <p>Session started at {new Date().toLocaleTimeString()}</p>
        </div>
      </div>
    </div>
  );
};

export default ParticipantsList;