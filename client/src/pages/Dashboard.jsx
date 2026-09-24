import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../utils/api';
import EditPromptModal from '../components/EditPromptModal';
import GenerateImageModal from '../components/GenerateImageModal';
import PromptMagnifier from '../components/PromptMagnifier';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [prompts, setPrompts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStyle, setFilterStyle] = useState('');
  const [sort, setSort] = useState('-createdAt');
  const [error, setError] = useState('');
  const [editPrompt, setEditPrompt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [genImagePrompt, setGenImagePrompt] = useState(null);
  const [magnifyPrompt, setMagnifyPrompt] = useState(null);

  const fetchPrompts = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await api.getPrompts({ search, limit: 100, sort });
      let list = data.prompts || [];

      // Client-side style filter
      if (filterStyle) {
        list = list.filter(
          (p) =>
            (p.style || '').toLowerCase().includes(filterStyle.toLowerCase()) ||
            (p.subject || '').toLowerCase().includes(filterStyle.toLowerCase())
        );
      }
      setPrompts(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrompts();
  }, [sort]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchPrompts();
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this prompt permanently?')) return;
    try {
      await api.deletePrompt(id);
      setPrompts((prev) => prev.filter((p) => p._id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } catch (err) {
      alert(err.message);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Delete ${selectedIds.size} selected prompts?`)) return;
    try {
      await Promise.all([...selectedIds].map((id) => api.deletePrompt(id)));
      setPrompts((prev) => prev.filter((p) => !selectedIds.has(p._id)));
      setSelectedIds(new Set());
    } catch (err) {
      alert(err.message);
    }
  };

  const handleEditSave = async (id, formData) => {
    setSaving(true);
    try {
      const data = await api.updatePrompt(id, formData);
      setPrompts((prev) =>
        prev.map((p) => (p._id === id ? { ...p, ...data.prompt } : p))
      );
      setEditPrompt(null);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const uniqueStyles = [
    ...new Set(prompts.map((p) => p.style).filter(Boolean)),
  ].slice(0, 15);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Navbar */}
      <nav className="border-b border-white/10 bg-black/20 backdrop-blur-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/dashboard" className="text-xl font-bold text-white">
              Prompt Gallery
            </Link>
            <div className="flex items-center gap-3">
              <Link to="/templates" className="hidden sm:inline text-sm text-purple-200 hover:text-white">
                Templates
              </Link>
              <Link
                to="/generate"
                className="hidden sm:inline-flex px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white text-sm font-medium rounded-xl transition"
              >
                + Generate
              </Link>
              <div className="text-sm text-purple-200">
                <span className="font-medium text-white hidden sm:inline">{user?.name}</span>
                <span className="mx-2 hidden sm:inline">•</span>
                <span className="bg-purple-500/30 px-2.5 py-1 rounded-full text-purple-100">
                  {user?.credits ?? 0} credits
                  {user?.availableFree != null && (
                    <span className="opacity-70"> · {user.availableFree} free</span>
                  )}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 text-sm bg-white/10 hover:bg-white/20 text-white rounded-lg transition"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/10">
            <p className="text-xs text-purple-300 mb-1">Credits</p>
            <p className="text-2xl font-bold text-white">{user?.credits ?? 0}</p>
            <p className="text-[10px] text-purple-300/80 mt-0.5">
              Free today: {user?.availableFree ?? '—'} / {user?.dailyFreeLimit ?? 10}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/10">
            <p className="text-xs text-purple-300 mb-1">Saved Prompts</p>
            <p className="text-2xl font-bold text-white">{prompts.length}</p>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/10">
            <p className="text-xs text-purple-300 mb-1">Avg Quality</p>
            <p className="text-2xl font-bold text-white">
              {prompts.length
                ? Math.round(
                    prompts.reduce((s, p) => s + (p.qualityScore || 0), 0) /
                      prompts.filter((p) => p.qualityScore).length || 1
                  )
                : '—'}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/10 flex items-center justify-center">
            <Link
              to="/generate"
              className="w-full text-center py-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white text-sm font-medium rounded-xl transition"
            >
              + New Prompt
            </Link>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-4 mb-6">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search prompts, subjects, styles..."
              className="flex-1 px-4 py-2.5 bg-white/5 border border-white/20 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <select
              value={filterStyle}
              onChange={(e) => setFilterStyle(e.target.value)}
              className="px-4 py-2.5 bg-white/5 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="">All styles</option>
              {uniqueStyles.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="px-4 py-2.5 bg-white/5 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="-createdAt">Newest first</option>
              <option value="createdAt">Oldest first</option>
              <option value="-qualityScore">Highest quality</option>
            </select>
            <button
              type="submit"
              className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-medium rounded-xl transition"
            >
              Search
            </button>
          </form>

          {selectedIds.size > 0 && (
            <div className="mt-3 flex items-center gap-3">
              <span className="text-sm text-purple-200">{selectedIds.size} selected</span>
              <button
                onClick={handleBulkDelete}
                className="px-3 py-1.5 text-sm bg-red-600/80 hover:bg-red-600 text-white rounded-lg transition"
              >
                Delete selected
              </button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="px-3 py-1.5 text-sm bg-white/10 hover:bg-white/20 text-white rounded-lg transition"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Gallery */}
        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/40 rounded-lg text-red-200 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center py-20 text-purple-200">Loading gallery...</div>
        ) : prompts.length === 0 ? (
          <div className="text-center py-20 bg-white/5 rounded-2xl border border-white/10">
            <p className="text-gray-400 text-lg mb-2">No prompts yet</p>
            <p className="text-gray-500 text-sm mb-6">
              Generate your first prompt from an image
            </p>
            <Link
              to="/generate"
              className="inline-flex px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-medium rounded-xl"
            >
              Generate Prompt
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {prompts.map((prompt) => (
              <div
                key={prompt._id}
                className={`bg-white/5 border rounded-2xl overflow-hidden hover:border-purple-500/50 transition group relative ${
                  selectedIds.has(prompt._id)
                    ? 'border-purple-500 ring-2 ring-purple-500/30'
                    : 'border-white/10'
                }`}
              >
                {/* Select checkbox */}
                <button
                  onClick={() => toggleSelect(prompt._id)}
                  className="absolute top-3 left-3 z-10 w-6 h-6 rounded-md bg-black/50 border border-white/30 flex items-center justify-center text-white text-xs opacity-0 group-hover:opacity-100 transition"
                >
                  {selectedIds.has(prompt._id) ? '✓' : ''}
                </button>

                <div
                  className="cursor-pointer"
                  onClick={() => setMagnifyPrompt(prompt)}
                  title="Open preview"
                >
                  {prompt.thumbnailUrl ? (
                    <div className="w-full h-44 bg-black/30 flex items-center justify-center overflow-hidden">
                      <img
                        src={prompt.thumbnailUrl}
                        alt=""
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="w-full h-44 bg-gradient-to-br from-purple-900/40 to-slate-800 flex items-center justify-center">
                      <span className="text-4xl opacity-30">🖼️</span>
                    </div>
                  )}
                </div>

                <div className="p-4">
                  <p className="text-white text-sm line-clamp-3 mb-3 leading-relaxed">
                    {prompt.promptText}
                  </p>

                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {prompt.qualityScore != null && (
                      <span className="text-xs bg-green-500/20 text-green-300 px-2 py-0.5 rounded-full">
                        Q{prompt.qualityScore}
                      </span>
                    )}
                    {prompt.refined && (
                      <span className="text-xs bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-full">
                        Refined
                      </span>
                    )}
                    {prompt.extractionMode === 'style-only' && (
                      <span className="text-xs bg-amber-500/20 text-amber-200 px-2 py-0.5 rounded-full">
                        Style
                      </span>
                    )}
                    {prompt.mustPreserve?.length > 0 && (
                      <span className="text-xs bg-emerald-500/20 text-emerald-200 px-2 py-0.5 rounded-full">
                        {prompt.mustPreserve.length} constraints
                      </span>
                    )}
                    {prompt.aspectRatio && (
                      <span className="text-xs bg-white/10 text-gray-300 px-2 py-0.5 rounded-full">
                        {prompt.aspectRatio}
                      </span>
                    )}
                    {prompt.style && (
                      <span className="text-xs bg-purple-500/20 text-purple-200 px-2 py-0.5 rounded-full truncate max-w-[100px]">
                        {prompt.style}
                      </span>
                    )}
                    {prompt.subject && (
                      <span className="text-xs bg-blue-500/20 text-blue-200 px-2 py-0.5 rounded-full truncate max-w-[100px]">
                        {prompt.subject}
                      </span>
                    )}
                  </div>

                  <div className="flex justify-between items-center text-xs text-gray-400">
                    <span>{new Date(prompt.createdAt).toLocaleDateString()}</span>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition">
                      <button
                        onClick={() => setMagnifyPrompt(prompt)}
                        className="text-cyan-300 hover:text-cyan-200"
                      >
                        Preview
                      </button>
                      <button
                        onClick={() => setGenImagePrompt(prompt)}
                        className="text-green-300 hover:text-green-200"
                      >
                        Generate
                      </button>
                      <button
                        onClick={() => setEditPrompt(prompt)}
                        className="text-purple-300 hover:text-purple-200"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(prompt._id)}
                        className="text-red-400 hover:text-red-300"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
          <p className="text-green-300 text-sm font-mono">
            ✅ Steps 1–14 Complete
          </p>
        </div>
      </div>

      <EditPromptModal
        isOpen={!!editPrompt}
        onClose={() => setEditPrompt(null)}
        prompt={editPrompt}
        onSave={handleEditSave}
        loading={saving}
      />

      <GenerateImageModal
        isOpen={!!genImagePrompt}
        onClose={() => setGenImagePrompt(null)}
        prompt={genImagePrompt}
        userCredits={user?.credits}
        onGenerated={() => {}}
      />

      <PromptMagnifier
        isOpen={!!magnifyPrompt}
        onClose={() => setMagnifyPrompt(null)}
        prompt={magnifyPrompt}
      />
    </div>
  );
}