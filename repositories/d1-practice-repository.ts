import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { ensureDatabaseSchema } from "../db/bootstrap";
import { getDb } from "../db";
import { seedQuestions, seedSkills } from "../db/seed";
import {
  blueprintDistractors,
  blueprintSecondarySkills,
  itemBlueprints,
  items,
  itemVersions,
  learners,
  responses,
  sessionItems,
  skills,
  structureOptions,
  structureQuestions,
  studySessions,
  writtenExpressionParts,
  writtenExpressionQuestions,
} from "../db/schema";
import { assertQuestionPublishable } from "../domain/items/validator";
import type {
  AnswerLabel,
  ItemBlueprint,
  Question,
  SkillRef,
  StructureOption,
  WrittenExpressionPart,
} from "../domain/items/types";
import type {
  PracticeRepository,
  SessionItemRecord,
  StoredResponse,
  StudySessionRecord,
} from "../domain/practice/types";

let seeding: Promise<void> | null = null;

function sessionRecord(row: typeof studySessions.$inferSelect): StudySessionRecord {
  return {
    id: row.id,
    learnerId: row.learnerId,
    status: row.status,
    currentPosition: row.currentPosition,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
  };
}

async function seedDevelopmentItems() {
  const db = getDb();
  await db.insert(skills).values(seedSkills).onConflictDoNothing();

  for (const question of seedQuestions) {
    assertQuestionPublishable(question);
    await db
      .insert(items)
      .values({
        id: question.itemId,
        itemType: question.itemType,
        provenance: "DEVELOPMENT_SEED",
        lifecycleStatus: "ACTIVE",
        developmentOrder: question.developmentOrder,
      })
      .onConflictDoNothing();
    await db
      .insert(itemVersions)
      .values({
        id: question.itemVersionId,
        itemId: question.itemId,
        versionNumber: question.versionNumber,
        publicationStatus: "PUBLISHED",
        editorDifficulty: question.blueprint.editorDifficulty,
        empiricalDifficulty: question.blueprint.empiricalDifficulty,
        contentSet: question.contentSet,
        contentHash: `development-seed:${question.itemVersionId}`,
        publishedAt: "2026-07-23T00:00:00.000Z",
      })
      .onConflictDoNothing();
    await db
      .insert(itemBlueprints)
      .values({
        itemVersionId: question.itemVersionId,
        primarySkillId: question.blueprint.primarySkill.id,
        sentencePattern: question.blueprint.sentencePattern,
        requiredReasoning: question.blueprint.requiredReasoning,
        explanation: question.blueprint.explanation,
        correctReason: question.blueprint.correctReason,
        reasoningSummary: question.blueprint.reasoningSummary,
        grammarRule: question.blueprint.grammarRule,
        validationStatus: question.blueprint.validationStatus,
      })
      .onConflictDoNothing();

    if (question.blueprint.secondarySkills.length > 0) {
      await db
        .insert(blueprintSecondarySkills)
        .values(
          question.blueprint.secondarySkills.map((skill) => ({
            itemVersionId: question.itemVersionId,
            skillId: skill.id,
          })),
        )
        .onConflictDoNothing();
    }

    await db
      .insert(blueprintDistractors)
      .values(
        question.blueprint.distractorMechanisms.map((distractor) => ({
          itemVersionId: question.itemVersionId,
          label: distractor.label,
          mechanism: distractor.mechanism,
          rationale: distractor.rationale,
        })),
      )
      .onConflictDoNothing();

    if (question.itemType === "STRUCTURE") {
      await db
        .insert(structureQuestions)
        .values({
          itemVersionId: question.itemVersionId,
          sentenceWithBlank: question.sentenceWithBlank,
        })
        .onConflictDoNothing();
      await db
        .insert(structureOptions)
        .values(
          question.options.map((option) => ({
            itemVersionId: question.itemVersionId,
            ...option,
          })),
        )
        .onConflictDoNothing();
    } else {
      await db
        .insert(writtenExpressionQuestions)
        .values({ itemVersionId: question.itemVersionId })
        .onConflictDoNothing();
      await db
        .insert(writtenExpressionParts)
        .values(
          question.parts.map((part) => ({
            itemVersionId: question.itemVersionId,
            ...part,
          })),
        )
        .onConflictDoNothing();
    }
  }
}

export class D1PracticeRepository implements PracticeRepository {
  async ensureReady() {
    await ensureDatabaseSchema();
    seeding ??= seedDevelopmentItems();
    await seeding;
  }

  async getCurrentPublishedQuestions(): Promise<Question[]> {
    return this.loadPublishedQuestions();
  }

  async getQuestionsByVersionIds(
    itemVersionIds: string[],
  ): Promise<Question[]> {
    if (itemVersionIds.length === 0) return [];
    return this.loadPublishedQuestions(itemVersionIds);
  }

  private async loadPublishedQuestions(
    requestedVersionIds?: string[],
  ): Promise<Question[]> {
    const db = getDb();
    const versionRows = await db
      .select({
        itemId: items.id,
        itemType: items.itemType,
        developmentOrder: items.developmentOrder,
        itemVersionId: itemVersions.id,
        versionNumber: itemVersions.versionNumber,
        editorDifficulty: itemVersions.editorDifficulty,
        empiricalDifficulty: itemVersions.empiricalDifficulty,
        contentSet: itemVersions.contentSet,
        primarySkillId: skills.id,
        primarySkillCode: skills.code,
        primarySkillNameJa: skills.nameJa,
        sentencePattern: itemBlueprints.sentencePattern,
        requiredReasoning: itemBlueprints.requiredReasoning,
        explanation: itemBlueprints.explanation,
        correctReason: itemBlueprints.correctReason,
        reasoningSummary: itemBlueprints.reasoningSummary,
        grammarRule: itemBlueprints.grammarRule,
        validationStatus: itemBlueprints.validationStatus,
      })
      .from(itemVersions)
      .innerJoin(items, eq(itemVersions.itemId, items.id))
      .innerJoin(
        itemBlueprints,
        eq(itemVersions.id, itemBlueprints.itemVersionId),
      )
      .innerJoin(skills, eq(itemBlueprints.primarySkillId, skills.id))
      .where(
        requestedVersionIds
          ? and(
              eq(itemVersions.publicationStatus, "PUBLISHED"),
              inArray(itemVersions.id, requestedVersionIds),
            )
          : eq(itemVersions.publicationStatus, "PUBLISHED"),
      )
      .orderBy(asc(items.developmentOrder), desc(itemVersions.versionNumber));

    const selectedRows = requestedVersionIds
      ? versionRows
      : versionRows.filter(
          (row, index, all) =>
            all.findIndex((candidate) => candidate.itemId === row.itemId) ===
            index,
        );
    const versionIds = selectedRows.map((row) => row.itemVersionId);
    if (versionIds.length === 0) {
      return [];
    }

    const [
      secondaryRows,
      distractorRows,
      structureRows,
      optionRows,
      writtenPartRows,
    ] = await Promise.all([
      db
        .select({
          itemVersionId: blueprintSecondarySkills.itemVersionId,
          id: skills.id,
          code: skills.code,
          nameJa: skills.nameJa,
        })
        .from(blueprintSecondarySkills)
        .innerJoin(skills, eq(blueprintSecondarySkills.skillId, skills.id))
        .where(inArray(blueprintSecondarySkills.itemVersionId, versionIds)),
      db
        .select()
        .from(blueprintDistractors)
        .where(inArray(blueprintDistractors.itemVersionId, versionIds)),
      db
        .select()
        .from(structureQuestions)
        .where(inArray(structureQuestions.itemVersionId, versionIds)),
      db
        .select()
        .from(structureOptions)
        .where(inArray(structureOptions.itemVersionId, versionIds))
        .orderBy(asc(structureOptions.label)),
      db
        .select()
        .from(writtenExpressionParts)
        .where(inArray(writtenExpressionParts.itemVersionId, versionIds))
        .orderBy(asc(writtenExpressionParts.ordinal)),
    ]);

    return selectedRows.map((row) => {
      const primarySkill: SkillRef = {
        id: row.primarySkillId,
        code: row.primarySkillCode,
        nameJa: row.primarySkillNameJa,
      };
      const blueprint: ItemBlueprint = {
        primarySkill,
        secondarySkills: secondaryRows
          .filter(
            (secondary) =>
              secondary.itemVersionId === row.itemVersionId,
          )
          .map(({ id, code, nameJa }) => ({ id, code, nameJa })),
        sentencePattern: row.sentencePattern,
        requiredReasoning: row.requiredReasoning,
        distractorMechanisms: distractorRows
          .filter(
            (distractor) =>
              distractor.itemVersionId === row.itemVersionId,
          )
          .map((distractor) => ({
            label: distractor.label as AnswerLabel,
            mechanism: distractor.mechanism,
            rationale: distractor.rationale,
          })),
        editorDifficulty: row.editorDifficulty as 1 | 2 | 3 | 4 | 5,
        empiricalDifficulty: row.empiricalDifficulty,
        explanation: row.explanation,
        correctReason: row.correctReason || row.explanation,
        reasoningSummary:
          row.reasoningSummary || row.requiredReasoning.join(" "),
        grammarRule: row.grammarRule || row.explanation,
        validationStatus: row.validationStatus,
      };

      if (row.itemType === "STRUCTURE") {
        const structure = structureRows.find(
          (candidate) => candidate.itemVersionId === row.itemVersionId,
        );
        if (!structure) {
          throw new Error(`Missing Structure content for ${row.itemVersionId}`);
        }
        return {
          itemId: row.itemId,
          itemVersionId: row.itemVersionId,
          versionNumber: row.versionNumber,
          developmentOrder: row.developmentOrder,
          contentSet: row.contentSet,
          itemType: "STRUCTURE" as const,
          sentenceWithBlank: structure.sentenceWithBlank,
          options: optionRows
            .filter((option) => option.itemVersionId === row.itemVersionId)
            .map(
              ({ label, text, isCorrect, explanation }): StructureOption => ({
                label: label as AnswerLabel,
                text,
                isCorrect,
                explanation,
              }),
            ),
          blueprint,
        };
      }

      return {
        itemId: row.itemId,
        itemVersionId: row.itemVersionId,
        versionNumber: row.versionNumber,
        developmentOrder: row.developmentOrder,
        contentSet: row.contentSet,
        itemType: "WRITTEN_EXPRESSION" as const,
        parts: writtenPartRows
          .filter((part) => part.itemVersionId === row.itemVersionId)
          .map(
            ({
              ordinal,
              text,
              label,
              isError,
              explanation,
              correctionText,
            }): WrittenExpressionPart => ({
              ordinal,
              text,
              label: label as AnswerLabel | null,
              isError,
              explanation,
              correctionText,
            }),
          ),
        blueprint,
      };
    });
  }

  async findActiveSession(learnerId: string) {
    const db = getDb();
    const [row] = await db
      .select()
      .from(studySessions)
      .where(
        and(
          eq(studySessions.learnerId, learnerId),
          eq(studySessions.status, "IN_PROGRESS"),
        ),
      )
      .orderBy(desc(studySessions.startedAt))
      .limit(1);
    return row ? sessionRecord(row) : null;
  }

  async findSession(sessionId: string, learnerId: string) {
    const db = getDb();
    const [row] = await db
      .select()
      .from(studySessions)
      .where(
        and(
          eq(studySessions.id, sessionId),
          eq(studySessions.learnerId, learnerId),
        ),
      )
      .limit(1);
    return row ? sessionRecord(row) : null;
  }

  async createSession(learnerId: string, itemVersionIds: string[]) {
    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await db.insert(learners).values({ id: learnerId }).onConflictDoNothing();
    await db.insert(studySessions).values({
      id,
      learnerId,
      status: "IN_PROGRESS",
      currentPosition: 0,
      startedAt: now,
      updatedAt: now,
    });
    await db.insert(sessionItems).values(
      itemVersionIds.map((itemVersionId, position) => ({
        sessionId: id,
        position,
        itemVersionId,
      })),
    );
    return {
      id,
      learnerId,
      status: "IN_PROGRESS" as const,
      currentPosition: 0,
      startedAt: now,
      completedAt: null,
    };
  }

  async getSessionItems(sessionId: string): Promise<SessionItemRecord[]> {
    return getDb()
      .select()
      .from(sessionItems)
      .where(eq(sessionItems.sessionId, sessionId))
      .orderBy(asc(sessionItems.position));
  }

  async getResponses(sessionId: string): Promise<StoredResponse[]> {
    const rows = await getDb()
      .select()
      .from(responses)
      .where(eq(responses.sessionId, sessionId));
    return rows.map((row) => ({
      ...row,
      selectedLabel: row.selectedLabel as AnswerLabel,
    }));
  }

  async saveResponse(response: StoredResponse) {
    await getDb().insert(responses).values(response).onConflictDoNothing();
  }

  async advanceSession(
    sessionId: string,
    expectedPosition: number,
    nextPosition: number,
  ) {
    const rows = await getDb()
      .update(studySessions)
      .set({
        currentPosition: nextPosition,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(studySessions.id, sessionId),
          eq(studySessions.status, "IN_PROGRESS"),
          eq(studySessions.currentPosition, expectedPosition),
        ),
      )
      .returning({ id: studySessions.id });
    return rows.length === 1;
  }

  async completeSession(sessionId: string, expectedPosition: number) {
    const now = new Date().toISOString();
    const rows = await getDb()
      .update(studySessions)
      .set({
        status: "COMPLETED",
        updatedAt: now,
        completedAt: now,
      })
      .where(
        and(
          eq(studySessions.id, sessionId),
          eq(studySessions.status, "IN_PROGRESS"),
          eq(studySessions.currentPosition, expectedPosition),
        ),
      )
      .returning({ id: studySessions.id });
    return rows.length === 1;
  }
}
