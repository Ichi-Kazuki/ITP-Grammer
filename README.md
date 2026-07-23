# Grammar Lab

TOEFL ITP Level 1のStructure and Written Expressionを対象にした、非公式の学習Webアプリです。現在はPhase 3.5の開発用プロトタイプで、4問のStructureと4問のWritten ExpressionをSeedデータとして収録しています。

ETS公式問題は収録していません。現在の8問は表示・採点・解説・復元フローを検証するための開発用データです。

## 実装済み

- `items` と immutable な `item_versions` を分離したD1スキーマ
- Item Blueprint、内部品質評価、Structure、Written Expressionの個別データモデル
- RepositoryインターフェースによるdomainロジックとD1の分離
- 公開前の最低限の問題バリデータ
- Structure 4問、Written Expression 4問の開発用Seed
- 問題表示、回答、即時採点、詳細解説、次の問題
- Cookieで識別した学習セッションと回答のD1保存
- ページ再読み込み後の進捗・採点結果復元
- 正解理由、文の判断ポイント、Grammar Pointを優先表示する解説UI
- モバイル表示、ネイティブラジオ操作、API再試行、多重操作防止

Gold Setの投入形式は[`docs/gold-set-format.md`](docs/gold-set-format.md)を参照してください。

## 実行

Node.js 22.13以降を使用します。

```bash
npm install
npm run dev
```

ブラウザで `http://localhost:3000/` を開きます。

## 確認

```bash
npm test
npm run lint
npm run build
```

DBスキーマを変更した場合は、次のコマンドでDrizzleマイグレーションを生成します。

```bash
npm run db:generate
```
