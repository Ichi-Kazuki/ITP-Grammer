import {
  answerLabels,
  type AnswerFeedback,
  type AnswerLabel,
  type LabelFeedback,
  type PublicQuestion,
  type Question,
} from "../items/types.ts";
import type {
  PracticeRepository,
  PracticeView,
  StoredResponse,
  StudySessionRecord,
} from "./types.ts";

function correctLabel(question: Question): AnswerLabel {
  if (question.itemType === "STRUCTURE") {
    const option = question.options.find((candidate) => candidate.isCorrect);
    if (!option) {
      throw new Error(`Question ${question.itemVersionId} has no answer`);
    }
    return option.label;
  }

  const part = question.parts.find((candidate) => candidate.isError);
  if (!part?.label) {
    throw new Error(`Question ${question.itemVersionId} has no error`);
  }
  return part.label;
}

function publicQuestion(question: Question): PublicQuestion {
  if (question.itemType === "STRUCTURE") {
    return {
      itemId: question.itemId,
      itemVersionId: question.itemVersionId,
      itemType: question.itemType,
      contentSet: question.contentSet,
      sentenceWithBlank: question.sentenceWithBlank,
      options: question.options.map(({ label, text }) => ({ label, text })),
    };
  }

  return {
    itemId: question.itemId,
    itemVersionId: question.itemVersionId,
    itemType: question.itemType,
    contentSet: question.contentSet,
    parts: question.parts.map(({ ordinal, text, label }) => ({
      ordinal,
      text,
      label,
    })),
  };
}

function feedbackFor(
  question: Question,
  response: StoredResponse,
): AnswerFeedback {
  const answer = correctLabel(question);
  let labels: LabelFeedback[];

  if (question.itemType === "STRUCTURE") {
    labels = question.options.map((option) => ({
      label: option.label,
      isCorrectAnswer: option.isCorrect,
      text: option.text,
      explanation: option.explanation,
      correctionText: null,
    }));
  } else {
    labels = question.parts
      .filter((part) => part.label)
      .map((part) => ({
        label: part.label as AnswerLabel,
        isCorrectAnswer: part.isError,
        text: part.text.trim(),
        explanation: part.explanation ?? "",
        correctionText: part.correctionText,
      }));
  }

  return {
    selectedLabel: response.selectedLabel,
    correctLabel: answer,
    isCorrect: response.isCorrect,
    explanation: question.blueprint.explanation,
    correctReason: question.blueprint.correctReason,
    reasoningSummary: question.blueprint.reasoningSummary,
    grammarRule: question.blueprint.grammarRule,
    labels,
    blueprint: question.blueprint,
  };
}

export class PracticeService {
  private readonly repository: PracticeRepository;

  constructor(repository: PracticeRepository) {
    this.repository = repository;
  }

  async startOrResume(learnerId: string): Promise<PracticeView> {
    await this.repository.ensureReady();
    const existing = await this.repository.findActiveSession(learnerId);
    if (existing) {
      const questions = await this.questionsForSession(existing.id);
      return this.buildView(existing, questions);
    }

    const questions = await this.repository.getCurrentPublishedQuestions();
    if (questions.length === 0) {
      throw new Error("No published development questions are available");
    }
    const session = await this.repository.createSession(
      learnerId,
      questions.map((question) => question.itemVersionId),
    );
    return this.buildView(session, questions);
  }

  async submitAnswer(input: {
    learnerId: string;
    sessionId: string;
    itemVersionId: string;
    selectedLabel: AnswerLabel;
  }): Promise<PracticeView> {
    await this.repository.ensureReady();
    if (!answerLabels.includes(input.selectedLabel)) {
      throw new Error("Answer must be A, B, C, or D");
    }

    const session = await this.ownedSession(input.sessionId, input.learnerId);
    if (session.status !== "IN_PROGRESS") {
      throw new Error("This session has already been completed");
    }

    const sessionItems = await this.repository.getSessionItems(session.id);
    const questions = await this.repository.getQuestionsByVersionIds(
      sessionItems.map((item) => item.itemVersionId),
    );
    const current = sessionItems[session.currentPosition];
    if (!current || current.itemVersionId !== input.itemVersionId) {
      throw new Error("The submitted item is not the current question");
    }

    const question = questions.find(
      (candidate) => candidate.itemVersionId === input.itemVersionId,
    );
    if (!question) {
      throw new Error("The current question version is unavailable");
    }

    const responses = await this.repository.getResponses(session.id);
    const existing = responses.find(
      (response) => response.itemVersionId === input.itemVersionId,
    );
    if (!existing) {
      const answer = correctLabel(question);
      await this.repository.saveResponse({
        id: crypto.randomUUID(),
        sessionId: session.id,
        itemVersionId: question.itemVersionId,
        selectedLabel: input.selectedLabel,
        isCorrect: input.selectedLabel === answer,
        answeredAt: new Date().toISOString(),
      });
    }

    return this.buildView(session, questions);
  }

  async next(input: {
    learnerId: string;
    sessionId: string;
    itemVersionId: string;
    expectedPosition: number;
  }): Promise<PracticeView> {
    await this.repository.ensureReady();
    let session = await this.ownedSession(input.sessionId, input.learnerId);
    const items = await this.repository.getSessionItems(session.id);
    const questions = await this.repository.getQuestionsByVersionIds(
      items.map((item) => item.itemVersionId),
    );

    if (
      session.status === "COMPLETED" ||
      session.currentPosition > input.expectedPosition
    ) {
      return this.buildView(session, questions);
    }
    if (session.currentPosition !== input.expectedPosition) {
      throw new Error("The practice position is out of date; reload and try again");
    }

    const responses = await this.repository.getResponses(session.id);
    const current = items[session.currentPosition];

    if (
      !current ||
      current.itemVersionId !== input.itemVersionId ||
      !responses.some(
        (response) => response.itemVersionId === current.itemVersionId,
      )
    ) {
      throw new Error("Answer the current question before continuing");
    }

    if (session.currentPosition >= items.length - 1) {
      await this.repository.completeSession(
        session.id,
        input.expectedPosition,
      );
      session = await this.ownedSession(input.sessionId, input.learnerId);
      return this.buildView(session, questions);
    }

    const nextPosition = session.currentPosition + 1;
    await this.repository.advanceSession(
      session.id,
      input.expectedPosition,
      nextPosition,
    );
    session = await this.ownedSession(input.sessionId, input.learnerId);
    return this.buildView(session, questions);
  }

  async restart(learnerId: string): Promise<PracticeView> {
    await this.repository.ensureReady();
    const active = await this.repository.findActiveSession(learnerId);
    if (active) {
      await this.repository.completeSession(
        active.id,
        active.currentPosition,
      );
    }

    const questions = await this.repository.getCurrentPublishedQuestions();
    const session = await this.repository.createSession(
      learnerId,
      questions.map((question) => question.itemVersionId),
    );
    return this.buildView(session, questions);
  }

  private async ownedSession(sessionId: string, learnerId: string) {
    const session = await this.repository.findSession(sessionId, learnerId);
    if (!session) {
      throw new Error("Practice session not found");
    }
    return session;
  }

  private async questionsForSession(sessionId: string) {
    const items = await this.repository.getSessionItems(sessionId);
    return this.repository.getQuestionsByVersionIds(
      items.map((item) => item.itemVersionId),
    );
  }

  private async buildView(
    session: StudySessionRecord,
    questions: Question[],
  ): Promise<PracticeView> {
    const items = await this.repository.getSessionItems(session.id);
    const responses = await this.repository.getResponses(session.id);
    const currentItem = items[session.currentPosition] ?? null;
    const question =
      session.status === "IN_PROGRESS" && currentItem
        ? questions.find(
            (candidate) =>
              candidate.itemVersionId === currentItem.itemVersionId,
          ) ?? null
        : null;
    const response = currentItem
      ? responses.find(
          (candidate) =>
            candidate.itemVersionId === currentItem.itemVersionId,
        ) ?? null
      : null;

    return {
      sessionId: session.id,
      status: session.status,
      currentPosition: session.currentPosition,
      total: items.length,
      answeredCount: responses.length,
      correctCount: responses.filter((candidate) => candidate.isCorrect).length,
      contentSet: questions[0]?.contentSet ?? null,
      question: question ? publicQuestion(question) : null,
      feedback:
        question && response ? feedbackFor(question, response) : null,
    };
  }
}
