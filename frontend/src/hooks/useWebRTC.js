import { useState, useRef, useCallback } from 'react';
import SimplePeer from 'simple-peer';

const useWebRTC = (socket) => {
  const [isConnected, setIsConnected] = useState(false);
  const [peers, setPeers] = useState({});
  const peersRef = useRef({});

  const createPeer = useCallback((initiator, socketId) => {
    const peer = new SimplePeer({
      initiator,
      trickle: false,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' }
        ]
      }
    });

    peer.on('signal', (signal) => {
      if (socket) {
        socket.emit('webrtc-signal', {
          to: socketId,
          signal
        });
      }
    });

    peer.on('connect', () => {
      console.log('WebRTC connection established');
      setIsConnected(true);
    });

    peer.on('data', (data) => {
      console.log('Received data:', data.toString());
    });

    peer.on('stream', (stream) => {
      // Handle incoming audio stream
      const audio = new Audio();
      audio.srcObject = stream;
      audio.play();
    });

    peer.on('error', (error) => {
      console.error('WebRTC error:', error);
    });

    peer.on('close', () => {
      setIsConnected(false);
    });

    return peer;
  }, [socket]);

  const startCall = useCallback(async (targetSocketId) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: true, 
        video: false 
      });

      const peer = createPeer(true, targetSocketId);
      peer.addStream(stream);
      
      peersRef.current[targetSocketId] = peer;
      setPeers(prev => ({ ...prev, [targetSocketId]: peer }));

    } catch (error) {
      console.error('Failed to start call:', error);
    }
  }, [createPeer]);

  const acceptCall = useCallback(async (signal, fromSocketId) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: true, 
        video: false 
      });

      const peer = createPeer(false, fromSocketId);
      peer.addStream(stream);
      peer.signal(signal);
      
      peersRef.current[fromSocketId] = peer;
      setPeers(prev => ({ ...prev, [fromSocketId]: peer }));

    } catch (error) {
      console.error('Failed to accept call:', error);
    }
  }, [createPeer]);

  const endCall = useCallback(() => {
    Object.values(peersRef.current).forEach(peer => {
      peer.destroy();
    });
    peersRef.current = {};
    setPeers({});
    setIsConnected(false);
  }, []);

  // Socket event handlers
  if (socket) {
    socket.on('webrtc-signal', ({ from, signal }) => {
      if (peersRef.current[from]) {
        peersRef.current[from].signal(signal);
      } else {
        acceptCall(signal, from);
      }
    });
  }

  return {
    isConnected,
    peers,
    startCall,
    endCall
  };
};

export default useWebRTC;