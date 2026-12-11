const router = require('express').Router();
const mongoose = require('mongoose');

router.get('/', (_req, res) => {
  const up = mongoose.connection.readyState === 1;
  res.status(up ? 200 : 503).json({
    status: up ? 'ok' : 'degraded',
    db: up ? 'up' : 'down',
  });
});

module.exports = router;
