import { useState, useEffect } from 'react';
import { api } from '../utils/api';

export default function EditPromptModal({ isOpen, onClose, prompt, onSave, loading }) {
  const [enhancing, setEnhancing] = useState(false);
  const [form, setForm] = useState({
    promptText: '',
    subject: '',
    style: '',
    lighting: '',
    mood: '',
    camera: '',
    additionalDetails: '',
    faceDescription: '',
    identityAnchors: '',
    negativePrompt: '',
    colors: '',
    materials: '',
    mustPreserve: '',
    objects: '',
    weightSuggestions: '',
    aspectRatio: '',
    consistencyNotes: '',
  });

  useEffect(() => {
    if (prompt) {
      setForm({
        promptText: prompt.promptText || '',
        subject: prompt.subject || '',
        style: prompt.style || '',
        lighting: prompt.lighting || '',
        mood: prompt.mood || '',
        camera: prompt.camera || '',
        additionalDetails: prompt.additionalDetails || '',
        faceDescription: prompt.faceDescription || '',
        identityAnchors: Array.isArray(prompt.identityAnchors)
          ? prompt.identityAnchors.join(', ')
          : (prompt.identityAnchors || ''),
        negativePrompt: prompt.negativePrompt || '',
        colors: Array.isArray(prompt.colors) ? prompt.colors.join(', ') : (prompt.colors || ''),
        materials: Array.isArray(prompt.materials) ? prompt.materials.join(', ') : (prompt.materials || ''),
        mustPreserve: Array.isArray(prompt.mustPreserve) ? prompt.mustPreserve.join(', ') : (prompt.mustPreserve || ''),
        objects: Array.isArray(prompt.objects) ? prompt.objects.join(', ') : (prompt.objects || ''),
        weightSuggestions: Array.isArray(prompt.weightSuggestions)
          ? prompt.weightSuggestions.join(', ')
          : (prompt.weightSuggestions || ''),
        aspectRatio: prompt.aspectRatio || '',
        consistencyNotes: prompt.consistencyNotes || '',
      });
    }
  }, [prompt]);

  if (!isOpen || !prompt) return null;

  const handleEnhance = async () => {
    if (!form.promptText.trim()) return;
    setEnhancing(true);
    try {
      const data = await api.enhancePrompt(form.promptText);
      setForm((prev) => ({ ...prev, promptText: data.enhanced }));
    } catch (err) {
      alert(err.message);
    } finally {
      setEnhancing(false);
    }
  };

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const splitList = (str) =>
    (str || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(prompt._id, {
      promptText: form.promptText,
      subject: form.subject,
      style: form.style,
      lighting: form.lighting,
      mood: form.mood,
      camera: form.camera,
      additionalDetails: form.additionalDetails,
      faceDescription: form.faceDescription,
      identityAnchors: splitList(form.identityAnchors),
      negativePrompt: form.negativePrompt,
      colors: splitList(form.colors),
      materials: splitList(form.materials),
      mustPreserve: splitList(form.mustPreserve),
      objects: splitList(form.objects),
      weightSuggestions: splitList(form.weightSuggestions),
      aspectRatio: form.aspectRatio,
      consistencyNotes: form.consistencyNotes,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-slate-900 border border-white/20 rounded-2xl max-w-2xl w-full shadow-2xl my-8">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-bold text-white">Edit Prompt</h3>
            <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl leading-none">
              ×
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-sm text-purple-200">Prompt Text</label>
                <button
                  type="button"
                  onClick={handleEnhance}
                  disabled={enhancing}
                  className="text-xs px-2.5 py-1 bg-purple-600/50 hover:bg-purple-600 text-purple-100 rounded-lg transition disabled:opacity-50"
                >
                  {enhancing ? 'Enhancing…' : '✨ Enhance'}
                </button>
              </div>
              <textarea
                name="promptText"
                value={form.promptText}
                onChange={handleChange}
                rows={4}
                required
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {['subject', 'style', 'lighting', 'mood', 'camera', 'aspectRatio'].map((field) => (
                <div key={field}>
                  <label className="block text-sm text-purple-200 mb-1 capitalize">
                    {field === 'aspectRatio' ? 'Aspect Ratio' : field}
                  </label>
                  <input
                    name={field}
                    value={form[field]}
                    onChange={handleChange}
                    placeholder={field === 'aspectRatio' ? 'e.g. 16:9' : ''}
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-sm text-purple-200 mb-1">Additional Details</label>
              <textarea
                name="additionalDetails"
                value={form.additionalDetails}
                onChange={handleChange}
                rows={2}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
              />
            </div>

            <div>
              <label className="block text-sm text-purple-200 mb-1">Face description</label>
              <textarea
                name="faceDescription"
                value={form.faceDescription}
                onChange={handleChange}
                rows={3}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
              />
            </div>

            <div>
              <label className="block text-sm text-purple-200 mb-1">Identity anchors (comma separated)</label>
              <input
                name="identityAnchors"
                value={form.identityAnchors}
                onChange={handleChange}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block text-sm text-red-300 mb-1">Negative Prompt</label>
              <textarea
                name="negativePrompt"
                value={form.negativePrompt}
                onChange={handleChange}
                rows={2}
                className="w-full px-4 py-3 bg-red-500/5 border border-red-500/20 rounded-xl text-red-100 focus:outline-none focus:ring-2 focus:ring-red-500/50 resize-none"
              />
            </div>

            <div>
              <label className="block text-sm text-emerald-300 mb-1">Must Preserve (comma-separated)</label>
              <input
                name="mustPreserve"
                value={form.mustPreserve}
                onChange={handleChange}
                placeholder="face identity, logo, exact pose…"
                className="w-full px-4 py-2.5 bg-emerald-500/5 border border-emerald-500/20 rounded-xl text-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-sky-300 mb-1">Objects / Regions</label>
                <input
                  name="objects"
                  value={form.objects}
                  onChange={handleChange}
                  placeholder="main subject, prop 1…"
                  className="w-full px-4 py-2.5 bg-sky-500/5 border border-sky-500/20 rounded-xl text-sky-100 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                />
              </div>
              <div>
                <label className="block text-sm text-violet-300 mb-1">Weight Suggestions</label>
                <input
                  name="weightSuggestions"
                  value={form.weightSuggestions}
                  onChange={handleChange}
                  placeholder="subject:1.3, prop:1.2"
                  className="w-full px-4 py-2.5 bg-violet-500/5 border border-violet-500/20 rounded-xl text-violet-100 focus:outline-none focus:ring-2 focus:ring-violet-500/50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-purple-200 mb-1">Colors (comma-separated)</label>
                <input
                  name="colors"
                  value={form.colors}
                  onChange={handleChange}
                  placeholder="navy (#1a2b4c), gold…"
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm text-purple-200 mb-1">Materials</label>
                <input
                  name="materials"
                  value={form.materials}
                  onChange={handleChange}
                  placeholder="metal, fabric, glass…"
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-1">Consistency Notes</label>
              <input
                name="consistencyNotes"
                value={form.consistencyNotes}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-white/5 border border-white/20 rounded-xl text-gray-300 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold rounded-xl transition disabled:opacity-50"
              >
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
