import { env } from "cloudflare:workers";

const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS skills (
    id TEXT PRIMARY KEY NOT NULL,
    code TEXT NOT NULL UNIQUE,
    name_ja TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY NOT NULL,
    item_type TEXT NOT NULL,
    provenance TEXT NOT NULL DEFAULT 'DEVELOPMENT_SEED',
    lifecycle_status TEXT NOT NULL DEFAULT 'ACTIVE',
    development_order INTEGER NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS item_versions (
    id TEXT PRIMARY KEY NOT NULL,
    item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    publication_status TEXT NOT NULL DEFAULT 'DRAFT',
    editor_difficulty INTEGER NOT NULL CHECK(editor_difficulty BETWEEN 1 AND 5),
    empirical_difficulty REAL,
    content_set TEXT NOT NULL DEFAULT 'DEVELOPMENT_SEED',
    content_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    published_at TEXT,
    UNIQUE(item_id, version_number)
  )`,
  `CREATE TABLE IF NOT EXISTS item_blueprints (
    item_version_id TEXT PRIMARY KEY NOT NULL REFERENCES item_versions(id) ON DELETE CASCADE,
    primary_skill_id TEXT NOT NULL REFERENCES skills(id),
    sentence_pattern TEXT NOT NULL,
    required_reasoning TEXT NOT NULL,
    explanation TEXT NOT NULL,
    correct_reason TEXT NOT NULL DEFAULT '',
    reasoning_summary TEXT NOT NULL DEFAULT '',
    grammar_rule TEXT NOT NULL DEFAULT '',
    validation_status TEXT NOT NULL DEFAULT 'DRAFT'
  )`,
  `CREATE TABLE IF NOT EXISTS blueprint_secondary_skills (
    item_version_id TEXT NOT NULL REFERENCES item_versions(id) ON DELETE CASCADE,
    skill_id TEXT NOT NULL REFERENCES skills(id),
    PRIMARY KEY(item_version_id, skill_id)
  )`,
  `CREATE TABLE IF NOT EXISTS blueprint_distractors (
    item_version_id TEXT NOT NULL REFERENCES item_versions(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    mechanism TEXT NOT NULL,
    rationale TEXT NOT NULL,
    PRIMARY KEY(item_version_id, label)
  )`,
  `CREATE TABLE IF NOT EXISTS item_quality_reviews (
    id TEXT PRIMARY KEY NOT NULL,
    item_version_id TEXT NOT NULL REFERENCES item_versions(id) ON DELETE CASCADE,
    reviewer_id TEXT,
    format_fidelity INTEGER,
    grammar_target_quality INTEGER,
    unique_answer_quality INTEGER,
    naturalness INTEGER,
    distractor_quality INTEGER,
    vocabulary_appropriateness INTEGER,
    difficulty_fidelity INTEGER,
    overall_fidelity INTEGER,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK(format_fidelity IS NULL OR format_fidelity BETWEEN 0 AND 100),
    CHECK(grammar_target_quality IS NULL OR grammar_target_quality BETWEEN 0 AND 100),
    CHECK(unique_answer_quality IS NULL OR unique_answer_quality BETWEEN 0 AND 100),
    CHECK(naturalness IS NULL OR naturalness BETWEEN 0 AND 100),
    CHECK(distractor_quality IS NULL OR distractor_quality BETWEEN 0 AND 100),
    CHECK(vocabulary_appropriateness IS NULL OR vocabulary_appropriateness BETWEEN 0 AND 100),
    CHECK(difficulty_fidelity IS NULL OR difficulty_fidelity BETWEEN 0 AND 100),
    CHECK(overall_fidelity IS NULL OR overall_fidelity BETWEEN 0 AND 100)
  )`,
  `CREATE TABLE IF NOT EXISTS structure_questions (
    item_version_id TEXT PRIMARY KEY NOT NULL REFERENCES item_versions(id) ON DELETE CASCADE,
    sentence_with_blank TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS structure_options (
    item_version_id TEXT NOT NULL REFERENCES item_versions(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    text TEXT NOT NULL,
    is_correct INTEGER NOT NULL DEFAULT 0,
    explanation TEXT NOT NULL,
    PRIMARY KEY(item_version_id, label)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS structure_one_correct_max
    ON structure_options(item_version_id) WHERE is_correct = 1`,
  `CREATE TABLE IF NOT EXISTS written_expression_questions (
    item_version_id TEXT PRIMARY KEY NOT NULL REFERENCES item_versions(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS written_expression_parts (
    item_version_id TEXT NOT NULL REFERENCES item_versions(id) ON DELETE CASCADE,
    ordinal INTEGER NOT NULL,
    text TEXT NOT NULL,
    label TEXT,
    is_error INTEGER NOT NULL DEFAULT 0,
    explanation TEXT,
    correction_text TEXT,
    PRIMARY KEY(item_version_id, ordinal)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS written_expression_label_unique
    ON written_expression_parts(item_version_id, label)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS written_expression_one_error_max
    ON written_expression_parts(item_version_id) WHERE is_error = 1`,
  `CREATE TABLE IF NOT EXISTS learners (
    id TEXT PRIMARY KEY NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS study_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    mode TEXT NOT NULL DEFAULT 'PRACTICE',
    status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    current_position INTEGER NOT NULL DEFAULT 0,
    started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS study_sessions_learner_status_idx
    ON study_sessions(learner_id, status)`,
  `CREATE TABLE IF NOT EXISTS session_items (
    session_id TEXT NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    item_version_id TEXT NOT NULL REFERENCES item_versions(id),
    PRIMARY KEY(session_id, position),
    UNIQUE(session_id, item_version_id)
  )`,
  `CREATE TABLE IF NOT EXISTS responses (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
    item_version_id TEXT NOT NULL REFERENCES item_versions(id),
    selected_label TEXT NOT NULL,
    is_correct INTEGER NOT NULL,
    answered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(session_id, item_version_id)
  )`,
  `CREATE INDEX IF NOT EXISTS responses_item_version_idx
    ON responses(item_version_id)`,
] as const;

let initialization: Promise<void> | null = null;

async function ensurePhase35Columns() {
  if (!env.DB) {
    throw new Error("Cloudflare D1 binding DB is unavailable");
  }

  const blueprintInfo = await env.DB
    .prepare("PRAGMA table_info(item_blueprints)")
    .all<{ name: string }>();
  const blueprintColumns = new Set(
    blueprintInfo.results.map((column) => column.name),
  );
  const versionInfo = await env.DB
    .prepare("PRAGMA table_info(item_versions)")
    .all<{ name: string }>();
  const versionColumns = new Set(
    versionInfo.results.map((column) => column.name),
  );
  const statements: D1PreparedStatement[] = [];

  if (!blueprintColumns.has("correct_reason")) {
    statements.push(
      env.DB.prepare(
        "ALTER TABLE item_blueprints ADD COLUMN correct_reason TEXT NOT NULL DEFAULT ''",
      ),
    );
  }
  if (!blueprintColumns.has("reasoning_summary")) {
    statements.push(
      env.DB.prepare(
        "ALTER TABLE item_blueprints ADD COLUMN reasoning_summary TEXT NOT NULL DEFAULT ''",
      ),
    );
  }
  if (!blueprintColumns.has("grammar_rule")) {
    statements.push(
      env.DB.prepare(
        "ALTER TABLE item_blueprints ADD COLUMN grammar_rule TEXT NOT NULL DEFAULT ''",
      ),
    );
  }
  if (!versionColumns.has("content_set")) {
    statements.push(
      env.DB.prepare(
        "ALTER TABLE item_versions ADD COLUMN content_set TEXT NOT NULL DEFAULT 'DEVELOPMENT_SEED'",
      ),
    );
  }

  if (statements.length > 0) {
    await env.DB.batch(statements);
  }
}

export function ensureDatabaseSchema() {
  if (!env.DB) {
    throw new Error("Cloudflare D1 binding DB is unavailable");
  }

  initialization ??= (async () => {
    await env.DB.batch(
      schemaStatements.map((statement) => env.DB.prepare(statement)),
    );
    await ensurePhase35Columns();
  })();

  return initialization;
}
