import StatCard from "@/components/StatCard";

// Responsive grid of stat cards built from a spec array.
export default function StatGrid({ stats }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {stats.map((s, i) => (
        <StatCard key={i} label={s.label} value={s.value} sub={s.sub} icon={s.icon} tone={s.tone} />
      ))}
    </div>
  );
}