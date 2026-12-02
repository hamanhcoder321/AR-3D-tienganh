export type EnginePartHighlight =
  | 'all'
  | 'piston'
  | 'crankshaft'
  | 'sparkPlug'
  | 'cylinder'
  | 'clutch'
  | 'gearbox';

export interface VocabItem {
  id: string;
  term: string;
  /** Văn bản đưa vào Web Speech API (tránh dấu gạch chéo hoặc ngoặc) */
  speechText: string;
  ipa: string;
  wordClass: string;
  vietnamese: string;
  collocation: string;
  exampleEn: string;
  exampleVi: string;
  /** Bộ phận tương ứng trên mô hình 3D để nhấn sáng khi người học chuyển từ */
  highlightPart: EnginePartHighlight;
  /** Chú thích ngắn về chức năng kỹ thuật */
  technicalNote: string;
}

export interface ARTargetConfig {
  targetIndex: number;
  unit: string;
  titleEn: string;
  titleVi: string;
  pdfReference: string;
  /** Trang PDF (đánh số từ 1) dùng làm ảnh target — khớp với scripts/compile-targets.mjs */
  pdfPage: number;
  /** Ảnh trang PDF đã render (cũng là ảnh để xem/tải về test) */
  sampleImage: string;
  /** File .glb tuỳ chọn; nếu không tồn tại sẽ tự dùng mô hình động cơ dựng bằng Three.js */
  modelUrl: string;
  /**
   * Kích thước cạnh lớn nhất của mô hình, tính theo CHIỀU RỘNG ảnh target (1 = bằng chiều rộng trang).
   * Mô hình được tự động căn giữa và co giãn nên .glb nào cũng vừa khít.
   */
  modelScale: number;
  /** Dịch chuyển mô hình so với tâm ảnh target (x, y, z). z > 0 là nổi lên khỏi mặt giấy/màn hình */
  modelPosition: [number, number, number];
  /** Góc xoay khởi tạo (radian). [0,0,0] = mô hình dựng đứng, quay mặt về phía người xem */
  modelRotation: [number, number, number];
  vocabulary: VocabItem[];
}

/**
 * Dữ liệu từ vựng tiếng Anh ô tô gắn với từng targetIndex trong file public/ar/targets.mind.
 * Nội dung được chuẩn hóa theo giáo trình "English for Automobile Industry" (Trần Thị Sim, 2022)
 * và Automotive English Vocabulary Handbook.
 */
export const AR_TARGETS: ARTargetConfig[] = [
  {
    targetIndex: 0,
    unit: 'Unit 4: Under the Bonnet',
    titleEn: 'Internal Combustion Engine & Drivetrain',
    titleVi: 'Động cơ đốt trong & Cụm truyền lực',
    pdfReference: 'Trang 30 (PDF trang 32) — Unit 4: Under the bonnet, bài 2',
    pdfPage: 32,
    sampleImage: '/ar/targets/page-032.png',
    modelUrl: '/models/engine.glb',
    modelScale: 0.8,
    modelPosition: [0, 0, 0.2],
    modelRotation: [0, 0, 0],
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
        highlightPart: 'all',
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
        highlightPart: 'piston',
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
        highlightPart: 'crankshaft',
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
        highlightPart: 'sparkPlug',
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
        highlightPart: 'cylinder',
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
        highlightPart: 'clutch',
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
        highlightPart: 'gearbox',
        technicalNote: 'Anh-Anh dùng "gearbox", Anh-Mỹ thường dùng "transmission".',
      },
    ],
  },
  {
    targetIndex: 1,
    unit: 'Unit 4: Under the Bonnet (Mở rộng)',
    titleEn: 'Engine Compartment Maintenance Points',
    titleVi: 'Các điểm kiểm tra khoang động cơ',
    pdfReference: 'Trang 68 (PDF trang 70) — Partner File 7: khoang động cơ',
    pdfPage: 70,
    sampleImage: '/ar/targets/page-070.png',
    modelUrl: '/models/engine.glb',
    modelScale: 0.8,
    modelPosition: [0, 0, 0.2],
    modelRotation: [0, 0, 0],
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
        highlightPart: 'all',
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
        highlightPart: 'cylinder',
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
        highlightPart: 'sparkPlug',
        technicalNote: 'Lưu ý an toàn: luôn đeo kính bảo hộ và găng tay khi thao tác với ắc quy.',
      },
    ],
  },
];

export function getTargetByIndex(targetIndex: number): ARTargetConfig {
  return (
    AR_TARGETS.find((item) => item.targetIndex === targetIndex) ?? AR_TARGETS[0]
  );
}
