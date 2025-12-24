import { useEffect, useState } from "react";

export default function App() {
  const [data, setData] = useState<Record<string, number>>({});

  useEffect(() => {
    const c = (window as any).chrome;
    if (!c || !c.storage || !c.storage.local || !c.storage.local.get) {
      // chrome API not available (e.g., during SSR or in tests)
      return;
    }
    c.storage.local.get("sessions", (res: any) => {
      const totals: Record<string, number> = {};
      Object.values(res.sessions || {})
        .flat()
        .forEach((s: any) => {
          totals[s.domain] = (totals[s.domain] || 0) + s.durationMs;
        });
      setData(totals);
    });
  }, []);

  return (
    <div className="container">
      <h3>Usage</h3>
      {Object.entries(data)
        .sort((a, b) => b[1] - a[1])
        .map(([domain, ms]) => (
          <div key={domain}>
            {domain} — {Math.round(ms / 60000)} min
          </div>
        ))}
    </div>
  );
}
