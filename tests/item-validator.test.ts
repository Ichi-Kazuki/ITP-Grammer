import assert from "node:assert/strict";
import test from "node:test";
import { seedQuestions } from "../db/seed.ts";
import { validateQuestionForPublication } from "../domain/items/validator.ts";

test("development seed contains four questions of each item type", () => {
  assert.equal(seedQuestions.length, 8);
  assert.equal(
    seedQuestions.filter((question) => question.itemType === "STRUCTURE").length,
    4,
  );
  assert.equal(
    seedQuestions.filter(
      (question) => question.itemType === "WRITTEN_EXPRESSION",
    ).length,
    4,
  );
});

test("all development seed questions pass the publication validator", () => {
  for (const question of seedQuestions) {
    assert.deepEqual(
      validateQuestionForPublication(question),
      [],
      question.itemVersionId,
    );
  }
});

test("every Structure has one answer and every Written Expression item has four underlines", () => {
  for (const question of seedQuestions) {
    assert.equal(question.contentSet, "DEVELOPMENT_SEED");
    assert.equal(question.versionNumber, 2);

    if (question.itemType === "STRUCTURE") {
      assert.equal(
        question.options.filter((option) => option.isCorrect).length,
        1,
      );
    } else {
      const labels = question.parts
        .filter((part) => part.label)
        .map((part) => part.label)
        .sort();
      assert.deepEqual(labels, ["A", "B", "C", "D"]);
    }
  }
});

test("validator rejects ambiguous Structure and Written Expression items", () => {
  const structure = structuredClone(seedQuestions[0]);
  assert.equal(structure.itemType, "STRUCTURE");
  if (structure.itemType === "STRUCTURE") {
    structure.options[0].isCorrect = true;
  }
  assert.match(
    validateQuestionForPublication(structure).join("\n"),
    /exactly one correct option/,
  );

  const written = structuredClone(seedQuestions[4]);
  assert.equal(written.itemType, "WRITTEN_EXPRESSION");
  if (written.itemType === "WRITTEN_EXPRESSION") {
    const secondUnderlined = written.parts.find((part) => part.label === "B");
    assert.ok(secondUnderlined);
    secondUnderlined.isError = true;
    secondUnderlined.correctionText = "improved";
  }
  assert.match(
    validateQuestionForPublication(written).join("\n"),
    /exactly one error/,
  );
});

test("validator rejects distractor mappings that do not match answer roles", () => {
  const structure = structuredClone(seedQuestions[0]);
  assert.equal(structure.itemType, "STRUCTURE");
  structure.blueprint.distractorMechanisms.push({
    label: "C",
    mechanism: "answer_as_distractor",
    rationale: "The correct answer cannot be a distractor.",
  });
  assert.match(
    validateQuestionForPublication(structure).join("\n"),
    /must match the three incorrect options/,
  );

  const written = structuredClone(seedQuestions[4]);
  assert.equal(written.itemType, "WRITTEN_EXPRESSION");
  if (written.itemType === "WRITTEN_EXPRESSION") {
    const nonUnderlined = written.parts.find((part) => part.label === null);
    assert.ok(nonUnderlined);
    nonUnderlined.isError = true;
  }
  assert.match(
    validateQuestionForPublication(written).join("\n"),
    /cannot be an error without an underline label/,
  );
});
