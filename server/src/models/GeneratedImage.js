const mongoose = require('mongoose');

const generatedImageSchema = new mongoose.Schema(
  {
    promptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prompt',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    imageUrl: {
      type: String,
      required: [true, 'Image URL is required'],
    },
    resolution: {
      type: String,
      enum: ['HD', 'Full HD', '2K', '4K'],
      default: 'Full HD',
    },
    width: { type: Number },
    height: { type: Number },
    // Generation metadata
    modelUsed: {
      type: String,
      default: 'unknown',
    },
    creditsUsed: {
      type: Number,
      default: 1,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('GeneratedImage', generatedImageSchema);
