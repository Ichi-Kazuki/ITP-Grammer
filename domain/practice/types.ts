import type {
  AnswerFeedback,
  AnswerLabel,
  PublicQuestion,
  Question,
} from "../items/types.ts";

export interface StudySessionRecord {
  id: string;
  learnerId: string;
  status: "IN_PROGRESS" | "COMPLETED";
  currentPosition: number;
  startedAt: string;
  completedAt: string | null;
}

export interface SessionItemRecord {
  sessionId: string;
  position: number;
  itemVersionId: string;
}

export interface StoredResponse {
  id: string;
  sessionId: string;
  itemVersionId: string;
  selectedLabel: AnswerLabel;
  isCorrect: boolean;
  answeredAt: string;
}

export interface PracticeView {
  sessionId: string;
  status: "IN_PROGRESS" | "COMPLETED";
  currentPosition: number;
  total: number;
  answeredCount: number;
  correctCount: number;
  question: PublicQuestion | null;
  feedback: AnswerFeedback | null;
}

export interface PracticeRepository {
  ensureReady(): Promise<void>;
  getPublishedQuestions(): Promise<Question[]>;
  findActiveSession(learnerId: string): Promise<StudySessionRecord | null>;
  findSession(
    sessionId: string,
    learnerId: string,
  ): Promise<StudySessionRecord | null>;
  createSession(
    learnerId: string,
    itemVersionIds: string[],
  ): Promise<StudySessionRecord>;
  getSessionItems(sessionId: string): Promise<SessionItemRecord[]>;
  getResponses(sessionId: string): Promise<StoredResponse[]>;
  saveResponse(response: StoredResponse): Promise<void>;
  moveSession(sessionId: string, currentPosition: number): Promise<void>;
  completeSession(sessionId: string): Promise<void>;
}
