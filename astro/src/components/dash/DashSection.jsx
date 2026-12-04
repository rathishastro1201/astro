export default function DashSection({ title, icon: Icon, action, children }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          {Icon && <Icon className="w-4 h-4 text-slate-500" />}
          {title}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}