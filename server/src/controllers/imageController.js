const GeneratedImage = require('../models/GeneratedImage');
const Prompt = require('../models/Prompt');

// @desc    Create a generated image record
// @route   POST /api/images
// @access  Private
const createImage = async (req, res) => {
  try {
    const { promptId, imageUrl, resolution, width, height, modelUsed, creditsUsed } =
      req.body;

    if (!promptId || !imageUrl) {
      return res.status(400).json({
        success: false,
        message: 'promptId and imageUrl are required',
      });
    }

    // Verify prompt belongs to user
    const prompt = await Prompt.findOne({
      _id: promptId,
      userId: req.user.id,
    });

    if (!prompt) {
      return res.status(404).json({
        success: false,
        message: 'Prompt not found',
      });
    }

    const image = await GeneratedImage.create({
      promptId,
      userId: req.user.id,
      imageUrl,
      resolution: resolution || 'Full HD',
      width,
      height,
      modelUsed: modelUsed || 'unknown',
      creditsUsed: creditsUsed || 1,
    });

    res.status(201).json({
      success: true,
      message: 'Image record created',
      image,
    });
  } catch (error) {
    console.error('Create image error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create image record',
    });
  }
};

// @desc    Get all generated images of user
// @route   GET /api/images
// @access  Private
const getImages = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [images, total] = await Promise.all([
      GeneratedImage.find({ userId: req.user.id })
        .populate('promptId', 'promptText subject style thumbnailUrl')
        .sort('-createdAt')
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      GeneratedImage.countDocuments({ userId: req.user.id }),
    ]);

    res.status(200).json({
      success: true,
      count: images.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      images,
    });
  } catch (error) {
    console.error('Get images error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch images',
    });
  }
};

// @desc    Delete a generated image
// @route   DELETE /api/images/:id
// @access  Private
const deleteImage = async (req, res) => {
  try {
    const image = await GeneratedImage.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!image) {
      return res.status(404).json({
        success: false,
        message: 'Image not found',
      });
    }

    await image.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Image deleted successfully',
    });
  } catch (error) {
    console.error('Delete image error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete image',
    });
  }
};

module.exports = {
  createImage,
  getImages,
  deleteImage,
};
