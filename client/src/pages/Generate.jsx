import { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import SavePromptModal from '../components/SavePromptModal';
import GenerateImageModal from '../components/GenerateImageModal';

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

const emptyForm = () => ({
  promptText: '', subject: '', style: '', lighting: '', mood: '', camera: '',
  additionalDetails: '', faceDescription: '', identityAnchors: '', panelBreakdownText: '',
  negativePrompt: '', colors: '', materials: '', mustPreserve: '', objects: '',
  weightSuggestions: '', aspectRatio: '', consistencyNotes: '', platformRaw: '',
  platformMidjourney: '', platformFlux: '', platformSdxl: '', scene: '',
  backgroundDetails: '', characterDetails: '', pose: '', textDetected: '',
  textures: '', variations: '', styleTransfer: '',
});

function promptToForm(p) {
  if (!p) return emptyForm();
  const panels = Array.isArray(p.panelBreakdown) ? p.panelBreakdown : [];
  const panelText = panels.map((panel, i) => {
    const idx = panel.panelIndex ?? i + 1;
    return [`Panel ${idx}`, panel.position && `pos: ${panel.position}`, panel.crop && `crop: ${panel.crop}`, panel.poseExpression && `pose: ${panel.poseExpression}`, panel.clothing && `cloth: ${panel.clothing}`, panel.background && `bg: ${panel.background}`].filter(Boolean).join(' | ');
  }).join('\n');

  const analysis = p.analysis || {};
  return {
    ...emptyForm(),
    promptText: p.promptText || '',
    subject: analysis.subject || p.subject || '',
    style: analysis.style || p.style || '',
    lighting: analysis.lighting || p.lighting || '',
    mood: p.mood || '',
    camera: analysis.camera || p.camera || '',
    additionalDetails: p.additionalDetails || '',
    faceDescription: p.faceDescription || '',
    identityAnchors: Array.isArray(p.identityAnchors) ? p.identityAnchors.join('\n') : p.identityAnchors || '',
    panelBreakdownText: panelText,
    negativePrompt: p.negativePrompt || '',
    colors: Array.isArray(p.colors) ? p.colors.join(', ') : p.colors || '',
    materials: Array.isArray(p.materials) ? p.materials.join(', ') : p.materials || '',
    mustPreserve: Array.isArray(p.mustPreserve) ? p.mustPreserve.join(', ') : p.mustPreserve || '',
    objects: Array.isArray(p.objects) ? p.objects.join(', ') : p.objects || '',
    weightSuggestions: Array.isArray(p.weightSuggestions) ? p.weightSuggestions.join(', ') : p.weightSuggestions || '',
    aspectRatio: analysis.aspectRatio || p.aspectRatio || '',
    consistencyNotes: p.consistencyNotes || '',
    platformRaw: p.platformPrompts?.raw || p.promptText || '',
    platformMidjourney: p.platformPrompts?.midjourney || '',
    platformFlux: p.platformPrompts?.flux || '',
    platformSdxl: p.platformPrompts?.sdxl || '',
    scene: analysis.scene || '',
    backgroundDetails: analysis.backgroundDetails || '',
    characterDetails: analysis.characterDetails || '',
    pose: analysis.pose || '',
    textDetected: analysis.textDetected || '',
    textures: analysis.textures || '',
    variations: Array.isArray(p.variations) ? p.variations.join('\n') : p.variations || '',
    styleTransfer: Array.isArray(p.styleTransferOptions) ? p.styleTransferOptions.join('\n') : p.styleTransferOptions || '',
  };
}

function Field({ label, name, value, onChange, rows, placeholder }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider ml-1">{label}</label>
      {rows ? (
        <textarea name={name} value={value || ''} onChange={onChange} rows={rows} placeholder={placeholder} className="w-full px-3 py-2 bg-slate-800/50 border border-white/5 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all placeholder-slate-600 resize-none" />
      ) : (
        <input name={name} value={value || ''} onChange={onChange} placeholder={placeholder} className="w-full px-3 py-2 bg-slate-800/50 border border-white/5 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all placeholder-slate-600" />
      )}
    </div>
  );
}

export default function Generate() {
  const auth = useAuth();
  const user = auth?.user;
  const logout = auth?.logout;
  const navigate = useNavigate();
  const inputRef = useRef(null);

  const [preview, setPreview] = useState(null);
  const [imageData, setImageData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [closedLoop, setClosedLoop] = useState(false);
  const [mode, setMode] = useState('full');
  const [provider, setProvider] = useState('cloudflare');
  const [dragOver, setDragOver] = useState(false);
  const [platformTab, setPlatformTab] = useState('raw');
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedPrompt, setSavedPrompt] = useState(null);
  const [showGenModal, setShowGenModal] = useState(false);
  const [tweaking, setTweaking] = useState(false);
  const [customTweak, setCustomTweak] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [progressStage, setProgressStage] = useState('');

  // Interactive Tweak presets — expectedBoost is heuristic % lift for match/quality feel
  const TWEAK_PRESETS = [
    { id: 'detail', label: 'More Detail', instruction: 'Add more fine visual detail, texture, and micro surface fidelity', category: 'fidelity', expectedBoost: 6, helps: ['detail', 'texture', 'materials'] },
    { id: 'identity', label: 'Lock Identity', instruction: 'Strengthen face identity locks, glasses, exact logo text, and unique accessories so the subject matches closer', category: 'fidelity', expectedBoost: 8, helps: ['face', 'glasses', 'logo', 'identity'] },
    { id: 'ocr', label: 'Exact Text / Logo', instruction: 'Ensure every visible logo and text is transcribed exactly into the prompt and mustPreserve', category: 'fidelity', expectedBoost: 7, helps: ['logo', 'text', 'ocr'] },
    { id: 'dramatic', label: 'More Dramatic', instruction: 'Make it more dramatic and cinematic with stronger contrast', category: 'mood', expectedBoost: 3, helps: ['mood', 'lighting'] },
    { id: 'golden', label: 'Golden Hour', instruction: 'Change lighting to Golden Hour warm sunlight', category: 'lighting', expectedBoost: 4, helps: ['lighting'] },
    { id: 'softer', label: 'Softer Mood', instruction: 'Make the mood softer, gentler and more serene', category: 'mood', expectedBoost: 3, helps: ['mood'] },
    { id: 'cinematic', label: 'Cinematic', instruction: 'Add cinematic color grading, film look, and motivated lighting', category: 'style', expectedBoost: 4, helps: ['style', 'lighting', 'color'] },
    { id: 'darker', label: 'Darker / Moody', instruction: 'Make it darker and more moody with low-key lighting', category: 'lighting', expectedBoost: 3, helps: ['lighting', 'mood'] },
    { id: 'brighter', label: 'Brighter', instruction: 'Make it brighter and more vibrant', category: 'lighting', expectedBoost: 3, helps: ['lighting'] },
    { id: 'minimal', label: 'Minimalist', instruction: 'Simplify composition toward a clean minimalist look', category: 'style', expectedBoost: 2, helps: ['style', 'composition'] },
    { id: 'neon', label: 'Neon Cyberpunk', instruction: 'Shift lighting and color grade toward neon cyberpunk night city glow', category: 'style', expectedBoost: 3, helps: ['lighting', 'color', 'style'] },
    { id: 'film', label: '35mm Film', instruction: 'Add authentic 35mm film stock look, subtle grain, and natural color science', category: 'style', expectedBoost: 4, helps: ['style', 'texture'] },
    { id: 'portrait', label: 'Studio Portrait', instruction: 'Refine as a professional studio portrait with soft key light and clean background separation', category: 'lighting', expectedBoost: 4, helps: ['lighting', 'face'] },
    { id: 'texture', label: 'Material Focus', instruction: 'Emphasize accurate materials and surface textures (leather grain, knit fabric, metal, ceramic)', category: 'fidelity', expectedBoost: 5, helps: ['materials', 'texture', 'detail'] },
    { id: 'pose', label: 'Pose / Gaze Lock', instruction: 'Lock body pose, hand position, and exact gaze direction more precisely', category: 'fidelity', expectedBoost: 5, helps: ['pose', 'identity'] },
    { id: 'bg', label: 'Background Depth', instruction: 'Enrich background environment detail and depth separation without changing the subject', category: 'fidelity', expectedBoost: 4, helps: ['background', 'detail'] },
  ];

  const getTweakRecommendations = () => {
    const score = Number(meta?.qualityScore) || 0;
    const text = `${form.promptText} ${form.lighting} ${form.mood} ${form.style} ${form.faceDescription} ${form.subject}`.toLowerCase();
    const gaps = [];
    if (!form.faceDescription || form.faceDescription.length < 40) gaps.push('face', 'identity');
    if (!/glasses|spectacles|eyewear/.test(text)) gaps.push('glasses', 'identity');
    if (!form.lighting || form.lighting.length < 8) gaps.push('lighting');
    if (!form.mood) gaps.push('mood');
    if (!form.style || form.style.length < 4) gaps.push('style');
    if (score > 0 && score < 95) gaps.push('detail', 'identity', 'texture');
    if (!/logo|text:|somyalaya|[a-z]{4,}/i.test(form.promptText || '')) gaps.push('logo', 'ocr', 'text');

    return TWEAK_PRESETS.map((p) => {
      const overlap = p.helps.filter((h) => gaps.includes(h)).length;
      const recommended = overlap > 0 || (score > 0 && score < 92 && p.category === 'fidelity');
      const priority = recommended ? overlap * 10 + p.expectedBoost : p.expectedBoost;
      return { ...p, recommended, priority, projectedScore: Math.min(100, score + p.expectedBoost) };
    }).sort((a, b) => b.priority - a.priority);
  };

  const hasResult = Boolean(form.promptText);
  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Invalid image format'); return; }
    if (file.size > 12 * 1024 * 1024) { setError('Image too large (max 12MB)'); return; }
    setError('');
    setMeta(null);
    setSavedPrompt(null);
    setForm(emptyForm());
    try {
      const dataUrl = await fileToDataUrl(file);
      setPreview(dataUrl);
      setImageData(dataUrl);
    } catch { setError('Could not read file'); }
  };

  const handleGeneratePrompt = async () => {
    if (!imageData) { setError('Upload an image first'); return; }
    setLoading(true);
    setError('');
    setProgressPct(0);
    setProgressStage('Uploading & starting analysis…');

    // Live progress stages while server runs analysis + quality loops + built-in enhance
    const stages = [
      { pct: 12, label: 'Vision analysis — subject & scene…' },
      { pct: 28, label: 'Identity / OCR / objects extraction…' },
      { pct: 45, label: 'Quality refinement loop…' },
      { pct: 62, label: 'Filling missing fidelity fields…' },
      { pct: 78, label: 'Built-in enhance pass…' },
      { pct: 90, label: 'Scoring match %…' },
    ];
    let stageIdx = 0;
    setProgressPct(stages[0].pct);
    setProgressStage(stages[0].label);
    const progressTimer = setInterval(() => {
      stageIdx = Math.min(stageIdx + 1, stages.length - 1);
      setProgressPct(stages[stageIdx].pct);
      setProgressStage(stages[stageIdx].label);
    }, 2200);

    try {
      const data = await api.generatePrompt(imageData, true, {
        mode,
        provider,
        closedLoop: mode === 'full' ? closedLoop : false,
        targetQuality: 95,
        maxQualityLoops: 3,
      });
      clearInterval(progressTimer);
      setProgressPct(100);
      setProgressStage('Complete');

      const p = data.prompt || {};
      const gatePassed = data.qualityGatePassed ?? (p.qualityGatePassed ?? (Number(p.qualityScore) >= 95));
      const enhancement = data.enhancement || data.qualityMeta?.enhancement || null;
      setForm(promptToForm(p));
      setMeta({
        qualityScore: p.qualityScore ?? data.qualityScore,
        refined: p.refined,
        isDuplicate: data.isDuplicate,
        creditsRemaining: '∞',
        thumbnail: data.thumbnail,
        imageHash: data.imageHash,
        extractionMode: p.mode || p.extractionMode || mode,
        qualityGatePassed: gatePassed,
        qualityMeta: data.qualityMeta || p.qualityMeta || null,
        enhancement,
      });

      // Auto-save first enhanced output (forceSave bypasses 95% store gate)
      try {
        setSaving(true);
        const payload = {
          promptText: p.promptText || '',
          subject: p.subject || p.analysis?.subject || '',
          style: p.style || p.analysis?.style || '',
          lighting: p.lighting || p.analysis?.lighting || '',
          mood: p.mood || '',
          camera: p.camera || p.analysis?.camera || '',
          additionalDetails: p.additionalDetails || '',
          faceDescription: p.faceDescription || '',
          identityAnchors: Array.isArray(p.identityAnchors) ? p.identityAnchors : [],
          panelBreakdown: p.panelBreakdown || [],
          negativePrompt: p.negativePrompt || '',
          colors: p.colors || [],
          materials: p.materials || [],
          mustPreserve: p.mustPreserve || [],
          objects: p.objects || p.analysis?.objects || [],
          weightSuggestions: p.weightSuggestions || [],
          aspectRatio: p.aspectRatio || p.analysis?.aspectRatio || '',
          consistencyNotes: p.consistencyNotes || '',
          platformPrompts: p.platformPrompts || { raw: p.promptText },
          extractionMode: p.mode || p.extractionMode || mode,
          refined: !!p.refined || !!p.enhancedOnGenerate,
          qualityScore: p.qualityScore ?? data.qualityScore ?? null,
          imageHash: data.imageHash || null,
          thumbnailUrl: data.thumbnail?.url || '',
          tags: [],
          forceSave: true,
        };
        const saved = await api.createPrompt(payload);
        setSavedPrompt(saved.prompt);
      } catch (saveErr) {
        console.warn('Auto-save failed:', saveErr.message);
        setShowSaveModal(true);
      } finally {
        setSaving(false);
      }
    } catch (err) {
      clearInterval(progressTimer);
      setError(err.message || 'Failed to generate prompt');
    } finally {
      setLoading(false);
    }
  };

  const handleEnhance = async () => {
    if (!form.promptText.trim()) return;
    setEnhancing(true);
    try {
      const data = await api.enhancePrompt(form.promptText);
      setForm(prev => ({ ...prev, promptText: data.enhanced, platformRaw: data.enhanced }));
    } catch (err) { setError(err.message || 'Enhance failed'); } finally { setEnhancing(false); }
  };

  const handleTweak = async (instruction) => {
    const instr = (instruction || customTweak || '').trim();
    if (!form.promptText.trim() || !instr) return;
    setTweaking(true);
    setError('');
    try {
      const fields = {
        subject: form.subject,
        style: form.style,
        lighting: form.lighting,
        mood: form.mood,
        camera: form.camera,
        scene: form.scene,
        backgroundDetails: form.backgroundDetails,
        characterDetails: form.characterDetails,
        pose: form.pose,
        negativePrompt: form.negativePrompt,
      };
      const data = await api.tweakPrompt(form.promptText, instr, fields);
      const updated = data.updatedFields || {};
      const matchedPreset = TWEAK_PRESETS.find((t) => t.instruction === instr);
      const boost = matchedPreset?.expectedBoost ?? 2;
      setForm((prev) => ({
        ...prev,
        promptText: data.promptText || prev.promptText,
        platformRaw: data.promptText || prev.platformRaw,
        ...(updated.subject != null && { subject: updated.subject }),
        ...(updated.style != null && { style: updated.style }),
        ...(updated.lighting != null && { lighting: updated.lighting }),
        ...(updated.mood != null && { mood: updated.mood }),
        ...(updated.camera != null && { camera: updated.camera }),
        ...(updated.scene != null && { scene: updated.scene }),
        ...(updated.backgroundDetails != null && { backgroundDetails: updated.backgroundDetails }),
        ...(updated.characterDetails != null && { characterDetails: updated.characterDetails }),
        ...(updated.pose != null && { pose: updated.pose }),
        ...(updated.negativePrompt != null && { negativePrompt: updated.negativePrompt }),
      }));
      setMeta((m) => {
        if (!m) return m;
        const prevScore = Number(m.qualityScore) || 0;
        const nextScore = Math.min(100, prevScore + boost);
        return {
          ...m,
          creditsRemaining: data.creditsRemaining ?? m.creditsRemaining,
          qualityScore: nextScore,
          qualityGatePassed: nextScore >= 95 ? true : m.qualityGatePassed,
          lastTweakBoost: boost,
        };
      });
      setCustomTweak('');
    } catch (err) {
      setError(err.message || 'Tweak failed');
    } finally {
      setTweaking(false);
    }
  };

  const buildPayload = () => ({
    promptText: form.promptText,
    subject: form.subject,
    style: form.style,
    lighting: form.lighting,
    mood: form.mood,
    camera: form.camera,
    additionalDetails: form.additionalDetails,
    faceDescription: form.faceDescription,
    identityAnchors: (form.identityAnchors || '').split('\n').filter(Boolean),
    panelBreakdown: [], 
    negativePrompt: form.negativePrompt,
    colors: (form.colors || '').split(',').map(s => s.trim()).filter(Boolean),
    materials: (form.materials || '').split(',').map(s => s.trim()).filter(Boolean),
    mustPreserve: (form.mustPreserve || '').split(',').map(s => s.trim()).filter(Boolean),
    objects: (form.objects || '').split(',').map(s => s.trim()).filter(Boolean),
    weightSuggestions: (form.weightSuggestions || '').split(',').map(s => s.trim()).filter(Boolean),
    aspectRatio: form.aspectRatio,
    consistencyNotes: form.consistencyNotes,
    platformPrompts: {
      raw: form.platformRaw || form.promptText,
      midjourney: form.platformMidjourney,
      flux: form.platformFlux,
      sdxl: form.platformSdxl,
    },
    extractionMode: meta?.extractionMode || mode,
    refined: !!meta?.refined,
    qualityScore: meta?.qualityScore ?? null,
    imageHash: meta?.imageHash || null,
    thumbnailUrl: meta?.thumbnail?.url || '',
    tags: [],
  });

  const handleSave = async () => {
    if (!form.promptText.trim()) return;
    setSaving(true);
    setError('');
    try {
      const data = await api.createPrompt(buildPayload());
      setSavedPrompt(data.prompt);
      setShowSaveModal(false);
    } catch (err) { setError(err.message || 'Failed to save prompt'); } finally { setSaving(false); }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <nav className="h-16 border-b border-white/5 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50 px-6 flex items-center justify-between">
        <Link to="/dashboard" className="text-lg font-bold text-white">Prompt Gallery</Link>
        <div className="flex items-center gap-6">
          <Link to="/dashboard" className="text-xs text-slate-400 hover:text-white">Dashboard</Link>
          <Link to="/templates" className="text-xs text-slate-400 hover:text-white">Templates</Link>
          <span className="text-xs font-mono text-purple-400 bg-purple-500/10 px-2 py-1 rounded-full border border-purple-500/20">
            {user?.unlimitedCredits ? '∞' : (user?.credits ?? '0')} credits
          </span>
          <button onClick={() => { logout?.(); navigate('/login'); }} className="text-xs text-slate-500 hover:text-white">Logout</button>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <h1 className="text-4xl font-extrabold text-white tracking-tight mb-2">Image Analysis</h1>
            <p className="text-slate-400">Professional 20-point visual framework.</p>
          </div>
          <div className="flex gap-3 items-center">
             <div className="flex p-1 bg-slate-900 rounded-xl border border-white/5">
                <button onClick={() => setMode('full')} className={`px-3 py-1.5 text-xs rounded-lg ${mode === 'full' ? 'bg-purple-600 text-white' : 'text-slate-400'}`}>Full Analysis</button>
                <button onClick={() => setMode('style-only')} className={`px-3 py-1.5 text-xs rounded-lg ${mode === 'style-only' ? 'bg-purple-600 text-white' : 'text-slate-400'}`}>Style Only</button>
             </div>
             <div className="flex p-1 bg-slate-900 rounded-xl border border-white/5">
                <button onClick={() => setProvider('cloudflare')} className={`px-3 py-1.5 text-xs rounded-lg ${provider === 'cloudflare' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>Cloudflare</button>
                <button onClick={() => setProvider('ollama')} className={`px-3 py-1.5 text-xs rounded-lg ${provider === 'ollama' ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>Local Ollama</button>
             </div>
          </div>
        </div>

        {error && <div className="mb-8 p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}

        <div className="grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-6">
            <div 
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]); }}
              onClick={() => inputRef.current?.click()}
              className={`group relative cursor-pointer rounded-3xl border-2 border-dashed transition-all min-h-[300px] flex flex-col items-center justify-center p-4 ${dragOver ? 'border-purple-500 bg-purple-500/10' : 'border-white/10 bg-slate-900/40 hover:border-purple-500/50'}`}
            >
              {preview ? <img src={preview} alt="preview" className="w-full h-full object-contain rounded-2xl" /> : (
                <div className="text-center space-y-3">
                  <div className="w-12 h-12 bg-purple-500/20 rounded-full flex items-center justify-center mx-auto text-purple-400"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg></div>
                  <p className="text-sm font-medium text-slate-300">Drop image or click</p>
                </div>
              )}
              <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
            </div>

            <div className="p-6 rounded-3xl bg-slate-900/50 border border-white/5 space-y-6">
              {mode === 'full' && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-sm font-medium text-slate-200">Closed-loop Refine</span>
                  <input type="checkbox" checked={closedLoop} onChange={(e) => setClosedLoop(e.target.checked)} className="w-5 h-5 rounded-md" />
                </label>
              )}
              <button onClick={handleGeneratePrompt} disabled={!imageData || loading} className="w-full py-4 px-6 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-bold rounded-2xl transition-all active:scale-95 shadow-lg shadow-purple-500/20">
                {loading ? 'Analyzing...' : 'Generate Analysis'}
              </button>
              {meta && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-2xl bg-white/5 text-center">
                      <p className="text-[10px] text-slate-500 uppercase font-bold">Match %</p>
                      <p className={`text-lg font-mono ${Number(meta.qualityScore) >= 95 ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {meta.qualityScore ?? '—'}%{meta.qualityGatePassed ? ' ✓' : ''}
                      </p>
                      {meta.qualityMeta?.loopsUsed != null && (
                        <p className="text-[9px] text-slate-500 mt-0.5">loops: {meta.qualityMeta.loopsUsed}/{meta.qualityMeta.maxQualityLoops}</p>
                      )}
                    </div>
                    <div className="p-3 rounded-2xl bg-white/5 text-center">
                      <p className="text-[10px] text-slate-500 uppercase font-bold">Credits</p>
                      <p className="text-lg font-mono text-slate-200">{meta.creditsRemaining}</p>
                    </div>
                  </div>
                  {meta.enhancement?.applied && (
                    <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center">
                      <p className="text-[10px] text-emerald-400/80 uppercase font-bold">First-pass enhance</p>
                      <p className="text-sm font-mono text-emerald-300">
                        {meta.enhancement.scoreBefore}% → {meta.enhancement.scoreAfter}%
                        <span className="text-emerald-400 ml-1">(+{meta.enhancement.delta}%)</span>
                      </p>
                    </div>
                  )}
                  {Array.isArray(meta.qualityMeta?.history) && meta.qualityMeta.history.length > 1 && (
                    <div className="p-3 rounded-2xl bg-white/5">
                      <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Refinement path</p>
                      <p className="text-xs font-mono text-slate-300">
                        {meta.qualityMeta.history.join('% → ')}%
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-8 space-y-8">
            {!hasResult && !loading ? (
              <div className="h-full min-h-[600px] rounded-3xl border border-white/5 bg-slate-900/30 flex flex-col items-center justify-center text-center p-12">
                <h3 className="text-xl font-semibold text-slate-300 mb-2">No Analysis Ready</h3>
                <p className="text-slate-500">Upload an image to begin.</p>
              </div>
            ) : loading ? (
              <div className="h-full min-h-[600px] rounded-3xl border border-white/5 bg-slate-900/30 flex flex-col items-center justify-center p-12 text-center space-y-6">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent"></div>
                <div className="w-full max-w-md space-y-3">
                  <p className="text-lg font-medium text-purple-300">{progressStage || 'Extracting Visual Dimensions…'}</p>
                  <div className="h-3 rounded-full bg-slate-800 overflow-hidden border border-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-600 to-emerald-400 transition-all duration-700 ease-out"
                      style={{ width: `${Math.min(100, progressPct)}%` }}
                    />
                  </div>
                  <p className="text-2xl font-mono font-bold text-white tabular-nums">{progressPct}%</p>
                  <p className="text-xs text-slate-500">Analysis + quality loops + built-in enhance running…</p>
                </div>
              </div>
            ) : (
              <div className="space-y-8 animate-in fade-in duration-700">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="text-2xl font-bold text-white">Analysis Studio</h2>
                  <div className="flex gap-2">
                    <button onClick={handleEnhance} disabled={enhancing || tweaking} className="px-4 py-2 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 text-xs font-bold rounded-xl border border-purple-500/30 transition-all"> {enhancing ? 'Enhancing...' : '✨ Enhance'} </button>
                    <button onClick={() => setShowSaveModal(true)} className="px-4 py-2 bg-white text-slate-900 text-xs font-bold rounded-xl hover:bg-slate-200 transition-all">Save to Gallery</button>
                    <button onClick={() => setShowGenModal(true)} className="px-4 py-2 bg-slate-800 text-white text-xs font-bold rounded-xl hover:bg-slate-700 transition-all border border-white/10">Generate Image</button>
                  </div>
                </div>

                {/* User-in-the-Loop Interactive Tweak */}
                <div className="p-5 rounded-3xl bg-gradient-to-br from-amber-500/10 to-orange-500/5 border border-amber-500/20 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="w-1 h-4 bg-amber-400 rounded-full" />
                    <h3 className="text-xs font-bold text-amber-300 uppercase tracking-widest">Interactive Tweak</h3>
                    <span className="text-[10px] text-amber-500/70">1 credit · targeted rewrite</span>
                    {meta?.qualityScore != null && (
                      <span className="text-[10px] ml-auto font-mono text-slate-400">
                        current match {meta.qualityScore}%
                        {!meta.qualityGatePassed && ' · pick recommended to climb toward 95%+'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Green = recommended for your gaps (projected match %). Use these first for improvement.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {getTweakRecommendations().map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        disabled={tweaking || !form.promptText}
                        onClick={() => handleTweak(p.instruction)}
                        title={`${p.instruction} · est. +${p.expectedBoost}% → ~${p.projectedScore}%`}
                        className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-all disabled:opacity-40 ${
                          p.recommended
                            ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400/50 ring-1 ring-emerald-400/30 hover:bg-emerald-500/30'
                            : 'bg-slate-800/80 text-amber-100 border-amber-500/30 hover:bg-amber-500/20 hover:border-amber-400/50'
                        }`}
                      >
                        {p.recommended && <span className="mr-1">★</span>}
                        {p.label}
                        <span className={`ml-1.5 font-mono ${p.recommended ? 'text-emerald-300/90' : 'text-amber-500/70'}`}>
                          +{p.expectedBoost}%
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customTweak}
                      onChange={(e) => setCustomTweak(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleTweak()}
                      placeholder="Custom: e.g. Change lighting to neon cyberpunk..."
                      disabled={tweaking}
                      className="flex-1 px-3 py-2 bg-slate-900/60 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 placeholder-slate-600"
                    />
                    <button
                      type="button"
                      disabled={tweaking || !customTweak.trim() || !form.promptText}
                      onClick={() => handleTweak()}
                      className="px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold rounded-xl border border-amber-500/40 disabled:opacity-40 transition-all whitespace-nowrap"
                    >
                      {tweaking ? 'Tweaking…' : 'Apply Tweak'}
                    </button>
                  </div>
                </div>

                <div className="grid gap-6">
                  <div className="p-6 rounded-3xl bg-slate-900/80 border border-white/10 shadow-2xl">
                    <Field label="Master Generation Prompt" name="promptText" value={form.promptText} onChange={handleChange} rows={6} />
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4">
                    <Field label="Subject" name="subject" value={form.subject} onChange={handleChange} />
                    <Field label="Style" name="style" value={form.style} onChange={handleChange} />
                    <Field label="Lighting" name="lighting" value={form.lighting} onChange={handleChange} />
                    <Field label="Mood" name="mood" value={form.mood} onChange={handleChange} />
                    <Field label="Camera" name="camera" value={form.camera} onChange={handleChange} />
                    <Field label="Aspect Ratio" name="aspectRatio" value={form.aspectRatio} onChange={handleChange} />
                  </div>

                  <div className="p-6 rounded-3xl bg-purple-500/5 border border-purple-500/10 space-y-6">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-1 h-4 bg-purple-500 rounded-full" />
                      <h3 className="text-xs font-bold text-purple-400 uppercase tracking-widest">Advanced Visual Analysis</h3>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field label="Scene / Environment" name="scene" value={form.scene} onChange={handleChange} />
                      <Field label="Pose / Action" name="pose" value={form.pose} onChange={handleChange} />
                      <Field label="Detected Text (OCR)" name="textDetected" value={form.textDetected} onChange={handleChange} />
                      <Field label="Materials / Textures" name="textures" value={form.textures} onChange={handleChange} />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field label="Background Details" name="backgroundDetails" value={form.backgroundDetails} onChange={handleChange} rows={2} />
                      <Field label="Character / Appearance" name="characterDetails" value={form.characterDetails} onChange={handleChange} rows={2} />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-6">
                    <div className="space-y-4 p-6 rounded-3xl bg-slate-900/40 border border-white/5">
                      <h3 className="text-xs font-bold text-slate-400 uppercase mb-4">Identity Lock</h3>
                      <Field label="Face Description" name="faceDescription" value={form.faceDescription} onChange={handleChange} rows={3} />
                      <Field label="Identity Anchors" name="identityAnchors" value={form.identityAnchors} onChange={handleChange} rows={2} />
                    </div>
                    <div className="space-y-4 p-6 rounded-3xl bg-slate-900/40 border border-white/5">
                      <h3 className="text-xs font-bold text-slate-400 uppercase mb-4">Panel Breakdown</h3>
                      <Field label="Structure (one per line)" name="panelBreakdownText" value={form.panelBreakdownText} onChange={handleChange} rows={4} />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4">
                    <Field label="Colors" name="colors" value={form.colors} onChange={handleChange} />
                    <Field label="Materials" name="materials" value={form.materials} onChange={handleChange} />
                    <Field label="Must Preserve" name="mustPreserve" value={form.mustPreserve} onChange={handleChange} />
                    <Field label="Objects" name="objects" value={form.objects} onChange={handleChange} />
                    <Field label="Weights" name="weightSuggestions" value={form.weightSuggestions} onChange={handleChange} />
                    <Field label="Consistency" name="consistencyNotes" value={form.consistencyNotes} onChange={handleChange} />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-6 p-6 rounded-3xl bg-indigo-500/5 border border-indigo-500/10">
                    <Field label="Prompt Variations" name="variations" value={form.variations} onChange={handleChange} rows={3} />
                    <Field label="Style Transfer Concepts" name="styleTransfer" value={form.styleTransfer} onChange={handleChange} rows={3} />
                  </div>

                  <Field label="Negative Prompt" name="negativePrompt" value={form.negativePrompt} onChange={handleChange} rows={2} />

                  <div className="pt-6">
                    <div className="flex gap-2 mb-4 p-1 bg-slate-900 rounded-2xl border border-white/5 w-fit">
                      {['raw', 'midjourney', 'flux', 'sdxl'].map((t) => (
                        <button
                          key={t}
                          onClick={() => setPlatformTab(t)}
                          className={`px-4 py-2 text-xs font-medium rounded-xl transition-all ${platformTab === t ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
                        >
                          {t.toUpperCase()}
                        </button>
                      ))}
                    </div>
                    <div className="p-6 rounded-3xl bg-slate-900/80 border border-white/10">
                      <Field 
                        label={`Format: ${platformTab}`} 
                        name={platformTab === 'raw' ? 'platformRaw' : platformTab === 'midjourney' ? 'platformMidjourney' : platformTab === 'flux' ? 'platformFlux' : 'platformSdxl'} 
                        value={platformTab === 'raw' ? form.platformRaw : platformTab === 'midjourney' ? form.platformMidjourney : platformTab === 'flux' ? form.platformFlux : platformTab === 'platformSdxl' ? form.platformSdxl : ''} 
                        onChange={handleChange} 
                        rows={4} 
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <SavePromptModal 
        isOpen={showSaveModal} 
        onClose={() => setShowSaveModal(false)} 
        onSave={handleSave} 
        promptData={{ 
          prompt: { ...form }, 
          thumbnail: meta?.thumbnail 
        }} 
        loading={saving} 
      />
      <GenerateImageModal isOpen={showGenModal} onClose={() => setShowGenModal(false)} prompt={savedPrompt || { promptText: form.promptText, _id: null, thumbnailUrl: meta?.thumbnail?.url || '' }} />
    </div>
  );
}
