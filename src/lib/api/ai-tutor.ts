import type { VocabItem } from '@/lib/constants/vocabulary';

export type AITutorMode = 'chat' | 'explain' | 'dialogue' | 'quiz' | 'tips';

export interface AITutorContext {
  number?: number;
  term?: string;
  ipa?: string;
  meaningVi?: string;
  unit?: string;
  collocation?: string;
  exampleEn?: string;
  exampleVi?: string;
  noteEn?: string;
  americanEnglish?: string;
}

export interface AITutorRequest {
  question?: string;
  mode?: AITutorMode;
  context?: AITutorContext;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AITutorResponse {
  reply: string;
  quiz?: QuizQuestion[];
  provider?: string;
}

export function vocabToAIContext(item: VocabItem, unit?: string): AITutorContext {
  return {
    number: item.number,
    term: item.term,
    ipa: item.ipa,
    meaningVi: item.meaningVi,
    unit,
    collocation: item.collocation,
    exampleEn: item.exampleEn,
    exampleVi: item.exampleVi,
    noteEn: item.noteEn,
    americanEnglish: item.americanEnglish,
  };
}

export async function requestAITutor(payload: AITutorRequest): Promise<AITutorResponse> {
  const res = await fetch('/api/ai-tutor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return (await res.json()) as AITutorResponse;
}
