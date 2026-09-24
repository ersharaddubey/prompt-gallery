const express = require('express');
const router = express.Router();
const {
  createPrompt,
  getPrompts,
  getPromptById,
  updatePrompt,
  deletePrompt,
  getVersions,
} = require('../controllers/promptController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.route('/').post(createPrompt).get(getPrompts);
router.get('/:id/versions', getVersions);
router.route('/:id').get(getPromptById).put(updatePrompt).delete(deletePrompt);

module.exports = router;
