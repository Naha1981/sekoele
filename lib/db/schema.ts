import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  numeric,
  jsonb,
  pgEnum,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─────────────────────────────────────────────────────────────
// ENUMS
// ─────────────────────────────────────────────────────────────

export const userRoleEnum = pgEnum("user_role", [
  "platform_admin",
  "program_manager",
  "field_officer",
  "analyst",
]);

export const kpiFrequencyEnum = pgEnum("kpi_frequency", [
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "per_cycle",
]);

export const kpiValueTypeEnum = pgEnum("kpi_value_type", [
  "number",
  "currency",
  "percentage",
  "boolean",
  "text",
]);

export const transactionTypeEnum = pgEnum("transaction_type", [
  "sale",
  "expense",
]);

export const transactionSourceEnum = pgEnum("transaction_source", [
  "whatsapp",
  "field_officer",
  "web",
  "import",
]);

export const beneficiaryStatusEnum = pgEnum("beneficiary_status", [
  "pending",
  "active",
  "inactive",
  "graduated",
]);

// ─────────────────────────────────────────────────────────────
// TENANTS (institutions: UNDP, LNDC, banks, NGOs)
// ─────────────────────────────────────────────────────────────

export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logoUrl: text("logo_url"),
  primaryColor: text("primary_color").default("#0B3B2E"), // dark forest default
  accentColor: text("accent_color").default("#C9A227"), // gold default
  dataResidencyNote: text("data_residency_note"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ─────────────────────────────────────────────────────────────
// PROGRAMS (a tenant can run multiple programs, e.g. LSDP Broiler Cohort 1)
// ─────────────────────────────────────────────────────────────

export const programs = pgTable(
  "programs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    vertical: text("vertical").notNull().default("poultry"), // poultry, horticulture, textiles...
    description: text("description"),
    startDate: timestamp("start_date"),
    endDate: timestamp("end_date"),
    targetBeneficiaries: integer("target_beneficiaries"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    tenantIdx: index("programs_tenant_idx").on(t.tenantId),
  })
);

// ─────────────────────────────────────────────────────────────
// USERS (program staff, analysts, admins — auth handled by Better Auth,
// this table extends it with role + tenant scoping)
// ─────────────────────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").references(() => tenants.id, {
      onDelete: "cascade",
    }), // null for platform_admin
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    role: userRoleEnum("role").notNull().default("field_officer"),
    phone: text("phone"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    tenantIdx: index("users_tenant_idx").on(t.tenantId),
  })
);

// ─────────────────────────────────────────────────────────────
// BENEFICIARIES (the MSME / farmer)
// ─────────────────────────────────────────────────────────────

export const beneficiaries = pgTable(
  "beneficiaries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    phoneWhatsapp: text("phone_whatsapp").notNull(), // E.164, used as Evolution API session key
    idNumber: text("id_number"),
    village: text("village"),
    district: text("district"),
    gpsLat: numeric("gps_lat"),
    gpsLng: numeric("gps_lng"),
    businessType: text("business_type").default("broiler_poultry"),
    householdSize: integer("household_size"),
    status: beneficiaryStatusEnum("status").notNull().default("pending"),
    consentDataUse: boolean("consent_data_use").notNull().default(false),
    consentCreditProfile: boolean("consent_credit_profile")
      .notNull()
      .default(false),
    registeredByUserId: uuid("registered_by_user_id").references(
      () => users.id
    ),
    registeredViaChannel: text("registered_via_channel").default("field_officer"), // field_officer | whatsapp | csv_import
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    tenantIdx: index("beneficiaries_tenant_idx").on(t.tenantId),
    programIdx: index("beneficiaries_program_idx").on(t.programId),
    phoneIdx: uniqueIndex("beneficiaries_tenant_phone_idx").on(
      t.tenantId,
      t.phoneWhatsapp
    ),
  })
);

// ─────────────────────────────────────────────────────────────
// KPI DEFINITIONS (configurable per program — "config over code")
// ─────────────────────────────────────────────────────────────

export const kpiDefinitions = pgTable(
  "kpi_definitions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "cascade" }),
    key: text("key").notNull(), // e.g. "birds_raised", "mortality_rate"
    label: text("label").notNull(), // e.g. "Birds Raised"
    labelSesotho: text("label_sesotho"),
    valueType: kpiValueTypeEnum("value_type").notNull().default("number"),
    unit: text("unit"), // "birds", "M", "%"
    frequency: kpiFrequencyEnum("frequency").notNull().default("monthly"),
    target: numeric("target"),
    whatsappPrompt: text("whatsapp_prompt"), // question text sent via chat
    whatsappPromptSesotho: text("whatsapp_prompt_sesotho"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    tenantIdx: index("kpi_defs_tenant_idx").on(t.tenantId),
    programKeyIdx: uniqueIndex("kpi_defs_program_key_idx").on(
      t.programId,
      t.key
    ),
  })
);

// ─────────────────────────────────────────────────────────────
// KPI RECORDS (the actual data points, collected via chat/web/import)
// ─────────────────────────────────────────────────────────────

export const kpiRecords = pgTable(
  "kpi_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    beneficiaryId: uuid("beneficiary_id")
      .notNull()
      .references(() => beneficiaries.id, { onDelete: "cascade" }),
    kpiDefinitionId: uuid("kpi_definition_id")
      .notNull()
      .references(() => kpiDefinitions.id, { onDelete: "cascade" }),
    valueNumeric: numeric("value_numeric"),
    valueText: text("value_text"),
    valueBoolean: boolean("value_boolean"),
    source: transactionSourceEnum("source").notNull().default("whatsapp"),
    recordedByUserId: uuid("recorded_by_user_id").references(() => users.id),
    periodStart: timestamp("period_start"),
    periodEnd: timestamp("period_end"),
    notes: text("notes"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    tenantIdx: index("kpi_records_tenant_idx").on(t.tenantId),
    beneficiaryIdx: index("kpi_records_beneficiary_idx").on(t.beneficiaryId),
  })
);

// ─────────────────────────────────────────────────────────────
// TRANSACTIONS (sales / expenses logged via WhatsApp — feeds finance readiness)
// ─────────────────────────────────────────────────────────────

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    beneficiaryId: uuid("beneficiary_id")
      .notNull()
      .references(() => beneficiaries.id, { onDelete: "cascade" }),
    type: transactionTypeEnum("type").notNull(),
    category: text("category"), // "feed", "vaccine", "bird_sale", "labour"...
    amountMaloti: numeric("amount_maloti").notNull(),
    quantity: numeric("quantity"),
    unit: text("unit"), // "birds", "kg", "bags"
    source: transactionSourceEnum("source").notNull().default("whatsapp"),
    rawMessage: text("raw_message"), // original WhatsApp text, for audit
    occurredAt: timestamp("occurred_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    tenantIdx: index("transactions_tenant_idx").on(t.tenantId),
    beneficiaryIdx: index("transactions_beneficiary_idx").on(
      t.beneficiaryId
    ),
  })
);

// ─────────────────────────────────────────────────────────────
// WHATSAPP CONVERSATIONS (session state for the Evolution API assistant)
// ─────────────────────────────────────────────────────────────

export const whatsappSessions = pgTable(
  "whatsapp_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    beneficiaryId: uuid("beneficiary_id").references(() => beneficiaries.id, {
      onDelete: "cascade",
    }),
    phoneWhatsapp: text("phone_whatsapp").notNull(),
    languagePref: text("language_pref").default("st"), // "st" Sesotho | "en" English
    state: jsonb("state").default({}), // conversation FSM state
    lastMessageAt: timestamp("last_message_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    tenantPhoneIdx: uniqueIndex("wa_sessions_tenant_phone_idx").on(
      t.tenantId,
      t.phoneWhatsapp
    ),
  })
);

export const whatsappMessages = pgTable(
  "whatsapp_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => whatsappSessions.id, { onDelete: "cascade" }),
    direction: text("direction").notNull(), // "inbound" | "outbound"
    body: text("body").notNull(),
    intent: text("intent"), // detected intent, for audit/debug
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    sessionIdx: index("wa_messages_session_idx").on(t.sessionId),
  })
);

// ─────────────────────────────────────────────────────────────
// AUDIT LOG (every AI-generated report claim must be traceable)
// ─────────────────────────────────────────────────────────────

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => users.id),
    action: text("action").notNull(), // "beneficiary.create", "report.generate"...
    entityType: text("entity_type"),
    entityId: uuid("entity_id"),
    metadata: jsonb("metadata").default({}),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    tenantIdx: index("audit_logs_tenant_idx").on(t.tenantId),
  })
);

// ─────────────────────────────────────────────────────────────
// RELATIONS
// ─────────────────────────────────────────────────────────────

export const tenantsRelations = relations(tenants, ({ many }) => ({
  programs: many(programs),
  users: many(users),
  beneficiaries: many(beneficiaries),
}));

export const programsRelations = relations(programs, ({ one, many }) => ({
  tenant: one(tenants, { fields: [programs.tenantId], references: [tenants.id] }),
  beneficiaries: many(beneficiaries),
  kpiDefinitions: many(kpiDefinitions),
}));

export const beneficiariesRelations = relations(
  beneficiaries,
  ({ one, many }) => ({
    tenant: one(tenants, {
      fields: [beneficiaries.tenantId],
      references: [tenants.id],
    }),
    program: one(programs, {
      fields: [beneficiaries.programId],
      references: [programs.id],
    }),
    kpiRecords: many(kpiRecords),
    transactions: many(transactions),
  })
);

export const kpiDefinitionsRelations = relations(
  kpiDefinitions,
  ({ one, many }) => ({
    program: one(programs, {
      fields: [kpiDefinitions.programId],
      references: [programs.id],
    }),
    records: many(kpiRecords),
  })
);
