import React from 'react';
import { motion } from 'framer-motion';

const VoiceVisualizer = ({ audioLevel, isActive }) => {
  const bars = Array.from({ length: 5 }, (_, i) => i);

  return (
    <div className="flex items-center justify-center space-x-1 h-12">
      {bars.map((bar) => (
        <motion.div
          key={bar}
          className={`w-2 rounded-full ${
            isActive ? 'bg-blue-500' : 'bg-gray-300'
          }`}
          animate={{
            height: isActive 
              ? Math.max(8, audioLevel * 40 + Math.random() * 10)
              : 8
          }}
          transition={{
            duration: 0.1,
            ease: "easeOut"
          }}
        />
      ))}
    </div>
  );
};

export default VoiceVisualizer;