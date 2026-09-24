import { useState } from 'react';

const RESOLUTIONS = [
  { value: 'HD', label: 'HD (1280×720)', credits: 2 },
  { value: 'Full HD', label: 'Full HD (1920×1080)', credits: 3 },
  { value: '2K', label: '2K (2560×1440)', credits: 5 },
  { value: '4K', label: '4K (3840×2160)', credits: 8 },
];

export default function GenerateImageModal({ isOpen, onClose, prompt, onGenerated, userCredits }) {
  const [resolution, setResolution] = useState('Full HD');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [downloading, setDownloading] = useState(false);

  if (!isOpen || !prompt) return null;

  const selected = RESOLUTIONS.find((r) => r.value === resolution);

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const { api } = await import('../utils/api');
      const data = await api.generateImage(prompt.promptText, resolution, prompt._id);
      setResult(data);
      onGenerated?.(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!result?.image?.imageUrl) return;
    setDownloading(true);
    const filename = `prompt-gallery-${resolution}-${Date.now()}.jpg`;
    try {
      // Cross-origin URLs (Cloudinary) ignore the `download` attribute unless
      // the response actually comes back as a blob, so fetch it first.
      const response = await fetch(result.image.imageUrl, { mode: 'cors' });
      if (!response.ok) throw new Error('Fetch failed');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      // Fallback: ask Cloudinary itself to serve it as an attachment so the
      // browser downloads instead of navigating to the image.
      const attachmentUrl = result.image.imageUrl.includes('/upload/')
        ? result.image.imageUrl.replace('/upload/', `/upload/fl_attachment:${filename}/`)
        : result.image.imageUrl;
      window.open(attachmentUrl, '_blank');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-slate-900 border border-white/20 rounded-2xl max-w-lg w-full shadow-2xl my-8">
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-bold text-white">Generate Image</h3>
            <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl">×</button>
          </div>

          <p className="text-sm text-gray-300 mb-4 line-clamp-3 bg-white/5 p-3 rounded-xl">
            {prompt.promptText}
          </p>

          <div className="mb-4">
            <label className="block text-sm text-purple-200 mb-2">Resolution</label>
            <div className="grid grid-cols-2 gap-2">
              {RESOLUTIONS.map((r) => (
                <button
                  key={r.value}
                  onClick={() => setResolution(r.value)}
                  className={`px-3 py-2.5 rounded-xl text-sm border transition ${
                    resolution === r.value
                      ? 'bg-purple-600 border-purple-500 text-white'
                      : 'bg-white/5 border-white/20 text-gray-300 hover:border-purple-500/50'
                  }`}
                >
                  <div className="font-medium">{r.label}</div>
                  <div className="text-xs opacity-70">{r.credits} credits</div>
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-gray-400 mb-4">
            Your credits: <span className="text-white">{userCredits}</span> · 
            This will cost <span className="text-purple-300">{selected?.credits}</span>
          </p>

          {error && (
            <div className="mb-4 p-3 bg-red-500/20 border border-red-500/40 rounded-lg text-red-200 text-sm">
              {error}
            </div>
          )}

          {result?.image && (
            <div className="mb-4">
              <img
                src={result.image.imageUrl}
                alt="Generated"
                className="w-full rounded-xl border border-white/10"
              />
              <div className="flex gap-2 mt-3">
                <button
                  onClick={handleDownload}
                  disabled={downloading}
                  className="flex-1 py-2 bg-green-600 hover:bg-green-500 text-white rounded-xl text-sm disabled:opacity-60"
                >
                  {downloading ? 'Downloading…' : 'Download'}
                </button>
                <button
                  onClick={onClose}
                  className="flex-1 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm"
                >
                  Close
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-2">
                Credits left: {result.creditsRemaining}
                {result.consistencyScore != null && (
                  <span className="ml-2 text-green-400">· Consistency {result.consistencyScore}/100</span>
                )}
              </p>
              {result.consistencyNotes && (
                <p className="text-xs text-gray-500 mt-1 italic">{result.consistencyNotes}</p>
              )}
            </div>
          )}

          {!result && (
            <button
              onClick={handleGenerate}
              disabled={loading || (userCredits || 0) < (selected?.credits || 0)}
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold rounded-xl transition disabled:opacity-50"
            >
              {loading ? 'Generating image…' : `Generate ${resolution}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}