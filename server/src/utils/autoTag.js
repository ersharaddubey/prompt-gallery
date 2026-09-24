/**
 * Simple auto-tagging from structured prompt fields + text
 */
function autoTag({ promptText = '', subject = '', style = '', lighting = '', mood = '', camera = '' }) {
  const tags = new Set();
  const text = `${promptText} ${subject} ${style} ${lighting} ${mood} ${camera}`.toLowerCase();

  const rules = [
    { keys: ['portrait', 'face', 'person', 'man', 'woman', 'girl', 'boy'], tag: 'portrait' },
    { keys: ['landscape', 'mountain', 'forest', 'ocean', 'sky', 'nature'], tag: 'landscape' },
    { keys: ['cyberpunk', 'neon', 'futuristic', 'sci-fi', 'scifi'], tag: 'cyberpunk' },
    { keys: ['anime', 'manga', 'studio ghibli'], tag: 'anime' },
    { keys: ['oil paint', 'painting', 'canvas', 'impressionist'], tag: 'painting' },
    { keys: ['photo', 'photorealistic', 'realistic', 'dslr'], tag: 'photorealistic' },
    { keys: ['cinematic', 'film', 'movie', 'anamorphic'], tag: 'cinematic' },
    { keys: ['product', 'commercial', 'studio lighting'], tag: 'product' },
    { keys: ['dark', 'moody', 'noir', 'dramatic'], tag: 'moody' },
    { keys: ['bright', 'sunny', 'daylight', 'golden hour'], tag: 'bright' },
    { keys: ['macro', 'close-up', 'detail'], tag: 'macro' },
    { keys: ['wide', 'wide-angle', 'establishing'], tag: 'wide-angle' },
    { keys: ['black and white', 'monochrome', 'b&w'], tag: 'monochrome' },
    { keys: ['fantasy', 'magic', 'dragon', 'elf'], tag: 'fantasy' },
    { keys: ['abstract', 'surreal', 'dream'], tag: 'abstract' },
  ];

  for (const rule of rules) {
    if (rule.keys.some((k) => text.includes(k))) tags.add(rule.tag);
  }

  // Also add style/subject as tags if short enough
  if (style && style.length < 30) tags.add(style.toLowerCase().replace(/\s+/g, '-'));
  if (subject && subject.length < 25) tags.add(subject.toLowerCase().replace(/\s+/g, '-'));

  return [...tags].slice(0, 12);
}

module.exports = { autoTag };
