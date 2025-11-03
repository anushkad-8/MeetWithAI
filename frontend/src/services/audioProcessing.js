// Audio processing utilities for speech recognition and real-time communication
class AudioProcessor {
  constructor() {
    this.audioContext = null;
    this.mediaStream = null;
    this.audioRecorder = null;
    this.analyser = null;
    this.dataArray = null;
    this.isRecording = false;
    this.recordedChunks = [];
    this.speechRecognition = null;
    this.isListening = false;
    this.onTranscriptCallback = null;
    this.noiseGate = -50; // dB threshold for noise gate
    this.lastSpeechTime = 0;
    this.silenceTimeout = 2000; // 2 seconds of silence before stopping
  }

  // Initialize audio context and get user media
  async initialize() {
    try {
      // Initialize Web Audio API
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      
      // Get user media with optimized constraints for speech
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 44100,
          channelCount: 1
        },
        video: false
      });

      // Create audio nodes for processing
      const source = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.8;
      
      source.connect(this.analyser);
      
      this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);

      // Initialize speech recognition
      this.initializeSpeechRecognition();

      return true;
    } catch (error) {
      console.error('Failed to initialize audio:', error);
      throw new Error('Microphone access required for audio chat');
    }
  }

  // Initialize Web Speech API
  initializeSpeechRecognition() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      console.warn('Speech recognition not supported');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.speechRecognition = new SpeechRecognition();
    
    this.speechRecognition.continuous = true;
    this.speechRecognition.interimResults = true;
    this.speechRecognition.lang = 'en-US';
    this.speechRecognition.maxAlternatives = 1;

    this.speechRecognition.onresult = (event) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript + ' ';
        } else {
          interimTranscript += transcript;
        }
      }

      if (this.onTranscriptCallback) {
        this.onTranscriptCallback({
          final: finalTranscript.trim(),
          interim: interimTranscript.trim(),
          timestamp: Date.now()
        });
      }
    };

    this.speechRecognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'not-allowed') {
        throw new Error('Microphone permission denied');
      }
    };

    this.speechRecognition.onend = () => {
      if (this.isListening) {
        // Restart if we're supposed to be listening
        setTimeout(() => {
          try {
            this.speechRecognition.start();
          } catch (e) {
            console.log('Speech recognition restart failed:', e);
          }
        }, 100);
      }
    };
  }

  // Start speech recognition
  startListening(onTranscript) {
    if (!this.speechRecognition) {
      throw new Error('Speech recognition not available');
    }

    this.onTranscriptCallback = onTranscript;
    this.isListening = true;
    
    try {
      this.speechRecognition.start();
    } catch (error) {
      if (error.name !== 'InvalidStateError') {
        throw error;
      }
    }
  }

  // Stop speech recognition
  stopListening() {
    this.isListening = false;
    if (this.speechRecognition) {
      this.speechRecognition.stop();
    }
  }

  // Start recording audio
  startRecording() {
    if (!this.mediaStream || this.isRecording) return;

    this.recordedChunks = [];
    this.audioRecorder = new MediaRecorder(this.mediaStream, {
      mimeType: 'audio/webm;codecs=opus'
    });

    this.audioRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        this.recordedChunks.push(event.data);
      }
    };

    this.audioRecorder.start(100); // Collect data every 100ms
    this.isRecording = true;
  }

  // Stop recording and return audio blob
  stopRecording() {
    return new Promise((resolve) => {
      if (!this.audioRecorder || !this.isRecording) {
        resolve(null);
        return;
      }

      this.audioRecorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: 'audio/webm' });
        this.isRecording = false;
        resolve(blob);
      };

      this.audioRecorder.stop();
    });
  }

  // Get real-time audio levels for visualization
  getAudioLevels() {
    if (!this.analyser) return { volume: 0, frequencies: [] };

    this.analyser.getByteFrequencyData(this.dataArray);
    
    // Calculate RMS volume
    let sum = 0;
    for (let i = 0; i < this.dataArray.length; i++) {
      sum += this.dataArray[i] * this.dataArray[i];
    }
    const rms = Math.sqrt(sum / this.dataArray.length);
    const volume = Math.max(0, Math.min(100, (rms / 128) * 100));

    // Get frequency data for visualization
    const frequencies = Array.from(this.dataArray).slice(0, 64); // First 64 bins

    return { volume, frequencies };
  }

  // Apply noise gate to reduce background noise
  applyNoiseGate(audioLevel) {
    const dbLevel = 20 * Math.log10(audioLevel / 100);
    return dbLevel > this.noiseGate ? audioLevel : 0;
  }

  // Detect voice activity
  detectVoiceActivity() {
    const { volume } = this.getAudioLevels();
    const gatedVolume = this.applyNoiseGate(volume);
    
    if (gatedVolume > 5) { // Threshold for speech detection
      this.lastSpeechTime = Date.now();
      return true;
    }
    
    return (Date.now() - this.lastSpeechTime) < this.silenceTimeout;
  }

  // Process audio for WebRTC transmission
  processAudioForTransmission(audioData) {
    // Apply basic audio processing for better transmission quality
    const processed = new Float32Array(audioData.length);
    
    // Simple high-pass filter to remove low-frequency noise
    let prevSample = 0;
    const alpha = 0.95;
    
    for (let i = 0; i < audioData.length; i++) {
      processed[i] = alpha * (processed[i - 1] || 0) + alpha * (audioData[i] - prevSample);
      prevSample = audioData[i];
    }
    
    return processed;
  }

  // Create audio worklet for advanced processing
  async createAudioWorklet() {
    if (!this.audioContext) return;

    try {
      // Audio worklet for real-time processing
      const workletCode = `
        class AudioWorkletProcessor extends AudioWorkletProcessor {
          process(inputs, outputs, parameters) {
            const input = inputs[0];
            const output = outputs[0];
            
            if (input.length > 0) {
              for (let channel = 0; channel < input.length; channel++) {
                const inputChannel = input[channel];
                const outputChannel = output[channel];
                
                for (let i = 0; i < inputChannel.length; i++) {
                  // Simple processing - can be extended
                  outputChannel[i] = inputChannel[i];
                }
              }
            }
            
            return true;
          }
        }
        
        registerProcessor('audio-processor', AudioWorkletProcessor);
      `;

      const blob = new Blob([workletCode], { type: 'application/javascript' });
      const workletUrl = URL.createObjectURL(blob);
      
      await this.audioContext.audioWorklet.addModule(workletUrl);
      
      const workletNode = new AudioWorkletNode(this.audioContext, 'audio-processor');
      return workletNode;
    } catch (error) {
      console.warn('Audio worklet not supported:', error);
      return null;
    }
  }

  // Get supported audio formats
  getSupportedFormats() {
    const formats = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/wav'
    ];

    return formats.filter(format => MediaRecorder.isTypeSupported(format));
  }

  // Clean up resources
  cleanup() {
    this.stopListening();
    
    if (this.isRecording) {
      this.stopRecording();
    }
    
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
    
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
      this.audioContext = null;
    }
    
    this.analyser = null;
    this.dataArray = null;
    this.speechRecognition = null;
  }

  // Check browser capabilities
  static checkCapabilities() {
    const capabilities = {
      mediaDevices: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
      webAudio: !!(window.AudioContext || window.webkitAudioContext),
      speechRecognition: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
      mediaRecorder: !!window.MediaRecorder,
      webRTC: !!(window.RTCPeerConnection || window.webkitRTCPeerConnection)
    };

    return capabilities;
  }
}

// Export singleton instance
export default new AudioProcessor();