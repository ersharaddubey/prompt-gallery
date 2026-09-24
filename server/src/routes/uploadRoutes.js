const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { uploadImage, uploadTemporary, deleteImage } = require('../utils/cloudinary');

router.use(protect);

// Upload permanent thumbnail (base64 or URL)
router.post('/thumbnail', async (req, res) => {
  try {
    const { image, isTemporary = false, ttlMinutes = 30 } = req.body;

    if (!image) {
      return res.status(400).json({
        success: false,
        message: 'image (base64 or URL) is required',
      });
    }

    let result;
    if (isTemporary) {
      result = await uploadTemporary(image, ttlMinutes);
    } else {
      result = await uploadImage(image, {
        folder: 'prompt-gallery/thumbnails',
      });
    }

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Upload failed',
    });
  }
});

// Delete by publicId
router.delete('/:publicId(*)', async (req, res) => {
  try {
    const publicId = req.params.publicId;
    const result = await deleteImage(publicId);
    res.json({ success: true, result });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
