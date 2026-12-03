// Mounts every resource router under /api
const router = require('express').Router();
const { notFoundHandler } = require('../middleware/errors');

router.get('/', (req, res) => res.json({ message: 'OK' }));

router.use(require('./users'));
router.use(require('./rooms'));
router.use(require('./participants'));
router.use(require('./options'));
router.use(require('./votes'));
router.use(require('./feedback'));

router.use(notFoundHandler);

module.exports = router;
