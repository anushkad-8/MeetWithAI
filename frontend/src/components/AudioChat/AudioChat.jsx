import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import useSpeechRecognition from '../../hooks/useSpeechRecognition';
import AudioControls from './AudioControls';
import VoiceVisualizer from './VoiceVisualizer';

const AudioChat = ({ socket, sessionId, codeContext }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);

  const {
    transcript,
    isListening,
    startListening,
    stopListening,
    resetTranscript
  } = useSpeechRecognition();

  useEffect(() => {
    if (transcript && socket) {
      socket.emit('transcript-update', {
        sessionId,
        transcript,
        speaker: 'current-user', // Replace with actual user ID
        codeContext
      });
    }
  }, [transcript, socket, sessionId, codeContext]);

  const initializeAudio = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100
        } 
      });

      // Setup audio context for visualization
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      source.connect(analyserRef.current);

      // Setup media recorder for audio transmission
      mediaRecorderRef.current = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0 && socket) {
          // Convert to base64 and emit
          const reader = new FileReader();
          reader.onload = () => {
            socket.emit('audio-data', {
              audioData: reader.result,
              timestamp: Date.now()
            });
          };
          reader.readAsDataURL(event.data);
        }
      };

      return stream;
    } catch (error) {
      console.error('Error accessing microphone:', error);
      throw error;
    }
  };

  const startRecording = async () => {
    try {
      await initializeAudio();
      setIsRecording(true);
      startListening();
      
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.start(1000); // Send data every second
      }

      // Start audio level monitoring
      monitorAudioLevel();
    } catch (error) {
      console.error('Failed to start recording:', error);
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    stopListening();
    
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }
  };

  const monitorAudioLevel = () => {
    if (!analyserRef.current) return;

    const bufferLength = analyserRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const updateLevel = () => {
      if (!isRecording) return;

      analyserRef.current.getByteFrequencyData(dataArray);
      const average = dataArray.reduce((a, b) => a + b) / bufferLength;
      setAudioLevel(average / 255);

      requestAnimationFrame(updateLevel);
    };

    updateLevel();
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-gray-900">Audio Chat</h3>
      
      {/* Voice Visualizer */}
      <VoiceVisualizer 
        audioLevel={audioLevel} 
        isActive={isRecording && !isMuted} 
      />

      {/* Audio Controls */}
      <AudioControls
        isRecording={isRecording}
        isMuted={isMuted}
        onStartRecording={startRecording}
        onStopRecording={stopRecording}
        onToggleMute={toggleMute}
      />

      {/* Live Transcript */}
      <div className="bg-gray-50 rounded-lg p-3 min-h-[100px]">
        <p className="text-sm text-gray-600 mb-2">Live Transcript:</p>
        <p className="text-sm text-gray-900">
          {transcript || "Start speaking to see live transcription..."}
        </p>
      </div>

      {/* Connection Status */}
      <div className="flex items-center space-x-2 text-sm">
        <div className={`w-2 h-2 rounded-full ${isListening ? 'bg-green-500' : 'bg-gray-400'}`} />
        <span className="text-gray-600">
          {isListening ? 'Listening...' : 'Not listening'}
        </span>
      </div>
    </div>
  );
};

export default AudioChat;