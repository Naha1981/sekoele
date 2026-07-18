import "server-only";
import { db, schema } from "@/lib/db";
import { and, eq, gte, lte, sql } from "drizzle-orm";

export type ReportData = {
  tenantName: string;
  programName: string;
  periodStart: Date;
  periodEnd: Date;
  beneficiaryCounts: { total: number; active: number; pending: number };
  newThisPeriod: number;
  kpiSummaries: {
    label: string;
    unit: string | null;
    average: number;
    target: number | null;
    recordCount: number;
  }[];
  financials: { totalSales: number; totalExpenses: number };
  districtBreakdown: { district: string | null; count: number }[];
};

/**
 * Every number here comes directly from a SQL aggregate — nothing is
 * computed or estimated by the AI narrative step. This is what makes each
 * report claim traceable to underlying data (PRD §5.6 auditability
 * requirement).
 */
export async function getReportData(
  tenantId: string,
  periodStart: Date,
  periodEnd: Date
): Promise<ReportData> {
  const tenant = await db.query.tenants.findFirst({
    where: eq(schema.tenants.id, tenantId),
  });
  const program = await db.query.programs.findFirst({
    where: eq(schema.programs.tenantId, tenantId),
  });

  if (!tenant || !program) {
    throw new Error("Tenant or program not found for report generation.");
  }

  const [beneficiaryCounts] = await db
    .select({
      total: sql<number>`count(*)`,
      active: sql<number>`count(*) filter (where ${schema.beneficiaries.status} = 'active')`,
      pending: sql<number>`count(*) filter (where ${schema.beneficiaries.status} = 'pending')`,
    })
    .from(schema.beneficiaries)
    .where(eq(schema.beneficiaries.tenantId, tenantId));

  const [newThisPeriodRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.beneficiaries)
    .where(
      and(
        eq(schema.beneficiaries.tenantId, tenantId),
        gte(schema.beneficiaries.createdAt, periodStart),
        lte(schema.beneficiaries.createdAt, periodEnd)
      )
    );

  const kpiDefs = await db.query.kpiDefinitions.findMany({
    where: eq(schema.kpiDefinitions.tenantId, tenantId),
  });

  const kpiSummaries = [];
  for (const def of kpiDefs) {
    const [agg] = await db
      .select({
        average: sql<string>`coalesce(avg(${schema.kpiRecords.valueNumeric}), 0)`,
        recordCount: sql<number>`count(*)`,
      })
      .from(schema.kpiRecords)
      .where(
        and(
          eq(schema.kpiRecords.tenantId, tenantId),
          eq(schema.kpiRecords.kpiDefinitionId, def.id),
          gte(schema.kpiRecords.createdAt, periodStart),
          lte(schema.kpiRecords.createdAt, periodEnd)
        )
      );

    kpiSummaries.push({
      label: def.label,
      unit: def.unit,
      average: Number(agg?.average ?? 0),
      target: def.target ? Number(def.target) : null,
      recordCount: agg?.recordCount ?? 0,
    });
  }

  const [financials] = await db
    .select({
      totalSales: sql<string>`coalesce(sum(${schema.transactions.amountMaloti}) filter (where ${schema.transactions.type} = 'sale'), 0)`,
      totalExpenses: sql<string>`coalesce(sum(${schema.transactions.amountMaloti}) filter (where ${schema.transactions.type} = 'expense'), 0)`,
    })
    .from(schema.transactions)
    .where(
      and(
        eq(schema.transactions.tenantId, tenantId),
        gte(schema.transactions.occurredAt, periodStart),
        lte(schema.transactions.occurredAt, periodEnd)
      )
    );

  const districtBreakdown = await db
    .select({
      district: schema.beneficiaries.district,
      count: sql<number>`count(*)`,
    })
    .from(schema.beneficiaries)
    .where(eq(schema.beneficiaries.tenantId, tenantId))
    .groupBy(schema.beneficiaries.district);

  return {
    tenantName: tenant.name,
    programName: program.name,
    periodStart,
    periodEnd,
    beneficiaryCounts,
    newThisPeriod: newThisPeriodRow?.count ?? 0,
    kpiSummaries,
    financials: {
      totalSales: Number(financials?.totalSales ?? 0),
      totalExpenses: Number(financials?.totalExpenses ?? 0),
    },
    districtBreakdown,
  };
}
