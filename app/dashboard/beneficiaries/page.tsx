import Link from "next/link";
import { requireAuth, requireTenantId } from "@/lib/auth/guard";
import { listBeneficiaries } from "@/lib/queries/dashboard";

const STATUS_STYLES: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  pending: "bg-yellow-100 text-yellow-800",
  inactive: "bg-gray-100 text-gray-600",
  graduated: "bg-blue-100 text-blue-800",
};

export default async function BeneficiariesPage() {
  const ctx = await requireAuth();
  const tenantId = requireTenantId(ctx);
  const beneficiaries = await listBeneficiaries(tenantId, 200);

  return (
    <main className="min-h-screen bg-[#f7f5ef]">
      <nav className="bg-forest text-white px-8 py-4 flex items-center justify-between">
        <Link href="/dashboard" className="font-semibold">
          ← Sekoele
        </Link>
        <div className="flex gap-3">
          <Link
            href="/dashboard/beneficiaries/new"
            className="bg-gold text-forest-deep px-4 py-1.5 rounded-md text-sm font-semibold"
          >
            + Register
          </Link>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-8 py-10">
        <h1 className="text-2xl font-bold text-forest-deep mb-6">
          Beneficiaries ({beneficiaries.length})
        </h1>

        <div className="bg-white rounded-xl border border-black/5 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-forest/5 text-left text-gray-600">
              <tr>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">WhatsApp</th>
                <th className="px-5 py-3 font-medium">Village / District</th>
                <th className="px-5 py-3 font-medium">Program</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Registered</th>
              </tr>
            </thead>
            <tbody>
              {beneficiaries.map((b) => (
                <tr key={b.id} className="border-t border-black/5">
                  <td className="px-5 py-3 font-medium text-forest-deep">
                    {b.fullName}
                  </td>
                  <td className="px-5 py-3 text-gray-600">
                    {b.phoneWhatsapp}
                  </td>
                  <td className="px-5 py-3 text-gray-600">
                    {b.village ?? "—"}, {b.district ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-gray-600">
                    {b.program?.name ?? "—"}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        STATUS_STYLES[b.status] ?? "bg-gray-100"
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-gray-500">
                    {new Date(b.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
              {beneficiaries.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-gray-400"
                  >
                    No beneficiaries yet. Register one, or run{" "}
                    <code>npm run db:seed</code> for demo data.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
