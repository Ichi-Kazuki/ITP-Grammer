import { sql } from "drizzle-orm";
import {
  check,
  type AnySQLiteColumn,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const skills = sqliteTable("skills", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  nameJa: text("name_ja").notNull(),
});

export const items = sqliteTable(
  "items",
  {
    id: text("id").primaryKey(),
    itemType: text("item_type", {
      enum: ["STRUCTURE", "WRITTEN_EXPRESSION"],
    }).notNull(),
    provenance: text("provenance", {
      enum: ["ORIGINAL", "DEVELOPMENT_SEED"],
    })
      .notNull()
      .default("DEVELOPMENT_SEED"),
    lifecycleStatus: text("lifecycle_status", {
      enum: ["ACTIVE", "RETIRED"],
    })
      .notNull()
      .default("ACTIVE"),
    developmentOrder: integer("development_order").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("items_development_order_unique").on(table.developmentOrder),
  ],
);

export const itemVersions = sqliteTable(
  "item_versions",
  {
    id: text("id").primaryKey(),
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    publicationStatus: text("publication_status", {
      enum: ["DRAFT", "PUBLISHED", "RETIRED"],
    })
      .notNull()
      .default("DRAFT"),
    editorDifficulty: integer("editor_difficulty").notNull(),
    empiricalDifficulty: real("empirical_difficulty"),
    contentSet: text("content_set", {
      enum: ["DEVELOPMENT_SEED", "GOLD_SET"],
    })
      .notNull()
      .default("DEVELOPMENT_SEED"),
    contentHash: text("content_hash").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    publishedAt: text("published_at"),
  },
  (table) => [
    uniqueIndex("item_versions_item_version_unique").on(
      table.itemId,
      table.versionNumber,
    ),
    check(
      "item_versions_editor_difficulty_check",
      sql`${table.editorDifficulty} between 1 and 5`,
    ),
  ],
);

export const itemBlueprints = sqliteTable("item_blueprints", {
  itemVersionId: text("item_version_id")
    .primaryKey()
    .references(() => itemVersions.id, { onDelete: "cascade" }),
  primarySkillId: text("primary_skill_id")
    .notNull()
    .references(() => skills.id),
  sentencePattern: text("sentence_pattern").notNull(),
  requiredReasoning: text("required_reasoning", { mode: "json" })
    .$type<string[]>()
    .notNull(),
  explanation: text("explanation").notNull(),
  correctReason: text("correct_reason").notNull().default(""),
  reasoningSummary: text("reasoning_summary").notNull().default(""),
  grammarRule: text("grammar_rule").notNull().default(""),
  validationStatus: text("validation_status", {
    enum: [
      "DRAFT",
      "IN_REVIEW",
      "NEEDS_REVISION",
      "DEVELOPMENT_VALIDATED",
      "APPROVED",
    ],
  })
    .notNull()
    .default("DRAFT"),
});

export const blueprintSecondarySkills = sqliteTable(
  "blueprint_secondary_skills",
  {
    itemVersionId: text("item_version_id")
      .notNull()
      .references(() => itemVersions.id, { onDelete: "cascade" }),
    skillId: text("skill_id")
      .notNull()
      .references(() => skills.id),
  },
  (table) => [
    primaryKey({ columns: [table.itemVersionId, table.skillId] }),
  ],
);

export const blueprintDistractors = sqliteTable(
  "blueprint_distractors",
  {
    itemVersionId: text("item_version_id")
      .notNull()
      .references(() => itemVersions.id, { onDelete: "cascade" }),
    label: text("label", { enum: ["A", "B", "C", "D"] }).notNull(),
    mechanism: text("mechanism").notNull(),
    rationale: text("rationale").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.itemVersionId, table.label] }),
  ],
);

const qualityScoreCheck = (column: AnySQLiteColumn) =>
  sql`${column} is null or (${column} between 0 and 100)`;

export const itemQualityReviews = sqliteTable(
  "item_quality_reviews",
  {
    id: text("id").primaryKey(),
    itemVersionId: text("item_version_id")
      .notNull()
      .references(() => itemVersions.id, { onDelete: "cascade" }),
    reviewerId: text("reviewer_id"),
    formatFidelity: integer("format_fidelity"),
    grammarTargetQuality: integer("grammar_target_quality"),
    uniqueAnswerQuality: integer("unique_answer_quality"),
    naturalness: integer("naturalness"),
    distractorQuality: integer("distractor_quality"),
    vocabularyAppropriateness: integer("vocabulary_appropriateness"),
    difficultyFidelity: integer("difficulty_fidelity"),
    overallFidelity: integer("overall_fidelity"),
    notes: text("notes"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    check(
      "quality_format_fidelity_check",
      qualityScoreCheck(table.formatFidelity),
    ),
    check(
      "quality_grammar_target_check",
      qualityScoreCheck(table.grammarTargetQuality),
    ),
    check(
      "quality_unique_answer_check",
      qualityScoreCheck(table.uniqueAnswerQuality),
    ),
    check("quality_naturalness_check", qualityScoreCheck(table.naturalness)),
    check(
      "quality_distractor_check",
      qualityScoreCheck(table.distractorQuality),
    ),
    check(
      "quality_vocabulary_check",
      qualityScoreCheck(table.vocabularyAppropriateness),
    ),
    check(
      "quality_difficulty_check",
      qualityScoreCheck(table.difficultyFidelity),
    ),
    check(
      "quality_overall_check",
      qualityScoreCheck(table.overallFidelity),
    ),
  ],
);

export const structureQuestions = sqliteTable("structure_questions", {
  itemVersionId: text("item_version_id")
    .primaryKey()
    .references(() => itemVersions.id, { onDelete: "cascade" }),
  sentenceWithBlank: text("sentence_with_blank").notNull(),
});

export const structureOptions = sqliteTable(
  "structure_options",
  {
    itemVersionId: text("item_version_id")
      .notNull()
      .references(() => itemVersions.id, { onDelete: "cascade" }),
    label: text("label", { enum: ["A", "B", "C", "D"] }).notNull(),
    text: text("text").notNull(),
    isCorrect: integer("is_correct", { mode: "boolean" })
      .notNull()
      .default(false),
    explanation: text("explanation").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.itemVersionId, table.label] }),
    uniqueIndex("structure_one_correct_max")
      .on(table.itemVersionId)
      .where(sql`${table.isCorrect} = 1`),
  ],
);

export const writtenExpressionQuestions = sqliteTable(
  "written_expression_questions",
  {
    itemVersionId: text("item_version_id")
      .primaryKey()
      .references(() => itemVersions.id, { onDelete: "cascade" }),
  },
);

export const writtenExpressionParts = sqliteTable(
  "written_expression_parts",
  {
    itemVersionId: text("item_version_id")
      .notNull()
      .references(() => itemVersions.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    text: text("text").notNull(),
    label: text("label", { enum: ["A", "B", "C", "D"] }),
    isError: integer("is_error", { mode: "boolean" })
      .notNull()
      .default(false),
    explanation: text("explanation"),
    correctionText: text("correction_text"),
  },
  (table) => [
    primaryKey({ columns: [table.itemVersionId, table.ordinal] }),
    uniqueIndex("written_expression_label_unique").on(
      table.itemVersionId,
      table.label,
    ),
    uniqueIndex("written_expression_one_error_max")
      .on(table.itemVersionId)
      .where(sql`${table.isError} = 1`),
  ],
);

export const learners = sqliteTable("learners", {
  id: text("id").primaryKey(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const studySessions = sqliteTable(
  "study_sessions",
  {
    id: text("id").primaryKey(),
    learnerId: text("learner_id")
      .notNull()
      .references(() => learners.id, { onDelete: "cascade" }),
    mode: text("mode", { enum: ["PRACTICE"] })
      .notNull()
      .default("PRACTICE"),
    status: text("status", {
      enum: ["IN_PROGRESS", "COMPLETED"],
    })
      .notNull()
      .default("IN_PROGRESS"),
    currentPosition: integer("current_position").notNull().default(0),
    startedAt: text("started_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    completedAt: text("completed_at"),
  },
  (table) => [
    index("study_sessions_learner_status_idx").on(
      table.learnerId,
      table.status,
    ),
  ],
);

export const sessionItems = sqliteTable(
  "session_items",
  {
    sessionId: text("session_id")
      .notNull()
      .references(() => studySessions.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    itemVersionId: text("item_version_id")
      .notNull()
      .references(() => itemVersions.id),
  },
  (table) => [
    primaryKey({ columns: [table.sessionId, table.position] }),
    uniqueIndex("session_items_version_unique").on(
      table.sessionId,
      table.itemVersionId,
    ),
  ],
);

export const responses = sqliteTable(
  "responses",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => studySessions.id, { onDelete: "cascade" }),
    itemVersionId: text("item_version_id")
      .notNull()
      .references(() => itemVersions.id),
    selectedLabel: text("selected_label", {
      enum: ["A", "B", "C", "D"],
    }).notNull(),
    isCorrect: integer("is_correct", { mode: "boolean" }).notNull(),
    answeredAt: text("answered_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("responses_session_item_unique").on(
      table.sessionId,
      table.itemVersionId,
    ),
    index("responses_item_version_idx").on(table.itemVersionId),
  ],
);
