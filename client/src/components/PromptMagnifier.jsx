import { useEffect } from 'react';

/**
 * Professional Prompt Preview Magnifier - Compact JSON Edition
 */
export default function PromptMagnifier({ isOpen, onClose, prompt }) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen || !prompt) return null;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-slate-950 text-slate-300 font-sans">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-slate-900/50 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-1 h-4 bg-purple-500 rounded-full" />
          <span className="text-[11px] uppercase tracking-widest text-slate-400 font-bold">Analysis Blueprint</span>
        </div>
        <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-white transition-all text-xl">
          ×
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-8 items-start">
          
          {/* LEFT: JSON Technical Data */}
          <div className="space-y-6 animate-in fade-in slide-in-from-left-4 duration-500">
            <div className="p-6 rounded-2xl bg-slate-900 border border-white/10 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-bold text-purple-400 uppercase tracking-wider">Structured JSON Output</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  Quality: {prompt.qualityScore || 'N/A'}
                </span>
              </div>
              <div className="bg-black/50 rounded-xl p-4 overflow-x-auto border border-white/5">
                <pre className="text-[13px] leading-relaxed font-mono text-blue-300/90 custom-scrollbar">
                  {JSON.stringify(prompt, null, 2)}
                </pre>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-900/50 border border-white/5">
                <span className="text-[10px] uppercase text-slate-500 block mb-2">Must Preserve</span>
                <div className="flex flex-wrap gap-2">
                  {prompt.mustPreserve?.map(item => (
                    <span key={item} className="text-[11px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900/50 border border-white/5">
                <span className="text-[10px] uppercase text-slate-500 block mb-2">Model Suggestion</span>
                <span className="text-xs text-slate-300">{prompt.platformPrompts?.flux || 'Standard Flux/SDXL'}</span>
              </div>
            </div>
          </div>

          {/* RIGHT: Visual Reference */}
          <div className="flex flex-col items-center gap-6 animate-in fade-in slide-in-from-right-4 duration-500">
            <div className="relative group w-full max-w-md aspect-square rounded-3xl overflow-hidden border border-white/10 bg-black/40 shadow-2xl">
              {prompt.thumbnailUrl ? (
                <img src={prompt.thumbnailUrl} alt="Reference" className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-105" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-700 text-5xl">🖼️</div>
              )}
            </div>
            <div className="w-full max-w-md p-6 rounded-3xl bg-slate-900/80 border border-white/10">
              <h4 className="text-xs font-bold text-white mb-3 uppercase tracking-widest">Master Prompt</h4>
              <p className="text-sm leading-relaxed text-slate-300 italic">
                "{prompt.promptText}"
              </p>
            </div>
          </div>

        </div>
      </div>

      {/* Footer */}
      <div className="px-6 py-4 border-t border-white/5 bg-slate-900/50 text-center text-[10px] text-slate-500 uppercase tracking-widest">
        Prompt Gallery Visual Blueprint • Press <kbd className="bg-white/10 px-1 rounded">Esc</kbd> to Close
      </div>
    </div>
  );
}
