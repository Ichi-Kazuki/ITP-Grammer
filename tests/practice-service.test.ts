import assert from "node:assert/strict";
import test from "node:test";
import { seedQuestions } from "../db/seed.ts";
import type { AnswerLabel, Question } from "../domain/items/types.ts";
import { PracticeService } from "../domain/practice/practice-service.ts";
import type {
  PracticeRepository,
  PracticeView,
  SessionItemRecord,
  StoredResponse,
  StudySessionRecord,
} from "../domain/practice/types.ts";

class MemoryPracticeRepository implements PracticeRepository {
  sessions: StudySessionRecord[] = [];
  items: SessionItemRecord[] = [];
  responses: StoredResponse[] = [];

  async ensureReady() {}

  async getCurrentPublishedQuestions() {
    return structuredClone(seedQuestions);
  }

  async getQuestionsByVersionIds(itemVersionIds: string[]) {
    return structuredClone(
      seedQuestions.filter((question) =>
        itemVersionIds.includes(question.itemVersionId),
      ),
    );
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

  async advanceSession(
    sessionId: string,
    expectedPosition: number,
    nextPosition: number,
  ) {
    const session = this.sessions.find(
      (candidate) =>
        candidate.id === sessionId &&
        candidate.status === "IN_PROGRESS" &&
        candidate.currentPosition === expectedPosition,
    );
    if (!session) return false;
    session.currentPosition = nextPosition;
    return true;
  }

  async completeSession(sessionId: string, expectedPosition: number) {
    const session = this.sessions.find(
      (candidate) =>
        candidate.id === sessionId &&
        candidate.status === "IN_PROGRESS" &&
        candidate.currentPosition === expectedPosition,
    );
    if (!session) return false;
    session.status = "COMPLETED";
    session.completedAt = new Date().toISOString();
    return true;
  }
}

function answerFor(question: Question): AnswerLabel {
  if (question.itemType === "STRUCTURE") {
    return question.options.find((option) => option.isCorrect)!.label;
  }
  return question.parts.find((part) => part.isError)!.label!;
}

async function answerCurrent(
  service: PracticeService,
  learnerId: string,
  view: PracticeView,
  selectedLabel?: AnswerLabel,
) {
  assert.ok(view.question);
  const question = seedQuestions.find(
    (candidate) =>
      candidate.itemVersionId === view.question!.itemVersionId,
  );
  assert.ok(question);
  return service.submitAnswer({
    learnerId,
    sessionId: view.sessionId,
    itemVersionId: view.question.itemVersionId,
    selectedLabel: selectedLabel ?? answerFor(question),
  });
}

async function nextFrom(
  service: PracticeService,
  learnerId: string,
  view: PracticeView,
) {
  assert.ok(view.question);
  return service.next({
    learnerId,
    sessionId: view.sessionId,
    itemVersionId: view.question.itemVersionId,
    expectedPosition: view.currentPosition,
  });
}

test("practice flow scores immediately and restores answered state", async () => {
  const repository = new MemoryPracticeRepository();
  const service = new PracticeService(repository);
  const initial = await service.startOrResume("learner-1");

  assert.equal(initial.total, 8);
  assert.equal(initial.contentSet, "DEVELOPMENT_SEED");
  assert.equal(initial.currentPosition, 0);
  assert.equal(initial.question?.itemType, "STRUCTURE");

  const answered = await answerCurrent(service, "learner-1", initial, "A");
  assert.equal(answered.feedback?.isCorrect, false);
  assert.equal(answered.feedback?.correctLabel, "C");
  assert.equal(answered.feedback?.labels.length, 4);
  assert.ok(answered.feedback?.correctReason);
  assert.ok(answered.feedback?.reasoningSummary);
  assert.ok(answered.feedback?.grammarRule);

  const restored = await service.startOrResume("learner-1");
  assert.equal(restored.sessionId, initial.sessionId);
  assert.equal(restored.feedback?.selectedLabel, "A");
  assert.equal(restored.currentPosition, 0);

  const next = await nextFrom(service, "learner-1", restored);
  assert.equal(next.currentPosition, 1);
  assert.equal(next.feedback, null);
  assert.equal(next.answeredCount, 1);
});

test("duplicate answer submission keeps the first stored response", async () => {
  const repository = new MemoryPracticeRepository();
  const service = new PracticeService(repository);
  const initial = await service.startOrResume("learner-duplicate");

  const first = await answerCurrent(
    service,
    "learner-duplicate",
    initial,
    "A",
  );
  const second = await answerCurrent(
    service,
    "learner-duplicate",
    initial,
    "B",
  );

  assert.equal(repository.responses.length, 1);
  assert.equal(first.feedback?.selectedLabel, "A");
  assert.equal(second.feedback?.selectedLabel, "A");
});

test("repeated next request is idempotent and does not skip a question", async () => {
  const repository = new MemoryPracticeRepository();
  const service = new PracticeService(repository);
  const initial = await service.startOrResume("learner-next");
  const answered = await answerCurrent(service, "learner-next", initial);

  const nextInput = {
    learnerId: "learner-next",
    sessionId: answered.sessionId,
    itemVersionId: answered.question!.itemVersionId,
    expectedPosition: answered.currentPosition,
  };
  const firstAdvance = await service.next(nextInput);
  const repeatedAdvance = await service.next(nextInput);

  assert.equal(firstAdvance.currentPosition, 1);
  assert.equal(repeatedAdvance.currentPosition, 1);
});

test("all eight questions can be completed without creating a ninth item", async () => {
  const repository = new MemoryPracticeRepository();
  const service = new PracticeService(repository);
  const learnerId = "learner-complete";
  let view = await service.startOrResume(learnerId);
  let finalNextInput:
    | {
        learnerId: string;
        sessionId: string;
        itemVersionId: string;
        expectedPosition: number;
      }
    | undefined;

  for (let position = 0; position < 8; position += 1) {
    assert.equal(view.status, "IN_PROGRESS");
    assert.equal(view.currentPosition, position);
    assert.ok(view.question);
    view = await answerCurrent(service, learnerId, view);
    assert.equal(view.answeredCount, position + 1);

    finalNextInput = {
      learnerId,
      sessionId: view.sessionId,
      itemVersionId: view.question!.itemVersionId,
      expectedPosition: view.currentPosition,
    };
    view = await service.next(finalNextInput);
  }

  assert.equal(view.status, "COMPLETED");
  assert.equal(view.total, 8);
  assert.equal(view.answeredCount, 8);
  assert.equal(view.correctCount, 8);
  assert.equal(view.currentPosition, 7);
  assert.equal(view.question, null);

  const repeatedFinish = await service.next(finalNextInput!);
  assert.equal(repeatedFinish.status, "COMPLETED");
  assert.equal(repeatedFinish.currentPosition, 7);
  assert.equal(repeatedFinish.question, null);
});
