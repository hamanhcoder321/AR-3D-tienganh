import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import type { AITutorRequest, QuizQuestion } from '@/lib/api/ai-tutor';
import type { BookUsefulPhrase, VocabItem } from '@/lib/constants/vocabulary';

interface ServerBookCache {
  unit: string;
  entries: VocabItem[];
  usefulPhrases: BookUsefulPhrase[];
}

let cachedBook: ServerBookCache | null = null;

function getUnit2Book(): ServerBookCache {
  if (cachedBook) return cachedBook;

  const bookPath = path.join(process.cwd(), 'public', 'ar', 'book.json');
  const raw = JSON.parse(fs.readFileSync(bookPath, 'utf8')) as {
    unit?: string;
    pages?: Array<{ pageKind?: string; vocab?: VocabItem[] }>;
    extendedVocabulary?: VocabItem[];
    usefulPhrases?: BookUsefulPhrase[];
  };

  const entries: VocabItem[] = [
    ...(raw.pages ?? [])
      .filter((p) => p.pageKind !== 'handbookPage')
      .flatMap((p) => p.vocab ?? []),
    ...(raw.extendedVocabulary ?? []),
  ];

  cachedBook = {
    unit: raw.unit ?? 'Unit 2. The Exterior',
    entries,
    usefulPhrases: raw.usefulPhrases ?? [],
  };
  return cachedBook;
}

/**
 * Tạo bài tập trắc nghiệm nhanh 3 câu từ bộ 34 từ vựng Unit 2 (The Exterior).
 */
function buildQuickQuiz(focusTerm?: string): QuizQuestion[] {
  const { entries: pool } = getUnit2Book();
  if (pool.length === 0) return [];

  const focusEntry = focusTerm
    ? pool.find((e) => e.term.toLowerCase() === focusTerm.toLowerCase())
    : undefined;

  const candidates = [...(focusEntry ? [focusEntry] : []), ...pool];
  const picked: VocabItem[] = [];
  const seen = new Set<string>();

  for (const item of candidates) {
    const key = item.term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push(item);
    if (picked.length === 3) break;
  }

  return picked.map((target, idx) => {
    const distractors = pool
      .filter(
        (e) =>
          e.term.toLowerCase() !== target.term.toLowerCase() &&
          e.meaningVi !== target.meaningVi
      )
      .sort(
        (a, b) =>
          ((a.number * 7 + idx * 5) % 19) - ((b.number * 5 + idx * 7) % 19)
      )
      .slice(0, 3);

    const askEnglish = idx === 1;
    const rawOptions = askEnglish
      ? [target.term, ...distractors.map((d) => d.term)]
      : [target.meaningVi, ...distractors.map((d) => d.meaningVi)];

    const shift = (target.term.length + idx) % rawOptions.length;
    const rotated = rawOptions.map((_, i) => rawOptions[(i + shift) % rawOptions.length]);
    const correctIndex = rotated.indexOf(rawOptions[0]);

    return {
      question: askEnglish
        ? `Thuật ngữ ngoại thất tiếng Anh nào có nghĩa là "${target.meaningVi}"?`
        : `Bộ phận #${target.number} "${target.term}" (${target.ipa}) nghĩa là gì?`,
      options: rotated,
      correctIndex,
      explanation: `${target.term} (${target.ipa}) = ${target.meaningVi}.${
        target.americanEnglish ? ` (AmE: ${target.americanEnglish}).` : ''
      } ${target.noteEn ?? ''}`.trim(),
    };
  });
}

/**
 * Bộ máy AI tri thức Unit 2 (The Exterior) tích hợp sẵn — hoạt động tức thì không cần API key.
 */
function buildLocalTutorAnswer(req: AITutorRequest): {
  reply: string;
  quiz?: QuizQuestion[];
  provider: 'builtin-automotive-ai';
} {
  const { unit, entries, usefulPhrases } = getUnit2Book();
  const mode = req.mode ?? 'chat';
  const ctx = req.context ?? {};
  const q = (req.question ?? '').trim();
  const qLow = q.toLowerCase();

  if (mode === 'quiz' || /trắc nghiệm|kiểm tra|quiz|test/i.test(qLow)) {
    return {
      reply: `Mình đã tạo nhanh 3 câu hỏi trắc nghiệm **${unit}**${
        ctx.term ? ` xoay quanh "${ctx.term}"` : ''
      }. Bạn chọn đáp án trực tiếp bên dưới nhé!`,
      quiz: buildQuickQuiz(ctx.term),
      provider: 'builtin-automotive-ai',
    };
  }

  // Tìm từ vựng khớp trong 34 từ Unit 2 (theo term, americanEnglish, nghĩa Việt, hoặc số thứ tự #1-#34)
  const numMatch = q.match(/#?(\d{1,2})\b/);
  const matchedByNumber = numMatch
    ? entries.find((e) => e.number === Number(numMatch[1]))
    : undefined;

  const matchedEntry =
    entries.find(
      (e) =>
        qLow.length >= 2 &&
        (qLow.includes(e.term.toLowerCase()) ||
          (e.americanEnglish && qLow.includes(e.americanEnglish.toLowerCase())) ||
          qLow.includes(e.meaningVi.toLowerCase()))
    ) ??
    matchedByNumber ??
    (ctx.term
      ? entries.find((e) => e.term.toLowerCase() === ctx.term!.toLowerCase())
      : undefined);

  const number = matchedEntry?.number ?? ctx.number;
  const term = matchedEntry?.term ?? ctx.term ?? 'bonnet';
  const ipa = matchedEntry?.ipa ?? ctx.ipa ?? '/ˈbɒnɪt/';
  const meaningVi = matchedEntry?.meaningVi ?? ctx.meaningVi ?? 'nắp ca-pô';
  const noteEn = matchedEntry?.noteEn ?? ctx.noteEn;
  const exampleEn = matchedEntry?.exampleEn ?? ctx.exampleEn;
  const exampleVi = matchedEntry?.exampleVi ?? ctx.exampleVi;
  const collocation = matchedEntry?.collocation ?? ctx.collocation;
  const americanEnglish = matchedEntry?.americanEnglish ?? ctx.americanEnglish;

  if (mode === 'dialogue' || /hội thoại|giao tiếp|xưởng|khách hàng|dialogue/i.test(qLow)) {
    const phrase =
      usefulPhrases[Math.abs(term.length) % Math.max(1, usefulPhrases.length)] ?? {
        en: 'Open the bonnet and inspect the engine compartment.',
        vi: 'Mở nắp ca-pô và kiểm tra khoang động cơ.',
      };
    return {
      reply: [
        `🔧 **Hội thoại xưởng dịch vụ — ${unit} với từ "${term}" (${meaningVi}):**`,
        '',
        `**Customer (Khách hàng):** Good morning. Please check the **${term}** on my car — it seems damaged.`,
        `*(Chào anh. Nhờ anh kiểm tra giúp phần ${meaningVi} trên xe tôi — hình như nó bị hư hỏng.)*`,
        '',
        `**Technician (Kỹ thuật viên):** Sure! Let me inspect the **${term}** right away. ${phrase.en}`,
        `*(Được ngay ạ! Để tôi kiểm tra ${meaningVi} liền. ${phrase.vi})*`,
        '',
        exampleEn ? `**Câu mẫu Unit 2:** "${exampleEn}"` : '',
        exampleVi ? `*(${exampleVi})*` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      provider: 'builtin-automotive-ai',
    };
  }

  if (mode === 'tips' || /mẹo|nhớ|phân biệt|anh-anh|anh-mỹ|bre|ame|cụm từ/i.test(qLow)) {
    const lines = [
      `🎯 **Mẹo ghi nhớ & Anh–Anh / Anh–Mỹ cho ${number ? `#${number} ` : ''}"${term}" (${ipa}):**`,
      `• **Nghĩa tiếng Việt:** ${meaningVi}.`,
    ];
    if (americanEnglish) {
      lines.push(
        `• **Phân biệt BrE / AmE:** Anh–Anh dùng **${term}** · Anh–Mỹ dùng **${americanEnglish}** (rất hay gặp trong bài kiểm tra Unit 2!).`
      );
    }
    if (collocation) {
      lines.push(`• **Cụm từ đi kèm (Collocations):** ${collocation}`);
    }
    if (noteEn) {
      lines.push(`• **Mô tả chức năng (Key):** ${noteEn}`);
    }
    if (exampleEn) {
      lines.push(`• **Ví dụ:** "${exampleEn}"${exampleVi ? ` — *${exampleVi}*` : ''}`);
    }
    return { reply: lines.join('\n'), provider: 'builtin-automotive-ai' };
  }

  if (mode === 'explain' || matchedEntry) {
    const lines = [
      `⚙️ **Giải thích bộ phận ${number ? `#${number} — ` : ''}${term}** (${ipa})`,
      `• **Nghĩa tiếng Việt:** ${meaningVi}`,
    ];
    if (noteEn) lines.push(`• **Chức năng (English note):** ${noteEn}`);
    if (americanEnglish) {
      lines.push(`• **Tiếng Anh–Mỹ (AmE):** **${americanEnglish}** (Anh–Anh: **${term}**)`);
    }
    if (collocation) lines.push(`• **Collocations:** ${collocation}`);
    if (exampleEn) {
      lines.push(`• **Ví dụ:** "${exampleEn}"`);
      if (exampleVi) lines.push(`  → *${exampleVi}*`);
    }
    return { reply: lines.join('\n'), provider: 'builtin-automotive-ai' };
  }

  return {
    reply: [
      `🤖 **Trợ lý AI — ${unit} (AutoAR)** đã nhận câu hỏi: *"${q}"*`,
      '',
      `Bạn có thể hỏi bất kỳ bộ phận nào trong **34 từ vựng Unit 2** (ví dụ: *bonnet vs hood, wing vs fender, windscreen, wheel arch, rear light, exhaust pipe, spare tyre, wheel nut, jack* hoặc gõ số *#1*–*#34*), hoặc bấm 1 trong 4 gợi ý nhanh phía trên:`,
      `• **Giải thích chức năng** bộ phận đang xem trên 3D AR`,
      `• **Hội thoại xưởng dịch vụ** song ngữ Anh–Việt`,
      `• **Trắc nghiệm 3 câu** ôn bài Unit 2 ngay lập tức`,
    ].join('\n'),
    provider: 'builtin-automotive-ai',
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AITutorRequest;

    if (body.mode === 'quiz') {
      return NextResponse.json(buildLocalTutorAnswer(body));
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      const ctx = body.context ?? {};
      const systemPrompt = [
        'Bạn là Trợ lý AI chuyên dạy Tiếng Anh Chuyên Ngành Công Nghệ Kỹ Thuật Ô Tô — Unit 2: The Exterior (Ngoại thất ô tô) cho sinh viên Việt Nam.',
        'Trả lời ngắn gọn, súc tích (tối đa 140 từ), rõ ràng bằng tiếng Việt kết hợp thuật ngữ tiếng Anh chính xác, dễ đọc trên điện thoại.',
        ctx.term
          ? `Ngữ cảnh hiện tại sinh viên đang học bộ phận ${ctx.number ? `#${ctx.number} ` : ''}"${ctx.term}" (${ctx.ipa ?? ''}) = "${ctx.meaningVi ?? ''}"${ctx.americanEnglish ? ` (AmE: ${ctx.americanEnglish})` : ''}.`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const userPrompt =
        body.question?.trim() ||
        (body.mode === 'dialogue'
          ? `Viết 1 đoạn hội thoại ngắn 3 lượt giữa kỹ thuật viên và khách hàng tại xưởng dịch vụ có dùng từ "${ctx.term}", kèm dịch tiếng Việt.`
          : body.mode === 'tips'
            ? `Cho mẹo ghi nhớ nhanh, phân biệt Anh-Anh / Anh-Mỹ (nếu có) và cụm từ chuyên ngành cho từ "${ctx.term}".`
            : `Giải thích ngắn gọn vị trí, chức năng và cách dùng từ "${ctx.term}" trong ngoại thất ô tô.`);

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.6, maxOutputTokens: 420 },
          }),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return NextResponse.json({ reply: text, provider: 'gemini-live' });
        }
      }
    }

    return NextResponse.json(buildLocalTutorAnswer(body));
  } catch (err) {
    console.error('[AutoAR AI Tutor]', err);
    return NextResponse.json(
      {
        reply: 'Có lỗi kết nối tạm thời. Bạn hãy thử bấm lại một gợi ý nhanh bên trên nhé!',
        provider: 'fallback',
      },
      { status: 200 }
    );
  }
}
