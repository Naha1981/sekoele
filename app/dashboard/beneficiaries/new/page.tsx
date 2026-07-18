"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NewBeneficiaryPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    phoneWhatsapp: "",
    village: "",
    district: "",
    householdSize: "",
    consentDataUse: false,
    consentCreditProfile: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.consentDataUse) {
      setError("Beneficiary consent for data use is required.");
      return;
    }

    setLoading(true);
    const res = await fetch("/api/beneficiaries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        householdSize: form.householdSize
          ? Number(form.householdSize)
          : undefined,
      }),
    });
    setLoading(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Failed to register beneficiary.");
      return;
    }

    router.push("/dashboard/beneficiaries");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[#f7f5ef]">
      <nav className="bg-forest text-white px-8 py-4">
        <Link href="/dashboard/beneficiaries" className="font-semibold">
          ← Beneficiaries
        </Link>
      </nav>

      <div className="max-w-xl mx-auto px-8 py-10">
        <h1 className="text-2xl font-bold text-forest-deep mb-6">
          Register a beneficiary
        </h1>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl p-6 border border-black/5 shadow-sm space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Full name *
            </label>
            <input
              required
              value={form.fullName}
              onChange={(e) => update("fullName", e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              WhatsApp number (E.164, e.g. +26658123456) *
            </label>
            <input
              required
              value={form.phoneWhatsapp}
              onChange={(e) => update("phoneWhatsapp", e.target.value)}
              placeholder="+2665..."
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Village
              </label>
              <input
                value={form.village}
                onChange={(e) => update("village", e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                District
              </label>
              <input
                value={form.district}
                onChange={(e) => update("district", e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Household size
            </label>
            <input
              type="number"
              min={1}
              value={form.householdSize}
              onChange={(e) => update("householdSize", e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
          </div>

          <div className="space-y-2 pt-2 border-t">
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.consentDataUse}
                onChange={(e) => update("consentDataUse", e.target.checked)}
              />
              Beneficiary consents to data use for M&amp;E and program
              reporting *
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.consentCreditProfile}
                onChange={(e) =>
                  update("consentCreditProfile", e.target.checked)
                }
              />
              Beneficiary opts in to building a credit / finance readiness
              profile
            </label>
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
            {loading ? "Registering..." : "Register beneficiary"}
          </button>
        </form>
      </div>
    </main>
  );
}
