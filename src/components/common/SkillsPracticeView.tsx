'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  BookText,
  Headphones,
  Loader2,
  Mic,
  PenLine,
} from 'lucide-react';
import ListeningSection from '@/components/common/skills/ListeningSection';
import ReadingSection from '@/components/common/skills/ReadingSection';
import SpeakingSection from '@/components/common/skills/SpeakingSection';
import WritingSection from '@/components/common/skills/WritingSection';
import type { AITutorContext } from '@/lib/api/ai-tutor';
import { loadUnit2SkillsData } from '@/lib/ar/skillsLoader';
import type { SkillTabId, UnitSkillsData } from '@/lib/constants/skills';
import { stopSpeech } from '@/lib/utils/speech';

interface SkillsPracticeViewProps {
  /** Cho phép truyền dữ liệu đã tải sẵn từ page.tsx hoặc tự tải nếu null */
  initialData?: UnitSkillsData | null;
  onOpenAI?: (context: AITutorContext) => void;
}

const SKILL_TABS: Array<{
  id: SkillTabId;
  label: string;
  subLabel: string;
  icon: typeof Headphones;
  activeTone: string;
  underlineTone: string;
}> = [
  {
    id: 'listening',
    label: 'Listening',
    subLabel: 'Nghe (Track 07–13)',
    icon: Headphones,
    activeTone: 'text-cyan-300',
    underlineTone: 'border-cyan-400',
  },
  {
    id: 'reading',
    label: 'Reading',
    subLabel: 'Đọc (2 bài)',
    icon: BookText,
    activeTone: 'text-emerald-300',
    underlineTone: 'border-emerald-400',
  },
  {
    id: 'speaking',
    label: 'Speaking',
    subLabel: 'Nói (9 bước)',
    icon: Mic,
    activeTone: 'text-amber-300',
    underlineTone: 'border-amber-400',
  },
  {
    id: 'writing',
    label: 'Writing',
    subLabel: 'Viết & 8D',
    icon: PenLine,
    activeTone: 'text-violet-300',
    underlineTone: 'border-violet-400',
  },
];

export default function SkillsPracticeView({
  initialData = null,
  onOpenAI,
}: SkillsPracticeViewProps) {
  const uid = useId();
  const [skillsData, setSkillsData] = useState<UnitSkillsData | null>(initialData);
  const [error, setError] = useState<string | null>(null);
  const [activeSkill, setActiveSkill] = useState<SkillTabId>('listening');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (initialData) {
      setSkillsData(initialData);
      return;
    }
    let mounted = true;
    loadUnit2SkillsData()
      .then((loaded) => {
        if (mounted) setSkillsData(loaded);
      })
      .catch((err: unknown) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Không tải được dữ liệu 4 kỹ năng.');
        }
      });
    return () => {
      mounted = false;
    };
  }, [initialData]);

  // Dừng Web Speech khi chuyển kỹ năng hoặc rời màn hình 4 kỹ năng
  useEffect(() => () => stopSpeech(), [activeSkill]);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % SKILL_TABS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + SKILL_TABS.length) % SKILL_TABS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = SKILL_TABS.length - 1;
    else return;

    e.preventDefault();
    const nextTab = SKILL_TABS[nextIndex];
    setActiveSkill(nextTab.id);
    const btn = tabRefs.current[nextIndex];
    btn?.focus();
    btn?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200"
      >
        {error}
      </div>
    );
  }

  if (!skillsData) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-sm text-slate-300">
        <Loader2 className="h-5 w-5 animate-spin text-cyan-300" aria-hidden />
        Đang nạp bài luyện 4 kỹ năng Unit 2…
      </div>
    );
  }

  const activeTabId = `${uid}-tab-${activeSkill}`;

  return (
    <div className="space-y-4">
      {/* Thanh tab 4 kỹ năng trên 1 hàng ngang duy nhất (chuẩn WCAG 1.4.1 có vạch gạch chân phân biệt) */}
      <div
        role="tablist"
        aria-label="Chọn kỹ năng luyện tập Unit 2"
        className="flex flex-nowrap gap-1 overflow-x-auto border-b border-slate-800 [scrollbar-width:none]"
      >
        {SKILL_TABS.map((t, index) => {
          const Icon = t.icon;
          const isSelected = activeSkill === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`${uid}-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveSkill(t.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              className={`relative flex min-h-[54px] flex-1 shrink-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-3 py-2 text-xs font-semibold transition-colors ${
                isSelected ? t.activeTone : 'text-slate-400 active:bg-slate-900/70'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              <span>{t.label}</span>
              <span className="text-[10px] font-normal text-slate-400">{t.subLabel}</span>
              {isSelected && (
                <span
                  aria-hidden
                  className={`pointer-events-none absolute inset-x-2 bottom-0 border-b-[3px] ${t.underlineTone}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Nội dung tương ứng từng kỹ năng (unmount khi đổi tab để tự dọn dẹp audio/speech) */}
      <div role="tabpanel" aria-labelledby={activeTabId}>
        {activeSkill === 'listening' && <ListeningSection data={skillsData.listening} />}
        {activeSkill === 'reading' && (
          <ReadingSection data={skillsData.reading} onOpenAI={onOpenAI} />
        )}
        {activeSkill === 'speaking' && (
          <SpeakingSection data={skillsData.speaking} onOpenAI={onOpenAI} />
        )}
        {activeSkill === 'writing' && (
          <WritingSection data={skillsData.writing} onOpenAI={onOpenAI} />
        )}
      </div>
    </div>
  );
}
