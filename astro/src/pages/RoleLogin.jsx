import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck, Mail, Lock, Loader2, ArrowLeft, LogIn, Play } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { ROLE_PROFILES, setDemoUser } from "@/lib/demoAuth";

// Role-specific login page. Each role has its own screen showing the role name,
// email + password fields, a Login button, and a back link to Select Domain.
// A one-tap "Simulation / Demo Login" lets a judge enter the role dashboard
// without a registered account.
export default function RoleLogin() {
  const { roleKey } = useParams();
  const navigate = useNavigate();
  const profile = ROLE_PROFILES[roleKey];
  const [email, setEmail] = useState(profile?.email || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="text-slate-600 mb-3">Unknown role.</div>
          <Link to="/select-domain" className="text-cyan-700 font-medium hover:underline">← Back to Select Domain</Link>
        </div>
      </div>
    );
  }

  async function realLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await base44.auth.loginViaEmailPassword(email, password);
      window.location.href = "/dashboard";
    } catch (err) {
      setError(err.message || "Invalid email or password");
      setLoading(false);
    }
  }

  function demoLogin() {
    setDemoUser(profile);
    // Hard redirect so the auth layer re-initializes in demo mode.
    window.location.href = "/dashboard";
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white px-6 py-4 flex items-center gap-3">
        <ShieldCheck className="w-7 h-7 text-cyan-400" />
        <div className="font-semibold leading-tight">AI Project Guardian</div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 pt-6 pb-4 border-b border-slate-100">
            <button onClick={() => navigate("/select-domain")}
              className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1 mb-3">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Select Domain
            </button>
            <div className="text-xs font-semibold text-cyan-600 uppercase tracking-wider">{profile.short} Login</div>
            <h1 className="text-xl font-bold text-slate-900 mt-1">{profile.label}</h1>
            <p className="text-sm text-slate-500 mt-1">
              {profile.jurisdictionLabel}: <span className="font-medium text-slate-700">{profile.jurisdictionValue}</span>
            </p>
          </div>

          <div className="px-6 py-5 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100">{error}</div>
            )}

            <form onSubmit={realLogin} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600">Email / Username</label>
                <div className="relative mt-1">
                  <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 rounded-lg border border-slate-200 focus:border-cyan-400 focus:bg-white outline-none"
                    placeholder="you@gov.in" required />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Password</label>
                <div className="relative mt-1">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 rounded-lg border border-slate-200 focus:border-cyan-400 focus:bg-white outline-none"
                    placeholder="••••••••" required />
                </div>
              </div>
              <button type="submit" disabled={loading}
                className="w-full py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50 flex items-center justify-center gap-2">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />} LOGIN
              </button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100" /></div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-white px-2 text-slate-400">Simulation / Demo</span>
              </div>
            </div>

            <button onClick={demoLogin}
              className="w-full py-2.5 bg-cyan-50 text-cyan-700 text-sm font-medium rounded-lg border border-cyan-200 hover:bg-cyan-100 flex items-center justify-center gap-2">
              <Play className="w-4 h-4" /> Demo Login as {profile.short}
            </button>
            <p className="text-[11px] text-slate-400 text-center">
              Instantly enter the {profile.short} dashboard for demonstration — no account needed.
            </p>
          </div>
        </motion.div>
      </main>
    </div>
  );
}