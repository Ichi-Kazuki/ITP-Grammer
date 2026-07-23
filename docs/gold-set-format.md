# Gold Set data contract

Gold Setは、`Question[]` と同じTypeScript構造で投入します。本文はこのリポジトリでは自動生成せず、品質レビュー済みデータだけを受け入れます。

## 共通項目

```ts
{
  itemId: string;
  itemVersionId: string;       // 過去versionと重複しないID
  versionNumber: number;       // 既存versionより大きい番号
  developmentOrder: number;
  contentSet: "GOLD_SET";
  itemType: "STRUCTURE" | "WRITTEN_EXPRESSION";
  blueprint: {
    primarySkill: { id: string; code: string; nameJa: string };
    secondarySkills: Array<{ id: string; code: string; nameJa: string }>;
    sentencePattern: string;
    requiredReasoning: string[];
    distractorMechanisms: Array<{
      label: "A" | "B" | "C" | "D";
      mechanism: string;
      rationale: string;
    }>;
    editorDifficulty: 1 | 2 | 3 | 4 | 5;
    empiricalDifficulty: null;
    explanation: string;
    correctReason: string;
    reasoningSummary: string;
    grammarRule: string;
    validationStatus: "APPROVED";
  };
}
```

DB登録時の`items.provenance`は`ORIGINAL`にします。既存の公開済み`itemVersionId`を更新せず、修正は必ず新しいversionとして追加します。

## Structure固有項目

```ts
{
  sentenceWithBlank: "Exactly one [[BLANK]] marker";
  options: [
    {
      label: "A" | "B" | "C" | "D";
      text: string;
      isCorrect: boolean;
      explanation: string;
    }
  ]; // A〜Dの4件、isCorrectは1件だけ
}
```

## Written Expression固有項目

```ts
{
  parts: [
    {
      ordinal: number; // 1から連続
      text: string;
      label: "A" | "B" | "C" | "D" | null;
      isError: boolean;
      explanation: string | null;
      correctionText: string | null;
    }
  ];
}
```

Written ExpressionはA〜Dのラベルを各1回だけ持ち、`isError: true`は下線付きpartの1件だけにします。誤りpartには`correctionText`、A〜Dすべてに学習者向け`explanation`が必要です。

投入前に`validateQuestionForPublication()`を通し、人手レビューの8評価項目を`item_quality_reviews`へ保存します。
