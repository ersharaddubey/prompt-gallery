const Prompt = require('../models/Prompt');
const GeneratedImage = require('../models/GeneratedImage');
const { autoTag } = require('../utils/autoTag');
const { uploadImage } = require('../utils/cloudinary');

const createPrompt = async (req, res) => {
  try {
    const {
      promptText, subject, style, lighting, mood, camera,
      additionalDetails, thumbnailUrl, sourceUrl, tags,
      imageHash, qualityScore, styleRefPromptId, isPublic,
      negativePrompt, colors, materials, consistencyNotes, platformPrompts,
      consistencyScore, mustPreserve, objects, weightSuggestions, aspectRatio,
      extractionMode, refined,
      faceDescription, faceMicroDetails, glassesDetails, identityAnchors, panelBreakdown, colorGrade, failureModes,
      // Permanent store only when quality >= minQualityToStore (default 95), unless forceSave
      forceSave = false,
      minQualityToStore = 95,
    } = req.body;

    if (!promptText || !promptText.trim()) {
      return res.status(400).json({ success: false, message: 'Prompt text is required' });
    }

    const score = qualityScore == null ? null : Number(qualityScore);
    const minStore = Math.min(100, Math.max(0, Number(minQualityToStore) || 95));
    if (!forceSave && score != null && score < minStore) {
      return res.status(422).json({
        success: false,
        message: `Quality ${score}% is below the ${minStore}% store gate. Re-run analysis or pass forceSave: true to override.`,
        qualityScore: score,
        minQualityToStore: minStore,
        qualityGatePassed: false,
      });
    }

    // CHECK FOR EXISTING GOLDEN PROMPT (Same Image)
    if (imageHash) {
      const existing = await Prompt.findOne({ imageHash });
      if (existing) {
        if (existing.qualityScore && score != null && existing.qualityScore >= score) {
          return res.status(200).json({ 
            success: true, 
            message: 'A higher quality version of this image already exists. Kept the best one.', 
            prompt: existing 
          });
        }
        await Prompt.deleteOne({ _id: existing._id });
      }
    }

    const autoTags = autoTag({ promptText, subject, style, lighting, mood, camera });
    const finalTags = [...new Set([...(tags || []), ...autoTags])];

    let permanentThumbnailUrl = thumbnailUrl || '';
    if (permanentThumbnailUrl) {
      try {
        const promoted = await uploadImage(permanentThumbnailUrl, {
          folder: 'prompt-gallery/thumbnails',
          transformation: [
            { width: 1024, height: 1024, crop: 'limit' },
            { quality: 'auto', fetch_format: 'auto' },
          ],
        });
        permanentThumbnailUrl = promoted.url;
      } catch (thumbnailError) {
        console.warn('Permanent thumbnail promotion failed:', thumbnailError.message);
      }
    }

    const prompt = await Prompt.create({
      userId: req.user.id,
      promptText: promptText.trim(),
      subject: subject || '',
      style: style || '',
      lighting: lighting || '',
      mood: mood || '',
      camera: camera || '',
      additionalDetails: additionalDetails || '',
      negativePrompt: negativePrompt || '',
      colors: colors || [],
      materials: materials || [],
      mustPreserve: mustPreserve || [],
      objects: objects || [],
      weightSuggestions: weightSuggestions || [],
      aspectRatio: aspectRatio || '',
      consistencyNotes: consistencyNotes || '',
      faceDescription: faceDescription || '',
      faceMicroDetails: faceMicroDetails || {},
      glassesDetails: glassesDetails || {},
      identityAnchors: identityAnchors || [],
      panelBreakdown: panelBreakdown || [],
      colorGrade: colorGrade || '',
      failureModes: failureModes || [],
      extractionMode: extractionMode === 'style-only' ? 'style-only' : 'full',
      refined: !!refined,
      platformPrompts: platformPrompts || {},
      thumbnailUrl: permanentThumbnailUrl,
      sourceUrl: sourceUrl || '',
      tags: finalTags,
      imageHash: imageHash || null,
      qualityScore: score,
      consistencyScore: consistencyScore ?? null,
      styleRefPromptId: styleRefPromptId || null,
      isPublic: !!isPublic,
      versions: [],
    });

    res.status(201).json({ success: true, message: 'Prompt saved successfully', prompt });
  } catch (error) {
    console.error('Create prompt error:', error);
    res.status(500).json({ success: false, message: error.message || 'Internal Server Error' });
  }
};

const getPrompts = async (req, res) => {
  try {
    const { search = '', page = 1, limit = 20, sort = '-createdAt', tag = '' } = req.query;
    const query = { userId: req.user.id };

    if (search.trim()) query.$text = { $search: search.trim() };
    if (tag.trim()) query.tags = tag.trim().toLowerCase();

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [prompts, total] = await Promise.all([
      Prompt.find(query).sort(sort).skip(skip).limit(parseInt(limit)).lean(),
      Prompt.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      count: prompts.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      prompts,
    });
  } catch (error) {
    console.error('Get prompts error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch prompts' });
  }
};

const getPromptById = async (req, res) => {
  try {
    const prompt = await Prompt.findOne({ _id: req.params.id, userId: req.user.id });
    if (!prompt) {
      return res.status(404).json({ success: false, message: 'Prompt not found' });
    }
    const images = await GeneratedImage.find({ promptId: prompt._id }).sort('-createdAt');
    res.status(200).json({ success: true, prompt, images });
  } catch (error) {
    console.error('Get prompt error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch prompt' });
  }
};

const updatePrompt = async (req, res) => {
  try {
    let prompt = await Prompt.findOne({ _id: req.params.id, userId: req.user.id });
    if (!prompt) {
      return res.status(404).json({ success: false, message: 'Prompt not found' });
    }

    prompt._originalPromptText = prompt.promptText;

    const allowed = [
      'promptText', 'subject', 'style', 'lighting', 'mood', 'camera',
      'additionalDetails', 'thumbnailUrl', 'sourceUrl', 'tags', 'qualityScore', 'isPublic',
      'negativePrompt', 'colors', 'materials', 'mustPreserve', 'objects',
      'weightSuggestions', 'aspectRatio', 'consistencyNotes', 'platformPrompts',
      'extractionMode', 'refined',
      'faceDescription', 'faceMicroDetails', 'glassesDetails', 'identityAnchors', 'panelBreakdown', 'colorGrade', 'failureModes',
    ];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) prompt[field] = req.body[field];
    });

    if (req.body.promptText || req.body.subject || req.body.style) {
      const autoTags = autoTag({
        promptText: prompt.promptText,
        subject: prompt.subject,
        style: prompt.style,
        lighting: prompt.lighting,
        mood: prompt.mood,
        camera: prompt.camera,
      });
      prompt.tags = [...new Set([...(prompt.tags || []), ...autoTags])];
    }

    await prompt.save();
    res.status(200).json({ success: true, message: 'Prompt updated successfully', prompt });
  } catch (error) {
    console.error('Update prompt error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update prompt' });
  }
};

const deletePrompt = async (req, res) => {
  try {
    const prompt = await Prompt.findOne({ _id: req.params.id, userId: req.user.id });
    if (!prompt) {
      return res.status(404).json({ success: false, message: 'Prompt not found' });
    }
    await GeneratedImage.deleteMany({ promptId: prompt._id });
    await prompt.deleteOne();
    res.status(200).json({ success: true, message: 'Prompt and related images deleted successfully' });
  } catch (error) {
    console.error('Delete prompt error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to delete prompt' });
  }
};

const getVersions = async (req, res) => {
  try {
    const prompt = await Prompt.findOne({ _id: req.params.id, userId: req.user.id })
      .select('versions promptText createdAt updatedAt');
    if (!prompt) {
      return res.status(404).json({ success: false, message: 'Prompt not found' });
    }
    res.json({
      success: true,
      current: prompt.promptText,
      versions: prompt.versions || [],
      updatedAt: prompt.updatedAt,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  createPrompt,
  getPrompts,
  getPromptById,
  updatePrompt,
  deletePrompt,
  getVersions,
};
