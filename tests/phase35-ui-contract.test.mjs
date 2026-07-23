import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(
  new URL("../app/page.tsx", import.meta.url),
  "utf8",
);
const css = await readFile(
  new URL("../app/globals.css", import.meta.url),
  "utf8",
);

test("answer controls use native radio groups with fieldset and legend", () => {
  assert.match(page, /<fieldset\b/);
  assert.match(page, /<legend>/);
  assert.match(page, /type="radio"/);
  assert.match(page, /aria-label=\{`\$\{option\.label\}/);
  assert.match(page, /aria-label=\{`\$\{part\.label\}/);
  assert.match(page, /event\.key === "Enter"/);
});

test("feedback keeps learner guidance ahead of Blueprint details", () => {
  const correctReason = page.indexOf("正解になる中心理由");
  const reasoningSummary = page.indexOf("文の判断ポイント");
  const choiceReview = page.indexOf("A〜Dをすべて確認");
  const grammarPoint = page.indexOf("GRAMMAR POINT");
  const blueprint = page.indexOf("Item Blueprintの詳細");

  assert.ok(correctReason > 0);
  assert.ok(correctReason < reasoningSummary);
  assert.ok(reasoningSummary < choiceReview);
  assert.ok(choiceReview < grammarPoint);
  assert.ok(grammarPoint < blueprint);
});

test("mobile CSS includes overflow, touch target, focus, and next-action safeguards", () => {
  assert.match(css, /@media \(max-width: 560px\)/);
  assert.match(css, /overflow-x: clip/);
  assert.match(css, /overflow-wrap: anywhere/);
  assert.match(css, /\.answer-fieldset[\s\S]*min-inline-size: 0/);
  assert.match(css, /min-height: 48px/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /\.next-row[\s\S]*position: sticky/);
});
