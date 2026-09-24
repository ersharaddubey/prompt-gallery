const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  generatePrompt,
  generateImageFromPrompt,
  enhancePrompt,
  tweakPrompt,
  batchGeneratePrompts,
  styleReference,
} = require('../controllers/generateController');

router.use(protect);

router.post('/prompt', generatePrompt);
router.post('/image', generateImageFromPrompt);
router.post('/enhance', enhancePrompt);
router.post('/tweak', tweakPrompt);
router.post('/batch', batchGeneratePrompts);
router.post('/style-reference', styleReference);

module.exports = router;
