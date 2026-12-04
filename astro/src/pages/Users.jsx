import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { RiskBadge } from "@/components/Badges";

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try { setUsers(await base44.entities.User.list()); } catch (e) {}
      setLoading(false);
    })();
  }, []);

  async function invite(e) {
    e.preventDefault();
    const email = e.target.email.value;
    const role = e.target.role.value;
    try {
      await base44.users.inviteUser(email, role);
      alert("Invitation sent to " + email);
      setUsers(await base44.entities.User.list());
    } catch (err) { alert(err.message); }
  }

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-slate-200 border-t-cyan-600 rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Users & Roles</h1>
        <p className="text-sm text-slate-500 mt-1">Manage officers and their access roles</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="text-sm font-semibold text-slate-700 mb-3">Invite User</div>
        <form onSubmit={invite} className="flex flex-wrap gap-2 items-end">
          <input name="email" type="email" placeholder="Email address" required className="flex-1 min-w-[200px] text-sm border border-slate-200 rounded-lg px-3 py-2" />
          <select name="role" className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white">
            <option value="user">User</option>
            <option value="MP">MP</option>
            <option value="DA">District Authority</option>
            <option value="PE">Project Engineer</option>
            <option value="PM">Project Manager</option>
            <option value="IA">Inspection Authority</option>
            <option value="SENIOR">Senior Officer</option>
            <option value="admin">Admin</option>
          </select>
          <button className="bg-cyan-600 text-white text-sm rounded-lg px-4 py-2 hover:bg-cyan-700">Send Invite</button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Name</th>
              <th className="text-left px-4 py-3 font-medium">Email</th>
              <th className="text-left px-4 py-3 font-medium">Role</th>
              <th className="text-left px-4 py-3 font-medium">Jurisdiction</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map(u => (
              <tr key={u.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-medium text-slate-800">{u.full_name || "—"}</td>
                <td className="px-4 py-2.5 text-slate-600">{u.email}</td>
                <td className="px-4 py-2.5"><span className="text-xs font-medium px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-700">{u.role || "user"}</span></td>
                <td className="px-4 py-2.5 text-slate-600 text-xs">{u.jurisdiction || "—"}</td>
              </tr>
            ))}
            {users.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">No users yet. Invite officers above.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}