import Link from "next/link";
import { requireAuth, requireTenantId } from "@/lib/auth/guard";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

export default async function KpisPage() {
  const ctx = await requireAuth();
  const tenantId = requireTenantId(ctx);

  const kpis = await db.query.kpiDefinitions.findMany({
    where: eq(schema.kpiDefinitions.tenantId, tenantId),
    orderBy: (k, { asc }) => [asc(k.createdAt)],
  });

  return (
    <main className="min-h-screen bg-[#f7f5ef]">
      <nav className="bg-forest text-white px-8 py-4 flex items-center justify-between">
        <Link href="/dashboard" className="font-semibold">
          ← Sekoele
        </Link>
        <Link
          href="/dashboard/kpis/new"
          className="bg-gold text-forest-deep px-4 py-1.5 rounded-md text-sm font-semibold"
        >
          + Define KPI
        </Link>
      </nav>

      <div className="max-w-4xl mx-auto px-8 py-10">
        <h1 className="text-2xl font-bold text-forest-deep mb-2">
          KPI framework
        </h1>
        <p className="text-gray-500 text-sm mb-6">
          Indicators tracked for this program. These drive both the
          dashboard and the WhatsApp micro-survey prompts sent to
          beneficiaries.
        </p>

        <div className="space-y-3">
          {kpis.map((k) => (
            <div
              key={k.id}
              className="bg-white rounded-xl p-5 border border-black/5 shadow-sm flex justify-between items-center"
            >
              <div>
                <p className="font-semibold text-forest-deep">
                  {k.label}{" "}
                  <span className="text-gray-400 font-normal text-sm">
                    ({k.key})
                  </span>
                </p>
                {k.labelSesotho && (
                  <p className="text-sm text-gray-500">{k.labelSesotho}</p>
                )}
              </div>
              <div className="text-right text-sm text-gray-500">
                <p>
                  {k.valueType}
                  {k.unit ? ` · ${k.unit}` : ""}
                </p>
                <p>
                  {k.frequency}
                  {k.target ? ` · target ${k.target}` : ""}
                </p>
              </div>
            </div>
          ))}
          {kpis.length === 0 && (
            <p className="text-gray-400 text-center py-10">
              No KPIs defined yet. Run <code>npm run db:seed</code> for
              demo defaults, or define one.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
