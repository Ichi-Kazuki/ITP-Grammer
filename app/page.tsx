"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  AnswerLabel,
  PublicQuestion,
} from "../domain/items/types";
import type { PracticeView } from "../domain/practice/types";

type RequestAction =
  | { action: "start" }
  | { action: "restart" }
  | { action: "next"; sessionId: string }
  | {
      action: "answer";
      sessionId: string;
      itemVersionId: string;
      selectedLabel: AnswerLabel;
    };

async function requestPractice(payload: RequestAction): Promise<PracticeView> {
  const response = await fetch("/api/practice/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as {
    view?: PracticeView;
    error?: string;
  };
  if (!response.ok || !data.view) {
    throw new Error(
      data.error ?? "演習データを読み込めませんでした。",
    );
  }
  return data.view;
}

function StructurePrompt({
  question,
  selected,
  locked,
  onSelect,
}: {
  question: Extract<PublicQuestion, { itemType: "STRUCTURE" }>;
  selected: AnswerLabel | null;
  locked: boolean;
  onSelect: (label: AnswerLabel) => void;
}) {
  const [before, after] = question.sentenceWithBlank.split("[[BLANK]]");

  return (
    <>
      <p className="question-instruction">
        空所に入る最も適切な語句を選んでください。
      </p>
      <p className="structure-sentence">
        {before}
        <span className="blank" aria-label="空所">
          ________
        </span>
        {after}
      </p>
      <div className="option-list" role="radiogroup" aria-label="選択肢">
        {question.options.map((option) => (
          <button
            type="button"
            role="radio"
            aria-checked={selected === option.label}
            className={`option-button ${
              selected === option.label ? "is-selected" : ""
            }`}
            disabled={locked}
            key={option.label}
            onClick={() => onSelect(option.label)}
          >
            <span className="option-label">{option.label}</span>
            <span>{option.text}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function WrittenExpressionPrompt({
  question,
  selected,
  locked,
  onSelect,
}: {
  question: Extract<PublicQuestion, { itemType: "WRITTEN_EXPRESSION" }>;
  selected: AnswerLabel | null;
  locked: boolean;
  onSelect: (label: AnswerLabel) => void;
}) {
  return (
    <>
      <p className="question-instruction">
        文法または語法に誤りがある下線部を1つ選んでください。
      </p>
      <div
        className="written-sentence"
        role="radiogroup"
        aria-label="下線部 A から D"
      >
        {question.parts.map((part) =>
          part.label ? (
            <button
              type="button"
              role="radio"
              aria-checked={selected === part.label}
              className={`underlined-part ${
                selected === part.label ? "is-selected" : ""
              }`}
              disabled={locked}
              key={part.ordinal}
              onClick={() => onSelect(part.label as AnswerLabel)}
            >
              <span className="underline-text">{part.text}</span>
              <span className="underline-label">{part.label}</span>
            </button>
          ) : (
            <span key={part.ordinal}>{part.text}</span>
          ),
        )}
      </div>
    </>
  );
}

function QuestionPrompt({
  question,
  selected,
  locked,
  onSelect,
}: {
  question: PublicQuestion;
  selected: AnswerLabel | null;
  locked: boolean;
  onSelect: (label: AnswerLabel) => void;
}) {
  return question.itemType === "STRUCTURE" ? (
    <StructurePrompt
      question={question}
      selected={selected}
      locked={locked}
      onSelect={onSelect}
    />
  ) : (
    <WrittenExpressionPrompt
      question={question}
      selected={selected}
      locked={locked}
      onSelect={onSelect}
    />
  );
}

function FeedbackPanel({ view }: { view: PracticeView }) {
  const feedback = view.feedback;
  if (!feedback) return null;

  return (
    <section className="feedback-section" aria-live="polite">
      <div
        className={`result-banner ${
          feedback.isCorrect ? "is-correct" : "is-incorrect"
        }`}
      >
        <span className="result-mark" aria-hidden="true">
          {feedback.isCorrect ? "✓" : "×"}
        </span>
        <div>
          <p className="result-eyebrow">
            {feedback.isCorrect ? "Correct" : "Review"}
          </p>
          <h2>
            {feedback.isCorrect
              ? "正解です"
              : `正解は ${feedback.correctLabel} です`}
          </h2>
        </div>
      </div>

      <div className="explanation-block">
        <p className="section-kicker">WHY IT WORKS</p>
        <p>{feedback.explanation}</p>
      </div>

      <div className="rationale-grid">
        {feedback.labels.map((label) => (
          <article
            className={`rationale-card ${
              label.isCorrectAnswer ? "is-answer" : ""
            }`}
            key={label.label}
          >
            <div className="rationale-heading">
              <span className="rationale-label">{label.label}</span>
              <span>
                {label.isCorrectAnswer ? "正解" : "誤答になる理由"}
              </span>
            </div>
            <p>{label.explanation}</p>
            {label.correctionText ? (
              <p className="correction">
                修正：<strong>{label.correctionText}</strong>
              </p>
            ) : null}
          </article>
        ))}
      </div>

      <details className="blueprint-panel">
        <summary>Item Blueprintを確認</summary>
        <div className="blueprint-content">
          <dl>
            <div>
              <dt>Primary skill</dt>
              <dd>{feedback.blueprint.primarySkill.nameJa}</dd>
            </div>
            <div>
              <dt>Difficulty</dt>
              <dd>{feedback.blueprint.editorDifficulty} / 5</dd>
            </div>
            <div>
              <dt>Sentence pattern</dt>
              <dd>{feedback.blueprint.sentencePattern}</dd>
            </div>
            <div>
              <dt>Validation</dt>
              <dd>{feedback.blueprint.validationStatus}</dd>
            </div>
          </dl>
          <div>
            <p className="blueprint-title">Required reasoning</p>
            <ol>
              {feedback.blueprint.requiredReasoning.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      </details>
    </section>
  );
}

export default function Home() {
  const [view, setView] = useState<PracticeView | null>(null);
  const [selected, setSelected] = useState<AnswerLabel | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(async (payload: RequestAction) => {
    setBusy(true);
    setError(null);
    try {
      const nextView = await requestPractice(payload);
      setView(nextView);
      setSelected(nextView.feedback?.selectedLabel ?? null);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "予期しないエラーが発生しました。",
      );
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    requestPractice({ action: "start" })
      .then((initialView) => {
        if (cancelled) return;
        setView(initialView);
        setSelected(initialView.feedback?.selectedLabel ?? null);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setError(
          caught instanceof Error
            ? caught.message
            : "予期しないエラーが発生しました。",
        );
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const progress = useMemo(() => {
    if (!view || view.total === 0) return 0;
    if (view.status === "COMPLETED") return 100;
    return Math.round(((view.currentPosition + 1) / view.total) * 100);
  }, [view]);

  async function submitAnswer() {
    if (!view?.question || !selected) return;
    await send({
      action: "answer",
      sessionId: view.sessionId,
      itemVersionId: view.question.itemVersionId,
      selectedLabel: selected,
    });
  }

  async function goNext() {
    if (!view) return;
    setSelected(null);
    await send({ action: "next", sessionId: view.sessionId });
  }

  async function restart() {
    setSelected(null);
    await send({ action: "restart" });
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            GL
          </span>
          <div>
            <p className="brand-name">Grammar Lab</p>
            <p className="brand-subtitle">
              TOEFL ITP Level 1 非公式学習ツール
            </p>
          </div>
        </div>
        <span className="seed-badge">DEVELOPMENT SEED · 8 ITEMS</span>
      </header>

      <div className="study-layout">
        <aside className="study-sidebar">
          <p className="sidebar-kicker">PRACTICE SESSION</p>
          <h1>文法を、理由まで。</h1>
          <p className="sidebar-copy">
            正解を当てるだけでなく、4つの選択肢すべてを比較して判断の根拠を確認します。
          </p>

          <div className="session-stats">
            <div>
              <span>進行</span>
              <strong>
                {view
                  ? `${Math.min(view.currentPosition + 1, view.total)} / ${
                      view.total
                    }`
                  : "—"}
              </strong>
            </div>
            <div>
              <span>正解</span>
              <strong>{view ? view.correctCount : "—"}</strong>
            </div>
          </div>

          <div className="progress-track" aria-label={`進捗 ${progress}%`}>
            <span style={{ width: `${progress}%` }} />
          </div>

          <p className="restore-note">
            回答と現在位置は保存されます。ページを閉じても続きから再開できます。
          </p>
        </aside>

        <section className="practice-column">
          {error ? (
            <div className="error-panel" role="alert">
              <h2>読み込みに失敗しました</h2>
              <p>{error}</p>
              <button type="button" onClick={() => send({ action: "start" })}>
                再試行
              </button>
            </div>
          ) : null}

          {!view && !error ? (
            <div className="loading-card" role="status">
              <span className="loading-dot" />
              <p>学習セッションを準備しています…</p>
            </div>
          ) : null}

          {view?.status === "COMPLETED" ? (
            <section className="completion-card">
              <p className="section-kicker">SESSION COMPLETE</p>
              <h2>8問の演習が完了しました</h2>
              <p className="completion-score">
                <strong>{view.correctCount}</strong>
                <span>/ {view.total} correct</span>
              </p>
              <p>
                解答は学習履歴として保存済みです。履歴一覧と間違い保存は次のフェーズで追加します。
              </p>
              <button
                type="button"
                className="primary-action"
                disabled={busy}
                onClick={restart}
              >
                もう一度8問を解く
              </button>
            </section>
          ) : null}

          {view?.status === "IN_PROGRESS" && view.question ? (
            <>
              <section className="question-card">
                <div className="question-meta">
                  <span>
                    QUESTION {view.currentPosition + 1} OF {view.total}
                  </span>
                  <span>
                    {view.question.itemType === "STRUCTURE"
                      ? "STRUCTURE"
                      : "WRITTEN EXPRESSION"}
                  </span>
                </div>

                <QuestionPrompt
                  question={view.question}
                  selected={selected}
                  locked={Boolean(view.feedback) || busy}
                  onSelect={setSelected}
                />

                {!view.feedback ? (
                  <div className="question-actions">
                    <p>{selected ? `${selected} を選択中` : "回答を選択してください"}</p>
                    <button
                      type="button"
                      className="primary-action"
                      disabled={!selected || busy}
                      onClick={submitAnswer}
                    >
                      {busy ? "採点中…" : "回答する"}
                    </button>
                  </div>
                ) : null}
              </section>

              <FeedbackPanel view={view} />

              {view.feedback ? (
                <div className="next-row">
                  <span>
                    回答済み {view.answeredCount} / {view.total}
                  </span>
                  <button
                    type="button"
                    className="primary-action"
                    disabled={busy}
                    onClick={goNext}
                  >
                    {view.currentPosition === view.total - 1
                      ? "演習を完了"
                      : "次の問題へ"}
                    <span aria-hidden="true"> →</span>
                  </button>
                </div>
              ) : null}
            </>
          ) : null}
        </section>
      </div>

      <footer>
        <p>
          本サービスは非公式の学習用プロトタイプであり、ETSとは提携していません。現在の問題は開発用仮データです。
        </p>
      </footer>
    </main>
  );
}
