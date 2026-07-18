import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireTenantId } from "@/lib/auth/guard";
import { db, schema } from "@/lib/db";
import { getReportData } from "@/lib/queries/reports";
import { draftReportNarrative } from "@/lib/ai/narrative";
import { buildDonorReportDocx } from "@/lib/reports/docxBuilder";
import { z } from "zod";

const GenerateReportSchema = z.object({
  periodStart: z.string().datetime(),
  periodEnd: z.string().datetime(),
});

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  const tenantId = requireTenantId(ctx);

  if (!["program_manager", "analyst"].includes(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const json = await req.json().catch(() => null);
  const parsed = GenerateReportSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const periodStart = new Date(parsed.data.periodStart);
  const periodEnd = new Date(parsed.data.periodEnd);

  try {
    const data = await getReportData(tenantId, periodStart, periodEnd);
    const narrative = await draftReportNarrative(data);
    const buffer = await buildDonorReportDocx(data, narrative);

    await db.insert(schema.auditLogs).values({
      tenantId,
      actorUserId: ctx.userId,
      action: "report.generate",
      metadata: {
        periodStart: parsed.data.periodStart,
        periodEnd: parsed.data.periodEnd,
      },
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="sekoele-report-${parsed.data.periodStart.slice(0, 10)}.docx"`,
      },
    });
  } catch (err) {
    console.error("[report.generate] failed:", err);
    return NextResponse.json(
      { error: "Failed to generate report. Check server logs." },
      { status: 500 }
    );
  }
}
