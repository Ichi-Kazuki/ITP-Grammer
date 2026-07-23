import assert from "node:assert/strict";
import test from "node:test";
import { seedQuestions } from "../db/seed.ts";
import { PracticeService } from "../domain/practice/practice-service.ts";
import type {
  PracticeRepository,
  SessionItemRecord,
  StoredResponse,
  StudySessionRecord,
} from "../domain/practice/types.ts";

class MemoryPracticeRepository implements PracticeRepository {
  sessions: StudySessionRecord[] = [];
  items: SessionItemRecord[] = [];
  responses: StoredResponse[] = [];

  async ensureReady() {}

  async getPublishedQuestions() {
    return structuredClone(seedQuestions);
  }

  async findActiveSession(learnerId: string) {
    return (
      this.sessions.find(
        (session) =>
          session.learnerId === learnerId &&
          session.status === "IN_PROGRESS",
      ) ?? null
    );
  }

  async findSession(sessionId: string, learnerId: string) {
    return (
      this.sessions.find(
        (session) =>
          session.id === sessionId && session.learnerId === learnerId,
      ) ?? null
    );
  }

  async createSession(learnerId: string, itemVersionIds: string[]) {
    const session: StudySessionRecord = {
      id: `session-${this.sessions.length + 1}`,
      learnerId,
      status: "IN_PROGRESS",
      currentPosition: 0,
      startedAt: new Date().toISOString(),
      completedAt: null,
    };
    this.sessions.push(session);
    this.items.push(
      ...itemVersionIds.map((itemVersionId, position) => ({
        sessionId: session.id,
        itemVersionId,
        position,
      })),
    );
    return session;
  }

  async getSessionItems(sessionId: string) {
    return this.items
      .filter((item) => item.sessionId === sessionId)
      .sort((left, right) => left.position - right.position);
  }

  async getResponses(sessionId: string) {
    return this.responses.filter((response) => response.sessionId === sessionId);
  }

  async saveResponse(response: StoredResponse) {
    if (
      !this.responses.some(
        (existing) =>
          existing.sessionId === response.sessionId &&
          existing.itemVersionId === response.itemVersionId,
      )
    ) {
      this.responses.push(response);
    }
  }

  async moveSession(sessionId: string, currentPosition: number) {
    const session = this.sessions.find((candidate) => candidate.id === sessionId);
    assert.ok(session);
    session.currentPosition = currentPosition;
  }

  async completeSession(sessionId: string) {
    const session = this.sessions.find((candidate) => candidate.id === sessionId);
    assert.ok(session);
    session.status = "COMPLETED";
    session.completedAt = new Date().toISOString();
  }
}

test("practice flow scores immediately and restores answered state", async () => {
  const repository = new MemoryPracticeRepository();
  const service = new PracticeService(repository);
  const initial = await service.startOrResume("learner-1");

  assert.equal(initial.total, 8);
  assert.equal(initial.currentPosition, 0);
  assert.equal(initial.question?.itemType, "STRUCTURE");

  const answered = await service.submitAnswer({
    learnerId: "learner-1",
    sessionId: initial.sessionId,
    itemVersionId: initial.question!.itemVersionId,
    selectedLabel: "A",
  });
  assert.equal(answered.feedback?.isCorrect, false);
  assert.equal(answered.feedback?.correctLabel, "C");
  assert.equal(answered.feedback?.labels.length, 4);
  assert.equal(answered.answeredCount, 1);

  const restored = await service.startOrResume("learner-1");
  assert.equal(restored.sessionId, initial.sessionId);
  assert.equal(restored.feedback?.selectedLabel, "A");
  assert.equal(restored.currentPosition, 0);

  const next = await service.next({
    learnerId: "learner-1",
    sessionId: initial.sessionId,
  });
  assert.equal(next.currentPosition, 1);
  assert.equal(next.feedback, null);
  assert.equal(next.answeredCount, 1);
});
