import {
  answerLabels,
  type AnswerLabel,
  type Question,
} from "./types.ts";

const BLANK_MARKER = "[[BLANK]]";

function countOccurrences(value: string, target: string) {
  return value.split(target).length - 1;
}

function hasExactlyTheFourLabels(labels: AnswerLabel[]) {
  return (
    labels.length === answerLabels.length &&
    answerLabels.every((label) => labels.includes(label)) &&
    new Set(labels).size === answerLabels.length
  );
}

function validateBlueprint(question: Question, errors: string[]) {
  const { blueprint } = question;

  if (!blueprint.primarySkill.id || !blueprint.primarySkill.code) {
    errors.push("primary_skill is required");
  }
  if (!blueprint.sentencePattern.trim()) {
    errors.push("sentence_pattern is required");
  }
  if (
    blueprint.requiredReasoning.length === 0 ||
    blueprint.requiredReasoning.some((step) => !step.trim())
  ) {
    errors.push("required_reasoning must contain at least one complete step");
  }
  if (
    blueprint.editorDifficulty < 1 ||
    blueprint.editorDifficulty > 5
  ) {
    errors.push("editor difficulty must be between 1 and 5");
  }
  if (!blueprint.explanation.trim()) {
    errors.push("explanation is required");
  }
  if (!blueprint.correctReason.trim()) {
    errors.push("correct_reason is required");
  }
  if (!blueprint.reasoningSummary.trim()) {
    errors.push("reasoning_summary is required");
  }
  if (!blueprint.grammarRule.trim()) {
    errors.push("grammar_rule is required");
  }

  const distractorLabels = blueprint.distractorMechanisms.map(
    (distractor) => distractor.label,
  );
  if (new Set(distractorLabels).size !== distractorLabels.length) {
    errors.push("distractor mechanisms must use unique labels");
  }
  for (const distractor of blueprint.distractorMechanisms) {
    if (!distractor.mechanism.trim() || !distractor.rationale.trim()) {
      errors.push(
        `distractor mechanism ${distractor.label} must include a mechanism and rationale`,
      );
    }
  }
}

export function validateQuestionForPublication(question: Question): string[] {
  const errors: string[] = [];
  validateBlueprint(question, errors);

  if (question.itemType === "STRUCTURE") {
    if (
      countOccurrences(question.sentenceWithBlank, BLANK_MARKER) !== 1
    ) {
      errors.push("Structure must contain exactly one blank marker");
    }

    const labels = question.options.map((option) => option.label);
    if (!hasExactlyTheFourLabels(labels)) {
      errors.push("Structure must contain unique A-D options");
    }

    const correctOptions = question.options.filter(
      (option) => option.isCorrect,
    );
    if (correctOptions.length !== 1) {
      errors.push("Structure must contain exactly one correct option");
    }

    for (const option of question.options) {
      if (!option.text.trim() || !option.explanation.trim()) {
        errors.push(`Structure option ${option.label} is incomplete`);
      }
    }

    const incorrectLabels = question.options
      .filter((option) => !option.isCorrect)
      .map((option) => option.label);
    const distractorLabels = question.blueprint.distractorMechanisms.map(
      (distractor) => distractor.label,
    );
    if (
      distractorLabels.length !== incorrectLabels.length ||
      distractorLabels.some((label) => !incorrectLabels.includes(label))
    ) {
      errors.push(
        "Structure distractor mechanisms must match the three incorrect options",
      );
    }
    for (const label of incorrectLabels) {
      if (!distractorLabels.includes(label)) {
        errors.push(`Structure distractor ${label} needs a mechanism`);
      }
    }
  } else {
    const orderedParts = [...question.parts].sort(
      (left, right) => left.ordinal - right.ordinal,
    );
    orderedParts.forEach((part, index) => {
      if (part.ordinal !== index + 1) {
        errors.push("Written Expression part ordinals must be contiguous");
      }
      if (!part.text) {
        errors.push(`Written Expression part ${part.ordinal} is empty`);
      }
      if (!part.label && part.isError) {
        errors.push(
          `Written Expression part ${part.ordinal} cannot be an error without an underline label`,
        );
      }
    });

    const underlinedParts = question.parts.filter((part) => part.label);
    const labels = underlinedParts.map((part) => part.label as AnswerLabel);
    if (!hasExactlyTheFourLabels(labels)) {
      errors.push("Written Expression must contain four unique A-D underlines");
    }

    const errorParts = underlinedParts.filter((part) => part.isError);
    if (errorParts.length !== 1) {
      errors.push("Written Expression must contain exactly one error");
    }

    for (const part of underlinedParts) {
      if (!part.explanation?.trim()) {
        errors.push(
          `Written Expression underline ${part.label} needs an explanation`,
        );
      }
      if (part.isError && !part.correctionText?.trim()) {
        errors.push(
          `Written Expression error ${part.label} needs a correction`,
        );
      }
      if (!part.isError && part.correctionText?.trim()) {
        errors.push(
          `Written Expression non-error ${part.label} cannot have a correction`,
        );
      }
    }

    const nonErrorLabels = underlinedParts
      .filter((part) => !part.isError)
      .map((part) => part.label as AnswerLabel);
    const distractorLabels = question.blueprint.distractorMechanisms.map(
      (distractor) => distractor.label,
    );
    if (
      distractorLabels.length !== nonErrorLabels.length ||
      distractorLabels.some((label) => !nonErrorLabels.includes(label))
    ) {
      errors.push(
        "Written Expression distractor mechanisms must match the three non-error underlines",
      );
    }
    for (const label of nonErrorLabels) {
      if (!distractorLabels.includes(label)) {
        errors.push(
          `Written Expression distractor ${label} needs a mechanism`,
        );
      }
    }
  }

  return errors;
}

export function assertQuestionPublishable(question: Question) {
  const errors = validateQuestionForPublication(question);
  if (errors.length > 0) {
    throw new Error(
      `Question ${question.itemVersionId} is not publishable:\n${errors.join(
        "\n",
      )}`,
    );
  }
}
