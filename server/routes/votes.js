// A vote is identified by (participantId, optionId), so it has no id of its own.
const router = require('express').Router();
const Vote = require('../models/vote');
const { requireFields, requireBooleans, found } = require('../middleware/validate');

router.get('/participants/:participantId/votes', async (req, res) => {
  res.json(await Vote.findByParticipant(req.params.participantId));
});

router.get('/options/:optionId/votes', async (req, res) => {
  res.json(await Vote.findByOption(req.params.optionId));
});

router.post('/participants/:participantId/votes', async (req, res) => {
  requireFields(req.body, ['optionId', 'accepted']);
  requireBooleans(req.body, ['accepted']);
  const { optionId, accepted } = req.body;
  res.status(201).json(await Vote.create({ participantId: req.params.participantId, optionId, accepted }));
});

router.get('/participants/:participantId/votes/:optionId', async (req, res) => {
  res.json(found(await Vote.find(req.params.participantId, req.params.optionId), 'Vote'));
});

router.patch('/participants/:participantId/votes/:optionId', async (req, res) => {
  requireFields(req.body, ['accepted']);
  requireBooleans(req.body, ['accepted']);
  const { participantId, optionId } = req.params;
  res.json(found(await Vote.update(participantId, optionId, { accepted: req.body.accepted }), 'Vote'));
});

router.delete('/participants/:participantId/votes/:optionId', async (req, res) => {
  found(await Vote.remove(req.params.participantId, req.params.optionId), 'Vote');
  res.status(204).end();
});

module.exports = router;
