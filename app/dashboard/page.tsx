import Link from "next/link";
import { requireAuth, requireTenantId } from "@/lib/auth/guard";
import { getDashboardSummary } from "@/lib/queries/dashboard";

export default async function DashboardPage() {
  const ctx = await requireAuth();
  const tenantId = requireTenantId(ctx);
  const summary = await getDashboardSummary(tenantId);

  const stats = [
    { label: "Total beneficiaries", value: summary.beneficiaries.total },
    { label: "Active", value: summary.beneficiaries.active },
    { label: "Pending onboarding", value: summary.beneficiaries.pending },
    { label: "Records (last 30 days)", value: summary.recordsLast30d },
  ];

  return (
    <main className="min-h-screen bg-[#f7f5ef]">
      <nav className="bg-forest text-white px-8 py-4 flex items-center justify-between">
        <div>
          <p className="text-gold text-xs uppercase tracking-widest">
            Sekoele
          </p>
          <p className="font-semibold">Program Dashboard</p>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <Link href="/dashboard/beneficiaries" className="hover:text-gold">
            Beneficiaries
          </Link>
          <Link href="/dashboard/kpis" className="hover:text-gold">
            KPIs
          </Link>
          <Link href="/dashboard/reports" className="hover:text-gold">
            Reports
          </Link>
          <Link href="/dashboard/audit" className="hover:text-gold">
            Audit
          </Link>
          <span className="text-white/60">{ctx.name}</span>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-8 py-10">
        <div className="grid sm:grid-cols-4 gap-5 mb-10">
          {stats.map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-xl p-5 border border-black/5 shadow-sm"
            >
              <p className="text-3xl font-bold text-forest">{s.value}</p>
              <p className="text-sm text-gray-500 mt-1">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-6 mb-10">
          <div className="bg-white rounded-xl p-6 border border-black/5 shadow-sm">
            <p className="font-semibold text-forest-deep mb-3">
              Transaction totals (all time)
            </p>
            <div className="flex justify-between text-sm py-1">
              <span className="text-gray-500">Sales logged</span>
              <span className="font-semibold">
                M{summary.totalSales.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-sm py-1">
              <span className="text-gray-500">Expenses logged</span>
              <span className="font-semibold">
                M{summary.totalExpenses.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-sm py-1 border-t mt-2 pt-2">
              <span className="text-gray-700 font-medium">Net</span>
              <span className="font-bold text-forest">
                M
                {(summary.totalSales - summary.totalExpenses).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 border border-black/5 shadow-sm">
            <p className="font-semibold text-forest-deep mb-3">
              Geographic distribution
            </p>
            {summary.districtBreakdown.length === 0 && (
              <p className="text-sm text-gray-400">No beneficiaries yet.</p>
            )}
            {summary.districtBreakdown.map((d) => (
              <div
                key={d.district ?? "unknown"}
                className="flex justify-between text-sm py-1"
              >
                <span className="text-gray-500">
                  {d.district ?? "Unspecified"}
                </span>
                <span className="font-semibold">{d.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <Link
            href="/dashboard/beneficiaries/new"
            className="bg-forest text-white px-5 py-2.5 rounded-md font-semibold hover:bg-forest-deep"
          >
            + Register beneficiary
          </Link>
          <Link
            href="/dashboard/beneficiaries"
            className="border border-forest text-forest px-5 py-2.5 rounded-md font-semibold hover:bg-forest/5"
          >
            View all beneficiaries
          </Link>
        </div>
      </div>
    </main>
  );
}
