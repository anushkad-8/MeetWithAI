import React from 'react';
import { Mic, MicOff, Volume2, VolumeX, Phone, PhoneOff } from 'lucide-react';

const AudioControls = ({ 
  isRecording, 
  isMuted, 
  onStartRecording, 
  onStopRecording, 
  onToggleMute 
}) => {
  return (
    <div className="flex items-center justify-center space-x-4">
      {/* Record/Stop Button */}
      <button
        onClick={isRecording ? onStopRecording : onStartRecording}
        className={`p-3 rounded-full transition-colors ${
          isRecording 
            ? 'bg-red-500 hover:bg-red-600 text-white' 
            : 'bg-green-500 hover:bg-green-600 text-white'
        }`}
        title={isRecording ? 'Stop Recording' : 'Start Recording'}
      >
        {isRecording ? <PhoneOff size={20} /> : <Phone size={20} />}
      </button>

      {/* Mute Button */}
      <button
        onClick={onToggleMute}
        className={`p-3 rounded-full transition-colors ${
          isMuted 
            ? 'bg-red-500 hover:bg-red-600 text-white' 
            : 'bg-gray-500 hover:bg-gray-600 text-white'
        }`}
        title={isMuted ? 'Unmute' : 'Mute'}
        disabled={!isRecording}
      >
        {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
      </button>
    </div>
  );
};

export default AudioControls;