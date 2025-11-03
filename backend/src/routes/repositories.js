const express = require('express');
const router = express.Router();

// Example test route
router.get('/', (req, res) => {
  res.send('Repositories route is working');
});

// Export router
module.exports = router;
