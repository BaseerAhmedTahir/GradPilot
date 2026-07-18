import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */

export const documentTypeEnum = pgEnum("document_type", [
  "cv",
  "transcript",
  "certificate",
  "reference",
  "other",
]);

/**
 * Non-negotiable data-model rule: every Requirement and Intake carries a
 * verification status. Anything not `human_verified` renders visually
 * distinct and is never used for notifications.
 */
export const verificationStatusEnum = pgEnum("verification_status", [
  "unverified",
  "human_verified",
  "stale",
]);

export const requirementKindEnum = pgEnum("requirement_kind", [
  "gpa",
  "ielts",
  "gre",
  "degree",
  "experience",
  "portfolio",
  "other",
]);

export const requirementOperatorEnum = pgEnum("requirement_operator", [
  "min",
  "exact",
  "required",
  "optional",
]);

export const gapSeverityEnum = pgEnum("gap_severity", [
  "blocker",
  "weakness",
  "nice",
]);

export const examEnum = pgEnum("exam", ["ielts", "gre"]);

export const attemptModeEnum = pgEnum("attempt_mode", [
  "drill",
  "section",
  "full_mock",
]);

export const parseStatusEnum = pgEnum("parse_status", [
  "pending",
  "processing",
  "parsed",
  "failed",
]);

/* ------------------------------------------------------------------ */
/* Auth.js tables (users, accounts, sessions, verification tokens)     */
/* ------------------------------------------------------------------ */

export const users = pgTable("user", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: timestamp("email_verified", { mode: "date", withTimezone: true }),
  image: text("image"),
  // Credentials login. Null for OAuth-only users (Google, later).
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (table) => [primaryKey({ columns: [table.provider, table.providerAccountId] })],
);

export const sessions = pgTable("session", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_token",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.identifier, table.token] })],
);

/* ------------------------------------------------------------------ */
/* Profile & documents                                                 */
/* ------------------------------------------------------------------ */

export const profiles = pgTable("profile", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  degree: text("degree"),
  institution: text("institution"),
  cgpa: text("cgpa"), // stored as entered, e.g. "3.42/4.0"
  gradYear: integer("grad_year"),
  workMonths: integer("work_months"),
  publications: integer("publications"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const documents = pgTable("document", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: documentTypeEnum("type").notNull(),
  fileName: text("file_name").notNull(),
  // Key into the storage interface (local disk in dev, S3-swappable later).
  storageKey: text("storage_key").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  parsedJson: jsonb("parsed_json"),
  parseStatus: parseStatusEnum("parse_status").notNull().default("pending"),
  // Populated when parseStatus is 'failed' — failures surface, never silently drop.
  parseError: text("parse_error"),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
});

export const extractedFacts = pgTable("extracted_fact", {
  id: uuid("id").primaryKey().defaultRandom(),
  documentId: uuid("document_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  key: text("key").notNull(), // e.g. 'cgpa'
  value: text("value").notNull(), // e.g. '3.42/4.0'
  confidence: real("confidence").notNull(), // 0..1
  sourceSpan: text("source_span"), // snippet from the document the fact came from
  // Nothing enters Profile unconfirmed — this flips on user review.
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  // Set when the user rejects a fact during review — kept, not deleted, for audit.
  dismissedAt: timestamp("dismissed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Universities, programmes, requirements, intakes                     */
/* ------------------------------------------------------------------ */

export const universities = pgTable("university", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Per-user isolation: each user curates their own catalog of target schools.
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  country: text("country").notNull(),
  city: text("city"),
  ranking: integer("ranking"),
  sourceUrl: text("source_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const programmes = pgTable("programme", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  universityId: uuid("university_id")
    .notNull()
    .references(() => universities.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  degree: text("degree"), // e.g. 'MSc', 'MEng'
  department: text("department"),
  tuition: text("tuition"), // stored as entered with currency, e.g. '€18,500/yr'
  durationMonths: integer("duration_months"),
  sourceUrl: text("source_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const requirements = pgTable("requirement", {
  id: uuid("id").primaryKey().defaultRandom(),
  programmeId: uuid("programme_id")
    .notNull()
    .references(() => programmes.id, { onDelete: "cascade" }),
  kind: requirementKindEnum("kind").notNull(),
  operator: requirementOperatorEnum("operator").notNull(),
  value: text("value").notNull(), // e.g. '7.0', '3.0/4.0', 'BSc in CS or related'
  notes: text("notes"),
  sourceUrl: text("source_url").notNull(),
  sourceFetchedAt: timestamp("source_fetched_at", { withTimezone: true }).notNull(),
  verificationStatus: verificationStatusEnum("verification_status")
    .notNull()
    .default("unverified"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const intakes = pgTable("intake", {
  id: uuid("id").primaryKey().defaultRandom(),
  programmeId: uuid("programme_id")
    .notNull()
    .references(() => programmes.id, { onDelete: "cascade" }),
  term: text("term").notNull(), // e.g. 'Fall 2027'
  opensAt: timestamp("opens_at", { withTimezone: true }),
  deadlineAt: timestamp("deadline_at", { withTimezone: true }),
  decisionBy: timestamp("decision_by", { withTimezone: true }),
  sourceUrl: text("source_url").notNull(),
  sourceFetchedAt: timestamp("source_fetched_at", { withTimezone: true }).notNull(),
  verificationStatus: verificationStatusEnum("verification_status")
    .notNull()
    .default("unverified"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Fit & gap analysis                                                  */
/* ------------------------------------------------------------------ */

export const fitAssessments = pgTable("fit_assessment", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  programmeId: uuid("programme_id")
    .notNull()
    .references(() => programmes.id, { onDelete: "cascade" }),
  score: real("score").notNull(), // weighted 0..100
  // Per-requirement { requirementId, status: 'met' | 'unmet' | 'unknown', detail }
  breakdown: jsonb("breakdown").notNull(),
  computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const gaps = pgTable("gap", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  programmeId: uuid("programme_id")
    .notNull()
    .references(() => programmes.id, { onDelete: "cascade" }),
  requirementId: uuid("requirement_id")
    .notNull()
    .references(() => requirements.id, { onDelete: "cascade" }),
  severity: gapSeverityEnum("severity").notNull(),
  currentValue: text("current_value"),
  targetValue: text("target_value").notNull(),
  suggestedAction: text("suggested_action"), // LLM prose; classification stays deterministic
  estimatedEffortWeeks: integer("estimated_effort_weeks"),
  computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Test engine (IELTS + GRE)                                           */
/* ------------------------------------------------------------------ */

export const contentLibraries = pgTable("content_library", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  storageKey: text("storage_key").notNull(),
  parsedStatus: parseStatusEnum("parsed_status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const questions = pgTable("question", {
  id: uuid("id").primaryKey().defaultRandom(),
  exam: examEnum("exam").notNull(),
  section: text("section").notNull(), // ielts: reading|listening|writing|speaking; gre: quant|verbal
  type: text("type").notNull(), // e.g. 'tfng', 'matching_headings', 'quant_comparison'
  prompt: jsonb("prompt").notNull(), // passage/stem/task structure
  assets: jsonb("assets"), // audio storage keys, image keys, charts
  answerKey: jsonb("answer_key"),
  difficulty: integer("difficulty"), // 1..5
  // null = original seed content shipped with the app; otherwise user-supplied
  sourceLibraryId: uuid("source_library_id").references(() => contentLibraries.id, {
    onDelete: "cascade",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const testAttempts = pgTable("test_attempt", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  exam: examEnum("exam").notNull(),
  mode: attemptModeEnum("mode").notNull(),
  section: text("section"), // set for drill/section modes
  // Timers must survive refresh: authoritative start time lives here, server-side.
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  rawScore: real("raw_score"),
  bandOrScaled: real("band_or_scaled"), // ielts band or gre scaled estimate
  detail: jsonb("detail"), // per-section breakdown for full mocks
});

export const responses = pgTable("response", {
  id: uuid("id").primaryKey().defaultRandom(),
  attemptId: uuid("attempt_id")
    .notNull()
    .references(() => testAttempts.id, { onDelete: "cascade" }),
  questionId: uuid("question_id")
    .notNull()
    .references(() => questions.id, { onDelete: "cascade" }),
  answer: jsonb("answer").notNull(), // text, choice ids, essay, audio storage key
  timeSpentMs: integer("time_spent_ms"),
  isCorrect: boolean("is_correct"), // null for LLM-scored (writing/speaking)
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Band descriptors are data, editable without a deploy — never baked into prompts.
export const rubrics = pgTable(
  "rubric",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    exam: examEnum("exam").notNull(),
    section: text("section").notNull(), // e.g. 'writing_task_2', 'speaking'
    criterionName: text("criterion_name").notNull(), // e.g. 'Task Response'
    bandDescriptors: jsonb("band_descriptors").notNull(), // { "9": "...", "8": "...", ... }
    version: integer("version").notNull().default(1),
  },
  (table) => [
    uniqueIndex("rubric_unique_criterion").on(
      table.exam,
      table.section,
      table.criterionName,
      table.version,
    ),
  ],
);

export const scoredResponses = pgTable("scored_response", {
  id: uuid("id").primaryKey().defaultRandom(),
  responseId: uuid("response_id")
    .notNull()
    .references(() => responses.id, { onDelete: "cascade" }),
  criterion: text("criterion").notNull(),
  band: real("band").notNull(),
  justification: text("justification").notNull(),
  suggestedFix: text("suggested_fix"),
  // e.g. pronunciation scored from transcript alone is marked low-confidence
  lowConfidence: boolean("low_confidence").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Study planning, vocab SRS, notes                                    */
/* ------------------------------------------------------------------ */

export const studyPlans = pgTable("study_plan", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  exam: examEnum("exam").notNull(),
  targetExamDate: timestamp("target_exam_date", { withTimezone: true }).notNull(),
  targetBand: real("target_band").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const studyTasks = pgTable("study_task", {
  id: uuid("id").primaryKey().defaultRandom(),
  planId: uuid("plan_id")
    .notNull()
    .references(() => studyPlans.id, { onDelete: "cascade" }),
  day: integer("day").notNull(), // day index within the plan
  skill: text("skill").notNull(), // e.g. 'reading', 'quant'
  description: text("description").notNull(),
  estMinutes: integer("est_minutes").notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const vocabCards = pgTable("vocab_card", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  term: text("term").notNull(),
  definition: text("definition").notNull(),
  exampleSentence: text("example_sentence"),
  // SM-2 state
  easeFactor: real("ease_factor").notNull().default(2.5),
  intervalDays: integer("interval_days").notNull().default(0),
  repetitions: integer("repetitions").notNull().default(0),
  dueAt: timestamp("due_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notes = pgTable("note", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  topic: text("topic").notNull(),
  markdown: text("markdown").notNull(),
  generatedFrom: text("generated_from"), // e.g. 'weak_area:ielts_writing_task_1'
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* LLM usage log — every model call is recorded for cost visibility.   */
/* ------------------------------------------------------------------ */

export const llmUsage = pgTable("llm_usage", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  provider: text("provider").notNull(), // 'gemini' | 'groq' | 'mock' | ...
  model: text("model").notNull(),
  operation: text("operation").notNull(), // e.g. 'extract_facts'
  promptVersion: text("prompt_version").notNull(),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  // Cost in USD. 0 for free tiers, but still recorded so the sum is auditable.
  costUsd: real("cost_usd").notNull().default(0),
  latencyMs: integer("latency_ms").notNull(),
  status: text("status").notNull(), // 'ok' | 'parse_error' | 'error'
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
