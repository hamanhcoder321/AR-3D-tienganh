export interface VocabItem {
  id: string;
  term: string;
  /** Văn bản đưa vào Web Speech API (tránh dấu gạch chéo hoặc ngoặc) */
  speechText: string;
  ipa: string;
  wordClass?: string;
  vietnamese: string;
  collocation?: string;
  exampleEn?: string;
  exampleVi?: string;
  /** Chú thích ngắn về chức năng kỹ thuật */
  technicalNote?: string;
}

/** Nội dung hiển thị khi quét một hình (targetIndex khớp thứ tự trong targets.mind) */
export interface PageContent {
  targetIndex: number;
  /** Id hình: p<trang PDF>_<thứ tự> */
  figureId: string;
  /** Ảnh hình gốc trong PDF — dùng làm vật nổi 3D */
  figureSrc: string;
  /** Chiều cao / chiều rộng của hình */
  aspect: number;
  pdfPage: number;
  printedPage: number | null;
  /** Tiêu đề Unit in trên đầu trang sách */
  unit: string;
  /** Tiêu đề tiếng Việt (chỉ hình biên soạn tay có) */
  titleVi?: string;
  vocabulary: VocabItem[];
  curated: boolean;
}

/** Nội dung biên soạn tay (từ vựng chi tiết, ghi chú kỹ thuật) — ghi đè nội dung tự sinh */
export interface CuratedPage {
  /** Các hình dùng nội dung này */
  figureIds: string[];
  unit: string;
  titleVi: string;
  vocabulary: VocabItem[];
}

/**
 * Dữ liệu từ vựng tiếng Anh ô tô gắn với từng targetIndex trong file public/ar/targets.mind.
 * Nội dung được chuẩn hóa theo giáo trình "English for Automobile Industry" (Trần Thị Sim, 2022)
 * và Automotive English Vocabulary Handbook.
 */
export const CURATED_PAGES: CuratedPage[] = [
  {
    figureIds: ['p032_1'],
    unit: 'Unit 4. Under the bonnet',
    titleVi: 'Động cơ đốt trong & Cụm truyền lực',
    vocabulary: [
      {
        id: 'engine',
        term: 'engine',
        speechText: 'engine',
        ipa: '/ˈen.dʒɪn/',
        wordClass: 'n.',
        vietnamese: 'động cơ',
        collocation: 'petrol engine; diesel engine; internal combustion engine',
        exampleEn: 'The engine converts fuel energy into mechanical power.',
        exampleVi: 'Động cơ chuyển hóa năng lượng nhiên liệu thành công suất cơ học.',
        technicalNote: 'Cụm nguồn động lực chính nằm dưới nắp ca-pô (bonnet).',
      },
      {
        id: 'piston',
        term: 'piston',
        speechText: 'piston',
        ipa: '/ˈpɪs.tən/',
        wordClass: 'n.',
        vietnamese: 'pít-tông',
        collocation: 'piston ring; piston movement; piston stroke',
        exampleEn: 'The piston moves up and down inside the cylinder during the cycle.',
        exampleVi: 'Pít-tông chuyển động lên xuống bên trong xi-lanh trong suốt chu trình.',
        technicalNote: 'Nhận lực giãn nở của khí cháy và truyền lực xuống thanh truyền.',
      },
      {
        id: 'crankshaft',
        term: 'crankshaft',
        speechText: 'crankshaft',
        ipa: '/ˈkræŋk.ʃɑːft/',
        wordClass: 'n.',
        vietnamese: 'trục khuỷu',
        collocation: 'crankshaft rotation; crankshaft pulley',
        exampleEn: 'The crankshaft converts reciprocating motion into rotational motion.',
        exampleVi: 'Trục khuỷu biến đổi chuyển động tịnh tiến thành chuyển động quay.',
        technicalNote: 'Tạo ra mô-men xoắn (torque) đưa tới bánh đà và ly hợp.',
      },
      {
        id: 'spark-plug',
        term: 'spark plug',
        speechText: 'spark plug',
        ipa: '/ˈspɑːk plʌɡ/',
        wordClass: 'n.',
        vietnamese: 'bugi đánh lửa',
        collocation: 'spark plug gap; ignition spark plug',
        exampleEn: 'The spark plug ignites the air-fuel mixture in a petrol engine.',
        exampleVi: 'Bugi đốt cháy hòa khí trong động cơ xăng.',
        technicalNote: 'Lắp trên nắp máy, tạo tia lửa điện cao áp đúng thời điểm cuối kỳ nén.',
      },
      {
        id: 'cylinder',
        term: 'cylinder',
        speechText: 'cylinder',
        ipa: '/ˈsɪl.ɪn.dər/',
        wordClass: 'n.',
        vietnamese: 'xi-lanh',
        collocation: 'engine cylinder; 4-cylinder in-line engine',
        exampleEn: 'The more cylinders there are, the more powerful the engine.',
        exampleVi: 'Động cơ càng nhiều xi-lanh thì công suất càng lớn.',
        technicalNote: 'Khoang trụ dẫn hướng chuyển động của pít-tông và chứa buồng cháy.',
      },
      {
        id: 'clutch',
        term: 'clutch',
        speechText: 'clutch',
        ipa: '/klʌtʃ/',
        wordClass: 'n.',
        vietnamese: 'ly hợp (côn)',
        collocation: 'clutch pedal; clutch plate; engage the clutch',
        exampleEn: 'The clutch connects and disconnects the engine from the gearbox.',
        exampleVi: 'Ly hợp nối và ngắt truyền động giữa động cơ với hộp số.',
        technicalNote: 'Cho phép cắt dòng công suất êm dịu khi sang số hoặc dừng xe.',
      },
      {
        id: 'gearbox',
        term: 'gearbox / transmission',
        speechText: 'gearbox, transmission',
        ipa: '/ˈɡɪə.bɒks/ · /trænzˈmɪʃ.ən/',
        wordClass: 'n.',
        vietnamese: 'hộp số',
        collocation: 'manual gearbox (BrE); automatic transmission (AmE)',
        exampleEn: 'The gearbox provides different gear ratios to transmit power to the wheels.',
        exampleVi: 'Hộp số cung cấp các tỷ số truyền khác nhau để truyền công suất đến bánh xe.',
        technicalNote: 'Anh-Anh dùng "gearbox", Anh-Mỹ thường dùng "transmission".',
      },
    ],
  },
  {
    figureIds: ['p070_0', 'p072_0'],
    unit: 'Partner Files — Unit 4, Exercise 5',
    titleVi: 'Các điểm kiểm tra khoang động cơ',
    vocabulary: [
      {
        id: 'radiator',
        term: 'radiator',
        speechText: 'radiator',
        ipa: '/ˈreɪ.di.eɪ.tər/',
        wordClass: 'n.',
        vietnamese: 'két nước làm mát',
        collocation: 'radiator cap; radiator fan; radiator expansion tank',
        exampleEn: 'The radiator helps remove heat from the engine coolant.',
        exampleVi: 'Két nước giúp tản nhiệt ra khỏi dung dịch làm mát động cơ.',
        technicalNote: 'Nằm ở phía trước khoang động cơ để đón luồng gió làm mát.',
      },
      {
        id: 'oil-dipstick',
        term: 'oil dipstick',
        speechText: 'oil dipstick',
        ipa: '/ˈɔɪl ˌdɪp.stɪk/',
        wordClass: 'n.',
        vietnamese: 'que thăm dầu',
        collocation: 'check the oil level; engine oil dipstick',
        exampleEn: 'Use the dipstick to check the engine oil level regularly.',
        exampleVi: 'Dùng que thăm dầu để kiểm tra mức dầu động cơ thường xuyên.',
        technicalNote: 'Cần rút ra lau sạch, cắm lại hết cỡ rồi rút ra đọc mức Min–Max.',
      },
      {
        id: 'battery',
        term: 'battery',
        speechText: 'battery',
        ipa: '/ˈbæt.ər.i/',
        wordClass: 'n.',
        vietnamese: 'ắc quy',
        collocation: 'battery terminal; battery charge; battery acid',
        exampleEn: 'The battery supplies electrical energy to start the engine.',
        exampleVi: 'Ắc quy cung cấp điện năng để khởi động động cơ.',
        technicalNote: 'Lưu ý an toàn: luôn đeo kính bảo hộ và găng tay khi thao tác với ắc quy.',
      },
    ],
  },
];
