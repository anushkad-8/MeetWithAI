import React from 'react';
import { motion } from 'framer-motion';

const LoadingSpinner = ({ size = 'md', message = 'Loading...', className = '' }) => {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16'
  };

  const spinnerVariants = {
    animate: {
      rotate: 360,
      transition: {
        duration: 1,
        repeat: Infinity,
        ease: 'linear'
      }
    }
  };

  const dotVariants = {
    animate: {
      scale: [1, 1.2, 1],
      opacity: [0.7, 1, 0.7],
      transition: {
        duration: 1.5,
        repeat: Infinity,
        ease: 'easeInOut'
      }
    }
  };

  return (
    <div className={`flex flex-col items-center justify-center ${className}`}>
      <motion.div
        className={`${sizeClasses[size]} border-2 border-gray-200 border-t-blue-600 rounded-full`}
        variants={spinnerVariants}
        animate="animate"
      />
      {message && (
        <motion.p
          className="mt-3 text-sm text-gray-600"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          {message}
          <motion.span
            className="inline-block ml-1"
            variants={dotVariants}
            animate="animate"
          >
            ...
          </motion.span>
        </motion.p>
      )}
    </div>
  );
};

const FullPageLoader = ({ message = 'Loading session...' }) => {
  return (
    <div className="fixed inset-0 bg-white bg-opacity-90 flex items-center justify-center z-50">
      <div className="text-center">
        <LoadingSpinner size="lg" message={message} />
      </div>
    </div>
  );
};

const InlineLoader = ({ message = 'Processing...' }) => {
  return (
    <div className="flex items-center justify-center p-8">
      <LoadingSpinner size="md" message={message} />
    </div>
  );
};

// Skeleton loader for file tree
const SkeletonLoader = ({ lines = 5, className = '' }) => {
  return (
    <div className={`animate-pulse ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="mb-3">
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 bg-gray-200 rounded"></div>
            <div className={`h-4 bg-gray-200 rounded ${
              i % 3 === 0 ? 'w-24' : i % 3 === 1 ? 'w-32' : 'w-20'
            }`}></div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default LoadingSpinner;
export { FullPageLoader, InlineLoader, SkeletonLoader };