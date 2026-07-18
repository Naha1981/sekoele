import Link from "next/link";
import { requireAuth, requireTenantId } from "@/lib/auth/guard";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

export default async function AuditPage() {
  const ctx = await requireAuth();
  const tenantId = requireTenantId(ctx);

  const logs = await db.query.auditLogs.findMany({
    where: eq(schema.auditLogs.tenantId, tenantId),
    orderBy: (l, { desc }) => [desc(l.createdAt)],
    limit: 200,
  });

  return (
    <main className="min-h-screen bg-[#f7f5ef]">
      <nav className="bg-forest text-white px-8 py-4">
        <Link href="/dashboard" className="font-semibold">
          ← Sekoele
        </Link>
      </nav>

      <div className="max-w-4xl mx-auto px-8 py-10">
        <h1 className="text-2xl font-bold text-forest-deep mb-6">
          Audit log
        </h1>

        <div className="bg-white rounded-xl border border-black/5 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-forest/5 text-left text-gray-600">
              <tr>
                <th className="px-5 py-3 font-medium">Action</th>
                <th className="px-5 py-3 font-medium">Entity</th>
                <th className="px-5 py-3 font-medium">When</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-t border-black/5">
                  <td className="px-5 py-3 font-medium text-forest-deep">
                    {l.action}
                  </td>
                  <td className="px-5 py-3 text-gray-600">
                    {l.entityType ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-gray-500">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-5 py-10 text-center text-gray-400">
                    No activity logged yet.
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
