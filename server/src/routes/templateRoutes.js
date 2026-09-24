const express = require('express');
const router = express.Router();
const { getTemplates, getTemplateById } = require('../controllers/templateController');

// Templates are public (no auth required for reading)
router.get('/', getTemplates);
router.get('/:id', getTemplateById);

module.exports = router;
