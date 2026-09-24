const express = require('express');
const router = express.Router();
const {
  createImage,
  getImages,
  deleteImage,
} = require('../controllers/imageController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.route('/').post(createImage).get(getImages);

router.route('/:id').delete(deleteImage);

module.exports = router;
