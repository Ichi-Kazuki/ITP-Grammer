"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import type {
  AnswerLabel,
  PublicQuestion,
} from "../domain/items/types";
import type { PracticeView } from "../domain/practice/types";

type RequestAction =
  | { action: "start" }
  | { action: "restart" }
  | {
      action: "next";
      sessionId: string;
      itemVersionId: string;
      expectedPosition: number;
    }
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
  const groupName = `answer-${question.itemVersionId}`;

  return (
    <fieldset className="answer-fieldset" disabled={locked}>
      <legend>空所に入る最も適切な語句を選んでください。</legend>
      <p className="structure-sentence">
        {before}
        <span className="blank" aria-label="空所">
          ________
        </span>
        {after}
      </p>
      <div className="option-list">
        {question.options.map((option) => (
          <label
            className={`option-choice ${
              selected === option.label ? "is-selected" : ""
            }`}
            key={option.label}
          >
            <input
              className="choice-input"
              type="radio"
              name={groupName}
              value={option.label}
              checked={selected === option.label}
              aria-label={`${option.label}. ${option.text}`}
              onChange={() => onSelect(option.label)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  onSelect(option.label);
                }
              }}
            />
            <span className="option-label" aria-hidden="true">
              {option.label}
            </span>
            <span className="option-text">{option.text}</span>
            <span className="selection-state" aria-hidden="true">
              選択中
            </span>
          </label>
        ))}
      </div>
    </fieldset>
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
  const groupName = `answer-${question.itemVersionId}`;

  return (
    <fieldset className="answer-fieldset" disabled={locked}>
      <legend>
        文法または語法に誤りがある下線部を1つ選んでください。
      </legend>
      <p className="written-help">
        下線部を選択できます。文字の下にA〜Dのラベルがあります。
      </p>
      <div className="written-sentence">
        {question.parts.map((part) =>
          part.label ? (
            <label
              className={`underlined-choice ${
                selected === part.label ? "is-selected" : ""
              }`}
              key={part.ordinal}
            >
              <input
                className="choice-input"
                type="radio"
                name={groupName}
                value={part.label}
                checked={selected === part.label}
                aria-label={`${part.label}. ${part.text.trim()}`}
                onChange={() => onSelect(part.label as AnswerLabel)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    onSelect(part.label as AnswerLabel);
                  }
                }}
              />
              <span className="underline-text">{part.text}</span>
              <span className="underline-label" aria-hidden="true">
                {part.label}
              </span>
            </label>
          ) : (
            <span key={part.ordinal}>{part.text}</span>
          ),
        )}
      </div>
    </fieldset>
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

function FeedbackPanel({
  view,
  focusRef,
}: {
  view: PracticeView;
  focusRef: RefObject<HTMLElement | null>;
}) {
  const feedback = view.feedback;
  if (!feedback) return null;

  const correct = feedback.labels.find((label) => label.isCorrectAnswer);

  return (
    <section
      className="feedback-section"
      aria-live="polite"
      aria-labelledby="feedback-heading"
      ref={focusRef}
      tabIndex={-1}
    >
      <header
        className={`result-banner ${
          feedback.isCorrect ? "is-correct" : "is-incorrect"
        }`}
      >
        <span className="result-mark" aria-hidden="true">
          {feedback.isCorrect ? "✓" : "!"}
        </span>
        <div className="result-copy">
          <p className="result-eyebrow">
            {feedback.isCorrect ? "Correct" : "Incorrect"}
          </p>
          <h2 id="feedback-heading">
            {feedback.isCorrect ? "正解です" : "ここを見直しましょう"}
          </h2>
          <p className="correct-answer">
            <span>正解</span>
            <strong>{feedback.correctLabel}</strong>
            {correct ? <b>{correct.text}</b> : null}
          </p>
        </div>
      </header>

      <div className="learning-priority">
        <article className="learning-block">
          <p className="section-kicker">WHY — 正解になる中心理由</p>
          <p>{feedback.correctReason}</p>
        </article>
        <article className="learning-block analysis-block">
          <p className="section-kicker">WHERE TO LOOK — 文の判断ポイント</p>
          <p>{feedback.reasoningSummary}</p>
        </article>
      </div>

      <section className="choice-review" aria-labelledby="choice-review-title">
        <div className="section-heading">
          <p className="section-kicker">CHOICE REVIEW</p>
          <h3 id="choice-review-title">A〜Dをすべて確認</h3>
        </div>
        <div className="rationale-grid">
          {feedback.labels.map((label) => {
            const isSelected = label.label === feedback.selectedLabel;
            return (
              <article
                className={`rationale-card ${
                  label.isCorrectAnswer ? "is-answer" : ""
                } ${isSelected ? "is-your-answer" : ""}`}
                key={label.label}
              >
                <div className="rationale-heading">
                  <span className="rationale-label">{label.label}</span>
                  <div>
                    <strong>{label.text}</strong>
                    <div className="answer-tags">
                      {label.isCorrectAnswer ? (
                        <span className="answer-tag is-key">正解</span>
                      ) : (
                        <span className="answer-tag">誤りではない／不正解</span>
                      )}
                      {isSelected ? (
                        <span className="answer-tag is-selected-tag">
                          あなたの回答
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
                <p>{label.explanation}</p>
                {label.correctionText ? (
                  <p className="correction">
                    修正：<strong>{label.correctionText}</strong>
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      </section>

      <section className="grammar-point" aria-labelledby="grammar-point-title">
        <p className="section-kicker">GRAMMAR POINT</p>
        <h3 id="grammar-point-title">
          {feedback.blueprint.primarySkill.nameJa}
        </h3>
        <p>{feedback.grammarRule}</p>
      </section>

      <details className="blueprint-panel">
        <summary>Item Blueprintの詳細（教材編集情報）</summary>
        <div className="blueprint-content">
          <dl>
            <div>
              <dt>Primary skill</dt>
              <dd>{feedback.blueprint.primarySkill.nameJa}</dd>
            </div>
            <div>
              <dt>Secondary skills</dt>
              <dd>
                {feedback.blueprint.secondarySkills.length > 0
                  ? feedback.blueprint.secondarySkills
                      .map((skill) => skill.nameJa)
                      .join("、")
                  : "なし"}
              </dd>
            </div>
            <div>
              <dt>Sentence pattern</dt>
              <dd>{feedback.blueprint.sentencePattern}</dd>
            </div>
            <div>
              <dt>Editor difficulty</dt>
              <dd>{feedback.blueprint.editorDifficulty} / 5</dd>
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
  const [failedAction, setFailedAction] = useState<RequestAction | null>(null);
  const requestInFlightRef = useRef(false);
  const feedbackRef = useRef<HTMLElement>(null);
  const questionHeadingRef = useRef<HTMLHeadingElement>(null);
  const previousPositionRef = useRef<number | null>(null);
  const previousFeedbackRef = useRef(false);

  const send = useCallback(async (payload: RequestAction) => {
    if (requestInFlightRef.current) return null;

    requestInFlightRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const nextView = await requestPractice(payload);
      setView(nextView);
      setSelected(nextView.feedback?.selectedLabel ?? null);
      setFailedAction(null);
      return nextView;
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "予期しないエラーが発生しました。",
      );
      setFailedAction(payload);
      return null;
    } finally {
      requestInFlightRef.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const initialAction: RequestAction = { action: "start" };

    requestPractice(initialAction)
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
        setFailedAction(initialAction);
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!view) return;

    const hasFeedback = Boolean(view.feedback);
    if (hasFeedback && !previousFeedbackRef.current) {
      feedbackRef.current?.focus();
      feedbackRef.current?.scrollIntoView({ block: "start" });
    } else if (
      !hasFeedback &&
      previousPositionRef.current !== null &&
      previousPositionRef.current !== view.currentPosition
    ) {
      questionHeadingRef.current?.focus();
    }

    previousPositionRef.current = view.currentPosition;
    previousFeedbackRef.current = hasFeedback;
  }, [view]);

  const progress = useMemo(() => {
    if (!view || view.total === 0) return 0;
    if (view.status === "COMPLETED") return 100;
    return Math.round(((view.currentPosition + 1) / view.total) * 100);
  }, [view]);

  async function submitAnswer() {
    if (
      !view?.question ||
      !selected ||
      view.feedback ||
      busy ||
      requestInFlightRef.current
    ) {
      return;
    }
    await send({
      action: "answer",
      sessionId: view.sessionId,
      itemVersionId: view.question.itemVersionId,
      selectedLabel: selected,
    });
  }

  async function goNext() {
    if (
      !view?.question ||
      !view.feedback ||
      busy ||
      requestInFlightRef.current
    ) {
      return;
    }
    await send({
      action: "next",
      sessionId: view.sessionId,
      itemVersionId: view.question.itemVersionId,
      expectedPosition: view.currentPosition,
    });
  }

  async function restart() {
    if (busy || requestInFlightRef.current) return;
    await send({ action: "restart" });
  }

  async function retryFailedAction() {
    if (!failedAction || busy || requestInFlightRef.current) return;
    await send(failedAction);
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
        <span className="seed-badge">
          {view?.contentSet === "GOLD_SET"
            ? "GOLD SET"
            : "DEVELOPMENT SEED · 8 ITEMS"}
        </span>
      </header>

      <div className="study-layout">
        <aside className="study-sidebar" aria-label="演習の進捗">
          <p className="sidebar-kicker">PRACTICE SESSION</p>
          <h1>文法を、理由まで。</h1>
          <p className="sidebar-copy">
            正解を当てるだけでなく、文のどこを見るべきだったかを確認してから次へ進みます。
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

          <div
            className="progress-track"
            role="progressbar"
            aria-label="演習の進捗"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <span style={{ width: `${progress}%` }} />
          </div>

          <p className="restore-note">
            回答と現在位置は保存されます。ページを閉じても続きから再開できます。
          </p>
        </aside>

        <section className="practice-column" aria-busy={busy}>
          {error && view ? (
            <div className="error-banner" role="alert">
              <div>
                <strong>通信を完了できませんでした</strong>
                <p>{error}</p>
              </div>
              <button
                type="button"
                disabled={busy || !failedAction}
                onClick={retryFailedAction}
              >
                再試行
              </button>
            </div>
          ) : null}

          {!view && error ? (
            <div className="error-panel" role="alert">
              <h2>読み込みに失敗しました</h2>
              <p>{error}</p>
              <button
                type="button"
                disabled={busy || !failedAction}
                onClick={retryFailedAction}
              >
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
                8問目で安全に終了しました。回答は学習履歴として保存されています。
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
                <h2
                  className="visually-hidden"
                  ref={questionHeadingRef}
                  tabIndex={-1}
                >
                  問題 {view.currentPosition + 1}
                </h2>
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
                    <p aria-live="polite">
                      {selected
                        ? `${selected} を選択中`
                        : "A〜Dから回答を選択してください"}
                    </p>
                    <button
                      type="button"
                      className="primary-action"
                      disabled={!selected || busy}
                      onClick={submitAnswer}
                    >
                      {busy ? "採点中…" : "回答を確定する"}
                    </button>
                  </div>
                ) : null}
              </section>

              <FeedbackPanel view={view} focusRef={feedbackRef} />

              {view.feedback ? (
                <div className="next-row">
                  <span>
                    回答済み {view.answeredCount} / {view.total}
                  </span>
                  <button
                    type="button"
                    className="primary-action next-action"
                    disabled={busy}
                    onClick={goNext}
                  >
                    {busy
                      ? "読み込み中…"
                      : view.currentPosition === view.total - 1
                        ? "演習を完了する"
                        : "次の問題へ"}
                    {!busy ? <span aria-hidden="true"> →</span> : null}
                  </button>
                </div>
              ) : null}
            </>
          ) : null}
        </section>
      </div>

      <footer>
        <p>
          本サービスは非公式の学習用プロトタイプであり、ETSとは提携していません。現在の問題は開発用Seedです。
        </p>
      </footer>
    </main>
  );
}
