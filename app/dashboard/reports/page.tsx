"use client";

import { useState } from "react";
import Link from "next/link";

function isoDaysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export default function ReportsPage() {
  const [periodStart, setPeriodStart] = useState(isoDaysAgo(90));
  const [periodEnd, setPeriodEnd] = useState(isoDaysAgo(0));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/reports/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodStart: new Date(periodStart).toISOString(),
          periodEnd: new Date(periodEnd).toISOString(),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to generate report.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sekoele-report-${periodStart}.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f5ef]">
      <nav className="bg-forest text-white px-8 py-4">
        <Link href="/dashboard" className="font-semibold">
          ← Sekoele
        </Link>
      </nav>

      <div className="max-w-lg mx-auto px-8 py-10">
        <h1 className="text-2xl font-bold text-forest-deep mb-2">
          Donor report generator
        </h1>
        <p className="text-gray-500 text-sm mb-6">
          Every figure in the generated report comes straight from platform
          data. The AI only drafts the surrounding prose — it never invents
          numbers.
        </p>

        <div className="bg-white rounded-xl p-6 border border-black/5 shadow-sm space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Period start
              </label>
              <input
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Period end
              </label>
              <input
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2"
              />
            </div>
          </div>

          {error && (
            <p className="text-red-600 text-sm" role="alert">
              {error}
            </p>
          )}

          <button
            onClick={handleGenerate}
            disabled={loading}
            className="w-full bg-forest text-white font-semibold py-2.5 rounded-md hover:bg-forest-deep disabled:opacity-60"
          >
            {loading ? "Generating..." : "Generate & download .docx"}
          </button>
        </div>
      </div>
    </main>
  );
}
