const router = require('express').Router();
const Room = require('../models/room');
const { requireFields, found } = require('../middleware/validate');

// GET /rooms?joinCode=ABC123 returns [room] or []
router.get('/rooms', async (req, res) => {
  const { joinCode } = req.query;
  if (joinCode) {
    const room = await Room.findByJoinCode(joinCode);
    return res.json(room ? [room] : []);
  }
  res.json(await Room.findAll());
});

router.post('/rooms', async (req, res) => {
  requireFields(req.body, ['joinCode', 'decisionMode']);
  const { joinCode, decisionMode, phase } = req.body;
  res.status(201).json(await Room.create({ joinCode, decisionMode, phase }));
});

router.get('/rooms/:id', async (req, res) => {
  res.json(found(await Room.findById(req.params.id), 'Room'));
});

router.patch('/rooms/:id', async (req, res) => {
  res.json(found(await Room.update(req.params.id, req.body ?? {}), 'Room'));
});

router.delete('/rooms/:id', async (req, res) => {
  found(await Room.remove(req.params.id), 'Room');
  res.status(204).end();
});

module.exports = router;
