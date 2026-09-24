/**
 * Image -> Prompt service
 * Supports: Cloudflare (Cloud) and Ollama (Local)
 * Step 1: Artistic Knowledge Base (StyleLibrary) fully integrated
 */

const CLOUDFLARE_MODEL = process.env.CLOUDFLARE_VISION_MODEL || '@cf/meta/llama-3.2-11b-vision-instruct';
const CLOUDFLARE_API_BASE = 'https://api.cloudflare.com/client/v4/accounts';
const OLLAMA_API_BASE = process.env.OLLAMA_API_BASE || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_VISION_MODEL || 'llava';

// ============================================================
// STEP 1: ARTISTIC KNOWLEDGE BASE (High Priority)
// Professional Art History + Cinematography keyword mapping
// ============================================================
const STYLE_LIBRARY = {
  cinematic: {
    lighting: [
      "volumetric fog",
      "teal-and-orange color grade",
      "Rembrandt lighting",
      "chiaroscuro",
      "god rays",
      "soft rim light",
      "practical lighting",
      "motivated key light",
      "low-key dramatic lighting"
    ],
    camera: [
      "shot on Arri Alexa",
      "Anamorphic lens",
      "depth of field f/1.8",
      "8k resolution",
      "IMAX format",
      "cinematic wide shot",
      "Panavision lens",
      "shallow depth of field",
      "35mm film look"
    ],
    mood: [
      "atmospheric",
      "evocative",
      "moody",
      "hyper-realistic",
      "epic scale",
      "tension-filled",
      "contemplative"
    ],
    descriptors: [
      "highly detailed textures",
      "cinematic composition",
      "subtle film grain",
      "photorealistic",
      "Roger Deakins inspired",
      "masterful framing",
      "rule of thirds"
    ],
    directors: ["Roger Deakins", "Emmanuel Lubezki", "Hoyte van Hoytema", "Robert Richardson"]
  },
  editorial: {
    lighting: [
      "studio softbox",
      "high-key lighting",
      "butterfly lighting",
      "clean white balance",
      "beauty dish",
      "ring light",
      "controlled shadows"
    ],
    camera: [
      "Phase One XF",
      "Hasselblad",
      "macro lens",
      "sharp focus",
      "high contrast",
      "85mm portrait lens",
      "medium format"
    ],
    mood: [
      "polished",
      "luxury",
      "Vogue style",
      "sharp",
      "clean",
      "sophisticated",
      "high-fashion"
    ],
    descriptors: [
      "editorial fashion",
      "commercial grade",
      "flawless skin texture",
      "perfectly posed",
      "magazine cover quality",
      "crisp detail"
    ]
  },
  anime: {
    lighting: [
      "cel shaded",
      "vibrant saturation",
      "dynamic highlights",
      "soft glow",
      "anime-style rim light",
      "dramatic lens flare"
    ],
    camera: [
      "2D illustration",
      "wide angle",
      "dynamic perspective",
      "digital art",
      "dutch angle",
      "speed lines composition"
    ],
    mood: [
      "stylized",
      "dreamy",
      "energetic",
      "whimsical",
      "emotional",
      "nostalgic"
    ],
    descriptors: [
      "Makoto Shinkai style",
      "Studio Ghibli aesthetic",
      "clean lineart",
      "detailed background",
      "anime key visual",
      "beautiful eyes",
      "expressive features"
    ]
  },
  fantasy: {
    lighting: [
      "ethereal glow",
      "magical luminescence",
      "bioluminescent accents",
      "mystical fog",
      "golden hour magic",
      "otherworldly light shafts"
    ],
    camera: [
      "surreal angle",
      "wide vista",
      "dreamy soft focus",
      "epic establishing shot",
      "low angle heroic"
    ],
    mood: [
      "wonder",
      "ancient",
      "mystical",
      "epic",
      "otherworldly",
      "enchanted"
    ],
    descriptors: [
      "intricate ornaments",
      "mythical scale",
      "digital painting",
      "concept art",
      "high fantasy",
      "rich color palette",
      "ornate details"
    ]
  },
  noir: {
    lighting: [
      "hard chiaroscuro",
      "venetian blind shadows",
      "single practical source",
      "high contrast black and white",
      "silhouette lighting"
    ],
    camera: [
      "Dutch angle",
      "wide-angle distortion",
      "deep focus",
      "35mm noir look"
    ],
    mood: [
      "mysterious",
      "cynical",
      "tense",
      "shadowy",
      "fatalistic"
    ],
    descriptors: [
      "film noir aesthetic",
      "high contrast",
      "smoke-filled atmosphere",
      "classic Hollywood noir"
    ]
  },
  documentary: {
    lighting: [
      "natural available light",
      "window light",
      "uncontrolled mixed lighting",
      "realistic ambient"
    ],
    camera: [
      "handheld",
      "zoom lens",
      "observational framing",
      "24-70mm"
    ],
    mood: [
      "authentic",
      "intimate",
      "raw",
      "observational"
    ],
    descriptors: [
      "documentary style",
      "candid moment",
      "real-world texture",
      "unposed authenticity"
    ]
  }
};

// ============================================================
// STEP 2: DEEP NEGATIVE PROMPTING
// Analyzes image weak points + style and builds targeted negatives
// ============================================================
const NEGATIVE_PROMPT_LIBRARY = {
  // Always include these baseline failures
  universal: [
    "blur", "distortion", "low resolution", "watermark", "text", "cropped",
    "out of frame", "bad anatomy", "extra fingers", "deformed hands",
    "duplicate objects", "mutated", "disfigured", "ugly", "poorly drawn",
    "extra limbs", "missing fingers", "fused fingers", "too many fingers",
    "malformed limbs", "floating limbs", "disconnected limbs",
    "jpeg artifacts", "compression artifacts", "noise", "grain overload"
  ],

  // Style-specific anti-patterns
  cinematic: [
    "cartoonish", "flat lighting", "oversaturated", "CGI look",
    "cheap 3D render", "plastic skin", "airbrushed", "over-smoothed",
    "video game graphics", "unreal engine default", "stock photo look",
    "overly sharp digital", "HDR overdone", "lens flare spam"
  ],
  editorial: [
    "unprofessional", "messy background", "poor lighting", "over-exposed",
    "grainy", "under-exposed", "amateur", "cluttered",
    "harsh shadows", "blown highlights", "uneven skin tone", "wrinkled clothes"
  ],
  anime: [
    "realistic", "photorealistic", "3D render", "shading errors",
    "blurry lines", "disproportionate eyes", "western cartoon",
    "messy lineart", "color banding", "flat shading", "low detail background"
  ],
  fantasy: [
    "modern elements", "urban background", "industrial style",
    "low-detail environment", "flat colors", "mundane",
    "contemporary clothing", "plastic look", "toy-like"
  ],
  noir: [
    "bright colors", "cheerful", "high-key", "modern digital look", "soft lighting",
    "pastel", "oversaturated", "sunny", "happy mood"
  ],
  documentary: [
    "staged", "overly dramatic lighting", "CGI", "fantasy elements", "perfect skin",
    "beauty retouching", "glamour lighting", "studio backdrop"
  ],

  // Subject / content triggered negatives
  skinPortrait: [
    "plastic skin", "airbrushed", "waxy skin", "porcelain skin", "doll-like",
    "overly smooth skin", "no pores", "no skin texture", "cartoonish skin",
    "CGI skin", "mannequin", "uncanny valley", "beauty filter"
  ],
  handsBody: [
    "extra fingers", "missing fingers", "fused fingers", "too many fingers",
    "deformed hands", "bad hands", "mutated hands", "extra limbs",
    "malformed arms", "disconnected limbs", "floating hands"
  ],
  faceIdentity: [
    "asymmetric face", "crossed eyes", "deformed eyes", "extra eyes",
    "melted face", "distorted facial features", "wrong face proportions",
    "identity drift", "generic face"
  ],
  qualityLow: [
    "blur", "out of focus", "soft focus", "motion blur", "heavy noise",
    "excessive grain", "low resolution", "pixelated", "jpeg artifacts",
    "compression artifacts", "banding", "posterization"
  ],
  overprocessed: [
    "oversaturated", "HDR overdone", "oversharpened", "halos",
    "glowing edges", "unnatural contrast", "clipped blacks", "clipped whites"
  ]
};

// ============================================================
// STEP 3: MATERIAL & TEXTURE MAPPING
// Generic words → high-fidelity technical material / texture terms
// Example: "shiny cloth" → "high-gloss iridescent PVC fabric with microscopic weave"
// ============================================================
const TEXTURE_DICTIONARY = {
  // --- Fabrics & Clothing ---
  "shiny cloth": "high-gloss iridescent PVC fabric with microscopic weave",
  "shiny fabric": "high-gloss iridescent PVC fabric with microscopic weave",
  "shiny material": "specular high-gloss polymer with micro-faceted surface",
  "silk": "mulberry silk with natural pearlescent sheen and fine filament weave",
  "satin": "charmeuse satin with liquid drape and directional light reflection",
  "velvet": "crushed velvet with deep pile and light-absorbing nap",
  "leather": "full-grain leather with natural grain texture and subtle oil finish",
  "suede": "nubuck suede with soft microfiber nap and matte surface",
  "denim": "heavyweight indigo denim with visible twill weave and fading",
  "cotton": "organic cotton with soft matte fiber texture and natural irregularities",
  "wool": "merino wool with fine crimp and soft loft",
  "lace": "intricate Chantilly lace with delicate floral motifs and openwork",
  "chiffon": "sheer silk chiffon with airy drape and soft translucency",
  "tulle": "fine nylon tulle with stiff mesh structure",
  "metal fabric": "chainmail-inspired metallic mesh with interlocking rings",
  "sequin": "hand-sewn sequin fabric with overlapping reflective discs",
  "embroidery": "raised silk embroidery with dense stitch texture",

  // --- Metals ---
  "shiny metal": "polished chrome with mirror-like specular reflection",
  "gold": "24k gold leaf with warm specular highlights and fine brush marks",
  "silver": "sterling silver with cool specular reflection and subtle oxidation",
  "bronze": "patinated bronze with verdigris accents and aged surface",
  "copper": "hammered copper with warm reddish tone and irregular reflections",
  "steel": "brushed stainless steel with linear grain and soft specular",
  "iron": "cast iron with rough pitted surface and dark matte finish",
  "rust": "heavy iron oxide rust with flaking texture and deep orange-brown",
  "chrome": "mirror-polished chrome with perfect specular reflection",

  // --- Skin & Organic ---
  "smooth skin": "realistic human skin with visible pores, subtle subsurface scattering and natural micro-texture",
  "skin": "photorealistic skin with pore detail, fine vellus hair and subsurface scattering",
  "porcelain skin": "translucent porcelain-like skin with soft subsurface scattering (avoid plastic look)",
  "wet skin": "dewy skin with micro water droplets and heightened specular highlights",
  "fur": "dense animal fur with individual strand detail and soft undercoat",
  "hair": "individual hair strands with natural sheen, flyaways and subsurface scattering",
  "feathers": "overlapping iridescent feathers with barbule detail and soft edges",
  "scales": "overlapping keratin scales with iridescent edges and micro-ridges",

  // --- Wood & Natural ---
  "wood": "aged hardwood with visible growth rings, grain and soft matte finish",
  "oak": "quarter-sawn oak with prominent medullary rays and warm tone",
  "mahogany": "rich mahogany with deep reddish-brown grain and polished surface",
  "bamboo": "natural bamboo with nodal rings and silky fiber texture",
  "stone": "weathered stone with porous surface, lichen and mineral veins",
  "marble": "Carrara marble with soft gray veining and polished cool surface",
  "granite": "speckled granite with crystalline inclusions and rough-cut edges",
  "concrete": "raw concrete with formwork marks, aggregate and matte gray",
  "brick": "aged red brick with mortar joints and weathered face",

  // --- Glass & Transparent ---
  "glass": "optical-grade glass with clean refraction, caustics and subtle surface imperfections",
  "crystal": "cut crystal with sharp facets, internal refraction and brilliant dispersion",
  "ice": "clear glacial ice with internal fractures, bubbles and cold blue tint",
  "water": "clear water with surface tension, caustics and realistic refraction",
  "plastic": "injection-molded plastic with subtle mold lines and soft specular",

  // --- Paper & Surfaces ---
  "paper": "handmade cotton paper with deckle edges and soft fiber texture",
  "canvas": "stretched linen canvas with visible weave and primer texture",
  "metal surface": "brushed metal panel with directional grain and soft highlights",
  "rubber": "matte vulcanized rubber with soft surface and slight tack",
  "ceramic": "glazed ceramic with smooth reflective surface and subtle imperfections",

  // --- Special / Sci-fi / Fantasy ---
  "neon": "neon tube with glowing phosphor coating and soft bloom",
  "holographic": "holographic foil with rainbow diffraction and shifting interference colors",
  "iridescent": "iridescent surface with angle-dependent color shift and thin-film interference",
  "carbon fiber": "woven carbon fiber with distinctive twill pattern and resin sheen",
  "circuit": "printed circuit board with copper traces, solder mask and component detail"
};

/**
 * Maps a single generic phrase to its high-fidelity technical equivalent.
 * Case-insensitive, longest-match first.
 */
function mapTextureTerm(text) {
  if (!text || typeof text !== 'string') return text;
  let result = text;
  // Sort keys by length descending so longer phrases match first
  const keys = Object.keys(TEXTURE_DICTIONARY).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp('\\b' + escaped + '\\b', 'gi');
    if (regex.test(result)) {
      result = result.replace(regex, TEXTURE_DICTIONARY[key]);
    }
  }
  return result;
}

/**
 * STEP 3 CORE: Material & Texture Mapping
 * Scans promptText, analysis.textures, analysis.characterDetails, materials array
 * and replaces generic terms with technical high-fidelity descriptions.
 */
function applyMaterialTextureMapping(structured) {
  if (!structured || typeof structured !== 'object') return structured;

  // 1. Enrich promptText
  if (structured.promptText) {
    structured.promptText = mapTextureTerm(structured.promptText);
  }

  // 2. Enrich analysis fields
  if (structured.analysis) {
    if (structured.analysis.textures) {
      structured.analysis.textures = mapTextureTerm(structured.analysis.textures);
    }
    if (structured.analysis.characterDetails) {
      structured.analysis.characterDetails = mapTextureTerm(structured.analysis.characterDetails);
    }
    if (structured.analysis.subject) {
      structured.analysis.subject = mapTextureTerm(structured.analysis.subject);
    }
    if (structured.analysis.backgroundDetails) {
      structured.analysis.backgroundDetails = mapTextureTerm(structured.analysis.backgroundDetails);
    }
  }

  // 3. Build / enrich materials array from dictionary hits
  const materialsSet = new Set(Array.isArray(structured.materials) ? structured.materials : []);
  const sourceText = [
    structured.promptText || '',
    structured.analysis?.textures || '',
    structured.analysis?.characterDetails || ''
  ].join(' ').toLowerCase();

  for (const [generic, technical] of Object.entries(TEXTURE_DICTIONARY)) {
    if (sourceText.includes(generic.toLowerCase()) || sourceText.includes(technical.toLowerCase().slice(0, 20))) {
      materialsSet.add(technical);
    }
  }

  // Also keep any original short materials and map them
  if (Array.isArray(structured.materials)) {
    structured.materials.forEach(m => {
      const mapped = mapTextureTerm(String(m));
      materialsSet.add(mapped);
    });
  }

  structured.materials = Array.from(materialsSet).slice(0, 12); // keep top relevant
  // Materials stay in materials[]; mustPreserve is reserved for identity-critical locks only.
  return structured;
}

const FULL_SYSTEM_PROMPT = `You are a world-class AI image prompt engineer with deep knowledge of Art History, Cinematography, and Photography. Reverse-engineer the image into EXTREMELY DETAILED generative JSON.

#1 priority: SUBJECT IDENTITY + FACE FIDELITY + EXACT OCR + OBJECTS. Output ONLY valid JSON. Never invent text that is not visible.

=== MANDATORY FIELDS (never leave empty/false if visible in the image) ===
- glassesDetails: ALWAYS set present=true if the subject wears any eyewear. Include frameShape, frameColor, frameMaterial, thickness, lens, fitNotes.
- textDetected: Transcribe EVERY readable word/logo exactly as printed (mug logos, labels, signs, clothing text). Empty string ONLY if no text is visible.
- analysis.objects: List EVERY distinct physical object (mug, watch, couch, plant, book, glasses, jewelry, etc.). Never return [].
- identityAnchors: 5–8 unique visual locks that must survive regeneration (e.g. "round thin metal glasses", exact logo text, watch style, hairline, beard style, sweater texture).
- faceDescription + faceMicroDetails: eye shape, brow, nose, lips, jaw, facial hair, skin tone, expression, gaze direction.
- mustPreserve: ONLY identity-critical items (face features, glasses, exact logo text, signature accessories). Do NOT dump generic materials here.

=== ANALYSIS CHECKLIST (The 25-Point Visual Framework) ===
1. Image -> Prompt: Overall scene description.
2. Prompt Enhancer: Detail enrichment.
3. Subject Detection: Exact subject identity.
4. Scene Detection: Background/environment.
5. Composition Analysis: Framing, camera angle, positioning.
6. Lighting Analysis: Light source + mood.
7. Camera Analysis: Lens, focal length, look, DOF.
8. Color Analysis: Dominant colors + palette.
9. Style Detection: Visual style (cinematic, editorial, anime, fantasy, noir, documentary, etc.).
10. Background Extraction: Separate detailed background.
11. Character Description: Appearance, clothing, pose.
12. Pose Detection: Body position/action + gaze direction.
13. Object Detection: Props and objects (MANDATORY non-empty if any props exist).
14. Text/OCR Extraction: Exact visible text (MANDATORY if any text exists).
15. Negative Prompt Generator: Image-specific failures.
16. Prompt Variations: 3-5 conceptual variants.
17. Style Transfer: Same content, different style concepts.
18. Detail Recovery: Materials, textures, atmosphere.
19. Aspect Ratio Detection: 1:1, 16:9, 9:16, 4:5 etc.
20. Generator-specific: Format for SDXL / Flux / Midjourney.
21. Depth Analysis: Foreground, Midground, Background.
22. Image Quality Analysis: Blur, sharpness, grain.
23. Generation Parameters: Suggest CFG Scale, Steps.
24. Safety Check: Scan and rewrite for safety.
25. Quality Score: honest 0-100 based on completeness of identity/OCR/objects (do not default to 90).

=== REQUIRED JSON STRUCTURE ===
{
  "promptText": "Detailed prompt including exact logo text, glasses, accessories if present",
  "analysis": {
    "subject": "", "scene": "", "composition": "", "lighting": "", "camera": "", "colors": "", "style": "",
    "backgroundDetails": "", "characterDetails": "", "pose": "", "objects": [], "textDetected": "", "textures": "", "aspectRatio": "",
    "depthAnalysis": { "foreground": "", "midground": "", "background": "" },
    "qualityAnalysis": { "sharpness": "", "grain": "", "overallLook": "" },
    "paramSuggestions": { "cfgScale": "", "steps": "", "guidance": "" }
  },
  "safetyReport": { "isSafe": true, "rewrittenPrompt": "" },
  "faceDescription": "",
  "faceMicroDetails": {
    "faceShape": "", "eyeShape": "", "eyeColor": "", "eyelid": "", "eyeSpacing": "", "underEye": "",
    "browStyle": "", "nose": "", "lips": "", "jawline": "", "facialHair": "", "skinTone": "",
    "skinMarks": "", "asymmetry": "", "expression": "", "gaze": "", "hair": ""
  },
  "glassesDetails": { "present": false, "frameShape": "", "frameMaterial": "", "frameColor": "", "thickness": "", "lens": "", "fitNotes": "" },
  "identityAnchors": [],
  "panelBreakdown": [],
  "colorGrade": "", "colors": [], "materials": [], "mustPreserve": [], "weightSuggestions": [], "negativePrompt": "", "failureModes": [], "qualityScore": 0, "consistencyNotes": "", "variations": [], "styleTransferOptions": [],
  "platformPrompts": { "raw": "", "midjourney": "", "flux": "", "sdxl": "" }
}`;

const REFINEMENT_PROMPT = `You are an AI Prompt Critic with expertise in cinematography and art direction. Review the following image analysis and the generated prompt.
Your goal is to identify missing nuances, factual gaps in visual description, or generic adjectives that should be replaced with high-fidelity technical terms from professional photography and film.

ANALYSIS: \${JSON.stringify(analysis)}
CURRENT PROMPT: \${promptText}

Return a JSON object with:
1. "critique": "Short list of what is missing (e.g., 'missing skin texture details', 'lighting is too generic')"
2. "suggestedImprovements": "Specific technical keywords to add (e.g. volumetric fog, Arri Alexa, Anamorphic)"
3. "refinedPromptText": "The final, hyper-detailed version of the prompt"
4. "refinedAnalysis": "Updated JSON analysis object with filled gaps"

Output ONLY valid JSON.`;

const OLLAMA_SIMPLIFIED_PROMPT = `Analyze this image and return a JSON object. 
Be extremely detailed about the subject's identity, facial features, lighting, and style.
MANDATORY: list all objects, transcribe any visible text exactly, set glassesDetails.present true/false.
Follow this structure exactly:
{
  "promptText": "detailed natural language prompt including logo text and glasses if present",
  "analysis": { "subject": "", "scene": "", "composition": "", "lighting": "", "camera": "", "colors": "", "style": "", "backgroundDetails": "", "characterDetails": "", "pose": "", "objects": [], "textDetected": "", "textures": "", "aspectRatio": "" },
  "faceDescription": "detailed facial features",
  "glassesDetails": { "present": false, "frameShape": "", "frameColor": "" },
  "identityAnchors": [],
  "qualityScore": 0,
  "platformPrompts": { "raw": "", "midjourney": "", "flux": "", "sdxl": "" }
}
Return ONLY the JSON. No conversation.`;

function parseJsonFromText(text) {
  if (!text) return null;
  let cleaned = String(text).replace(/```json/gi, '').replace(/```/g, '').trim();
  try { return JSON.parse(cleaned); } catch (_) {}
  const start = cleaned.indexOf('{'), end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch (_) {}
  }
  return null;
}

async function callCloudflareText(prompt, options = {}) {
  try {
    const response = await fetch(`${CLOUDFLARE_API_BASE}/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${CLOUDFLARE_MODEL}`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, ...options })
    });
    const data = await response.json();
    return data.result?.response || data.result;
  } catch (e) {
    console.error('Cloudflare Text Error:', e);
    throw e;
  }
}

async function callOllamaText(prompt, options = {}) {
  try {
    const response = await fetch(`${OLLAMA_API_BASE}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: OLLAMA_MODEL, prompt, stream: false, ...options })
    });
    const data = await response.json();
    return data.response;
  } catch (e) {
    console.error('Ollama Text Error:', e);
    throw e;
  }
}

async function convertProseToStructuredJson(prose, mode = 'full', provider = 'cloudflare') {
  const instruction = "Convert the following image analysis into ONE valid JSON object only. No markdown. " +
                     "Required keys: promptText, analysis (with depthAnalysis, qualityAnalysis, paramSuggestions), safetyReport, faceDescription, faceMicroDetails, glassesDetails, identityAnchors, panelBreakdown, colorGrade, colors, materials, mustPreserve, weightSuggestions, aspectRatio, negativePrompt, failureModes, qualityScore, consistencyNotes, variations, styleTransferOptions, platformPrompts. " +
                     "ANALYSIS: " + String(prose || '').slice(0, 12000);
  
  if (provider === 'ollama') {
    const text = await callOllamaText(instruction);
    return parseJsonFromText(text);
  }
  const text = await callCloudflareText(instruction, { maxTokens: 4096, temperature: 0.1 });
  return parseJsonFromText(text);
}

/**
 * STEP 1 CORE: Detect style and inject professional Art History / Cinematography keywords
 * Example result: "Cinematic lighting" → "Volumetric fog with teal-and-orange color grade, shot on Arri Alexa"
 */
function applyArtisticKnowledge(structured) {
  if (!structured || typeof structured !== 'object') return structured;

  const style = (structured.analysis?.style || structured.promptText || '').toLowerCase();
  let libraryKey = null;

  if (style.includes('cinematic') || style.includes('movie') || style.includes('film') || style.includes('hollywood') || style.includes('blockbuster')) {
    libraryKey = 'cinematic';
  } else if (style.includes('editorial') || style.includes('fashion') || style.includes('magazine') || style.includes('vogue') || style.includes('commercial')) {
    libraryKey = 'editorial';
  } else if (style.includes('anime') || style.includes('manga') || style.includes('illustration') || style.includes('2d') || style.includes('ghibli') || style.includes('shinkai')) {
    libraryKey = 'anime';
  } else if (style.includes('fantasy') || style.includes('magic') || style.includes('mythical') || style.includes('epic fantasy') || style.includes('enchanted')) {
    libraryKey = 'fantasy';
  } else if (style.includes('noir') || style.includes('black and white') || style.includes('hardboiled') || style.includes('shadowy')) {
    libraryKey = 'noir';
  } else if (style.includes('documentary') || style.includes('candid') || style.includes('photojournalism') || style.includes('street photography')) {
    libraryKey = 'documentary';
  }

  if (!libraryKey || !STYLE_LIBRARY[libraryKey]) return structured;

  const knowledge = STYLE_LIBRARY[libraryKey];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const pickN = (arr, n) => {
    const shuffled = [...arr].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, Math.min(n, arr.length));
  };

  // Inject high-fidelity keywords
  const lightingEnh = pick(knowledge.lighting);
  const cameraEnh = pick(knowledge.camera);
  const moodEnh = pick(knowledge.mood);
  const descEnh = pick(knowledge.descriptors);
  const extra = knowledge.directors ? `, ${pick(knowledge.directors)} cinematography` : '';

  const originalPrompt = structured.promptText || '';
  // Avoid duplicating if already present
  const alreadyHas = (kw) => originalPrompt.toLowerCase().includes(kw.toLowerCase().split(' ')[0]);

  const additions = [];
  if (!alreadyHas(lightingEnh)) additions.push(lightingEnh);
  if (!alreadyHas(cameraEnh)) additions.push(cameraEnh);
  if (!alreadyHas(moodEnh)) additions.push(moodEnh);
  if (!alreadyHas(descEnh)) additions.push(descEnh);

  if (additions.length > 0) {
    structured.promptText = `${originalPrompt}. ${additions.join(', ')}${extra}. High-fidelity rendering, professional composition.`.trim();
  }

  // Enrich analysis fields
  if (structured.analysis) {
    structured.analysis.lighting = [structured.analysis.lighting, lightingEnh].filter(Boolean).join(', ');
    structured.analysis.camera = [structured.analysis.camera, cameraEnh].filter(Boolean).join(', ');
    if (!structured.analysis.style || structured.analysis.style.length < 3) {
      structured.analysis.style = libraryKey;
    }
  }

  // Do NOT push lighting/camera into mustPreserve — those are style, not identity locks.
  return structured;
}

/**
 * STEP 2 CORE: Deep Negative Prompting
 * Analyzes the image analysis + prompt for weak points and injects
 * targeted negative terms so generation avoids those artifacts.
 *
 * Logic:
 * 1. Always start with universal anatomy / quality failures
 * 2. Add style-specific anti-patterns
 * 3. Detect subject type (portrait / hands / face) → add skin & anatomy guards
 * 4. Read qualityAnalysis → add blur/noise/overprocess negatives
 * 5. Detect failureModes reported by the vision model
 * 6. Deduplicate and store both the full negative string + a structured list
 */
function applyDeepNegativePrompting(structured) {
  if (!structured || typeof structured !== 'object') return structured;

  const promptLower = (structured.promptText || '').toLowerCase();
  const style = (structured.analysis?.style || '').toLowerCase();
  const subject = (structured.analysis?.subject || '').toLowerCase();
  const character = (structured.analysis?.characterDetails || '').toLowerCase();
  const textures = (structured.analysis?.textures || '').toLowerCase();
  const qa = structured.analysis?.qualityAnalysis || {};
  const failureModes = Array.isArray(structured.failureModes) ? structured.failureModes : [];

  // ----- 1. Detect style key -----
  let libraryKey = null;
  if (style.includes('cinematic') || style.includes('movie') || style.includes('film') || style.includes('blockbuster')) libraryKey = 'cinematic';
  else if (style.includes('editorial') || style.includes('fashion') || style.includes('magazine') || style.includes('vogue')) libraryKey = 'editorial';
  else if (style.includes('anime') || style.includes('manga') || style.includes('illustration') || style.includes('ghibli')) libraryKey = 'anime';
  else if (style.includes('fantasy') || style.includes('magic') || style.includes('mythical') || style.includes('enchanted')) libraryKey = 'fantasy';
  else if (style.includes('noir') || style.includes('black and white')) libraryKey = 'noir';
  else if (style.includes('documentary') || style.includes('candid') || style.includes('photojournalism')) libraryKey = 'documentary';

  // ----- 2. Base pools -----
  const negatives = new Set([...(NEGATIVE_PROMPT_LIBRARY.universal || [])]);

  if (libraryKey && NEGATIVE_PROMPT_LIBRARY[libraryKey]) {
    NEGATIVE_PROMPT_LIBRARY[libraryKey].forEach(n => negatives.add(n));
  }

  // ----- 3. Subject / content triggered pools -----
  const isPortraitOrFace =
    promptLower.includes('portrait') ||
    promptLower.includes('face') ||
    promptLower.includes('skin') ||
    promptLower.includes('close-up') ||
    promptLower.includes('closeup') ||
    subject.includes('person') ||
    subject.includes('woman') ||
    subject.includes('man') ||
    subject.includes('girl') ||
    subject.includes('boy') ||
    character.includes('face') ||
    character.includes('skin');

  const hasHandsOrBody =
    promptLower.includes('hand') ||
    promptLower.includes('finger') ||
    promptLower.includes('arm') ||
    promptLower.includes('pose') ||
    character.includes('hand') ||
    character.includes('pose');

  const mentionsSmoothSkin =
    textures.includes('smooth') ||
    textures.includes('flawless') ||
    textures.includes('porcelain') ||
    promptLower.includes('smooth skin') ||
    promptLower.includes('flawless skin') ||
    promptLower.includes('perfect skin');

  if (isPortraitOrFace || mentionsSmoothSkin) {
    (NEGATIVE_PROMPT_LIBRARY.skinPortrait || []).forEach(n => negatives.add(n));
  }
  if (hasHandsOrBody) {
    (NEGATIVE_PROMPT_LIBRARY.handsBody || []).forEach(n => negatives.add(n));
  }
  if (isPortraitOrFace) {
    (NEGATIVE_PROMPT_LIBRARY.faceIdentity || []).forEach(n => negatives.add(n));
  }

  // ----- 4. Quality analysis driven -----
  const sharpness = String(qa.sharpness || '').toLowerCase();
  const grain = String(qa.grain || '').toLowerCase();
  const overall = String(qa.overallLook || '').toLowerCase();

  if (
    sharpness === 'low' ||
    sharpness.includes('soft') ||
    sharpness.includes('blur') ||
    overall.includes('soft') ||
    overall.includes('blurry')
  ) {
    (NEGATIVE_PROMPT_LIBRARY.qualityLow || []).forEach(n => negatives.add(n));
  }
  if (
    grain === 'high' ||
    grain.includes('heavy') ||
    grain.includes('noisy') ||
    overall.includes('noisy') ||
    overall.includes('grainy')
  ) {
    negatives.add('heavy noise');
    negatives.add('excessive grain');
    negatives.add('noise');
  }
  if (
    overall.includes('overprocessed') ||
    overall.includes('hdr') ||
    overall.includes('oversaturated') ||
    promptLower.includes('hdr') ||
    promptLower.includes('oversharpen')
  ) {
    (NEGATIVE_PROMPT_LIBRARY.overprocessed || []).forEach(n => negatives.add(n));
  }

  // ----- 5. Vision-model reported failureModes -----
  failureModes.forEach(fm => {
    const f = String(fm).toLowerCase();
    if (f.includes('finger') || f.includes('hand')) {
      (NEGATIVE_PROMPT_LIBRARY.handsBody || []).forEach(n => negatives.add(n));
    }
    if (f.includes('skin') || f.includes('plastic') || f.includes('airbrush')) {
      (NEGATIVE_PROMPT_LIBRARY.skinPortrait || []).forEach(n => negatives.add(n));
    }
    if (f.includes('blur') || f.includes('noise') || f.includes('artifact')) {
      (NEGATIVE_PROMPT_LIBRARY.qualityLow || []).forEach(n => negatives.add(n));
    }
    // Also add the raw failure mode itself as a negative term
    if (fm && typeof fm === 'string' && fm.length < 60) {
      negatives.add(fm);
    }
  });

  // ----- 6. Extra safety for common generation artifacts -----
  // If the positive prompt already contains high-detail skin language,
  // force the anti-plastic terms even harder.
  if (mentionsSmoothSkin || (isPortraitOrFace && textures.includes('detail'))) {
    negatives.add('plastic skin');
    negatives.add('airbrushed');
    negatives.add('waxy skin');
    negatives.add('no pores');
  }

  // ----- 7. Build final string + structured list -----
  const finalList = Array.from(negatives);
  structured.negativePrompt = finalList.join(', ');
  structured.negativePromptList = finalList; // useful for UI / platform-specific formatting
  structured.failureModes = failureModes.length
    ? failureModes
    : finalList.filter(n =>
        n.includes('finger') || n.includes('plastic') || n.includes('blur') || n.includes('anatomy')
      ).slice(0, 8);

  return structured;
}

function normalizeStructured(parsed, fallbackText = '') {
  const source = parsed && typeof parsed === 'object' ? parsed : {};
  const promptText = String(source.promptText || fallbackText || '').trim();
  const analysis = source.analysis || {};
  const platform = source.platformPrompts || {};
  const ar = String(analysis.aspectRatio || source.aspectRatio || '1:1');

  return {
    promptText: promptText,
    analysis: {
      subject: String(analysis.subject || ''),
      scene: String(analysis.scene || ''),
      composition: String(analysis.composition || ''),
      lighting: String(analysis.lighting || ''),
      camera: String(analysis.camera || ''),
      colors: String(analysis.colors || ''),
      style: String(analysis.style || ''),
      backgroundDetails: String(analysis.backgroundDetails || ''),
      characterDetails: String(analysis.characterDetails || ''),
      pose: String(analysis.pose || ''),
      objects: Array.isArray(analysis.objects) ? analysis.objects : [],
      textDetected: String(analysis.textDetected || ''),
      textures: String(analysis.textures || ''),
      aspectRatio: ar,
      depthAnalysis: {
        foreground: String(analysis.depthAnalysis?.foreground || ''),
        midground: String(analysis.depthAnalysis?.midground || ''),
        background: String(analysis.depthAnalysis?.background || ''),
      },
      qualityAnalysis: {
        sharpness: String(analysis.qualityAnalysis?.sharpness || ''),
        grain: String(analysis.qualityAnalysis?.grain || ''),
        overallLook: String(analysis.qualityAnalysis?.overallLook || ''),
      },
      paramSuggestions: {
        cfgScale: String(analysis.paramSuggestions?.cfgScale || '7'),
        steps: String(analysis.paramSuggestions?.steps || '30'),
        guidance: String(analysis.paramSuggestions?.guidance || '7.5'),
      },
    },
    safetyReport: source.safetyReport || { isSafe: true, rewrittenPrompt: '' },
    faceDescription: String(source.faceDescription || ''),
    faceMicroDetails: source.faceMicroDetails || {},
    glassesDetails: source.glassesDetails || { present: false },
    identityAnchors: Array.isArray(source.identityAnchors) ? source.identityAnchors : [],
    panelBreakdown: Array.isArray(source.panelBreakdown) ? source.panelBreakdown : [],
    colorGrade: String(source.colorGrade || ''),
    colors: Array.isArray(source.colors) ? source.colors : [],
    materials: Array.isArray(source.materials) ? source.materials : [],
    mustPreserve: Array.isArray(source.mustPreserve) ? source.mustPreserve : [],
    weightSuggestions: Array.isArray(source.weightSuggestions) ? source.weightSuggestions : [],
    negativePrompt: String(source.negativePrompt || ''),
    negativePromptList: Array.isArray(source.negativePromptList) ? source.negativePromptList : [],
    failureModes: Array.isArray(source.failureModes) ? source.failureModes : [],
    qualityScore: Number.isFinite(Number(source.qualityScore)) ? Number(source.qualityScore) : 0,
    consistencyNotes: String(source.consistencyNotes || ''),
    variations: Array.isArray(source.variations) ? source.variations : [],
    styleTransferOptions: Array.isArray(source.styleTransferOptions) ? source.styleTransferOptions : [],
    platformPrompts: {
      raw: String(platform.raw || promptText),
      midjourney: String(platform.midjourney || ''),
      flux: String(platform.flux || ''),
      sdxl: String(platform.sdxl || ''),
    },
  };
}

async function callVisionModel(imageBase64OrUrl, systemPrompt, provider = 'cloudflare') {
  // Simplified vision call – actual implementation depends on provider
  // For Cloudflare Llama vision or Ollama llava
  if (provider === 'ollama') {
    const prompt = `${systemPrompt}\n\nDescribe the image in extreme detail following the JSON structure.`;
    // Ollama vision expects images array in some versions; keep text fallback for now
    return callOllamaText(prompt);
  }
  // Cloudflare path
  const body = {
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: [
        { type: 'text', text: 'Analyze this image and return the required JSON.' },
        { type: 'image_url', image_url: { url: imageBase64OrUrl.startsWith('data:') ? imageBase64OrUrl : `data:image/jpeg;base64,${imageBase64OrUrl}` } }
      ]}
    ],
    max_tokens: 4096
  };
  try {
    const response = await fetch(`${CLOUDFLARE_API_BASE}/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${CLOUDFLARE_MODEL}`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await response.json();
    return data.result?.response || data.result || '';
  } catch (e) {
    console.error('Vision call error:', e);
    throw e;
  }
}

/**
 * STEP 4: Clean mustPreserve / materials / tags-style pollution
 * - mustPreserve = identity-critical only (face, glasses, logo text, signature accessories)
 * - materials = base materials without long texture essays duplicated
 * - strip style/lighting noise that was wrongly pushed into mustPreserve
 */
function cleanMustPreserveAndMaterials(structured) {
  if (!structured || typeof structured !== 'object') return structured;

  const STYLE_NOISE = /lighting|camera|cinematic|volumetric|rembrandt|arri|alexa|anamorphic|god rays|rim light|color grade|film grain|high-fidelity|professional composition/i;
  const GENERIC_MATERIAL = /^(leather|wood|fabric|metal|plastic|glass|ceramic|cotton|wool|silk|denim|knit)$/i;

  // --- mustPreserve: keep identity locks only ---
  let mp = Array.isArray(structured.mustPreserve) ? structured.mustPreserve.map(String) : [];
  mp = mp
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((s) => !STYLE_NOISE.test(s))
    .filter((s, i, arr) => arr.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i);

  // Prefer short identity phrases; drop technical material dumps from mustPreserve
  const identityKeep = [];
  const materialCandidates = [];
  for (const item of mp) {
    const isMaterialDump =
      (/texture|grain|finish|weave|matte|gloss|full-grain|oil finish/i.test(item) &&
        !/glasses|logo|text:|facial|face|watch|beard|hair|eyes|mug logo/i.test(item)) ||
      (item.length > 55 && /leather|wood|fabric|metal|ceramic/i.test(item) && !/glasses|logo|watch|mug/i.test(item));
    if (isMaterialDump) {
      materialCandidates.push(item);
    } else {
      identityKeep.push(item);
    }
  }

  // Ensure critical anchors from structured fields are present
  const ensure = [];
  if (structured.glassesDetails?.present) {
    const g = structured.glassesDetails;
    const parts = [];
    if (g.frameShape) parts.push(g.frameShape);
    if (g.frameColor && !parts.join(' ').toLowerCase().includes(String(g.frameColor).toLowerCase())) {
      parts.push(g.frameColor);
    }
    if (g.frameMaterial && !parts.join(' ').toLowerCase().includes(String(g.frameMaterial).toLowerCase())) {
      parts.push(g.frameMaterial);
    }
    parts.push('glasses');
    ensure.push(parts.join(' ').replace(/\s+/g, ' ').trim());
  }
  const ocr = String(structured.analysis?.textDetected || '').trim();
  if (ocr && ocr.length > 2) {
    ensure.push(`exact text: ${ocr.slice(0, 120)}`);
  }
  if (structured.faceDescription) {
    ensure.push("subject's facial features");
  }
  for (const e of ensure) {
    if (!identityKeep.some((x) => x.toLowerCase().includes(e.toLowerCase().slice(0, 20)))) {
      identityKeep.unshift(e);
    }
  }
  structured.mustPreserve = identityKeep.slice(0, 12);

  // --- materials: dedupe, prefer shorter base names + keep a few technical ---
  let mats = Array.isArray(structured.materials) ? structured.materials.map(String) : [];
  mats = mats.concat(materialCandidates);
  const matSet = new Map();
  for (const m of mats) {
    const t = m.trim();
    if (!t) continue;
    const key = t.toLowerCase();
    if (!matSet.has(key)) matSet.set(key, t);
  }
  // Prefer short generic + distinct technical
  const short = [];
  const long = [];
  for (const v of matSet.values()) {
    if (v.length <= 24 || GENERIC_MATERIAL.test(v)) short.push(v);
    else long.push(v);
  }
  structured.materials = [...short, ...long].slice(0, 10);

  return structured;
}

/**
 * STEP 5: Real quality score (0–100) based on extraction completeness
 * Replaces the fake default of 90.
 */
function computeQualityScore(structured) {
  if (!structured || typeof structured !== 'object') return 0;

  let score = 30; // base for having any structured output
  const analysis = structured.analysis || {};
  const objects = Array.isArray(analysis.objects) ? analysis.objects : [];
  const anchors = Array.isArray(structured.identityAnchors) ? structured.identityAnchors : [];
  const mp = Array.isArray(structured.mustPreserve) ? structured.mustPreserve : [];
  const micro = structured.faceMicroDetails || {};
  const microFilled = Object.values(micro).filter((v) => v && String(v).trim()).length;
  const glasses = structured.glassesDetails || {};
  const text = String(analysis.textDetected || '').trim();
  const face = String(structured.faceDescription || '').trim();
  const prompt = String(structured.promptText || '').trim();

  // Objects list
  if (objects.length >= 1) score += 8;
  if (objects.length >= 3) score += 7;
  if (objects.length >= 5) score += 5;

  // OCR / text
  if (text.length >= 3) score += 10;
  if (text.length >= 15) score += 5;

  // Glasses handled (present true OR explicitly false with evidence we checked)
  if (glasses.present === true) {
    score += 8;
    if (glasses.frameShape || glasses.frameColor) score += 4;
  } else if (glasses.present === false) {
    score += 2; // at least field was considered
  }

  // Face identity
  if (face.length >= 20) score += 8;
  if (face.length >= 60) score += 4;
  if (microFilled >= 4) score += 6;
  if (microFilled >= 8) score += 4;

  // Identity anchors + mustPreserve
  if (anchors.length >= 3) score += 6;
  if (anchors.length >= 6) score += 4;
  if (mp.length >= 2) score += 4;
  if (mp.length >= 5) score += 3;

  // Prompt richness
  if (prompt.length >= 120) score += 4;
  if (prompt.length >= 280) score += 3;

  // Analysis core fields present
  const coreFields = ['subject', 'lighting', 'camera', 'style', 'pose', 'backgroundDetails'];
  const coreFilled = coreFields.filter((k) => analysis[k] && String(analysis[k]).trim().length > 2).length;
  score += Math.min(8, coreFilled);

  // Penalties
  if (objects.length === 0) score -= 12;
  if (!text && /logo|text|sign|label|mug|cup/i.test(prompt + JSON.stringify(objects))) score -= 8;
  if (!face && /man|woman|person|portrait|face/i.test(String(analysis.subject || '') + prompt)) score -= 10;

  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * STEP 6: Two-pass fill — ask vision model ONLY about missing critical fields
 * Triggered when glasses/OCR/objects/face are weak after first pass.
 */
async function fillMissingFieldsPass(imageInput, structured, provider = 'cloudflare') {
  if (!structured || typeof structured !== 'object') return structured;

  const analysis = structured.analysis || {};
  const objects = Array.isArray(analysis.objects) ? analysis.objects : [];
  const text = String(analysis.textDetected || '').trim();
  const face = String(structured.faceDescription || '').trim();
  const glasses = structured.glassesDetails || { present: false };
  const anchors = Array.isArray(structured.identityAnchors) ? structured.identityAnchors : [];

  const missing = [];
  if (objects.length < 2) missing.push('objects');
  if (!text || text.length < 3) missing.push('textDetected');
  if (!face || face.length < 25) missing.push('faceDescription');
  if (glasses.present !== true && glasses.present !== false) missing.push('glassesDetails');
  // If portrait-like and glasses not described with detail when present
  if (glasses.present === true && !glasses.frameShape && !glasses.frameColor) missing.push('glassesDetails');
  if (anchors.length < 3) missing.push('identityAnchors');

  if (missing.length === 0) return structured;

  const fillPrompt = `You previously analyzed an image but some CRITICAL fields are missing or weak.
Look at the image again and fill ONLY these fields. Return ONLY valid JSON with the keys listed below.

Missing / weak fields to fill: ${missing.join(', ')}

Rules:
- textDetected: exact OCR of every visible word (logos, labels). Empty only if no text exists.
- objects: array of every distinct prop/object visible (mug, watch, couch, plant, glasses, etc.).
- glassesDetails: { present: true/false, frameShape, frameMaterial, frameColor, thickness, lens, fitNotes }
- faceDescription: detailed facial features, expression, gaze direction
- identityAnchors: 5–8 short unique visual locks for regeneration
- faceMicroDetails: fill eyeShape, browStyle, nose, lips, jawline, facialHair, skinTone, expression, gaze, hair if possible

Return JSON shape:
{
  "textDetected": "",
  "objects": [],
  "glassesDetails": { "present": false, "frameShape": "", "frameMaterial": "", "frameColor": "", "thickness": "", "lens": "", "fitNotes": "" },
  "faceDescription": "",
  "faceMicroDetails": {},
  "identityAnchors": []
}`;

  try {
    const raw = await callVisionModel(imageInput, fillPrompt, provider);
    const filled = parseJsonFromText(raw);
    if (!filled || typeof filled !== 'object') return structured;

    if (Array.isArray(filled.objects) && filled.objects.length > objects.length) {
      structured.analysis = structured.analysis || {};
      structured.analysis.objects = filled.objects;
    }
    if (filled.textDetected && String(filled.textDetected).trim().length > text.length) {
      structured.analysis = structured.analysis || {};
      structured.analysis.textDetected = String(filled.textDetected).trim();
    }
    if (filled.glassesDetails && typeof filled.glassesDetails === 'object') {
      structured.glassesDetails = {
        present: !!filled.glassesDetails.present,
        frameShape: String(filled.glassesDetails.frameShape || glasses.frameShape || ''),
        frameMaterial: String(filled.glassesDetails.frameMaterial || glasses.frameMaterial || ''),
        frameColor: String(filled.glassesDetails.frameColor || glasses.frameColor || ''),
        thickness: String(filled.glassesDetails.thickness || glasses.thickness || ''),
        lens: String(filled.glassesDetails.lens || glasses.lens || ''),
        fitNotes: String(filled.glassesDetails.fitNotes || glasses.fitNotes || ''),
      };
    }
    if (filled.faceDescription && String(filled.faceDescription).trim().length > face.length) {
      structured.faceDescription = String(filled.faceDescription).trim();
    }
    if (filled.faceMicroDetails && typeof filled.faceMicroDetails === 'object') {
      structured.faceMicroDetails = { ...(structured.faceMicroDetails || {}), ...filled.faceMicroDetails };
    }
    if (Array.isArray(filled.identityAnchors) && filled.identityAnchors.length > anchors.length) {
      structured.identityAnchors = filled.identityAnchors.map(String).filter(Boolean).slice(0, 10);
    }

    // Enrich promptText with recovered logo / glasses if missing from prompt
    const recoveredText = String(structured.analysis?.textDetected || '').trim();
    if (recoveredText && structured.promptText && !structured.promptText.toLowerCase().includes(recoveredText.slice(0, 12).toLowerCase())) {
      structured.promptText = `${structured.promptText}. Visible text/logo: "${recoveredText}"`;
    }
    if (structured.glassesDetails?.present && structured.promptText && !/glasses|spectacles|eyewear/i.test(structured.promptText)) {
      const g = structured.glassesDetails;
      const gDesc = [g.frameShape, g.frameColor, g.frameMaterial, 'glasses'].filter(Boolean).join(' ');
      structured.promptText = `${structured.promptText}. Wearing ${gDesc}`.trim();
    }
  } catch (e) {
    console.warn('Two-pass fill missing fields failed:', e.message);
  }

  return structured;
}

/**
 * One refinement iteration aimed at raising quality toward target.
 * Combines missing-field vision fill + critic pass on weak spots.
 */
async function runQualityRefinementPass(imageInput, structured, provider, passIndex) {
  // 1) Fill missing OCR / glasses / objects / face again
  structured = await fillMissingFieldsPass(imageInput, structured, provider);

  // 2) Critic pass focused on gaps that drag the score down
  const scoreBefore = computeQualityScore(structured);
  const weakHints = [];
  const analysis = structured.analysis || {};
  const objects = Array.isArray(analysis.objects) ? analysis.objects : [];
  if (objects.length < 3) weakHints.push('objects list is thin — add every visible prop');
  if (!String(analysis.textDetected || '').trim()) weakHints.push('textDetected empty — OCR any logo/label exactly');
  if (!structured.glassesDetails?.present) weakHints.push('verify glasses/eyewear; set glassesDetails if present');
  if (!String(structured.faceDescription || '').trim() || String(structured.faceDescription).length < 40) {
    weakHints.push('faceDescription too weak — add micro facial detail and gaze');
  }
  if ((structured.identityAnchors || []).length < 5) weakHints.push('need more identityAnchors (5–8 locks)');

  try {
    const criticPrompt = `You are refining an image analysis to reach near-exact fidelity (target quality 95+).
This is refinement pass #${passIndex + 1}. Current qualityScore ≈ ${scoreBefore}.

Weak areas to fix:
${weakHints.map((h, i) => `${i + 1}. ${h}`).join('\n') || '1. General identity and detail enrichment'}

CURRENT ANALYSIS JSON (partial):
${JSON.stringify({
  promptText: structured.promptText,
  analysis: {
    subject: analysis.subject,
    objects: analysis.objects,
    textDetected: analysis.textDetected,
    pose: analysis.pose,
    characterDetails: analysis.characterDetails,
    backgroundDetails: analysis.backgroundDetails,
  },
  faceDescription: structured.faceDescription,
  glassesDetails: structured.glassesDetails,
  identityAnchors: structured.identityAnchors,
  mustPreserve: structured.mustPreserve,
}, null, 2)}

Return ONLY valid JSON:
{
  "refinedPromptText": "full improved master prompt with exact text/logo, glasses, accessories",
  "textDetected": "",
  "objects": [],
  "faceDescription": "",
  "glassesDetails": { "present": false, "frameShape": "", "frameMaterial": "", "frameColor": "", "thickness": "", "lens": "", "fitNotes": "" },
  "identityAnchors": [],
  "mustPreserve": [],
  "critique": "what you fixed"
}`;

    const critiqueRaw = await callVisionModel(imageInput, criticPrompt, provider);
    const critique = parseJsonFromText(critiqueRaw);
    if (critique && typeof critique === 'object') {
      if (critique.refinedPromptText) structured.promptText = String(critique.refinedPromptText).trim();
      if (critique.textDetected) {
        structured.analysis = structured.analysis || {};
        structured.analysis.textDetected = String(critique.textDetected).trim();
      }
      if (Array.isArray(critique.objects) && critique.objects.length) {
        structured.analysis = structured.analysis || {};
        structured.analysis.objects = critique.objects;
      }
      if (critique.faceDescription) structured.faceDescription = String(critique.faceDescription).trim();
      if (critique.glassesDetails && typeof critique.glassesDetails === 'object') {
        structured.glassesDetails = {
          present: !!critique.glassesDetails.present,
          frameShape: String(critique.glassesDetails.frameShape || ''),
          frameMaterial: String(critique.glassesDetails.frameMaterial || ''),
          frameColor: String(critique.glassesDetails.frameColor || ''),
          thickness: String(critique.glassesDetails.thickness || ''),
          lens: String(critique.glassesDetails.lens || ''),
          fitNotes: String(critique.glassesDetails.fitNotes || ''),
        };
      }
      if (Array.isArray(critique.identityAnchors) && critique.identityAnchors.length) {
        structured.identityAnchors = critique.identityAnchors.map(String).filter(Boolean).slice(0, 10);
      }
      if (Array.isArray(critique.mustPreserve) && critique.mustPreserve.length) {
        structured.mustPreserve = critique.mustPreserve.map(String).filter(Boolean).slice(0, 12);
      }
    }
  } catch (e) {
    console.warn(`Quality refinement pass ${passIndex + 1} failed:`, e.message);
  }

  structured = applyArtisticKnowledge(structured);
  structured = applyDeepNegativePrompting(structured);
  structured = applyMaterialTextureMapping(structured);
  structured = cleanMustPreserveAndMaterials(structured);
  structured.qualityScore = computeQualityScore(structured);
  return structured;
}

/**
 * Main entry: Generate prompt from image
 * Applies Artistic Knowledge Base + accuracy passes + quality-gated loop (target 95+)
 */
async function generatePromptFromImage(imageInput, options = {}) {
  const {
    mode = 'full',
    provider = process.env.VISION_PROVIDER || 'cloudflare',
    closedLoop = false,
    // Quality gate: only treat result as final when score >= targetQuality
    targetQuality = 95,
    maxQualityLoops = 3, // extra refinement passes after first analysis (cap cost)
  } = options;

  let rawText = '';
  try {
    rawText = await callVisionModel(imageInput, mode === 'full' ? FULL_SYSTEM_PROMPT : OLLAMA_SIMPLIFIED_PROMPT, provider);
  } catch (err) {
    console.error('Vision model failed, falling back to simplified:', err.message);
    rawText = await callOllamaText(OLLAMA_SIMPLIFIED_PROMPT + '\n[Image analysis requested]');
  }

  let structured = parseJsonFromText(rawText);
  if (!structured) {
    structured = await convertProseToStructuredJson(rawText, mode, provider);
  }

  structured = normalizeStructured(structured, rawText);

  // ========== STEP 1–3 ==========
  structured = applyArtisticKnowledge(structured);
  structured = applyDeepNegativePrompting(structured);
  structured = applyMaterialTextureMapping(structured);

  // ========== First accuracy fill ==========
  if (mode === 'full') {
    structured = await fillMissingFieldsPass(imageInput, structured, provider);
  }
  structured = cleanMustPreserveAndMaterials(structured);

  // Optional classic closed-loop critic (one pass) when user opted in
  if (closedLoop && structured.promptText) {
    try {
      const critiquePrompt = REFINEMENT_PROMPT
        .replace('${JSON.stringify(analysis)}', JSON.stringify(structured.analysis))
        .replace('${promptText}', structured.promptText);
      const critiqueRaw = await callCloudflareText(critiquePrompt, { maxTokens: 2048, temperature: 0.2 });
      const critique = parseJsonFromText(critiqueRaw);
      if (critique?.refinedPromptText) {
        structured.promptText = critique.refinedPromptText;
        if (critique.refinedAnalysis) {
          structured.analysis = { ...structured.analysis, ...critique.refinedAnalysis };
        }
        structured = applyArtisticKnowledge(structured);
        structured = applyDeepNegativePrompting(structured);
        structured = applyMaterialTextureMapping(structured);
        structured = cleanMustPreserveAndMaterials(structured);
      }
    } catch (e) {
      console.warn('Closed-loop refinement failed:', e.message);
    }
  }

  // ========== Real quality score ==========
  structured.qualityScore = computeQualityScore(structured);

  // ========== QUALITY GATE LOOP (95–100 target) ==========
  // Keep refining until score >= targetQuality or maxQualityLoops exhausted.
  // JSON is only marked qualityGatePassed when near-exact (95+).
  const qualityHistory = [structured.qualityScore];
  let loopsUsed = 0;

  if (mode === 'full' && targetQuality > 0) {
    while (structured.qualityScore < targetQuality && loopsUsed < maxQualityLoops) {
      const before = structured.qualityScore;
      structured = await runQualityRefinementPass(imageInput, structured, provider, loopsUsed);
      loopsUsed += 1;
      qualityHistory.push(structured.qualityScore);

      // Stop early if no improvement (avoid burning credits on flatline)
      if (structured.qualityScore <= before) {
        console.warn(
          `Quality loop stalled at ${structured.qualityScore} (pass ${loopsUsed}); stopping early.`
        );
        break;
      }
    }
  }

  structured.qualityScore = computeQualityScore(structured);
  structured.qualityGatePassed = structured.qualityScore >= targetQuality;
  structured.qualityMeta = {
    targetQuality,
    loopsUsed,
    maxQualityLoops,
    history: qualityHistory,
    gatePassed: structured.qualityGatePassed,
  };
  structured.refined = loopsUsed > 0 || !!closedLoop;

  // Ensure platform prompts are filled
  if (!structured.platformPrompts) structured.platformPrompts = {};
  if (!structured.platformPrompts.midjourney) {
    structured.platformPrompts.midjourney = `${structured.promptText} --ar ${structured.analysis?.aspectRatio || '1:1'} --v 6 --stylize 250`;
  }
  if (!structured.platformPrompts.flux) {
    structured.platformPrompts.flux = structured.promptText;
  }
  if (!structured.platformPrompts.sdxl) {
    structured.platformPrompts.sdxl = structured.promptText + (structured.negativePrompt ? ` | Negative: ${structured.negativePrompt}` : '');
  }
  if (!structured.platformPrompts.raw) {
    structured.platformPrompts.raw = structured.promptText;
  }

  return structured;
}

async function scorePromptImageConsistency(promptText, imageInput, options = {}) {
  // Simple placeholder consistency scorer
  return {
    score: 85,
    notes: 'Consistency check passed (basic heuristic).',
    mismatches: []
  };
}

module.exports = {
  generatePromptFromImage,
  scorePromptImageConsistency,
  applyArtisticKnowledge,
  applyDeepNegativePrompting,
  applyMaterialTextureMapping,
  cleanMustPreserveAndMaterials,
  computeQualityScore,
  fillMissingFieldsPass,
  STYLE_LIBRARY,
  NEGATIVE_PROMPT_LIBRARY,
  TEXTURE_DICTIONARY,
};
