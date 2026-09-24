const Template = require('../models/Template');

// Seed system templates (called once or on startup)
const SYSTEM_TEMPLATES = [
  {
    title: 'Cinematic Portrait',
    category: 'portrait',
    description: 'Dramatic cinematic portrait lighting',
    promptText: 'Cinematic portrait of a person, dramatic side lighting, shallow depth of field, anamorphic lens flare, film grain, highly detailed face, 85mm lens, moody atmosphere',
    subject: 'person',
    style: 'cinematic',
    lighting: 'dramatic side lighting',
    mood: 'moody',
    camera: '85mm, shallow DOF',
    tags: ['portrait', 'cinematic', 'moody'],
  },
  {
    title: 'Epic Landscape',
    category: 'landscape',
    description: 'Wide dramatic landscape',
    promptText: 'Epic wide landscape, golden hour light, dramatic clouds, vast mountains, ultra detailed, volumetric lighting, 16mm wide angle, National Geographic style',
    subject: 'landscape',
    style: 'photorealistic',
    lighting: 'golden hour',
    mood: 'epic',
    camera: 'wide angle 16mm',
    tags: ['landscape', 'epic', 'nature'],
  },
  {
    title: 'Anime Character',
    category: 'anime',
    description: 'Clean anime style character',
    promptText: 'Anime style character portrait, vibrant colors, clean line art, soft shading, detailed eyes, studio lighting, high quality anime illustration',
    subject: 'character',
    style: 'anime',
    lighting: 'studio soft',
    mood: 'vibrant',
    camera: 'portrait',
    tags: ['anime', 'character'],
  },
  {
    title: 'Product Shot',
    category: 'product',
    description: 'Clean commercial product photo',
    promptText: 'Professional product photography, clean white background, soft studio lighting, sharp focus, commercial style, high detail, 100mm macro lens',
    subject: 'product',
    style: 'photorealistic',
    lighting: 'soft studio',
    mood: 'clean',
    camera: '100mm macro',
    tags: ['product', 'commercial'],
  },
  {
    title: 'Cyberpunk City',
    category: 'cinematic',
    description: 'Neon cyberpunk night city',
    promptText: 'Cyberpunk city at night, neon lights, rain-soaked streets, reflections, dense atmosphere, futuristic architecture, cinematic composition, highly detailed',
    subject: 'cityscape',
    style: 'cyberpunk',
    lighting: 'neon',
    mood: 'atmospheric',
    camera: 'cinematic wide',
    tags: ['cyberpunk', 'city', 'neon'],
  },
  {
    title: 'Oil Painting',
    category: 'abstract',
    description: 'Classical oil painting style',
    promptText: 'Oil painting on canvas, rich brush strokes, classical composition, warm color palette, museum quality, detailed texture, dramatic lighting',
    subject: 'scene',
    style: 'oil painting',
    lighting: 'dramatic',
    mood: 'classical',
    camera: '',
    tags: ['painting', 'classical'],
  },
];

const seedTemplates = async () => {
  const count = await Template.countDocuments({ isSystem: true });
  if (count === 0) {
    await Template.insertMany(SYSTEM_TEMPLATES.map((t) => ({ ...t, isSystem: true })));
    console.log('✅ System prompt templates seeded');
  }
};

const getTemplates = async (req, res) => {
  try {
    const { category } = req.query;
    const query = {};
    if (category) query.category = category;
    const templates = await Template.find(query).sort('category title').lean();
    res.json({ success: true, count: templates.length, templates });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getTemplateById = async (req, res) => {
  try {
    const template = await Template.findById(req.params.id);
    if (!template) return res.status(404).json({ success: false, message: 'Template not found' });
    res.json({ success: true, template });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getTemplates, getTemplateById, seedTemplates };
