const express = require('express');
const router = express.Router();

// Example test route
router.get('/', (req, res) => {
  res.send('AI route is working');
});

// Export router
module.exports = router;
