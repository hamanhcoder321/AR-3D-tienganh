/**
 * Định nghĩa kiểu dữ liệu TypeScript cho module luyện tập 4 kỹ năng
 * (Listening · Reading · Speaking · Writing) của Unit 2: The Exterior.
 * Dữ liệu bài tập được nạp động từ `public/ar/unit2-skills.json`.
 */

export type SkillTabId = 'listening' | 'reading' | 'speaking' | 'writing';

export interface AudioTrackConfig {
  /** Mã track (ví dụ: track07, track08, ..., track13) */
  id: string;
  /** Nhãn hiển thị ngắn (ví dụ: Track 08 · Speaker 2) */
  label: string;
  /** Đường dẫn public tới file audio thực tế (ví dụ: /ar/audio/track08.mp3) */
  audioUrl: string;
  /** Văn bản tiếng Anh dùng cho Web Speech API khi chưa có file audio hoặc trình duyệt lỗi nạp file */
  fallbackSpeechText: string;
  /** Transcript / gợi ý nội dung nghe để đối chiếu */
  transcriptEn?: string;
  /** Dịch nghĩa tiếng Việt của transcript / gợi ý */
  transcriptVi?: string;
}

/* ─────────────────────────── 1. LISTENING ─────────────────────────── */

export interface ListeningPartOption {
  code: string;
  labelEn: string;
  labelVi: string;
}

export interface ListeningPartDescriptionItem {
  speaker: number;
  track: AudioTrackConfig;
  pictureCode: string;
  partNameEn: string;
  partNameVi: string;
  keyClueEn: string;
}

export interface TyreStepItem {
  id: string;
  textEn: string;
  textVi: string;
}

export interface ListeningTyreProcedure {
  titleVi: string;
  instructionEn: string;
  starterHintEn: string;
  track: AudioTrackConfig;
  steps: TyreStepItem[];
  /** Thứ tự đúng của 10 bước: ['e', 'b', 'h', 'i', 'f', 'j', 'd', 'g', 'a', 'c'] */
  correctOrder: string[];
}

export interface ComplaintManufacturerOption {
  id: string;
  textEn: string;
  textVi: string;
}

export interface ComplaintDialogueTurn {
  lineNumber: number;
  supplierEn: string;
  supplierVi: string;
  correctOptionId: string;
  /** Dòng mẫu điền sẵn (line 1 -> e) */
  prefilled?: boolean;
}

export interface DialoguePhraseMatch {
  number: number;
  promptEn: string;
  dialoguePhraseEn: string;
  sourceRef: string;
  meaningVi: string;
}

export interface ListeningComplaintDialogue {
  titleVi: string;
  instructionEn: string;
  consignmentNumber: string;
  track: AudioTrackConfig;
  supplierName: string;
  manufacturerName: string;
  options: ComplaintManufacturerOption[];
  turns: ComplaintDialogueTurn[];
  exactProblemEn: string;
  exactProblemVi: string;
  possibleCausesEn: string[];
  possibleCausesVi: string;
  phraseMatches: DialoguePhraseMatch[];
}

export interface ListeningSectionData {
  partDescriptions: {
    titleVi: string;
    instructionEn: string;
    options: ListeningPartOption[];
    items: ListeningPartDescriptionItem[];
  };
  tyreProcedure: ListeningTyreProcedure;
  complaintDialogue: ListeningComplaintDialogue;
}

/* ─────────────────────────── 2. READING ─────────────────────────── */

export interface BilingualParagraph {
  en: string;
  vi: string;
}

export interface GlossaryItem {
  term: string;
  meaningVi: string;
}

export interface ProductionProcessStep {
  step: number;
  en: string;
  vi: string;
}

export interface PassiveExerciseItem {
  number: number;
  promptBefore: string;
  verbCue: string;
  promptAfter: string;
  acceptedAnswers: string[];
  fullSentenceEn: string;
  meaningVi: string;
}

export interface ReadingBuiltToOrderData {
  titleEn: string;
  titleVi: string;
  instructionEn: string;
  paragraphs: BilingualParagraph[];
  steps: ProductionProcessStep[];
  glossary: GlossaryItem[];
  passiveGrammar: {
    titleEn: string;
    titleVi: string;
    explanationEn: string;
    explanationVi: string;
    formulas: string[];
    examples: BilingualParagraph[];
    exercises: PassiveExerciseItem[];
  };
}

export interface ReadingSmartCarData {
  titleEn: string;
  titleVi: string;
  instructionEn: string;
  paragraphs: BilingualParagraph[];
  glossary: GlossaryItem[];
  discussionQuestions: BilingualParagraph[];
}

export interface ReadingSectionData {
  builtToOrder: ReadingBuiltToOrderData;
  smartCar: ReadingSmartCarData;
}

/* ─────────────────────────── 3. SPEAKING ─────────────────────────── */

export interface SpeakingPairExchange {
  round: number;
  studentAEn: string;
  studentAVi: string;
  studentBEn: string;
  studentBVi: string;
}

export interface SpeakingProcessData {
  titleVi: string;
  instructionEn: string;
  languageBoxPhrases: string[];
  stepsSummary: ProductionProcessStep[];
  modelAnswer: BilingualParagraph[];
  pairWork: SpeakingPairExchange[];
}

export interface SpeakingDiscussionQuestion {
  number: number;
  questionEn: string;
  questionVi: string;
  sampleAnswerEn: string;
  sampleAnswerVi: string;
}

export interface SpeakingSectionData {
  processDescription: SpeakingProcessData;
  workplaceDiscussion: {
    titleVi: string;
    instructionEn: string;
    questions: SpeakingDiscussionQuestion[];
  };
}

/* ─────────────────────────── 4. WRITING ─────────────────────────── */

export interface WritingProcessTask {
  id: string;
  titleEn: string;
  titleVi: string;
  promptHintVi: string;
  keywords: string[];
  modelEn: string;
  modelVi: string;
}

export interface EightDSolutionOption {
  id: string;
  textEn: string;
  textVi: string;
}

export interface EightDStage {
  stage: number;
  headingEn: string;
  headingVi: string;
  /** Mã đáp án chính trong bài nối (a–h), hoặc 'none' với bước 1 */
  correctOptionId: string;
  /** Ghi chú thêm đáp án phụ nếu có (ví dụ bước 3: a apply suitable oil) */
  secondaryOptionId?: string;
  sampleEn: string;
  sampleVi: string;
  placeholderVi: string;
}

export interface EightDReportData {
  titleVi: string;
  instructionEn: string;
  options: EightDSolutionOption[];
  sampleMetadata: {
    customer: string;
    customerRef: string;
    supplierRef: string;
    date: string;
    to: string;
    product: string;
    dateOfClose: string;
  };
  stages: EightDStage[];
}

export interface WritingSectionData {
  processWriting: {
    titleVi: string;
    instructionEn: string;
    connectors: string[];
    usefulVocabulary: GlossaryItem[];
    tasks: WritingProcessTask[];
  };
  eightDReport: EightDReportData;
}

/* ─────────────────────────── ROOT DATA ─────────────────────────── */

export interface UnitSkillsData {
  version: number;
  unit: string;
  titleVi: string;
  audioBasePath: string;
  listening: ListeningSectionData;
  reading: ReadingSectionData;
  speaking: SpeakingSectionData;
  writing: WritingSectionData;
}
