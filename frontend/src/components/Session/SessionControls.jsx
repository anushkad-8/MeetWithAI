import React, { useState } from 'react';
import { 
  Mic, MicOff, Video, VideoOff, Phone, PhoneOff, 
  Share2, Settings, MessageSquare, Bot, Play, Pause,
  Volume2, VolumeX, Monitor, MonitorOff 
} from 'lucide-react';
import { motion } from 'framer-motion';

const SessionControls = ({
  isAudioEnabled = true,
  isVideoEnabled = true,
  isConnected = false,
  isScreenSharing = false,
  isChatOpen = false,
  isAIActive = false,
  isRecording = false,
  onToggleAudio,
  onToggleVideo,
  onToggleConnection,
  onToggleScreenShare,
  onToggleChat,
  onToggleAI,
  onToggleRecording,
  onOpenSettings
}) => {
  const [volume, setVolume] = useState(75);
  const [isMuted, setIsMuted] = useState(false);

  const handleVolumeToggle = () => {
    setIsMuted(!isMuted);
  };

  const ControlButton = ({ 
    icon: Icon, 
    isActive, 
    onClick, 
    variant = 'default',
    tooltip,
    disabled = false 
  }) => {
    const variants = {
      default: isActive 
        ? 'bg-blue-600 text-white hover:bg-blue-700' 
        : 'bg-gray-200 text-gray-700 hover:bg-gray-300',
      danger: isActive 
        ? 'bg-red-600 text-white hover:bg-red-700' 
        : 'bg-gray-200 text-gray-700 hover:bg-gray-300',
      success: isActive 
        ? 'bg-green-600 text-white hover:bg-green-700' 
        : 'bg-gray-200 text-gray-700 hover:bg-gray-300',
      warning: isActive 
        ? 'bg-yellow-600 text-white hover:bg-yellow-700' 
        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
    };

    return (
      <motion.button
        whileHover={{ scale: disabled ? 1 : 1.05 }}
        whileTap={{ scale: disabled ? 1 : 0.95 }}
        onClick={onClick}
        disabled={disabled}
        className={`p-3 rounded-full transition-all duration-200 ${variants[variant]} ${
          disabled ? 'opacity-50 cursor-not-allowed' : ''
        }`}
        title={tooltip}
      >
        <Icon size={20} />
      </motion.button>
    );
  };

  return (
    <div className="bg-white border-t border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        {/* Primary Controls */}
        <div className="flex items-center space-x-3">
          <ControlButton
            icon={isAudioEnabled ? Mic : MicOff}
            isActive={isAudioEnabled}
            onClick={onToggleAudio}
            variant={isAudioEnabled ? 'success' : 'danger'}
            tooltip={isAudioEnabled ? 'Mute microphone' : 'Unmute microphone'}
          />
          
          <ControlButton
            icon={isVideoEnabled ? Video : VideoOff}
            isActive={isVideoEnabled}
            onClick={onToggleVideo}
            variant={isVideoEnabled ? 'success' : 'danger'}
            tooltip={isVideoEnabled ? 'Turn off camera' : 'Turn on camera'}
          />
          
          <div className="w-px h-8 bg-gray-300 mx-2" />
          
          <ControlButton
            icon={isScreenSharing ? MonitorOff : Monitor}
            isActive={isScreenSharing}
            onClick={onToggleScreenShare}
            variant={isScreenSharing ? 'warning' : 'default'}
            tooltip={isScreenSharing ? 'Stop sharing' : 'Share screen'}
          />
          
          <ControlButton
            icon={Share2}
            isActive={false}
            onClick={() => {/* Handle share session */}}
            tooltip="Share session link"
          />
        </div>

        {/* Volume Control */}
        <div className="flex items-center space-x-3">
          <button
            onClick={handleVolumeToggle}
            className="p-2 rounded-full text-gray-600 hover:bg-gray-100 transition-colors"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          
          <div className="flex items-center space-x-2">
            <input
              type="range"
              min="0"
              max="100"
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(e.target.value)}
              className="w-20 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${isMuted ? 0 : volume}%, #e5e7eb ${isMuted ? 0 : volume}%, #e5e7eb 100%)`
              }}
            />
            <span className="text-xs text-gray-500 w-8 text-right">
              {isMuted ? 0 : volume}%
            </span>
          </div>
        </div>

        {/* Secondary Controls */}
        <div className="flex items-center space-x-3">
          <ControlButton
            icon={MessageSquare}
            isActive={isChatOpen}
            onClick={onToggleChat}
            tooltip="Toggle chat"
          />
          
          <ControlButton
            icon={Bot}
            isActive={isAIActive}
            onClick={onToggleAI}
            variant={isAIActive ? 'success' : 'default'}
            tooltip={isAIActive ? 'Disable AI Assistant' : 'Enable AI Assistant'}
          />
          
          <div className="w-px h-8 bg-gray-300 mx-2" />
          
          <ControlButton
            icon={isRecording ? Pause : Play}
            isActive={isRecording}
            onClick={onToggleRecording}
            variant={isRecording ? 'danger' : 'default'}
            tooltip={isRecording ? 'Stop recording' : 'Start recording'}
          />
          
          <ControlButton
            icon={Settings}
            isActive={false}
            onClick={onOpenSettings}
            tooltip="Session settings"
          />
        </div>

        {/* Connection Status & End Call */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${
              isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'
            }`} />
            <span className="text-sm text-gray-600">
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          
          <ControlButton
            icon={isConnected ? PhoneOff : Phone}
            isActive={isConnected}
            onClick={onToggleConnection}
            variant="danger"
            tooltip={isConnected ? 'End session' : 'Connect to session'}
          />
        </div>
      </div>

      {/* Recording Indicator */}
      {isRecording && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 flex items-center justify-center"
        >
          <div className="flex items-center space-x-2 bg-red-50 text-red-700 px-3 py-1 rounded-full">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            <span className="text-sm font-medium">Recording session</span>
          </div>
        </motion.div>
      )}

      {/* AI Assistant Status */}
      {isAIActive && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 flex items-center justify-center"
        >
          <div className="flex items-center space-x-2 bg-purple-50 text-purple-700 px-3 py-1 rounded-full">
            <Bot size={14} />
            <span className="text-sm font-medium">AI Assistant is listening</span>
            <div className="flex space-x-1">
              <div className="w-1 h-1 bg-purple-500 rounded-full animate-pulse" />
              <div className="w-1 h-1 bg-purple-500 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
              <div className="w-1 h-1 bg-purple-500 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default SessionControls;