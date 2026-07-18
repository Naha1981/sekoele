"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const VALUE_TYPES = ["number", "currency", "percentage", "boolean", "text"];
const FREQUENCIES = ["daily", "weekly", "monthly", "quarterly", "per_cycle"];

export default function NewKpiPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    key: "",
    label: "",
    labelSesotho: "",
    valueType: "number",
    unit: "",
    frequency: "monthly",
    target: "",
    whatsappPrompt: "",
    whatsappPromptSesotho: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await fetch("/api/kpis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        target: form.target ? Number(form.target) : undefined,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Failed to create KPI.");
      return;
    }
    router.push("/dashboard/kpis");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[#f7f5ef]">
      <nav className="bg-forest text-white px-8 py-4">
        <Link href="/dashboard/kpis" className="font-semibold">
          ← KPI framework
        </Link>
      </nav>

      <div className="max-w-xl mx-auto px-8 py-10">
        <h1 className="text-2xl font-bold text-forest-deep mb-6">
          Define a KPI
        </h1>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl p-6 border border-black/5 shadow-sm space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Key (lowercase, underscores) *
            </label>
            <input
              required
              value={form.key}
              onChange={(e) => update("key", e.target.value)}
              placeholder="birds_raised"
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Label (English) *
            </label>
            <input
              required
              value={form.label}
              onChange={(e) => update("label", e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Label (Sesotho)
            </label>
            <input
              value={form.labelSesotho}
              onChange={(e) => update("labelSesotho", e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Value type
              </label>
              <select
                value={form.valueType}
                onChange={(e) => update("valueType", e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2"
              >
                {VALUE_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Frequency
              </label>
              <select
                value={form.frequency}
                onChange={(e) => update("frequency", e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2"
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Unit
              </label>
              <input
                value={form.unit}
                onChange={(e) => update("unit", e.target.value)}
                placeholder="birds, M, %"
                className="w-full border border-gray-300 rounded-md px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Target
              </label>
              <input
                type="number"
                value={form.target}
                onChange={(e) => update("target", e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2"
              />
            </div>
          </div>

          <div className="pt-2 border-t space-y-3">
            <p className="text-xs text-gray-400 uppercase tracking-wide">
              WhatsApp micro-survey prompt (Phase 2)
            </p>
            <input
              value={form.whatsappPrompt}
              onChange={(e) => update("whatsappPrompt", e.target.value)}
              placeholder="English prompt sent via chat"
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
            <input
              value={form.whatsappPromptSesotho}
              onChange={(e) => update("whatsappPromptSesotho", e.target.value)}
              placeholder="Sesotho prompt sent via chat"
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
          </div>

          {error && (
            <p className="text-red-600 text-sm" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-forest text-white font-semibold py-2.5 rounded-md hover:bg-forest-deep disabled:opacity-60"
          >
            {loading ? "Creating..." : "Create KPI"}
          </button>
        </form>
      </div>
    </main>
  );
}
