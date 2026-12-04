import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck, ChevronRight, Landmark, Building2, MapPin, Briefcase, HardHat, Wrench, FileCheck2, Crown } from "lucide-react";
import { ROLE_PROFILES, ROLE_KEYS } from "@/lib/demoAuth";

const ROLE_META = {
  MP: { icon: Landmark, desc: "Member of Parliament — constituency projects", color: "from-indigo-500 to-indigo-600" },
  SNA: { icon: Building2, desc: "State Nodal Authority — state-wide monitoring", color: "from-cyan-500 to-cyan-600" },
  DA: { icon: MapPin, desc: "District Authority — district projects", color: "from-emerald-500 to-emerald-600" },
  IA: { icon: Briefcase, desc: "Implementing Agency — verification & review", color: "from-amber-500 to-amber-600" },
  PWD: { icon: Wrench, desc: "PWD / Technical Officer — technical approval", color: "from-slate-500 to-slate-600" },
  PE: { icon: HardHat, desc: "Project Engineer — uploads & clarifications", color: "from-orange-500 to-orange-600" },
  ARO: { icon: FileCheck2, desc: "Authorized Reviewing Officer — audit review", color: "from-rose-500 to-rose-600" },
  ADMIN: { icon: Crown, desc: "Ministry / Administrator — national oversight", color: "from-violet-500 to-violet-600" }
};

// "Select Domain" — tapping a role navigates immediately to that role's login
// page. No "Next" button; the selection IS the navigation.
export default function SelectDomain() {
  const navigate = useNavigate();

  function pick(key) {
    navigate(`/login/${key}`);
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white px-6 py-4 flex items-center gap-3">
        <ShieldCheck className="w-7 h-7 text-cyan-400" />
        <div>
          <div className="font-semibold leading-tight">AI Project Guardian</div>
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Government Monitoring · Prototype</div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center px-4 py-10">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-3xl text-center mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Select Domain</h1>
          <p className="text-slate-500 mt-2 text-sm">Choose your role to continue. You will be taken directly to that role's login page.</p>
        </motion.div>

        <div className="w-full max-w-3xl">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Select Domain</div>
            </div>
            <ul className="divide-y divide-slate-100">
              {ROLE_KEYS.map((key, i) => {
                const profile = ROLE_PROFILES[key];
                const meta = ROLE_META[key];
                const Icon = meta.icon;
                return (
                  <motion.li key={key}
                    initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                    onClick={() => pick(key)}
                    className="flex items-center gap-4 px-5 py-4 cursor-pointer hover:bg-slate-50 transition-colors group">
                    <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${meta.color} text-white flex items-center justify-center flex-shrink-0`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-slate-900">{profile.label}</div>
                      <div className="text-xs text-slate-500 truncate">{meta.desc}</div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all" />
                  </motion.li>
                );
              })}
            </ul>
          </div>
          <p className="text-center text-xs text-slate-400 mt-4">
            Tapping a role opens its login page immediately — no extra steps.
          </p>
        </div>
      </main>
    </div>
  );
}