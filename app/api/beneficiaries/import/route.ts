import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireTenantId } from "@/lib/auth/guard";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import Papa from "papaparse";
import { z } from "zod";

// Expected CSV columns (header row required):
// full_name, phone_whatsapp, village, district, household_size, consent_data_use
const RowSchema = z.object({
  full_name: z.string().min(1),
  phone_whatsapp: z.string().regex(/^\+\d{8,15}$/),
  village: z.string().optional(),
  district: z.string().optional(),
  household_size: z.string().optional(),
  consent_data_use: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  const tenantId = requireTenantId(ctx);

  if (!["program_manager", "field_officer"].includes(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { error: "Attach a CSV file under the 'file' field." },
      { status: 400 }
    );
  }

  const program = await db.query.programs.findFirst({
    where: eq(schema.programs.tenantId, tenantId),
  });
  if (!program) {
    return NextResponse.json(
      { error: "No program exists for this tenant yet. Create one first." },
      { status: 400 }
    );
  }

  const text = await file.text();
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0) {
    return NextResponse.json(
      { error: `CSV parse error: ${parsed.errors[0].message}` },
      { status: 400 }
    );
  }

  const results = { imported: 0, skipped: 0, errors: [] as string[] };
  const rowsToInsert: (typeof schema.beneficiaries.$inferInsert)[] = [];

  parsed.data.forEach((row, i) => {
    const check = RowSchema.safeParse(row);
    if (!check.success) {
      results.skipped++;
      results.errors.push(
        `Row ${i + 2}: ${check.error.issues[0]?.message ?? "invalid"}`
      );
      return;
    }
    const consented =
      check.data.consent_data_use?.trim().toLowerCase() === "true" ||
      check.data.consent_data_use?.trim() === "1";

    rowsToInsert.push({
      tenantId,
      programId: program.id,
      fullName: check.data.full_name,
      phoneWhatsapp: check.data.phone_whatsapp,
      village: check.data.village || undefined,
      district: check.data.district || undefined,
      householdSize: check.data.household_size
        ? Number(check.data.household_size)
        : undefined,
      status: "pending",
      consentDataUse: consented,
      registeredByUserId: ctx.userId,
      registeredViaChannel: "csv_import",
    });
  });

  // Insert one-by-one so a single duplicate phone number doesn't fail the whole batch.
  for (const row of rowsToInsert) {
    try {
      await db.insert(schema.beneficiaries).values(row);
      results.imported++;
    } catch {
      results.skipped++;
      results.errors.push(
        `${row.fullName} (${row.phoneWhatsapp}): duplicate or invalid`
      );
    }
  }

  await db.insert(schema.auditLogs).values({
    tenantId,
    actorUserId: ctx.userId,
    action: "beneficiary.csv_import",
    metadata: { imported: results.imported, skipped: results.skipped },
  });

  return NextResponse.json(results);
}
