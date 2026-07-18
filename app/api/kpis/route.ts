import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireTenantId } from "@/lib/auth/guard";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { z } from "zod";

const CreateKpiSchema = z.object({
  key: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-z0-9_]+$/, "Use lowercase letters, numbers, underscores only"),
  label: z.string().min(1).max(200),
  labelSesotho: z.string().max(200).optional(),
  valueType: z.enum(["number", "currency", "percentage", "boolean", "text"]),
  unit: z.string().max(20).optional(),
  frequency: z.enum(["daily", "weekly", "monthly", "quarterly", "per_cycle"]),
  target: z.number().optional(),
  whatsappPrompt: z.string().max(300).optional(),
  whatsappPromptSesotho: z.string().max(300).optional(),
  programId: z.string().uuid().optional(),
});

export async function GET() {
  const ctx = await requireAuth();
  const tenantId = requireTenantId(ctx);

  const kpis = await db.query.kpiDefinitions.findMany({
    where: eq(schema.kpiDefinitions.tenantId, tenantId),
    orderBy: (k, { asc }) => [asc(k.createdAt)],
  });

  return NextResponse.json({ kpis });
}

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  const tenantId = requireTenantId(ctx);

  if (ctx.role !== "program_manager") {
    return NextResponse.json(
      { error: "Only program managers can define KPIs" },
      { status: 403 }
    );
  }

  const json = await req.json().catch(() => null);
  const parsed = CreateKpiSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  let programId = parsed.data.programId;
  if (!programId) {
    const program = await db.query.programs.findFirst({
      where: eq(schema.programs.tenantId, tenantId),
    });
    if (!program) {
      return NextResponse.json(
        { error: "No program exists for this tenant yet." },
        { status: 400 }
      );
    }
    programId = program.id;
  }

  try {
    const [kpi] = await db
      .insert(schema.kpiDefinitions)
      .values({
        tenantId,
        programId,
        key: parsed.data.key,
        label: parsed.data.label,
        labelSesotho: parsed.data.labelSesotho,
        valueType: parsed.data.valueType,
        unit: parsed.data.unit,
        frequency: parsed.data.frequency,
        target: parsed.data.target?.toString(),
        whatsappPrompt: parsed.data.whatsappPrompt,
        whatsappPromptSesotho: parsed.data.whatsappPromptSesotho,
      })
      .returning();

    await db.insert(schema.auditLogs).values({
      tenantId,
      actorUserId: ctx.userId,
      action: "kpi_definition.create",
      entityType: "kpi_definition",
      entityId: kpi.id,
    });

    return NextResponse.json({ kpi }, { status: 201 });
  } catch (err: unknown) {
    const message =
      err instanceof Error && err.message.includes("kpi_defs_program_key_idx")
        ? "A KPI with this key already exists for this program."
        : "Failed to create KPI definition.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
