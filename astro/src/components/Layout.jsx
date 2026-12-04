import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { useState } from "react";
import { useCurrentUser, clearDemoUser, isDemoMode } from "@/lib/demoAuth";
import { ShieldCheck, LayoutDashboard, FolderKanban, Map, BarChart3, Bell, ScrollText, Users, Settings, LogOut, Search, Menu, X, MessageSquare } from "lucide-react";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["MP", "SNA", "DA", "IA", "PWD", "PE", "ARO", "ADMIN", "admin", "SENIOR", "PM"] },
  { to: "/projects", label: "Projects", icon: FolderKanban, roles: ["MP", "SNA", "DA", "IA", "PWD", "PE", "ARO", "ADMIN", "admin", "SENIOR", "PM"] },
  { to: "/map", label: "Project Map", icon: Map, roles: ["MP", "SNA", "DA", "PWD", "ARO", "ADMIN", "admin", "SENIOR"] },
  { to: "/analytics", label: "AI Monitoring", icon: BarChart3, roles: ["SNA", "PWD", "ARO", "ADMIN", "admin", "SENIOR"] },
  { to: "/ai-questions", label: "AI Questions", icon: MessageSquare, roles: ["MP", "SNA", "DA", "IA", "PWD", "PE", "ARO", "ADMIN", "admin", "SENIOR", "PM"] },
  { to: "/alerts", label: "Alert Center", icon: Bell, roles: ["MP", "SNA", "DA", "IA", "PWD", "PE", "ARO", "ADMIN", "admin", "SENIOR", "PM"] },
  { to: "/audit-log", label: "Audit Log", icon: ScrollText, roles: ["IA", "ARO", "ADMIN", "admin", "SENIOR"] },
  { to: "/users", label: "Users", icon: Users, roles: ["ADMIN", "admin", "SENIOR"] },
  { to: "/settings", label: "Settings", icon: Settings, roles: ["ADMIN", "admin", "SENIOR", "IA", "ARO"] },
];

export default function Layout() {
  const user = useCurrentUser();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const loc = useLocation();
  const navigate = useNavigate();

  const role = user?.role || "user";
  const items = nav.filter(n => n.roles.includes(role));

  function doSearch(e) {
    e.preventDefault();
    if (search.trim()) navigate("/projects?q=" + encodeURIComponent(search.trim()));
  }

  function logout() {
    if (isDemoMode()) {
      clearDemoUser();
      window.location.href = "/select-domain";
    } else {
      base44Logout();
    }
  }

  async function base44Logout() {
    const { base44 } = await import("@/api/base44Client");
    base44.auth.logout("/select-domain");
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="h-16 flex items-center gap-2 px-5 border-b border-slate-800">
          <ShieldCheck className="w-7 h-7 text-cyan-400" />
          <div>
            <div className="font-semibold leading-tight">AI Project Guardian</div>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">Government Monitoring · Prototype</div>
          </div>
        </div>
        <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
          {items.map(item => {
            const Icon = item.icon;
            const active = loc.pathname.startsWith(item.to);
            return (
              <Link key={item.to} to={item.to} onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-5 py-2.5 text-sm transition-colors ${active ? "bg-cyan-500/15 text-cyan-300 border-l-2 border-cyan-400" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}>
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-800">
          <div className="text-xs text-slate-400 mb-1">Logged in as</div>
          <div className="text-sm font-medium truncate">{user?.full_name || user?.email || "—"}</div>
          <div className="text-[11px] text-cyan-400 uppercase tracking-wide mb-1">{user?.short || role}</div>
          {user?.jurisdictionLabel && (
            <div className="text-[11px] text-slate-400 mb-3">{user.jurisdictionLabel}: {user.jurisdictionValue || user.jurisdiction}</div>
          )}
          <button onClick={logout} className="w-full flex items-center justify-center gap-2 text-sm bg-slate-800 hover:bg-slate-700 rounded-lg py-2 transition-colors">
            <LogOut className="w-4 h-4" /> {isDemoMode() ? "Switch Role" : "Sign out"}
          </button>
        </div>
      </aside>

      {open && <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center gap-4 px-4 lg:px-8 sticky top-0 z-20">
          <button className="lg:hidden" onClick={() => setOpen(!open)}>{open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}</button>
          <form onSubmit={doSearch} className="flex-1 max-w-md relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search project code e.g. MPLADS-2026-00125"
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-100 rounded-lg border border-transparent focus:border-cyan-400 focus:bg-white outline-none" />
          </form>
          <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-slate-200">
            <div className="text-right">
              <div className="text-xs font-semibold text-slate-700">{user?.short || role}</div>
              <div className="text-[11px] text-slate-500">{user?.jurisdictionValue || user?.jurisdiction || ""}</div>
            </div>
            <div className="w-8 h-8 rounded-full bg-cyan-100 text-cyan-700 flex items-center justify-center text-sm font-semibold">
              {(user?.full_name || user?.email || "U").charAt(0).toUpperCase()}
            </div>
          </div>
        </header>
        <main className="flex-1 p-4 lg:p-8 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}