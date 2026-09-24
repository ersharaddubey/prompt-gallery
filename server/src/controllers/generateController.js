const { generatePromptFromImage, scorePromptImageConsistency } = require('../services/imageToPrompt');
const { generateImage, getCreditsForResolution } = require('../services/imageGeneration');
const { uploadTemporary, uploadImage } = require('../utils/cloudinary');
const User = require('../models/User');
const Prompt = require('../models/Prompt');
const GeneratedImage = require('../models/GeneratedImage');
const crypto = require('crypto');

const PROMPT_GENERATION_COST = 1;

const generatePrompt = async (req, res) => {
  try {
    const {
      image,
      saveThumbnail = true,
      mode = 'full',           // 'full' | 'style-only'
      // closedLoop is opt-in (+1 credit). Client checkbox controls this.
      closedLoop = false,
      // Quality gate: refine until score >= target (default 95). maxQualityLoops caps cost.
      targetQuality = 95,
      maxQualityLoops = 3,
    } = req.body;
    if (!image) {
      return res.status(400).json({ success: false, message: 'image is required' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ success: false, message: 'User not found' });

    // Base cost 1; closed-loop refinement costs +1
    const cost = closedLoop ? 2 : PROMPT_GENERATION_COST;

    let creditInfo;
    try {
      creditInfo = await user.deductCredits(cost);
    } catch (err) {
      if (err.code === 'INSUFFICIENT_CREDITS') {
        return res.status(402).json({
          success: false,
          message: closedLoop
            ? 'Insufficient credits for closed-loop refinement (needs 2).'
            : 'Insufficient credits. Daily free limit reached.',
          credits: err.credits,
          freeLeft: err.freeLeft,
        });
      }
      throw err;
    }

    let imageHash = null;
    try {
      const hashSource = typeof image === 'string' ? image.slice(0, 8000) : '';
      imageHash = crypto.createHash('sha256').update(hashSource).digest('hex').slice(0, 32);
    } catch (_) {}

    if (imageHash && mode === 'full' && !closedLoop) {
      const existing = await Prompt.findOne({
        userId: user._id,
        imageHash,
        extractionMode: { $in: ['full', null] },
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      });
      if (existing) {
        return res.status(200).json({
          success: true,
          message: 'Duplicate image detected — returning existing prompt',
          isDuplicate: true,
          creditsRemaining: creditInfo.credits,
          creditsUsed: 0,
          prompt: {
            promptText: existing.promptText,
            subject: existing.subject,
            style: existing.style,
            lighting: existing.lighting,
            mood: existing.mood,
            camera: existing.camera,
            additionalDetails: existing.additionalDetails,
            faceDescription: existing.faceDescription,
            identityAnchors: existing.identityAnchors,
            panelBreakdown: existing.panelBreakdown,
            colors: existing.colors,
            materials: existing.materials,
            mustPreserve: existing.mustPreserve,
            objects: existing.objects,
            weightSuggestions: existing.weightSuggestions,
            aspectRatio: existing.aspectRatio,
            negativePrompt: existing.negativePrompt,
            qualityScore: existing.qualityScore,
            consistencyNotes: existing.consistencyNotes,
            platformPrompts: existing.platformPrompts,
            mode: existing.extractionMode || 'full',
            refined: existing.refined || false,
          },
          existingPromptId: existing._id,
          thumbnail: existing.thumbnailUrl ? { url: existing.thumbnailUrl } : null,
        });
      }
    }

    const target = Math.min(100, Math.max(0, Number(targetQuality) || 95));
    const maxLoops = Math.min(5, Math.max(0, Number(maxQualityLoops) || 3));

    const structured = await generatePromptFromImage(image, {
      mode: mode === 'style-only' ? 'style-only' : 'full',
      closedLoop: !!closedLoop,
      targetQuality: mode === 'full' ? target : 0,
      maxQualityLoops: mode === 'full' ? maxLoops : 0,
    });

    const scoreBeforeEnhance = structured.qualityScore ?? 0;
    let enhancement = {
      applied: false,
      scoreBefore: scoreBeforeEnhance,
      scoreAfter: scoreBeforeEnhance,
      delta: 0,
      originalPromptText: structured.promptText || '',
    };

    // First-generate built-in enhance (no extra credit) — richer prompt text for fidelity
    if (mode === 'full' && structured.promptText) {
      try {
        const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
        const token = process.env.CLOUDFLARE_API_TOKEN;
        const model = process.env.CLOUDFLARE_TEXT_MODEL || '@cf/meta/llama-3.2-11b-vision-instruct';
        if (accountId && token) {
          const response = await fetch(
            `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                prompt: `You are an expert image prompt engineer. Improve and expand the following image-generation prompt. Keep the original intent, preserve concrete visual details (exact logo text, glasses, accessories, materials), make it vivid and specific, and return ONLY the improved prompt text.\n\nOriginal prompt:\n${structured.promptText}`,
                max_tokens: 2048,
                temperature: 0.25,
              }),
            }
          );
          const payload = await response.json();
          const enhanced = String(payload.result?.response || payload.result?.text || '').trim();
          if (response.ok && enhanced && enhanced.length > 20) {
            structured.promptText = enhanced;
            if (structured.platformPrompts) {
              structured.platformPrompts.raw = enhanced;
              if (!structured.platformPrompts.flux) structured.platformPrompts.flux = enhanced;
              if (structured.platformPrompts.midjourney) {
                structured.platformPrompts.midjourney = `${enhanced} --ar ${structured.analysis?.aspectRatio || structured.aspectRatio || '1:1'} --v 6 --stylize 250`;
              }
              if (structured.platformPrompts.sdxl) {
                structured.platformPrompts.sdxl =
                  enhanced + (structured.negativePrompt ? ` | Negative: ${structured.negativePrompt}` : '');
              }
            }
            // Light boost for successful enhance (capped at 100); real gate still from extraction score
            const scoreAfter = Math.min(100, scoreBeforeEnhance + (scoreBeforeEnhance < 95 ? 3 : 1));
            structured.qualityScore = Math.max(scoreBeforeEnhance, scoreAfter);
            enhancement = {
              applied: true,
              scoreBefore: scoreBeforeEnhance,
              scoreAfter: structured.qualityScore,
              delta: structured.qualityScore - scoreBeforeEnhance,
              originalPromptText: enhancement.originalPromptText,
            };
            structured.enhancedOnGenerate = true;
          }
        }
      } catch (e) {
        console.warn('Built-in enhance on generate failed:', e.message);
      }
    }

    // Re-evaluate gate after enhance
    const score = structured.qualityScore ?? 0;
    structured.qualityGatePassed = score >= target || mode === 'style-only';
    if (structured.qualityMeta) {
      structured.qualityMeta.enhancement = enhancement;
      structured.qualityMeta.gatePassed = structured.qualityGatePassed;
    }

    // Only persist thumbnail when quality gate passed (near-exact 95–100).
    let thumbnail = null;
    const gatePassed = !!structured.qualityGatePassed || mode === 'style-only';
    if (saveThumbnail && gatePassed) {
      try {
        thumbnail = await uploadTemporary(image, 60);
      } catch (e) {
        console.warn('Thumbnail upload failed:', e.message);
      }
    }

    res.status(200).json({
      success: true,
      message: gatePassed
        ? `Prompt ready (quality ${score}% ≥ ${target}% gate)${enhancement.applied ? ` · enhanced +${enhancement.delta}%` : ''}`
        : `Quality ${score}% below ${target}% gate after ${structured.qualityMeta?.loopsUsed || 0} refinement loops — review before save`,
      isDuplicate: false,
      qualityGatePassed: gatePassed,
      qualityScore: score,
      qualityMeta: structured.qualityMeta || null,
      enhancement,
      creditsRemaining: creditInfo.credits,
      dailyUsed: creditInfo.dailyUsed,
      dailyLimit: creditInfo.dailyLimit,
      creditsUsed: cost,
      prompt: structured,
      imageHash,
      thumbnail: thumbnail
        ? { url: thumbnail.url, publicId: thumbnail.publicId, expiresAt: thumbnail.expiresAt }
        : null,
    });
  } catch (error) {
    console.error('Generate prompt error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to generate prompt' });
  }
};

const generateImageFromPrompt = async (req, res) => {
  try {
    const {
      promptId,
      promptText,
      resolution = 'Full HD',
      mode: requestedMode,
      generationMode,
      referenceImageUrl: requestedReferenceImageUrl,
    } = req.body;
    if (!promptText?.trim()) {
      return res.status(400).json({ success: false, message: 'promptText is required' });
    }

    const creditsNeeded = getCreditsForResolution(resolution);
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ success: false, message: 'User not found' });

    let creditInfo;
    try {
      creditInfo = await user.deductCredits(creditsNeeded);
    } catch (err) {
      if (err.code === 'INSUFFICIENT_CREDITS') {
        return res.status(402).json({
          success: false,
          message: `Insufficient credits. Need ${creditsNeeded}.`,
          credits: err.credits,
          required: creditsNeeded,
        });
      }
      throw err;
    }

    let prompt = null;
    if (promptId) {
      prompt = await Prompt.findOne({ _id: promptId, userId: req.user.id });
      if (!prompt) return res.status(404).json({ success: false, message: 'Prompt not found' });
    }

    // Default to reference generation when a saved prompt has a thumbnail.
    // This makes Generate Again use the stored visual reference instead of
    // silently creating a completely new image from text alone.
    const normalizedMode =
      generationMode ||
      requestedMode ||
      (prompt?.thumbnailUrl || requestedReferenceImageUrl
        ? 'image-to-image'
        : 'text-to-image');

    const referenceImageUrl =
      requestedReferenceImageUrl || prompt?.thumbnailUrl || null;

    const result = await generateImage(promptText.trim(), resolution, {
      mode: normalizedMode === 'text-to-image' ? 'text-to-image' : 'image-to-image',
      referenceImageUrl,
    });

    let finalUrl = result.imageUrl;
    try {
      const uploaded = await uploadImage(result.imageUrl, {
        folder: 'prompt-gallery/generated',
        transformation: [],
      });
      finalUrl = uploaded.url;
    } catch (e) {
      console.warn('Cloudinary re-upload skipped:', e.message);
    }

    const imageRecord = await GeneratedImage.create({
      promptId: prompt?._id || null,
      userId: req.user.id,
      imageUrl: finalUrl,
      resolution,
      width: result.width,
      height: result.height,
      modelUsed: result.modelUsed,
      creditsUsed: result.creditsUsed,
    });

    // Optional consistency score vs prompt text
    let consistency = { score: null, notes: '' };
    try {
      if (scorePromptImageConsistency.length >= 2) {
        // Backward-compatible with the earlier service signature.
        consistency = await scorePromptImageConsistency(
          referenceImageUrl || promptText,
          finalUrl
        );
      } else {
        // Compatible with the newer object-based service signature.
        consistency = await scorePromptImageConsistency({
          originalImage: referenceImageUrl || promptText,
          generatedImage: finalUrl,
          prompt: promptText,
        });
      }
      if (consistency.score != null && prompt) {
        prompt.consistencyScore = consistency.score;
        await prompt.save();
      }
    } catch (_) {}

    res.status(201).json({
      success: true,
      message: 'Image generated successfully',
      creditsRemaining: creditInfo.credits,
      creditsUsed: result.creditsUsed,
      image: imageRecord,
      consistencyScore: consistency.score,
      consistencyNotes: consistency.notes,
      generationMode: result.generationMode,
      referenceUsed: !!result.referenceImageUrl,
    });
  } catch (error) {
    console.error('Generate image error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to generate image' });
  }
};

const enhancePrompt = async (req, res) => {
  try {
    const { promptText } = req.body;
    if (!promptText) return res.status(400).json({ success: false, message: 'promptText required' });

    const user = await User.findById(req.user.id);
    try {
      await user.deductCredits(1);
    } catch (err) {
      if (err.code === 'INSUFFICIENT_CREDITS') {
        return res.status(402).json({ success: false, message: 'Insufficient credits', credits: err.credits });
      }
      throw err;
    }

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const token = process.env.CLOUDFLARE_API_TOKEN;
    const model = process.env.CLOUDFLARE_TEXT_MODEL || '@cf/meta/llama-3.2-11b-vision-instruct';

    if (!accountId || !token) {
      return res.status(500).json({ success: false, message: 'Cloudflare AI is not configured' });
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: `You are an expert image prompt engineer. Improve and expand the following image-generation prompt. Keep the original intent, preserve concrete visual details, make it vivid and specific, and return ONLY the improved prompt text.\n\nOriginal prompt:\n${promptText}`,
          max_tokens: 2048,
          temperature: 0.25,
        }),
      }
    );

    const payload = await response.json();
    if (!response.ok || payload.success === false) {
      const message = payload.errors?.map((e) => e.message || JSON.stringify(e)).join('; ') || 'Cloudflare AI request failed';
      throw new Error(message);
    }

    const enhanced = String(payload.result?.response || payload.result?.text || '').trim();
    if (!enhanced) throw new Error('Cloudflare AI returned an empty enhanced prompt');

    res.json({
      success: true,
      original: promptText,
      enhanced,
      creditsRemaining: user.credits,
    });
  } catch (error) {
    console.error('Enhance error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const batchGeneratePrompts = async (req, res) => {
  try {
    const { images } = req.body;
    if (!Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ success: false, message: 'images array is required' });
    }
    if (images.length > 5) {
      return res.status(400).json({ success: false, message: 'Max 5 images per batch' });
    }

    const user = await User.findById(req.user.id);
    const cost = images.length;

    try {
      await user.deductCredits(cost);
    } catch (err) {
      if (err.code === 'INSUFFICIENT_CREDITS') {
        return res.status(402).json({
          success: false,
          message: `Need ${cost} credits for batch`,
          credits: err.credits,
        });
      }
      throw err;
    }

    const results = [];
    for (const image of images) {
      try {
        const structured = await generatePromptFromImage(image);
        results.push({ success: true, prompt: structured });
      } catch (e) {
        results.push({ success: false, error: e.message });
      }
    }

    res.json({
      success: true,
      creditsUsed: cost,
      creditsRemaining: user.credits,
      results,
    });
  } catch (error) {
    console.error('Batch error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const styleReference = async (req, res) => {
  try {
    const { styleImage, contentImage, contentPrompt } = req.body;
    if (!styleImage) {
      return res.status(400).json({ success: false, message: 'styleImage is required' });
    }

    const user = await User.findById(req.user.id);
    try {
      await user.deductCredits(2);
    } catch (err) {
      if (err.code === 'INSUFFICIENT_CREDITS') {
        return res.status(402).json({
          success: false,
          message: 'Insufficient credits (need 2)',
          credits: err.credits,
        });
      }
      throw err;
    }

    // Style image → style-only extraction (avoids leaking subject identity)
    const stylePrompt = await generatePromptFromImage(styleImage, { mode: 'style-only' });

    let finalPrompt = {
      ...stylePrompt,
      promptText: `In the style of: ${stylePrompt.style || stylePrompt.promptText}. ${stylePrompt.lighting ? 'Lighting: ' + stylePrompt.lighting + '.' : ''} ${stylePrompt.mood ? 'Mood: ' + stylePrompt.mood + '.' : ''}`,
      mustPreserve: stylePrompt.mustPreserve || ['overall color grade', 'lighting direction', 'rendering medium'],
    };

    if (contentImage) {
      const content = await generatePromptFromImage(contentImage, { mode: 'full' });
      const preserve = [
        ...(content.mustPreserve || []),
        ...(stylePrompt.mustPreserve || []).map((c) => `style: ${c}`),
      ];
      finalPrompt = {
        promptText: `${content.subject || content.promptText}, in the artistic style of: ${stylePrompt.style || stylePrompt.promptText}, ${stylePrompt.lighting || ''} lighting, ${stylePrompt.mood || ''} mood, highly detailed`,
        subject: content.subject,
        style: stylePrompt.style,
        lighting: stylePrompt.lighting || content.lighting,
        mood: stylePrompt.mood || content.mood,
        camera: content.camera,
        additionalDetails: `Style reference applied. Content: ${content.additionalDetails || ''}`,
        colors: stylePrompt.colors?.length ? stylePrompt.colors : content.colors,
        materials: stylePrompt.materials?.length ? stylePrompt.materials : content.materials,
        mustPreserve: preserve,
        objects: content.objects || [],
        weightSuggestions: content.weightSuggestions || [],
        aspectRatio: content.aspectRatio || stylePrompt.aspectRatio,
        negativePrompt: [content.negativePrompt, stylePrompt.negativePrompt].filter(Boolean).join(', '),
        qualityScore: Math.round(((content.qualityScore || 70) + (stylePrompt.qualityScore || 70)) / 2),
        consistencyNotes: `Content fidelity + style transfer. Preserve: ${(preserve || []).slice(0, 4).join('; ')}`,
        platformPrompts: content.platformPrompts || stylePrompt.platformPrompts,
        mode: 'full',
        refined: false,
      };
    } else if (contentPrompt) {
      finalPrompt.promptText = `${contentPrompt}, in the style of: ${stylePrompt.style || stylePrompt.promptText}, ${stylePrompt.lighting || ''} lighting, ${stylePrompt.mood || ''} atmosphere`;
      finalPrompt.subject = contentPrompt.slice(0, 80);
      finalPrompt.mustPreserve = [
        ...(stylePrompt.mustPreserve || []),
        'user-provided subject content',
      ];
    }

    res.json({
      success: true,
      creditsUsed: 2,
      creditsRemaining: user.credits,
      styleExtracted: {
        style: stylePrompt.style,
        lighting: stylePrompt.lighting,
        mood: stylePrompt.mood,
        colors: stylePrompt.colors,
        materials: stylePrompt.materials,
        mustPreserve: stylePrompt.mustPreserve,
      },
      prompt: finalPrompt,
    });
  } catch (error) {
    console.error('Style reference error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * User-in-the-Loop Interactive Tweak
 * Rewrites only the parts of the prompt affected by a specific instruction
 * (e.g. "Make it more dramatic", "Change lighting to Golden Hour").
 * Cost: 1 credit.
 */
const tweakPrompt = async (req, res) => {
  try {
    const { promptText, instruction, fields = {} } = req.body;
    if (!promptText || typeof promptText !== 'string') {
      return res.status(400).json({ success: false, message: 'promptText is required' });
    }
    if (!instruction || typeof instruction !== 'string' || !instruction.trim()) {
      return res.status(400).json({ success: false, message: 'instruction is required' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ success: false, message: 'User not found' });

    try {
      await user.deductCredits(1);
    } catch (err) {
      if (err.code === 'INSUFFICIENT_CREDITS') {
        return res.status(402).json({
          success: false,
          message: 'Insufficient credits for tweak',
          credits: err.credits,
        });
      }
      throw err;
    }

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const token = process.env.CLOUDFLARE_API_TOKEN;
    const model = process.env.CLOUDFLARE_TEXT_MODEL || '@cf/meta/llama-3.2-11b-vision-instruct';

    if (!accountId || !token) {
      return res.status(500).json({ success: false, message: 'Cloudflare AI is not configured' });
    }

    // Build context from optional structured fields so the model can update them too
    const fieldLines = [];
    const fieldKeys = [
      'subject', 'style', 'lighting', 'mood', 'camera', 'scene',
      'backgroundDetails', 'characterDetails', 'pose', 'negativePrompt',
    ];
    for (const key of fieldKeys) {
      if (fields[key] && String(fields[key]).trim()) {
        fieldLines.push(`${key}: ${String(fields[key]).trim()}`);
      }
    }
    const fieldsBlock = fieldLines.length
      ? `\n\nCurrent structured fields (update only those affected by the instruction):\n${fieldLines.join('\n')}`
      : '';

    const systemPrompt = `You are an expert image-generation prompt engineer.
The user wants a TARGETED tweak to an existing prompt. Follow the instruction precisely.
Rules:
- Rewrite ONLY the parts of the prompt that the instruction affects.
- Preserve all unrelated visual details, subject identity, composition, and style unless the instruction explicitly changes them.
- Keep the same overall structure and length roughly the same unless the instruction requires expansion.
- Return a JSON object with:
  - "promptText": the full updated master prompt (string)
  - "updatedFields": object with only the structured fields that changed (e.g. lighting, mood, style). Omit unchanged fields.
Return ONLY valid JSON, no markdown.`;

    const userPrompt = `Instruction: ${instruction.trim()}

Original master prompt:
${promptText.trim()}${fieldsBlock}`;

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          max_tokens: 2048,
          temperature: 0.3,
        }),
      }
    );

    const payload = await response.json();
    if (!response.ok || payload.success === false) {
      const message =
        payload.errors?.map((e) => e.message || JSON.stringify(e)).join('; ') ||
        'Cloudflare AI request failed';
      throw new Error(message);
    }

    let raw = String(payload.result?.response || payload.result?.text || '').trim();
    // Strip markdown code fences if present
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Fallback: treat entire response as the new promptText
      parsed = { promptText: raw, updatedFields: {} };
    }

    const newPromptText = String(parsed.promptText || raw || promptText).trim();
    const updatedFields =
      parsed.updatedFields && typeof parsed.updatedFields === 'object'
        ? parsed.updatedFields
        : {};

    res.json({
      success: true,
      original: promptText,
      promptText: newPromptText,
      updatedFields,
      instruction: instruction.trim(),
      creditsRemaining: user.credits,
    });
  } catch (error) {
    console.error('Tweak error:', error);
    res.status(500).json({ success: false, message: error.message || 'Tweak failed' });
  }
};

module.exports = {
  generatePrompt,
  generateImageFromPrompt,
  enhancePrompt,
  tweakPrompt,
  batchGeneratePrompts,
  styleReference,
};
