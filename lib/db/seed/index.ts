/**
 * Seeds a demo tenant so you can walk a UNDP/bank contact through:
 * register a farmer → log data → watch the dashboard update → export a draft report.
 *
 * Run with: npm run db:seed
 * Safe to re-run — it upserts on the tenant slug.
 */
import "dotenv/config";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

const DISTRICTS = ["Maseru", "Berea", "Leribe", "Mafeteng", "Mohale's Hoek"];
const VILLAGES = [
  "Ha Thetsane",
  "Ha Abia",
  "Ha Tsolo",
  "Roma",
  "Peka",
  "Teyateyaneng",
];

function randomOf<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function main() {
  console.log("Seeding demo tenant...");

  // 1. Tenant
  const existing = await db.query.tenants.findFirst({
    where: eq(schema.tenants.slug, "lsdp-demo"),
  });

  const [tenant] = existing
    ? [existing]
    : await db
        .insert(schema.tenants)
        .values({
          name: "LSDP Broiler Programme (Demo)",
          slug: "lsdp-demo",
          primaryColor: "#0B3B2E",
          accentColor: "#C9A227",
          dataResidencyNote: "Demo data only — not a real program.",
        })
        .returning();

  console.log(`Tenant: ${tenant.name} (${tenant.id})`);

  // 2. Program
  let program = await db.query.programs.findFirst({
    where: eq(schema.programs.tenantId, tenant.id),
  });

  if (!program) {
    [program] = await db
      .insert(schema.programs)
      .values({
        tenantId: tenant.id,
        name: "Broiler Poultry Cohort 1",
        vertical: "poultry",
        description: "Lesotho Suppliers Development Programme pilot cohort.",
        startDate: new Date("2026-02-01"),
        targetBeneficiaries: 250,
      })
      .returning();
  }

  console.log(`Program: ${program.name} (${program.id})`);

  // 3. KPI definitions
  const kpiSeed = [
    {
      key: "birds_raised",
      label: "Birds Raised (current cycle)",
      labelSesotho: "Dikhoho tse hlokometsoeng",
      valueType: "number" as const,
      unit: "birds",
      frequency: "per_cycle" as const,
      target: "200",
      whatsappPrompt: "How many birds are you currently raising?",
      whatsappPromptSesotho: "U hlokometse likhoho tse kae hajoale?",
    },
    {
      key: "mortality_rate",
      label: "Mortality Rate",
      labelSesotho: "Sekhahla sa lefu",
      valueType: "percentage" as const,
      unit: "%",
      frequency: "weekly" as const,
      target: "5",
      whatsappPrompt: "How many birds died this week?",
      whatsappPromptSesotho: "Ho shoele likhoho tse kae bekeng ena?",
    },
    {
      key: "revenue",
      label: "Revenue (weekly)",
      labelSesotho: "Chelete e kenneng",
      valueType: "currency" as const,
      unit: "M",
      frequency: "weekly" as const,
      target: "1500",
      whatsappPrompt: "How much did you earn from sales this week?",
      whatsappPromptSesotho: "U fumane bokae ka thekiso bekeng ena?",
    },
    {
      key: "jobs_created",
      label: "Jobs Created",
      labelSesotho: "Mesebetsi e entsoeng",
      valueType: "number" as const,
      unit: "jobs",
      frequency: "quarterly" as const,
      target: "1",
      whatsappPrompt: "Have you hired anyone to help this quarter?",
      whatsappPromptSesotho: "Na u hirile motho ea u thusang kotareng ena?",
    },
  ];

  for (const kpi of kpiSeed) {
    const found = await db.query.kpiDefinitions.findFirst({
      where: (t, { and, eq }) =>
        and(eq(t.programId, program.id), eq(t.key, kpi.key)),
    });
    if (!found) {
      await db.insert(schema.kpiDefinitions).values({
        tenantId: tenant.id,
        programId: program.id,
        ...kpi,
      });
    }
  }
  console.log(`KPI definitions: ${kpiSeed.length}`);

  const kpiDefs = await db.query.kpiDefinitions.findMany({
    where: eq(schema.kpiDefinitions.programId, program.id),
  });

  // 4. Beneficiaries (skip if already seeded a batch)
  const existingBeneficiaries = await db.query.beneficiaries.findMany({
    where: eq(schema.beneficiaries.tenantId, tenant.id),
  });

  const names = [
    "Palesa Mokoena",
    "Thabo Ramaema",
    "Mamello Sekhesa",
    "Lehlohonolo Mots'oene",
    "Nthabiseng Khiba",
    "Teboho Rantho",
    "Litšepiso Mahlomola",
    "Mpho Ntoi",
    "Refiloe Tšabalira",
    "Katleho Lehata",
    "Malineo Phakisi",
    "Retšelisitsoe Mofokeng",
  ];

  let beneficiaries = existingBeneficiaries;
  if (existingBeneficiaries.length === 0) {
    const rows = names.map((fullName, i) => ({
      tenantId: tenant.id,
      programId: program.id,
      fullName,
      phoneWhatsapp: `+2665${(8000000 + i * 137).toString().slice(0, 7)}`,
      district: randomOf(DISTRICTS),
      village: randomOf(VILLAGES),
      businessType: "broiler_poultry",
      householdSize: 3 + (i % 5),
      status: (i % 6 === 0 ? "pending" : "active") as "pending" | "active",
      consentDataUse: true,
      consentCreditProfile: i % 3 !== 0,
      registeredViaChannel: i % 4 === 0 ? "whatsapp" : "field_officer",
    }));
    beneficiaries = await db.insert(schema.beneficiaries).values(rows).returning();
  }
  console.log(`Beneficiaries: ${beneficiaries.length}`);

  // 5. KPI records + transactions (last 8 weeks per active beneficiary)
  const active = beneficiaries.filter((b) => b.status === "active");
  const existingRecords = await db.query.kpiRecords.findFirst({
    where: eq(schema.kpiRecords.tenantId, tenant.id),
  });

  if (!existingRecords) {
    const kpiRecordRows = [];
    const txRows = [];

    for (const b of active) {
      for (let week = 0; week < 8; week++) {
        const periodEnd = new Date();
        periodEnd.setDate(periodEnd.getDate() - week * 7);

        for (const def of kpiDefs) {
          let value = "0";
          if (def.key === "birds_raised") value = String(120 + Math.floor(Math.random() * 100));
          if (def.key === "mortality_rate") value = (Math.random() * 8).toFixed(1);
          if (def.key === "revenue") value = String(800 + Math.floor(Math.random() * 1400));
          if (def.key === "jobs_created") value = week === 0 ? String(Math.round(Math.random())) : "0";

          kpiRecordRows.push({
            tenantId: tenant.id,
            beneficiaryId: b.id,
            kpiDefinitionId: def.id,
            valueNumeric: value,
            source: (week % 3 === 0 ? "field_officer" : "whatsapp") as
              | "field_officer"
              | "whatsapp",
            periodEnd,
          });
        }

        txRows.push({
          tenantId: tenant.id,
          beneficiaryId: b.id,
          type: "sale" as const,
          category: "bird_sale",
          amountMaloti: String(800 + Math.floor(Math.random() * 1400)),
          quantity: String(20 + Math.floor(Math.random() * 40)),
          unit: "birds",
          source: "whatsapp" as const,
          occurredAt: periodEnd,
        });
        txRows.push({
          tenantId: tenant.id,
          beneficiaryId: b.id,
          type: "expense" as const,
          category: "feed",
          amountMaloti: String(300 + Math.floor(Math.random() * 500)),
          source: "whatsapp" as const,
          occurredAt: periodEnd,
        });
      }
    }

    await db.insert(schema.kpiRecords).values(kpiRecordRows);
    await db.insert(schema.transactions).values(txRows);
    console.log(
      `KPI records: ${kpiRecordRows.length}, transactions: ${txRows.length}`
    );
  } else {
    console.log("KPI records/transactions already seeded, skipping.");
  }

  console.log("\nDone. Demo tenant slug: lsdp-demo");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
