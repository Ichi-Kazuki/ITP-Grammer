export const answerLabels = ["A", "B", "C", "D"] as const;

export type AnswerLabel = (typeof answerLabels)[number];
export type ItemType = "STRUCTURE" | "WRITTEN_EXPRESSION";
export type ContentSet = "DEVELOPMENT_SEED" | "GOLD_SET";
export type ValidationStatus =
  | "DRAFT"
  | "IN_REVIEW"
  | "NEEDS_REVISION"
  | "DEVELOPMENT_VALIDATED"
  | "APPROVED";

export interface SkillRef {
  id: string;
  code: string;
  nameJa: string;
}

export interface BlueprintDistractor {
  label: AnswerLabel;
  mechanism: string;
  rationale: string;
}

export interface ItemBlueprint {
  primarySkill: SkillRef;
  secondarySkills: SkillRef[];
  sentencePattern: string;
  requiredReasoning: string[];
  distractorMechanisms: BlueprintDistractor[];
  editorDifficulty: 1 | 2 | 3 | 4 | 5;
  empiricalDifficulty: number | null;
  explanation: string;
  correctReason: string;
  reasoningSummary: string;
  grammarRule: string;
  validationStatus: ValidationStatus;
}

export interface StructureOption {
  label: AnswerLabel;
  text: string;
  isCorrect: boolean;
  explanation: string;
}

export interface WrittenExpressionPart {
  ordinal: number;
  text: string;
  label: AnswerLabel | null;
  isError: boolean;
  explanation: string | null;
  correctionText: string | null;
}

interface BaseQuestion {
  itemId: string;
  itemVersionId: string;
  versionNumber: number;
  developmentOrder: number;
  contentSet: ContentSet;
  blueprint: ItemBlueprint;
}

export interface StructureQuestion extends BaseQuestion {
  itemType: "STRUCTURE";
  sentenceWithBlank: string;
  options: StructureOption[];
}

export interface WrittenExpressionQuestion extends BaseQuestion {
  itemType: "WRITTEN_EXPRESSION";
  parts: WrittenExpressionPart[];
}

export type Question = StructureQuestion | WrittenExpressionQuestion;

export interface PublicStructureQuestion {
  itemId: string;
  itemVersionId: string;
  itemType: "STRUCTURE";
  contentSet: ContentSet;
  sentenceWithBlank: string;
  options: Array<Pick<StructureOption, "label" | "text">>;
}

export interface PublicWrittenExpressionQuestion {
  itemId: string;
  itemVersionId: string;
  itemType: "WRITTEN_EXPRESSION";
  contentSet: ContentSet;
  parts: Array<Pick<WrittenExpressionPart, "ordinal" | "text" | "label">>;
}

export type PublicQuestion =
  | PublicStructureQuestion
  | PublicWrittenExpressionQuestion;

export interface LabelFeedback {
  label: AnswerLabel;
  isCorrectAnswer: boolean;
  text: string;
  explanation: string;
  correctionText: string | null;
}

export interface AnswerFeedback {
  selectedLabel: AnswerLabel;
  correctLabel: AnswerLabel;
  isCorrect: boolean;
  explanation: string;
  correctReason: string;
  reasoningSummary: string;
  grammarRule: string;
  labels: LabelFeedback[];
  blueprint: ItemBlueprint;
}

export interface ItemQualityReview {
  formatFidelity: number | null;
  grammarTargetQuality: number | null;
  uniqueAnswerQuality: number | null;
  naturalness: number | null;
  distractorQuality: number | null;
  vocabularyAppropriateness: number | null;
  difficultyFidelity: number | null;
  overallFidelity: number | null;
}
