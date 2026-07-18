import "server-only";
import { db, schema } from "@/lib/db";
import { and, eq, gte, sql } from "drizzle-orm";

export async function getDashboardSummary(tenantId: string) {
  const [beneficiaryCounts] = await db
    .select({
      total: sql<number>`count(*)`,
      active: sql<number>`count(*) filter (where ${schema.beneficiaries.status} = 'active')`,
      pending: sql<number>`count(*) filter (where ${schema.beneficiaries.status} = 'pending')`,
    })
    .from(schema.beneficiaries)
    .where(eq(schema.beneficiaries.tenantId, tenantId));

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [activityCounts] = await db
    .select({
      recordsLast30d: sql<number>`count(*)`,
    })
    .from(schema.kpiRecords)
    .where(
      and(
        eq(schema.kpiRecords.tenantId, tenantId),
        gte(schema.kpiRecords.createdAt, thirtyDaysAgo)
      )
    );

  const [transactionSums] = await db
    .select({
      totalSales: sql<string>`coalesce(sum(${schema.transactions.amountMaloti}) filter (where ${schema.transactions.type} = 'sale'), 0)`,
      totalExpenses: sql<string>`coalesce(sum(${schema.transactions.amountMaloti}) filter (where ${schema.transactions.type} = 'expense'), 0)`,
    })
    .from(schema.transactions)
    .where(eq(schema.transactions.tenantId, tenantId));

  const districtBreakdown = await db
    .select({
      district: schema.beneficiaries.district,
      count: sql<number>`count(*)`,
    })
    .from(schema.beneficiaries)
    .where(eq(schema.beneficiaries.tenantId, tenantId))
    .groupBy(schema.beneficiaries.district);

  return {
    beneficiaries: beneficiaryCounts,
    recordsLast30d: activityCounts?.recordsLast30d ?? 0,
    totalSales: Number(transactionSums?.totalSales ?? 0),
    totalExpenses: Number(transactionSums?.totalExpenses ?? 0),
    districtBreakdown,
  };
}

export async function listBeneficiaries(tenantId: string, limit = 50) {
  return db.query.beneficiaries.findMany({
    where: eq(schema.beneficiaries.tenantId, tenantId),
    orderBy: (b, { desc }) => [desc(b.createdAt)],
    limit,
    with: {
      program: true,
    },
  });
}

export async function listProgramsForTenant(tenantId: string) {
  return db.query.programs.findMany({
    where: eq(schema.programs.tenantId, tenantId),
  });
}
