import type {
  AnswerLabel,
  ItemBlueprint,
  Question,
  SkillRef,
} from "../domain/items/types.ts";

const skills = {
  agreement: {
    id: "skill-agreement",
    code: "SUBJECT_VERB_AGREEMENT",
    nameJa: "主語と動詞の一致",
  },
  passive: {
    id: "skill-passive",
    code: "PASSIVE_VOICE",
    nameJa: "受動態",
  },
  inversion: {
    id: "skill-inversion",
    code: "INVERSION",
    nameJa: "倒置",
  },
  parallelism: {
    id: "skill-parallelism",
    code: "PARALLELISM",
    nameJa: "並列構造",
  },
  embeddedQuestion: {
    id: "skill-embedded-question",
    code: "EMBEDDED_QUESTION",
    nameJa: "間接疑問",
  },
  verbPattern: {
    id: "skill-verb-pattern",
    code: "VERB_PATTERN",
    nameJa: "動詞の語法",
  },
  wordForm: {
    id: "skill-word-form",
    code: "WORD_FORM",
    nameJa: "品詞・語形",
  },
  tense: {
    id: "skill-tense",
    code: "TENSE",
    nameJa: "時制",
  },
} satisfies Record<string, SkillRef>;

export const seedSkills = Object.values(skills);

function blueprint({
  primarySkill,
  secondarySkills = [],
  sentencePattern,
  requiredReasoning,
  correctReason,
  reasoningSummary,
  grammarRule,
  editorDifficulty,
  distractors,
}: {
  primarySkill: SkillRef;
  secondarySkills?: SkillRef[];
  sentencePattern: string;
  requiredReasoning: string[];
  correctReason: string;
  reasoningSummary: string;
  grammarRule: string;
  editorDifficulty: 1 | 2 | 3 | 4 | 5;
  distractors: Array<[AnswerLabel, string, string]>;
}): ItemBlueprint {
  return {
    primarySkill,
    secondarySkills,
    sentencePattern,
    requiredReasoning,
    distractorMechanisms: distractors.map(
      ([label, mechanism, rationale]) => ({
        label,
        mechanism,
        rationale,
      }),
    ),
    editorDifficulty,
    empiricalDifficulty: null,
    explanation: correctReason,
    correctReason,
    reasoningSummary,
    grammarRule,
    validationStatus: "DEVELOPMENT_VALIDATED",
  };
}

export const seedQuestions: Question[] = [
  {
    itemId: "item-structure-001",
    itemVersionId: "version-structure-001-v2",
    versionNumber: 2,
    developmentOrder: 1,
    contentSet: "DEVELOPMENT_SEED",
    itemType: "STRUCTURE",
    sentenceWithBlank:
      "The collection of early maps [[BLANK]] in the west gallery of the museum.",
    options: [
      {
        label: "A",
        text: "were displayed",
        isCorrect: false,
        explanation:
          "主語の中心語 collection は単数なので、複数形の were は一致しません。",
      },
      {
        label: "B",
        text: "are displaying",
        isCorrect: false,
        explanation:
          "maps が展示する側になる能動進行形では、文意に合いません。",
      },
      {
        label: "C",
        text: "is displayed",
        isCorrect: true,
        explanation:
          "単数主語 collection と一致し、展示されるという受動態を作ります。",
      },
      {
        label: "D",
        text: "display",
        isCorrect: false,
        explanation:
          "単数主語に原形 display は使えず、意味上も受動態が必要です。",
      },
    ],
    blueprint: blueprint({
      primarySkill: skills.agreement,
      secondarySkills: [skills.passive],
      sentencePattern: "S + be + past participle + prepositional phrase",
      requiredReasoning: [
        "主語の中心語が collection であると特定する",
        "主語と動詞の数を一致させる",
        "主語と display の意味関係から受動態を選ぶ",
      ],
      editorDifficulty: 2,
      correctReason:
        "前置詞句 of early maps の中の複数名詞 maps に引かれず、主語の中心語 collection に動詞を一致させます。",
      reasoningSummary:
        "まず主語を collection of early maps のまとまりで捉え、動詞と一致する中心語が単数の collection だと見抜きます。次に、maps は「展示される」ため受動態を選びます。",
      grammarRule:
        "主語と動詞の一致は前置詞句内の名詞ではなく主語の中心語で決めます。受動態は be + 過去分詞で作ります。",
      distractors: [
        ["A", "attractor_noun_agreement", "maps を主語と誤認させる"],
        ["B", "voice_confusion", "能動態と受動態を混同させる"],
        ["D", "bare_verb_after_singular_subject", "原形を選ばせる"],
      ],
    }),
  },
  {
    itemId: "item-structure-002",
    itemVersionId: "version-structure-002-v2",
    versionNumber: 2,
    developmentOrder: 2,
    contentSet: "DEVELOPMENT_SEED",
    itemType: "STRUCTURE",
    sentenceWithBlank:
      "Only after the survey had ended [[BLANK]] a significant error in the data.",
    options: [
      {
        label: "A",
        text: "the researchers noticed",
        isCorrect: false,
        explanation:
          "Only を含む副詞句が文頭に置かれているため、主節には倒置が必要です。",
      },
      {
        label: "B",
        text: "did the researchers notice",
        isCorrect: true,
        explanation:
          "助動詞 did を主語の前に置き、動詞を原形 notice にした正しい倒置です。",
      },
      {
        label: "C",
        text: "the researchers did noticed",
        isCorrect: false,
        explanation:
          "did の後では動詞 noticed ではなく原形 notice を使います。",
      },
      {
        label: "D",
        text: "noticed the researchers",
        isCorrect: false,
        explanation:
          "一般動詞だけを前置する形では、英語の疑問文型倒置になりません。",
      },
    ],
    blueprint: blueprint({
      primarySkill: skills.inversion,
      secondarySkills: [skills.tense],
      sentencePattern: "Only + adverbial + auxiliary + S + V",
      requiredReasoning: [
        "文頭の Only を含む副詞句を認識する",
        "主節に疑問文型の倒置を適用する",
        "did の後を動詞原形にする",
      ],
      editorDifficulty: 3,
      correctReason:
        "Only after ... が文頭に来ると、主節は did + 主語 + 動詞原形の倒置になります。",
      reasoningSummary:
        "文頭の Only after the survey had ended を合図として見つけ、空所から始まる主節に助動詞倒置が必要だと判断します。",
      grammarRule:
        "Onlyを含む制限的な副詞表現が文頭に置かれると、主節は助動詞 + 主語 + 動詞原形の語順になります。",
      distractors: [
        ["A", "missing_inversion", "通常語順のままにする"],
        ["C", "double_past_marking", "did と過去形を重ねる"],
        ["D", "lexical_verb_fronting", "一般動詞だけを前置する"],
      ],
    }),
  },
  {
    itemId: "item-structure-003",
    itemVersionId: "version-structure-003-v2",
    versionNumber: 2,
    developmentOrder: 3,
    contentSet: "DEVELOPMENT_SEED",
    itemType: "STRUCTURE",
    sentenceWithBlank:
      "The new policy is intended not only to reduce waste [[BLANK]] employee awareness.",
    options: [
      {
        label: "A",
        text: "but also to increase",
        isCorrect: true,
        explanation:
          "not only to reduce と but also to increase が同じ不定詞構造で並列になります。",
      },
      {
        label: "B",
        text: "and increasing",
        isCorrect: false,
        explanation:
          "to reduce と increasing では形がそろわず、相関表現も完成しません。",
      },
      {
        label: "C",
        text: "but it also increases",
        isCorrect: false,
        explanation:
          "不定詞と独立節が並び、not only ... but also の並列構造が崩れます。",
      },
      {
        label: "D",
        text: "as well as increased",
        isCorrect: false,
        explanation:
          "過去形 increased は is intended に続く目的の並列要素になりません。",
      },
    ],
    blueprint: blueprint({
      primarySkill: skills.parallelism,
      sentencePattern: "not only + infinitive + but also + infinitive",
      requiredReasoning: [
        "not only と対になる but also を選ぶ",
        "to reduce と同じ不定詞構造を後半にも置く",
      ],
      editorDifficulty: 2,
      correctReason:
        "相関接続詞 not only ... but also の両側には、同じ文法形式を置く必要があります。",
      reasoningSummary:
        "空所の前に not only to reduce があるため、対になる but also と、同じ形の to increase を探します。",
      grammarRule:
        "not only A but also Bでは、AとBを同じ文法形式にそろえます。",
      distractors: [
        ["B", "mixed_nonfinite_forms", "不定詞と動名詞を混在させる"],
        ["C", "clause_phrase_mismatch", "句と節を並列させる"],
        ["D", "tense_form_intrusion", "過去形を並列要素に入れる"],
      ],
    }),
  },
  {
    itemId: "item-structure-004",
    itemVersionId: "version-structure-004-v2",
    versionNumber: 2,
    developmentOrder: 4,
    contentSet: "DEVELOPMENT_SEED",
    itemType: "STRUCTURE",
    sentenceWithBlank:
      "Scientists are still uncertain [[BLANK]] the sudden decline in the population.",
    options: [
      {
        label: "A",
        text: "what caused",
        isCorrect: true,
        explanation:
          "間接疑問節では what が主語となり、what caused の語順を使います。",
      },
      {
        label: "B",
        text: "what did cause",
        isCorrect: false,
        explanation:
          "通常の間接疑問では疑問文型の did を挿入しません。",
      },
      {
        label: "C",
        text: "caused what",
        isCorrect: false,
        explanation:
          "疑問詞 what は間接疑問節の先頭に置く必要があります。",
      },
      {
        label: "D",
        text: "what causing",
        isCorrect: false,
        explanation:
          "節を完成させる定形動詞がなく、uncertain の補語になりません。",
      },
    ],
    blueprint: blueprint({
      primarySkill: skills.embeddedQuestion,
      sentencePattern: "adjective + wh-clause",
      requiredReasoning: [
        "uncertain の後に名詞節が必要だと判断する",
        "間接疑問では平叙文語順を使う",
        "what が節内の主語であると判断する",
      ],
      editorDifficulty: 2,
      correctReason:
        "uncertain の内容を示す間接疑問節です。what 自体が caused の主語なので、助動詞 did は不要です。",
      reasoningSummary:
        "uncertain の後ろに「何が原因だったか」を表す節が必要です。what が caused の主語になっているかを確認します。",
      grammarRule:
        "間接疑問は原則として平叙文語順を使います。疑問詞が主語の場合、do / does / didは加えません。",
      distractors: [
        ["B", "direct_question_order", "直接疑問の助動詞を持ち込む"],
        ["C", "wh_word_misplacement", "疑問詞を後置する"],
        ["D", "missing_finite_verb", "定形動詞を欠落させる"],
      ],
    }),
  },
  {
    itemId: "item-written-001",
    itemVersionId: "version-written-001-v2",
    versionNumber: 2,
    developmentOrder: 5,
    contentSet: "DEVELOPMENT_SEED",
    itemType: "WRITTEN_EXPRESSION",
    parts: [
      { ordinal: 1, text: "The quality of the samples ", label: null, isError: false, explanation: null, correctionText: null },
      { ordinal: 2, text: "have", label: "A", isError: true, explanation: "主語の中心語 quality は単数なので has が必要です。", correctionText: "has" },
      { ordinal: 3, text: " improved", label: "B", isError: false, explanation: "has improved で現在完了を正しく作ります。", correctionText: null },
      { ordinal: 4, text: " considerably", label: "C", isError: false, explanation: "副詞 considerably は動詞 improved を自然に修飾します。", correctionText: null },
      { ordinal: 5, text: " since the laboratory ", label: null, isError: false, explanation: null, correctionText: null },
      { ordinal: 6, text: "installed", label: "D", isError: false, explanation: "since 節内の過去の出来事を表す過去形として正しい形です。", correctionText: null },
      { ordinal: 7, text: " new equipment.", label: null, isError: false, explanation: null, correctionText: null },
    ],
    blueprint: blueprint({
      primarySkill: skills.agreement,
      secondarySkills: [skills.tense],
      sentencePattern: "S + present perfect + since + past clause",
      requiredReasoning: [
        "主語の中心語 quality を特定する",
        "現在完了の助動詞を単数主語に一致させる",
      ],
      editorDifficulty: 2,
      correctReason:
        "of the samples は前置詞句です。主語の中心語 quality は単数なので、have を has に直します。",
      reasoningSummary:
        "文頭の主語全体から中心語 quality を取り出します。直後の複数名詞 samples ではなく、quality に現在完了の助動詞を一致させます。",
      grammarRule:
        "A of Bの主語では通常Aが中心語です。単数主語の現在完了は has + 過去分詞を使います。",
      distractors: [
        ["B", "valid_participle_suspicion", "過去分詞を誤りに見せる"],
        ["C", "valid_adverb_suspicion", "長い副詞を誤りに見せる"],
        ["D", "tense_sequence_suspicion", "since 節の過去形を疑わせる"],
      ],
    }),
  },
  {
    itemId: "item-written-002",
    itemVersionId: "version-written-002-v2",
    versionNumber: 2,
    developmentOrder: 6,
    contentSet: "DEVELOPMENT_SEED",
    itemType: "WRITTEN_EXPRESSION",
    parts: [
      { ordinal: 1, text: "Each", label: "A", isError: false, explanation: "Each of + 複数名詞は単数として扱う正しい主語表現です。", correctionText: null },
      { ordinal: 2, text: " of the proposals ", label: null, isError: false, explanation: null, correctionText: null },
      { ordinal: 3, text: "were evaluated", label: "B", isError: true, explanation: "単数主語 Each に合わせて was evaluated が必要です。", correctionText: "was evaluated" },
      { ordinal: 4, text: " carefully", label: "C", isError: false, explanation: "副詞 carefully は evaluated を正しく修飾しています。", correctionText: null },
      { ordinal: 5, text: " before the committee made ", label: null, isError: false, explanation: null, correctionText: null },
      { ordinal: 6, text: "its final decision", label: "D", isError: false, explanation: "単数名詞 committee を一つの組織として受ける its は自然です。", correctionText: null },
      { ordinal: 7, text: ".", label: null, isError: false, explanation: null, correctionText: null },
    ],
    blueprint: blueprint({
      primarySkill: skills.agreement,
      secondarySkills: [skills.passive],
      sentencePattern: "Each of + plural noun + singular verb",
      requiredReasoning: [
        "Each of の後の複数名詞に惑わされず主語を特定する",
        "受動態の be 動詞を単数形にする",
      ],
      editorDifficulty: 2,
      correctReason:
        "Each は文法上単数です。そのため were evaluated ではなく was evaluated を使います。",
      reasoningSummary:
        "Each of the proposals のうち動詞の数を決める語は Each です。proposals の複数形に引かれないようにします。",
      grammarRule:
        "Each of + 複数名詞は単数扱いです。受動態のbe動詞も単数形に一致させます。",
      distractors: [
        ["A", "quantifier_suspicion", "Each of の形自体を疑わせる"],
        ["C", "adverb_position_suspicion", "副詞位置を疑わせる"],
        ["D", "collective_noun_pronoun_suspicion", "集合名詞を受ける代名詞を疑わせる"],
      ],
    }),
  },
  {
    itemId: "item-written-003",
    itemVersionId: "version-written-003-v2",
    versionNumber: 2,
    developmentOrder: 7,
    contentSet: "DEVELOPMENT_SEED",
    itemType: "WRITTEN_EXPRESSION",
    parts: [
      { ordinal: 1, text: "The researchers ", label: null, isError: false, explanation: null, correctionText: null },
      { ordinal: 2, text: "discussed about", label: "A", isError: true, explanation: "discuss は他動詞なので about を付けず、discussed the results とします。", correctionText: "discussed" },
      { ordinal: 3, text: " the results ", label: null, isError: false, explanation: null, correctionText: null },
      { ordinal: 4, text: "in detail", label: "B", isError: false, explanation: "in detail は「詳しく」を表す正しい副詞句です。", correctionText: null },
      { ordinal: 5, text: " before ", label: null, isError: false, explanation: null, correctionText: null },
      { ordinal: 6, text: "submitting", label: "C", isError: false, explanation: "前置詞 before の後の動名詞として正しい形です。", correctionText: null },
      { ordinal: 7, text: " their report ", label: null, isError: false, explanation: null, correctionText: null },
      { ordinal: 8, text: "to the journal", label: "D", isError: false, explanation: "submit A to B の語法に合う正しい前置詞句です。", correctionText: null },
      { ordinal: 9, text: ".", label: null, isError: false, explanation: null, correctionText: null },
    ],
    blueprint: blueprint({
      primarySkill: skills.verbPattern,
      secondarySkills: [skills.wordForm],
      sentencePattern: "S + transitive verb + O + adverbial",
      requiredReasoning: [
        "discuss が目的語を直接取る他動詞だと判断する",
        "不要な前置詞 about を除く",
      ],
      editorDifficulty: 2,
      correctReason:
        "discuss は他動詞なので、talk about と混同せず discussed the results とします。",
      reasoningSummary:
        "discussed の直後に目的語 the results があることを確認し、目的語の前の about が不要だと判断します。",
      grammarRule:
        "discussは目的語を直接取る他動詞です。discuss aboutではなく discuss + 目的語とします。",
      distractors: [
        ["B", "idiom_suspicion", "正しい副詞句を疑わせる"],
        ["C", "gerund_after_preposition_suspicion", "前置詞後の動名詞を疑わせる"],
        ["D", "preposition_collocation_suspicion", "submit の正しい前置詞を疑わせる"],
      ],
    }),
  },
  {
    itemId: "item-written-004",
    itemVersionId: "version-written-004-v2",
    versionNumber: 2,
    developmentOrder: 8,
    contentSet: "DEVELOPMENT_SEED",
    itemType: "WRITTEN_EXPRESSION",
    parts: [
      { ordinal: 1, text: "Although", label: "A", isError: false, explanation: "Although は後ろに完全な節を取り、譲歩を表す正しい接続詞です。", correctionText: null },
      { ordinal: 2, text: " the device is small, it can process data ", label: null, isError: false, explanation: null, correctionText: null },
      { ordinal: 3, text: "more rapid", label: "B", isError: true, explanation: "動詞 process を修飾する比較級の副詞 more rapidly が必要です。", correctionText: "more rapidly" },
      { ordinal: 4, text: " than", label: "C", isError: false, explanation: "比較級 more ... と対応する than は正しい形です。", correctionText: null },
      { ordinal: 5, text: " older machines ", label: null, isError: false, explanation: null, correctionText: null },
      { ordinal: 6, text: "do", label: "D", isError: false, explanation: "process data の反復を避ける代動詞 do として正しい用法です。", correctionText: null },
      { ordinal: 7, text: ".", label: null, isError: false, explanation: null, correctionText: null },
    ],
    blueprint: blueprint({
      primarySkill: skills.wordForm,
      secondarySkills: [skills.parallelism],
      sentencePattern: "concession clause + comparative adverb + than clause",
      requiredReasoning: [
        "比較されている語が動詞 process の様態だと判断する",
        "形容詞 rapid ではなく副詞 rapidly を選ぶ",
      ],
      editorDifficulty: 2,
      correctReason:
        "process は動詞なので、処理の速さを表す語には形容詞 rapid ではなく副詞 rapidly を使います。",
      reasoningSummary:
        "more rapid が何を説明しているかを確認します。名詞ではなく動詞 process の様態を修飾しているため、副詞形が必要です。",
      grammarRule:
        "動詞の動作のしかたを修飾するときは副詞を使います。rapidの副詞形は rapidly です。",
      distractors: [
        ["A", "subordinator_suspicion", "正しい従属接続詞を疑わせる"],
        ["C", "comparison_marker_suspicion", "比較の than を疑わせる"],
        ["D", "pro_verb_suspicion", "正しい代動詞 do を疑わせる"],
      ],
    }),
  },
];
