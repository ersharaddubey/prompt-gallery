
const RESOLUTION_MAP = {
  HD: { width: 1024, height: 576, credits: 2 },
  'Full HD': { width: 1024, height: 1024, credits: 3 },
  '2K': { width: 1280, height: 720, credits: 5 },
  '4K': { width: 1280, height: 1280, credits: 8 },
};

const CLOUDFLARE_IMAGE_MODEL =
  process.env.CLOUDFLARE_IMAGE_MODEL || '@cf/black-forest-labs/flux-2-dev';
const CLOUDFLARE_API_BASE = 'https://api.cloudflare.com/client/v4/accounts';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cloudinarySizedUrl(url, maxSize = 512) {
  if (!url || typeof url !== 'string') return url;

  const marker = '/upload/';
  const index = url.indexOf(marker);
  if (index === -1) return url;

  return `${url.slice(0, index + marker.length)}c_limit,w_${maxSize},h_${maxSize},q_auto,f_auto/${url.slice(index + marker.length)}`;
}

async function downloadReference(referenceImageUrl) {
  const url = cloudinarySizedUrl(referenceImageUrl, 512);
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Could not download reference image (HTTP ${response.status})`);
  }

  const contentType = response.headers.get('content-type') || 'image/jpeg';
  const buffer = Buffer.from(await response.arrayBuffer());

  return { buffer, contentType };
}

function normalizeCloudflareImage(result) {
  const image = result?.image || result?.response || result;

  if (!image) return null;
  if (Buffer.isBuffer(image)) return `data:image/png;base64,${image.toString('base64')}`;

  if (typeof image === 'string') {
    if (image.startsWith('data:image/')) return image;
    return `data:image/png;base64,${image}`;
  }

  return null;
}

async function callCloudflareImageModel({ promptText, referenceImageUrl, width, height }) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;

  if (!accountId || !token) {
    throw new Error(
      'Cloudflare image generation is not configured: CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN missing'
    );
  }

  const form = new FormData();
  // Keep prompt reasonable — very long identity locks can 500 on CF
  const safePrompt = String(promptText || '').slice(0, 4000);
  form.append('prompt', safePrompt);
  // Flux docs: 256–1920; free tier is more stable around 1024
  form.append('width', String(Math.min(Math.max(width, 256), 1280)));
  form.append('height', String(Math.min(Math.max(height, 256), 1280)));
  form.append('steps', '20');
  form.append('guidance', referenceImageUrl ? '5' : '3.5');
  form.append('seed', String(Math.floor(Math.random() * 2147483647)));

  if (referenceImageUrl) {
    const reference = await downloadReference(referenceImageUrl);
    form.append(
      'input_image_0',
      new Blob([reference.buffer], { type: reference.contentType }),
      'reference.jpg'
    );
  }

  const response = await fetch(
    `${CLOUDFLARE_API_BASE}/${accountId}/ai/run/${CLOUDFLARE_IMAGE_MODEL}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    }
  );

  const raw = await response.text();
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (_) {
    throw new Error(`Cloudflare image API returned non-JSON response (HTTP ${response.status})`);
  }

  if (!response.ok || payload.success === false || payload.errors?.length) {
    const message =
      payload.errors?.map((e) => e.message || JSON.stringify(e)).join('; ') || raw;
    throw new Error(`Cloudflare image generation error (HTTP ${response.status}): ${message}`);
  }

  const imageUrl = normalizeCloudflareImage(payload.result);
  if (!imageUrl) {
    throw new Error('Cloudflare image model returned no image data');
  }

  return imageUrl;
}

/**
 * @param {string} promptText
 * @param {string} resolution
 * @param {object} options
 * @param {'text-to-image'|'image-to-image'} options.mode
 * @param {string|null} options.referenceImageUrl
 */
async function generateImage(promptText, resolution = 'Full HD', options = {}) {
  const config = RESOLUTION_MAP[resolution] || RESOLUTION_MAP['Full HD'];
  const mode = options.mode || 'image-to-image';
  const referenceImageUrl = options.referenceImageUrl || null;

  if (!promptText?.trim()) {
    throw new Error('Prompt text is required');
  }

  if (mode === 'image-to-image' && !referenceImageUrl) {
    throw new Error(
      'No stored reference thumbnail is available for this prompt. Save the prompt with its reference thumbnail first.'
    );
  }

  const generationPrompt = referenceImageUrl
    ? [
        'IMAGE 0 is the PRIMARY visual reference. Treat it as ground truth for identity.',
        'CRITICAL IDENTITY LOCK: Preserve the EXACT same face, facial structure, bone structure, eye shape, eyebrow shape, nose, lips, jawline, skin tone, facial hair, glasses, and hair. Do not change ethnicity, age appearance, or gender presentation.',
        'If the reference is a multi-panel collage poster, keep the SAME number of panels, same grid layout, and the SAME person identity in every panel. Only vary pose/expression/clothing if the text prompt explicitly describes different panels.',
        'Preserve composition, aspect ratio, lighting direction, color palette, film grain, text overlays, and overall cinematic mood unless the prompt explicitly requests a change.',
        'Prefer fidelity to the reference over creative reinterpretation. Do not invent a different person.',
        'Detailed visual specification from analysis:',
        promptText.trim(),
      ].join('\n\n')
    : promptText.trim();

  const imageUrl = await callCloudflareImageModel({
    promptText: generationPrompt,
    referenceImageUrl: mode === 'image-to-image' ? referenceImageUrl : null,
    width: config.width,
    height: config.height,
  });

  return {
    imageUrl,
    width: config.width,
    height: config.height,
    modelUsed: CLOUDFLARE_IMAGE_MODEL,
    creditsUsed: config.credits,
    generationMode: mode === 'image-to-image' ? 'image-to-image' : 'text-to-image',
    referenceImageUrl: mode === 'image-to-image' ? referenceImageUrl : null,
  };
}

function getCreditsForResolution(resolution) {
  return (RESOLUTION_MAP[resolution] || RESOLUTION_MAP['Full HD']).credits;
}

module.exports = {
  generateImage,
  getCreditsForResolution,
  RESOLUTION_MAP,
};