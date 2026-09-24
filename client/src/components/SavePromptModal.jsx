export default function SavePromptModal({ isOpen, onClose, onSave, promptData, loading }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-slate-900 border border-white/20 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
        <div className="p-6">
          <h3 className="text-xl font-bold text-white mb-2">Save this prompt?</h3>
          <p className="text-purple-200 text-sm mb-4">
            Do you want to save this generated prompt to your gallery?
          </p>

          {promptData?.thumbnail?.url && (
            <img
              src={promptData.thumbnail.url}
              alt="preview"
              className="w-full h-40 object-cover rounded-xl mb-4 border border-white/10"
            />
          )}

          <div className="bg-white/5 rounded-xl p-3 mb-4 max-h-32 overflow-y-auto">
            <p className="text-sm text-gray-300 line-clamp-4">
              {promptData?.prompt?.promptText}
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={loading}
              className="flex-1 py-3 px-4 bg-white/10 hover:bg-white/20 text-white rounded-xl transition disabled:opacity-50"
            >
              No, discard
            </button>
            <button
              onClick={onSave}
              disabled={loading}
              className="flex-1 py-3 px-4 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold rounded-xl transition disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Yes, save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
