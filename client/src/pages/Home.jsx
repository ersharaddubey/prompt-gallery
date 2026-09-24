import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
      <div className="text-center max-w-2xl">
        <h1 className="text-5xl md:text-6xl font-bold text-white mb-4">
          Prompt Gallery
        </h1>
        <p className="text-xl text-purple-200 mb-8">
          Turn any image into a detailed AI prompt. Save, generate & manage your prompts.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          {isAuthenticated ? (
            <>
              <Link
                to="/dashboard"
                className="px-8 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold rounded-xl transition shadow-lg shadow-purple-500/30"
              >
                Go to Dashboard
              </Link>
              <p className="text-purple-200 self-center">
                Logged in as {user?.name}
              </p>
            </>
          ) : (
            <>
              <Link
                to="/signup"
                className="px-8 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold rounded-xl transition shadow-lg shadow-purple-500/30"
              >
                Get Started — Free
              </Link>
              <Link
                to="/login"
                className="px-8 py-3 bg-white/10 hover:bg-white/20 text-white font-semibold rounded-xl transition border border-white/20"
              >
                Login
              </Link>
            </>
          )}
        </div>

        <div className="mt-12 bg-white/5 backdrop-blur rounded-2xl p-6 border border-white/10 text-left">
          <p className="text-green-400 font-mono text-sm mb-2">✅ Step 1 + Step 2 Complete</p>
          <ul className="text-gray-300 text-sm space-y-1">
            <li>• Backend: Express + MongoDB + JWT Auth</li>
            <li>• Frontend: React + Vite + Tailwind + Auth Pages</li>
            <li>• User model with credits system ready</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
