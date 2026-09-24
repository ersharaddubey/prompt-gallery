import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';

const CATEGORIES = ['all', 'portrait', 'landscape', 'product', 'anime', 'cinematic', 'abstract', 'other'];

export default function Templates() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [templates, setTemplates] = useState([]);
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getTemplates(category === 'all' ? '' : category)
      .then((d) => setTemplates(d.templates || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [category]);

  const useTemplate = async (t) => {
    try {
      await api.createPrompt({
        promptText: t.promptText,
        subject: t.subject,
        style: t.style,
        lighting: t.lighting,
        mood: t.mood,
        camera: t.camera,
        tags: t.tags,
        qualityScore: 80,
      });
      navigate('/dashboard');
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <nav className="border-b border-white/10 bg-black/20 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/dashboard" className="text-xl font-bold text-white">Prompt Gallery</Link>
          <div className="flex gap-3 items-center text-sm">
            <Link to="/dashboard" className="text-purple-200 hover:text-white">Dashboard</Link>
            <Link to="/generate" className="text-purple-200 hover:text-white">Generate</Link>
            <span className="bg-purple-500/30 px-2.5 py-1 rounded-full text-purple-100">
              {user?.credits ?? 0} credits
            </span>
            <button onClick={() => { logout(); navigate('/login'); }} className="px-3 py-1.5 bg-white/10 rounded-lg text-white">
              Logout
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-4 py-10">
        <h1 className="text-3xl font-bold text-white mb-2">Prompt Templates</h1>
        <p className="text-purple-200 mb-6">Ready-made high-quality prompts — click to save to your gallery</p>

        <div className="flex flex-wrap gap-2 mb-8">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`px-4 py-1.5 rounded-full text-sm capitalize transition ${
                category === c
                  ? 'bg-purple-600 text-white'
                  : 'bg-white/5 text-gray-300 hover:bg-white/10'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="text-purple-200">Loading templates...</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {templates.map((t) => (
              <div
                key={t._id}
                className="bg-white/5 border border-white/10 rounded-2xl p-5 hover:border-purple-500/40 transition"
              >
                <div className="flex justify-between items-start mb-3">
                  <h3 className="text-lg font-semibold text-white">{t.title}</h3>
                  <span className="text-xs bg-purple-500/20 text-purple-200 px-2 py-0.5 rounded-full capitalize">
                    {t.category}
                  </span>
                </div>
                <p className="text-sm text-gray-400 mb-3">{t.description}</p>
                <p className="text-sm text-gray-300 line-clamp-3 mb-4">{t.promptText}</p>
                <div className="flex flex-wrap gap-1 mb-4">
                  {(t.tags || []).map((tag) => (
                    <span key={tag} className="text-xs bg-white/5 text-gray-400 px-2 py-0.5 rounded">
                      #{tag}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => useTemplate(t)}
                  className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white text-sm font-medium rounded-xl transition"
                >
                  Use this template
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
