const router = require('express').Router();
const RoomOption = require('../models/roomOption');
const { requireFields, requireBooleans, found } = require('../middleware/validate');

router.get('/rooms/:roomId/options', async (req, res) => {
  res.json(await RoomOption.findByRoom(req.params.roomId));
});

router.post('/rooms/:roomId/options', async (req, res) => {
  requireFields(req.body, ['title']);
  requireBooleans(req.body, ['published']);
  const { title, details, published, position } = req.body;
  res.status(201).json(await RoomOption.create({ roomId: req.params.roomId, title, details, published, position }));
});

// Clears all of a room's options and their votes (Unanimous retry)
router.delete('/rooms/:roomId/options', async (req, res) => {
  res.json({ deleted: await RoomOption.removeByRoom(req.params.roomId) });
});

router.get('/options/:id', async (req, res) => {
  res.json(found(await RoomOption.findById(req.params.id), 'Option'));
});

router.patch('/options/:id', async (req, res) => {
  requireBooleans(req.body, ['published']);
  res.json(found(await RoomOption.update(req.params.id, req.body ?? {}), 'Option'));
});

router.delete('/options/:id', async (req, res) => {
  found(await RoomOption.remove(req.params.id), 'Option');
  res.status(204).end();
});

module.exports = router;
