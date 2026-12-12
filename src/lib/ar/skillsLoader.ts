import { AR_PATHS } from '@/lib/constants/ar-config';
import type { UnitSkillsData } from '@/lib/constants/skills';

let cachedSkills: UnitSkillsData | null = null;
let inflightRequest: Promise<UnitSkillsData> | null = null;

/**
 * Tải dữ liệu luyện tập 4 kỹ năng (Nghe – Đọc – Nói – Viết) của Unit 2 từ `public/ar/unit2-skills.json`.
 * Có cache bộ nhớ để chuyển tab mượt mà không fetch lặp lại.
 */
export async function loadUnit2SkillsData(
  url: string = AR_PATHS.UNIT2_SKILLS
): Promise<UnitSkillsData> {
  if (cachedSkills) return cachedSkills;
  if (inflightRequest) return inflightRequest;

  inflightRequest = fetch(url, { cache: 'default' })
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Không tải được dữ liệu 4 kỹ năng (${res.status}).`);
      }
      const data = (await res.json()) as UnitSkillsData;
      if (!data?.listening || !data?.reading || !data?.speaking || !data?.writing) {
        throw new Error('Dữ liệu 4 kỹ năng không hợp lệ.');
      }
      cachedSkills = data;
      return data;
    })
    .finally(() => {
      inflightRequest = null;
    });

  return inflightRequest;
}
