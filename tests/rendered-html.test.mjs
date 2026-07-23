import assert from "node:assert/strict";
import test from "node:test";

const baseUrl = process.env.TEST_BASE_URL ?? "http://localhost:3000/";

test("development server renders the Grammar Lab application shell", async () => {
  const response = await fetch(baseUrl, {
    headers: { accept: "text/html" },
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<html[^>]*lang=["']ja["']/i);
  assert.match(html, /<title>Grammar Lab \| TOEFL ITP 非公式文法演習<\/title>/i);
  assert.match(html, /Grammar Lab/);
  assert.match(html, /学習セッションを準備しています/);
  assert.match(html, /DEVELOPMENT SEED/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton/i);
});
