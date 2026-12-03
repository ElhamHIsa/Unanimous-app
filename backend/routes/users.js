const router = require('express').Router();
const User = require('../models/user');
const { requireBooleans, found } = require('../middleware/validate');

router.get('/users', async (req, res) => {
  res.json(await User.findAll());
});

router.post('/users', async (req, res) => {
  const { id, isAnonymous } = req.body ?? {};
  requireBooleans(req.body, ['isAnonymous']);
  res.status(201).json(await User.create({ id, isAnonymous }));
});

router.get('/users/:id', async (req, res) => {
  res.json(found(await User.findById(req.params.id), 'User'));
});

router.patch('/users/:id', async (req, res) => {
  requireBooleans(req.body, ['isAnonymous']);
  res.json(found(await User.update(req.params.id, req.body ?? {}), 'User'));
});

router.delete('/users/:id', async (req, res) => {
  found(await User.remove(req.params.id), 'User');
  res.status(204).end();
});

module.exports = router;
