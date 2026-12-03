import { NextResponse } from 'next/server';
import {
  ALL_HANDBOOK_ENTRIES,
  AUTOMOTIVE_ABBREVIATIONS,
  WORKSHOP_PHRASES,
} from '@/features/handbook/data/handbookData';

interface TutorRequest {
  question?: string;
  mode?: 'chat' | 'explain' | 'dialogue' | 'quiz' | 'tips';
  context?: {
    term?: string;
    ipa?: string;
    vietnamese?: string;
    unit?: string;
    collocation?: string;
    exampleEn?: string;
    technicalNote?: string;
    brE?: string;
    amE?: string;
  };
}

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

/**
 * Tạo bài tập trắc nghiệm nhanh 3 câu từ Sổ tay từ vựng ô tô (ưu tiên đúng từ/Unit đang xem).
 */
function buildQuickQuiz(focusTerm?: string, focusUnit?: string): QuizQuestion[] {
  const pool = ALL_HANDBOOK_ENTRIES;
  const focusEntry = focusTerm
    ? pool.find((e) => e.term.toLowerCase() === focusTerm.toLowerCase())
    : undefined;

  const sameUnit = focusUnit
    ? pool.filter((e) => e.unitLabel.toLowerCase().includes(focusUnit.slice(0, 6).toLowerCase()))
    : [];
  const candidates = [
    ...(focusEntry ? [focusEntry] : []),
    ...sameUnit.filter((e) => e.id !== focusEntry?.id),
    ...pool,
  ];

  const picked: typeof pool = [];
  const seen = new Set<string>();
  for (const item of candidates) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    picked.push(item);
    if (picked.length === 3) break;
  }

  return picked.map((target, idx) => {
    const distractors = pool
      .filter((e) => e.id !== target.id && e.vietnamese !== target.vietnamese)
      .sort((a, b) => ((a.id.charCodeAt(0) + idx * 7) % 13) - ((b.id.charCodeAt(0) + idx * 5) % 13))
      .slice(0, 3);

    const askEnglish = idx === 1;
    const rawOptions = askEnglish
      ? [target.term, ...distractors.map((d) => d.term)]
      : [target.vietnamese, ...distractors.map((d) => d.vietnamese)];

    // Xáo trộn ổn định vị trí đáp án đúng
    const shift = (target.term.length + idx) % rawOptions.length;
    const rotated = rawOptions.map((_, i) => rawOptions[(i + shift) % rawOptions.length]);
    const correctIndex = rotated.indexOf(rawOptions[0]);

    return {
      question: askEnglish
        ? `Thuật ngữ tiếng Anh nào có nghĩa là "${target.vietnamese}"?`
        : `Thuật ngữ "${target.term}" (${target.ipa}) trong ngành ô tô nghĩa là gì?`,
      options: rotated,
      correctIndex,
      explanation: `${target.term} (${target.ipa}) = ${target.vietnamese}. ${
        target.technicalNote ?? target.exampleVi ?? ''
      }`.trim(),
    };
  });
}

/**
 * Bộ máy AI tri thức chuyên ngành Ô tô tích hợp sẵn (hoạt động tức thì 100% không cần API key).
 */
function buildLocalTutorAnswer(req: TutorRequest): {
  reply: string;
  quiz?: QuizQuestion[];
  provider: 'builtin-automotive-ai';
} {
  const mode = req.mode ?? 'chat';
  const ctx = req.context ?? {};
  const q = (req.question ?? '').trim();
  const qLow = q.toLowerCase();

  if (mode === 'quiz' || /trắc nghiệm|kiểm tra|quiz|test/i.test(qLow)) {
    return {
      reply: `Mình đã tạo nhanh 3 câu hỏi trắc nghiệm chuyên ngành ô tô${
        ctx.term ? ` xoay quanh "${ctx.term}"` : ''
      }. Bạn chọn đáp án trực tiếp bên dưới nhé!`,
      quiz: buildQuickQuiz(ctx.term, ctx.unit),
      provider: 'builtin-automotive-ai',
    };
  }

  // Tìm xem người dùng đang hỏi về viết tắt (ABS, ECU, GDI, OBD, RPM, VIN...) hay không
  const matchedAbbr = AUTOMOTIVE_ABBREVIATIONS.find(
    (a) =>
      new RegExp(`\\b${a.abbr}\\b`, 'i').test(q) ||
      qLow.includes(a.fullForm.toLowerCase())
  );

  // Tìm xem người dùng có nhắc tới 1 thuật ngữ bất kỳ trong Sổ tay không
  const matchedEntry =
    ALL_HANDBOOK_ENTRIES.find(
      (e) =>
        qLow.length >= 3 &&
        (qLow.includes(e.term.split(' / ')[0].replace(/\s*\(.*?\)/g, '').toLowerCase()) ||
          qLow.includes(e.vietnamese.toLowerCase()))
    ) ??
    (ctx.term
      ? ALL_HANDBOOK_ENTRIES.find((e) => e.term.toLowerCase() === ctx.term!.toLowerCase())
      : undefined);

  const term = matchedEntry?.term ?? ctx.term ?? 'internal combustion engine';
  const ipa = matchedEntry?.ipa ?? ctx.ipa ?? '/ˈen.dʒɪn/';
  const vi = matchedEntry?.vietnamese ?? ctx.vietnamese ?? 'động cơ đốt trong';
  const note = matchedEntry?.technicalNote ?? ctx.technicalNote;
  const exampleEn = matchedEntry?.exampleEn ?? ctx.exampleEn;
  const exampleVi = matchedEntry?.exampleVi;
  const collocation = matchedEntry?.collocation ?? ctx.collocation;
  const brE = matchedEntry?.brE ?? ctx.brE;
  const amE = matchedEntry?.amE ?? ctx.amE;

  if (mode === 'dialogue' || /hội thoại|giao tiếp|xưởng|khách hàng|dialogue/i.test(qLow)) {
    const phrase = WORKSHOP_PHRASES[Math.abs(term.length) % WORKSHOP_PHRASES.length];
    return {
      reply: [
        `🔧 **Hội thoại xưởng dịch vụ với từ "${term}" (${vi}):**`,
        '',
        `**Customer (Khách hàng):** Good morning. I think there is a problem with the **${term.split(' / ')[0]}** on my car.`,
        `*(Chào anh. Tôi nghĩ phần ${vi} trên xe tôi đang có vấn đề.)*`,
        '',
        `**Technician (Kỹ thuật viên):** ${phrase.en} Let me inspect the **${term.split(' / ')[0]}** right away.`,
        `*(${phrase.vi} Để tôi kiểm tra ngay bộ phận ${vi} cho anh/chị.)*`,
        '',
        `**Technician:** ${exampleEn ?? `We will check the ${term} and replace any worn parts if necessary.`}`,
        exampleVi ? `*(${exampleVi})*` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      provider: 'builtin-automotive-ai',
    };
  }

  if (mode === 'tips' || /mẹo|nhớ|phân biệt|anh-anh|anh-mỹ|bre|ame|cụm từ/i.test(qLow)) {
    const lines = [
      `🎯 **Mẹo ghi nhớ & cụm từ cho "${term}" (${ipa}):**`,
      `• **Nghĩa chuẩn kỹ thuật:** ${vi}.`,
    ];
    if (collocation) {
      lines.push(`• **Cụm từ đi kèm (Collocations):** ${collocation}`);
    }
    if (brE || amE) {
      lines.push(
        `• **Phân biệt Anh-Anh / Anh-Mỹ:** BrE dùng **${brE ?? term}** · AmE dùng **${amE ?? term}** (hay ra trong bài thi!).`
      );
    } else {
      lines.push(
        `• **Mẹo nhớ nhanh:** Hãy bật mô hình 3D AR và đọc to 3 lần theo nhịp: *"${term} — ${vi}"* kết hợp chỉ tay vào đúng bộ phận đang phát sáng.`
      );
    }
    if (exampleEn) {
      lines.push(`• **Câu mẫu:** "${exampleEn}"`);
    }
    return { reply: lines.join('\n'), provider: 'builtin-automotive-ai' };
  }

  if (mode === 'explain' || matchedEntry || matchedAbbr) {
    if (matchedAbbr && (!matchedEntry || q.trim().length <= 12)) {
      return {
        reply: [
          `📘 **Giải thích viết tắt ${matchedAbbr.abbr}:**`,
          `• **Tên đầy đủ:** ${matchedAbbr.fullForm}`,
          `• **Nghĩa tiếng Việt:** ${matchedAbbr.vietnamese}`,
          `• **Ứng dụng thực tế:** Thường gặp trên bảng đồng hồ cảnh báo, tài liệu sửa chữa và máy chẩn đoán OBD-II trong xưởng dịch vụ ô tô.`,
        ].join('\n'),
        provider: 'builtin-automotive-ai',
      };
    }

    const lines = [
      `⚙️ **Giải thích kỹ thuật — ${term}** (${ipa})`,
      `• **Nghĩa tiếng Việt:** ${vi}`,
    ];
    if (note) lines.push(`• **Nguyên lý & vai trò:** ${note}`);
    if (collocation) lines.push(`• **Cụm từ hay gặp:** ${collocation}`);
    if (exampleEn) {
      lines.push(`• **Ví dụ chuẩn:** "${exampleEn}"`);
      if (exampleVi) lines.push(`  → *${exampleVi}*`);
    }
    if (brE && amE) {
      lines.push(`• **Lưu ý BrE / AmE:** Anh-Anh gọi là **${brE}**, Anh-Mỹ gọi là **${amE}**.`);
    }
    return { reply: lines.join('\n'), provider: 'builtin-automotive-ai' };
  }

  // Trả lời chung thông minh dựa trên câu hỏi tự do
  return {
    reply: [
      `🤖 **Trợ lý AI Từ vựng Ô tô (AutoAR)** đã nhận câu hỏi: *"${q}"*`,
      '',
      `Bạn có thể hỏi trực tiếp tên bất kỳ bộ phận hoặc viết tắt nào trong 8 Unit (ví dụ: *piston, crankshaft, GDI, ABS, ECU, wheelbase, fuel cell, bonnet vs hood*), hoặc chọn 1 trong 4 nút gợi ý nhanh phía trên:`,
      `• **Giải thích nguyên lý** bộ phận đang xem trên 3D AR`,
      `• **Tạo hội thoại xưởng dịch vụ** song ngữ Anh–Việt`,
      `• **Làm trắc nghiệm nhanh** 3 câu ôn bài ngay lập tức`,
    ].join('\n'),
    provider: 'builtin-automotive-ai',
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TutorRequest;

    // Nếu câu hỏi là quiz, trả quiz tương tác cấu trúc chuẩn luôn để UI chấm điểm trực tiếp
    if (body.mode === 'quiz') {
      return NextResponse.json(buildLocalTutorAnswer(body));
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      const ctx = body.context ?? {};
      const systemPrompt = [
        'Bạn là Trợ lý AI chuyên dạy Tiếng Anh Chuyên Ngành Công Nghệ Kỹ Thuật Ô Tô cho sinh viên cao đẳng/đại học Việt Nam (giáo trình English for Automobile Industry).',
        'Trả lời ngắn gọn, súc tích (tối đa 140 từ), rõ ràng bằng tiếng Việt kết hợp thuật ngữ tiếng Anh chính xác, thân thiện, dễ đọc trên màn hình điện thoại.',
        ctx.term
          ? `Ngữ cảnh hiện tại sinh viên đang quét mô hình 3D AR của từ: "${ctx.term}" (${ctx.ipa ?? ''}) = "${ctx.vietnamese ?? ''}" thuộc ${ctx.unit ?? ''}.`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const userPrompt =
        body.question?.trim() ||
        (body.mode === 'dialogue'
          ? `Viết 1 đoạn hội thoại ngắn 3 lượt giữa kỹ thuật viên và khách hàng tại xưởng dịch vụ có dùng từ "${ctx.term}", kèm dịch tiếng Việt.`
          : body.mode === 'tips'
            ? `Cho mẹo ghi nhớ nhanh, phân biệt Anh-Anh / Anh-Mỹ (nếu có) và 3 cụm từ chuyên ngành cho từ "${ctx.term}".`
            : `Giải thích ngắn gọn cấu tạo, nguyên lý hoạt động và cách dùng từ "${ctx.term}" trong ngành ô tô.`);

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
