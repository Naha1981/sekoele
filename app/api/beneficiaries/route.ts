import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireTenantId } from "@/lib/auth/guard";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { z } from "zod";

const CreateBeneficiarySchema = z.object({
  fullName: z.string().min(1).max(200),
  phoneWhatsapp: z
    .string()
    .regex(/^\+\d{8,15}$/, "Must be E.164 format, e.g. +26658123456"),
  village: z.string().max(200).optional(),
  district: z.string().max(200).optional(),
  householdSize: z.number().int().positive().optional(),
  consentDataUse: z.literal(true, {
    message: "Data use consent is required",
  }),
  consentCreditProfile: z.boolean().optional().default(false),
  programId: z.string().uuid().optional(),
});

export async function GET() {
  const ctx = await requireAuth();
  const tenantId = requireTenantId(ctx);

  const beneficiaries = await db.query.beneficiaries.findMany({
    where: eq(schema.beneficiaries.tenantId, tenantId),
    orderBy: (b, { desc }) => [desc(b.createdAt)],
    limit: 500,
  });

  return NextResponse.json({ beneficiaries });
}

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  const tenantId = requireTenantId(ctx);

  if (!["program_manager", "field_officer"].includes(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const json = await req.json().catch(() => null);
  const parsed = CreateBeneficiarySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  // Default to the tenant's first active program if none specified —
  // v1 assumption: most tenants run a single active program at a time.
  let programId = parsed.data.programId;
  if (!programId) {
    const program = await db.query.programs.findFirst({
      where: eq(schema.programs.tenantId, tenantId),
    });
    if (!program) {
      return NextResponse.json(
        { error: "No program exists for this tenant yet. Create one first." },
        { status: 400 }
      );
    }
    programId = program.id;
  }

  try {
    const [beneficiary] = await db
      .insert(schema.beneficiaries)
      .values({
        tenantId,
        programId,
        fullName: parsed.data.fullName,
        phoneWhatsapp: parsed.data.phoneWhatsapp,
        village: parsed.data.village,
        district: parsed.data.district,
        householdSize: parsed.data.householdSize,
        consentDataUse: parsed.data.consentDataUse,
        consentCreditProfile: parsed.data.consentCreditProfile,
        status: "pending",
        registeredByUserId: ctx.userId,
        registeredViaChannel: "field_officer",
      })
      .returning();

    await db.insert(schema.auditLogs).values({
      tenantId,
      actorUserId: ctx.userId,
      action: "beneficiary.create",
      entityType: "beneficiary",
      entityId: beneficiary.id,
      metadata: { source: "web_form" },
    });

    return NextResponse.json({ beneficiary }, { status: 201 });
  } catch (err: unknown) {
    // Unique constraint on (tenantId, phoneWhatsapp)
    const message =
      err instanceof Error && err.message.includes("beneficiaries_tenant_phone_idx")
        ? "A beneficiary with this WhatsApp number is already registered."
        : "Failed to register beneficiary.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
