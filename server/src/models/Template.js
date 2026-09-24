const mongoose = require('mongoose');

const templateSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    category: {
      type: String,
      enum: ['portrait', 'landscape', 'product', 'anime', 'cinematic', 'abstract', 'other'],
      default: 'other',
    },
    promptText: { type: String, required: true },
    subject: { type: String, default: '' },
    style: { type: String, default: '' },
    lighting: { type: String, default: '' },
    mood: { type: String, default: '' },
    camera: { type: String, default: '' },
    tags: [{ type: String }],
    isSystem: { type: Boolean, default: true }, // system templates vs user-created
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Template', templateSchema);
