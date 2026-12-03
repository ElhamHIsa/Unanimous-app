const router = require('express').Router();
const Participant = require('../models/participant');
const { requireFields, found } = require('../middleware/validate');

// GET /rooms/:roomId/participants?userId=... narrows to that user's participant ([] or [one])
router.get('/rooms/:roomId/participants', async (req, res) => {
  const { userId } = req.query;
  if (userId) {
    const p = await Participant.findByRoomAndUser(req.params.roomId, userId);
    return res.json(p ? [p] : []);
  }
  res.json(await Participant.findByRoom(req.params.roomId));
});

router.post('/rooms/:roomId/participants', async (req, res) => {
  requireFields(req.body, ['userId', 'displayName']);
  const { userId, displayName, role } = req.body;
  res.status(201).json(await Participant.create({ roomId: req.params.roomId, userId, displayName, role }));
});

// A user's participations, newest first (recent rooms)
router.get('/users/:userId/participants', async (req, res) => {
  res.json(await Participant.findByUser(req.params.userId));
});

router.get('/participants/:id', async (req, res) => {
  res.json(found(await Participant.findById(req.params.id), 'Participant'));
});

router.patch('/participants/:id', async (req, res) => {
  res.json(found(await Participant.update(req.params.id, req.body ?? {}), 'Participant'));
});

router.delete('/participants/:id', async (req, res) => {
  found(await Participant.remove(req.params.id), 'Participant');
  res.status(204).end();
});

module.exports = router;
