const mongoose = require('mongoose');

const versionSchema = new mongoose.Schema(
  {
    promptText: String,
    subject: String,
    style: String,
    lighting: String,
    mood: String,
    camera: String,
    additionalDetails: String,
    negativePrompt: String,
    faceDescription: String,
    editedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const panelSchema = new mongoose.Schema(
  {
    panelIndex: Number,
    position: String,
    crop: String,
    cropRatio: String,
    poseExpression: String,
    gaze: String,
    mouthState: String,
    clothing: String,
    background: String,
    lightingNote: String,
    notes: String,
  },
  { _id: false }
);

const faceMicroSchema = new mongoose.Schema(
  {
    faceShape: String,
    eyeShape: String,
    eyeColor: String,
    eyelid: String,
    eyeSpacing: String,
    underEye: String,
    browStyle: String,
    nose: String,
    lips: String,
    jawline: String,
    facialHair: String,
    skinTone: String,
    skinMarks: String,
    asymmetry: String,
    expression: String,
    gaze: String,
    hair: String,
  },
  { _id: false }
);

const glassesSchema = new mongoose.Schema(
  {
    present: { type: Boolean, default: false },
    frameShape: String,
    frameMaterial: String,
    frameColor: String,
    thickness: String,
    lens: String,
    fitNotes: String,
  },
  { _id: false }
);

const promptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    promptText: {
      type: String,
      required: [true, 'Prompt text is required'],
      trim: true,
    },
    subject: { type: String, default: '' },
    style: { type: String, default: '' },
    lighting: { type: String, default: '' },
    mood: { type: String, default: '' },
    camera: { type: String, default: '' },
    additionalDetails: { type: String, default: '' },

    // Extreme identity / face fidelity fields
    faceDescription: { type: String, default: '' },
    faceMicroDetails: { type: faceMicroSchema, default: () => ({}) },
    glassesDetails: { type: glassesSchema, default: () => ({}) },
    identityAnchors: [{ type: String }],
    panelBreakdown: [panelSchema],
    colorGrade: { type: String, default: '' },
    failureModes: [{ type: String }],

    // Tier-1 / Tier-2 accuracy fields
    negativePrompt: { type: String, default: '' },
    colors: [{ type: String }],
    materials: [{ type: String }],
    mustPreserve: [{ type: String }],
    objects: [{ type: String }],
    weightSuggestions: [{ type: String }],
    aspectRatio: { type: String, default: '' },
    consistencyNotes: { type: String, default: '' },
    extractionMode: { type: String, enum: ['full', 'style-only'], default: 'full' },
    refined: { type: Boolean, default: false },
    platformPrompts: {
      raw: { type: String, default: '' },
      midjourney: { type: String, default: '' },
      flux: { type: String, default: '' },
      sdxl: { type: String, default: '' },
    },

    thumbnailUrl: { type: String, default: '' },
    sourceUrl: { type: String, default: '' },
    imageHash: { type: String, default: null, index: true },
    qualityScore: { type: Number, default: null, min: 0, max: 100 },
    // Optional: score after a generation is compared back
    consistencyScore: { type: Number, default: null, min: 0, max: 100 },

    tags: [{ type: String }],
    versions: [versionSchema],
    styleRefPromptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prompt',
      default: null,
    },
    isPublic: { type: Boolean, default: false },
  },
  { timestamps: true }
);

promptSchema.index({ promptText: 'text', subject: 'text', style: 'text', tags: 'text', faceDescription: 'text' });

promptSchema.pre('save', function (next) {
  if (this.isModified('promptText') && !this.isNew && this._originalPromptText) {
    if (this._originalPromptText !== this.promptText) {
      this.versions = this.versions || [];
      this.versions.unshift({
        promptText: this._originalPromptText,
        subject: this.subject,
        style: this.style,
        lighting: this.lighting,
        mood: this.mood,
        camera: this.camera,
        additionalDetails: this.additionalDetails,
        negativePrompt: this.negativePrompt,
        faceDescription: this.faceDescription,
        editedAt: new Date(),
      });
      if (this.versions.length > 10) this.versions = this.versions.slice(0, 10);
    }
  }
  next();
});

module.exports = mongoose.model('Prompt', promptSchema);
