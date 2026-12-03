const router = require('express').Router();
const Feedback = require('../models/feedback');
const { requireFields, requireBooleans, found } = require('../middleware/validate');

router.get('/participants/:participantId/feedback', async (req, res) => {
  res.json(await Feedback.findByParticipant(req.params.participantId));
});

// All feedback in a room (for the host's anonymous summary)
router.get('/rooms/:roomId/feedback', async (req, res) => {
  res.json(await Feedback.findByRoom(req.params.roomId));
});

router.post('/participants/:participantId/feedback', async (req, res) => {
  requireFields(req.body, ['optionContext', 'accepted']);
  requireBooleans(req.body, ['accepted']);
  const { optionContext, accepted, reason, round } = req.body;
  res.status(201).json(await Feedback.create({ participantId: req.params.participantId, optionContext, accepted, reason, round }));
});

router.get('/feedback/:id', async (req, res) => {
  res.json(found(await Feedback.findById(req.params.id), 'Feedback'));
});

router.patch('/feedback/:id', async (req, res) => {
  requireBooleans(req.body, ['accepted']);
  res.json(found(await Feedback.update(req.params.id, req.body ?? {}), 'Feedback'));
});

router.delete('/feedback/:id', async (req, res) => {
  found(await Feedback.remove(req.params.id), 'Feedback');
  res.status(204).end();
});

module.exports = router;
