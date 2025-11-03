// backend/src/middleware/errorHandler.js

/**
 * Express error handling middleware.
 * Catches errors and sends JSON response with error details.
 *
 * @param {Error} err - The error object
 * @param {Request} req - Express request object
 * @param {Response} res - Express response object
 * @param {Function} next - Express next middleware function
 */
function errorHandler(err, req, res, next) {
  console.error('Error stack:', err.stack);

  const statusCode = err.status || 500;

  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    // Optional: you can add more error info for debugging, but be careful in production
    // stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
}

module.exports = errorHandler;
