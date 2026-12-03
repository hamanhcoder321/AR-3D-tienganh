import { CURATED_PAGES, type ARModelType, type VocabItem } from '@/features/vocabulary/data/arVocabulary';

export interface HandbookEntry extends VocabItem {
  unitId: string;
  unitLabel: string;
  modelType: ARModelType;
  modelLabelVi: string;
}

export interface AutomotiveAbbreviation {
  abbr: string;
  fullForm: string;
  vietnamese: string;
}

export interface WorkshopPhrase {
  category: string;
  en: string;
  vi: string;
}

/**
 * Từ vựng bổ sung từ Unit 7 (Design) và các từ trọng tâm trong Automotive English Vocabulary Handbook
 * để đảm bảo Sổ tay số phủ đủ toàn bộ 8 Unit (kể cả Unit 7 vốn không có sơ đồ bộ phận tách biệt trong PDF).
 */
const EXTRA_HANDBOOK_ENTRIES: HandbookEntry[] = [
  {
    id: 'hb-design',
    unitId: 'unit-7',
    unitLabel: 'Unit 7. Design',
    modelType: 'carTypes',
    modelLabelVi: 'Mô hình 3D Kiểu dáng ô tô',
    term: 'design & styling',
    speechText: 'design and styling',
    ipa: '/dɪˈzaɪn/ · /ˈstaɪ.lɪŋ/',
    wordClass: 'n.',
    vietnamese: 'thiết kế & kiểu dáng ngoại thất',
    collocation: 'exterior styling; design process; sleek body shape',
    exampleEn: 'Vehicle design must balance exterior styling, aerodynamics and function.',
    exampleVi: 'Thiết kế ô tô phải cân bằng giữa kiểu dáng ngoại thất, khí động học và công năng.',
    highlightPart: 'sports',
    technicalNote: 'Quá trình thiết kế 1 mẫu xe mới thường kéo dài khoảng 3 năm qua 5 giai đoạn.',
  },
  {
    id: 'hb-ergonomics',
    unitId: 'unit-7',
    unitLabel: 'Unit 7. Design',
    modelType: 'carInterior',
    modelLabelVi: 'Mô hình 3D Khoang lái công thái học',
    term: 'ergonomics',
    speechText: 'ergonomics',
    ipa: '/ˌɜː.ɡəˈnɒm.ɪks/',
    wordClass: 'n.',
    vietnamese: 'công thái học',
    collocation: 'ergonomic design; comfortable seating and controls',
    exampleEn: 'Good ergonomics improves driver comfort and ease of operation.',
    exampleVi: 'Công thái học tốt giúp cải thiện sự thoải mái và khả năng thao tác cho người lái.',
    highlightPart: 'steeringWheel',
    technicalNote: 'Nghiên cứu bố trí ghế ngồi, vô-lăng, bàn đạp và nút bấm phù hợp cơ thể người.',
  },
  {
    id: 'hb-concept-car',
    unitId: 'unit-7',
    unitLabel: 'Unit 7. Design',
    modelType: 'fuelCellCar',
    modelLabelVi: 'Mô hình 3D Xe ý tưởng tương lai',
    term: 'concept car',
    speechText: 'concept car',
    ipa: '/ˈkɒn.sept kɑːr/',
    wordClass: 'n.',
    vietnamese: 'xe ý tưởng (trưng bày)',
    collocation: 'concept car design; clay model (1:4 / 1:1)',
    exampleEn: 'A concept car demonstrates a possible future design language.',
    exampleVi: 'Xe ý tưởng thể hiện ngôn ngữ thiết kế có thể xuất hiện trong tương lai.',
    highlightPart: 'all',
    technicalNote: 'Thường chế tạo từ mô hình đất sét (clay model) tỷ lệ 1:4 rồi 1:1 trước khi duyệt.',
  },
  {
    id: 'hb-prototype',
    unitId: 'unit-7',
    unitLabel: 'Unit 7. Design',
    modelType: 'spaceFrame',
    modelLabelVi: 'Mô hình 3D Khung xe mẫu thử',
    term: 'prototype & pre-series vehicle',
    speechText: 'prototype, pre-series vehicle',
    ipa: '/ˈprəʊ.tə.taɪp/ · /ˌpriːˈsɪə.riːz/',
    wordClass: 'n.',
    vietnamese: 'mẫu thử & xe tiền sản xuất',
    collocation: 'prototype testing; design freeze; series production',
    exampleEn: 'Several prototypes are handmade and tested in various climatic conditions.',
    exampleVi: 'Nhiều xe mẫu thử được chế tạo thủ công và thử nghiệm trong nhiều điều kiện khí hậu.',
    highlightPart: 'frame',
    technicalNote: 'Quy trình chuẩn: Concept → Prototype → Pre-series → Design freeze → Series production.',
  },
  {
    id: 'hb-brand-identity',
    unitId: 'unit-7',
    unitLabel: 'Unit 7. Design',
    modelType: 'carExteriorFront',
    modelLabelVi: 'Mô hình 3D Nhận diện đầu xe',
    term: 'brand identity',
    speechText: 'brand identity',
    ipa: '/ˌbrænd aɪˈden.tə.ti/',
    wordClass: 'n.',
    vietnamese: 'bản sắc thương hiệu (Brand DNA)',
    collocation: 'consistent brand identity; distinctive front grille',
    exampleEn: 'The front grille and headlights help create a recognisable brand identity.',
    exampleVi: 'Lưới tản nhiệt và đèn pha phía trước góp phần tạo bản sắc thương hiệu dễ nhận biết.',
    highlightPart: 'headlight',
    technicalNote: 'Giúp khách hàng nhận ra hãng xe ngay từ xa qua lưới tản nhiệt và đường nét đặc trưng.',
  },
  {
    id: 'hb-drag-coefficient',
    unitId: 'unit-5',
    unitLabel: 'Unit 5. Performance and technical specifications',
    modelType: 'carDimensions',
    modelLabelVi: 'Mô hình 3D Khí động học & thông số',
    term: 'drag coefficient (Cd)',
    speechText: 'drag coefficient',
    ipa: '/ˈdræɡ kəʊ.ɪˌfɪʃ.ənt/',
    wordClass: 'n.',
    vietnamese: 'hệ số cản khí động học (Cd)',
    collocation: 'low drag coefficient; aerodynamic resistance',
    exampleEn: 'A lower drag coefficient reduces aerodynamic resistance and fuel consumption.',
    exampleVi: 'Hệ số cản Cd thấp hơn giúp giảm lực cản gió và tiết kiệm nhiên liệu.',
    highlightPart: 'length',
    technicalNote: 'Xe sedan hiện đại thường đạt Cd ~ 0.24–0.30; xe điện khí động học xuống tới ~0.20.',
  },
  {
    id: 'hb-horsepower',
    unitId: 'unit-5',
    unitLabel: 'Unit 5. Performance and technical specifications',
    modelType: 'v8Engine',
    modelLabelVi: 'Mô hình 3D Công suất động cơ',
    term: 'horsepower (hp / bhp)',
    speechText: 'horsepower, brake horsepower',
    ipa: '/ˈhɔːsˌpaʊər/',
    wordClass: 'n.',
    vietnamese: 'mã lực (công suất động cơ)',
    collocation: 'maximum power; brake horsepower (bhp); acceleration',
    exampleEn: 'The 4.2-litre V8 engine develops 330 bhp of maximum power.',
    exampleVi: 'Động cơ V8 4.2 lít sản sinh công suất cực đại 330 mã lực.',
    highlightPart: 'all',
    technicalNote: '1 hp ≈ 0.746 kW. Công suất lớn giúp xe đạt tốc độ tối đa (top speed) cao hơn.',
  },
  {
    id: 'hb-ota',
    unitId: 'unit-8',
    unitLabel: 'Unit 8. Future trends',
    modelType: 'fuelCellCar',
    modelLabelVi: 'Mô hình 3D Ô tô kết nối thông minh',
    term: 'over-the-air update (OTA) & telematics',
    speechText: 'over the air update, telematics',
    ipa: '/ˌəʊ.və ðə ˈeər ˌʌp.deɪt/ · /ˌtel.ɪˈmæt.ɪks/',
    wordClass: 'n.',
    vietnamese: 'cập nhật phần mềm qua mạng & viễn thông ô tô',
    collocation: 'connected car; OTA software update; voice control',
    exampleEn: 'An OTA update installs vehicle software improvements without a workshop visit.',
    exampleVi: 'Cập nhật OTA cài đặt cải tiến phần mềm xe mà không cần đưa xe tới xưởng.',
    highlightPart: 'sensors',
    technicalNote: 'Xu hướng cốt lõi của xe kết nối (connected car) và xe điện thông minh.',
  },
];

function unitIdOf(unit: string): { id: string; label: string } {
  if (/Unit 1/i.test(unit)) return { id: 'unit-1', label: 'Unit 1 · Introduction' };
  if (/Unit 2/i.test(unit)) return { id: 'unit-2', label: 'Unit 2 · Exterior' };
  if (/Unit 3/i.test(unit)) return { id: 'unit-3', label: 'Unit 3 · Interior' };
  if (/Unit 4|Partner/i.test(unit)) return { id: 'unit-4', label: 'Unit 4 · Under the Bonnet' };
  if (/Unit 5/i.test(unit)) return { id: 'unit-5', label: 'Unit 5 · Performance & Specs' };
  if (/Unit 6/i.test(unit)) return { id: 'unit-6', label: 'Unit 6 · Safety' };
  if (/Unit 7/i.test(unit)) return { id: 'unit-7', label: 'Unit 7 · Design' };
  return { id: 'unit-8', label: 'Unit 8 · Future Trends' };
}

export const HANDBOOK_UNITS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'unit-1', label: 'Unit 1 · Loại xe' },
  { id: 'unit-2', label: 'Unit 2 · Ngoại thất' },
  { id: 'unit-3', label: 'Unit 3 · Nội thất' },
  { id: 'unit-4', label: 'Unit 4 · Động cơ' },
  { id: 'unit-5', label: 'Unit 5 · Thông số' },
  { id: 'unit-6', label: 'Unit 6 · An toàn' },
  { id: 'unit-7', label: 'Unit 7 · Thiết kế' },
  { id: 'unit-8', label: 'Unit 8 · Tương lai' },
  { id: 'abbr', label: 'Viết tắt (19)' },
] as const;

/** Tập hợp đầy đủ từ vựng Sổ tay số (loại trùng lặp theo tên từ chính) */
export const ALL_HANDBOOK_ENTRIES: HandbookEntry[] = (() => {
  const seen = new Set<string>();
  const list: HandbookEntry[] = [];

  for (const page of CURATED_PAGES) {
    const u = unitIdOf(page.unit);
    for (const v of page.vocabulary) {
      const key = `${u.id}:${v.term.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        ...v,
        unitId: u.id,
        unitLabel: u.label,
        modelType: page.modelType,
        modelLabelVi: page.modelLabelVi,
      });
    }
  }

  for (const extra of EXTRA_HANDBOOK_ENTRIES) {
    const key = `${extra.unitId}:${extra.term.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      list.push(extra);
    }
  }

  return list;
})();

/** Phụ lục B — 19 chữ viết tắt kỹ thuật ô tô phổ biến (Automotive English Vocabulary Handbook) */
export const AUTOMOTIVE_ABBREVIATIONS: AutomotiveAbbreviation[] = [
  { abbr: 'ABS', fullForm: 'Anti-lock Braking System', vietnamese: 'Hệ thống chống bó cứng phanh' },
  { abbr: 'ADAS', fullForm: 'Advanced Driver Assistance Systems', vietnamese: 'Hệ thống hỗ trợ lái xe tiên tiến' },
  { abbr: 'BHP', fullForm: 'Brake Horsepower', vietnamese: 'Mã lực phanh' },
  { abbr: 'Cd', fullForm: 'Drag Coefficient', vietnamese: 'Hệ số cản khí động học' },
  { abbr: 'DTC', fullForm: 'Diagnostic Trouble Code', vietnamese: 'Mã lỗi chẩn đoán' },
  { abbr: 'ECU', fullForm: 'Electronic Control Unit', vietnamese: 'Bộ điều khiển điện tử (hộp đen)' },
  { abbr: 'ESC', fullForm: 'Electronic Stability Control', vietnamese: 'Hệ thống cân bằng điện tử' },
  { abbr: 'EV', fullForm: 'Electric Vehicle', vietnamese: 'Xe điện' },
  { abbr: 'FWD', fullForm: 'Front-Wheel Drive', vietnamese: 'Dẫn động cầu trước' },
  { abbr: 'GDI', fullForm: 'Gasoline Direct Injection', vietnamese: 'Phun xăng trực tiếp' },
  { abbr: 'GPS', fullForm: 'Global Positioning System', vietnamese: 'Hệ thống định vị toàn cầu' },
  { abbr: 'MPG', fullForm: 'Miles per Gallon', vietnamese: 'Dặm trên mỗi gallon (tiêu hao nhiên liệu)' },
  { abbr: 'Nm', fullForm: 'Newton metre', vietnamese: 'Niutơn mét — đơn vị mô-men xoắn' },
  { abbr: 'OBD', fullForm: 'On-Board Diagnostics', vietnamese: 'Hệ thống chẩn đoán trên xe' },
  { abbr: 'RPM', fullForm: 'Revolutions per Minute', vietnamese: 'Vòng quay mỗi phút (tốc độ động cơ)' },
  { abbr: 'RWD', fullForm: 'Rear-Wheel Drive', vietnamese: 'Dẫn động cầu sau' },
  { abbr: 'TCS', fullForm: 'Traction Control System', vietnamese: 'Hệ thống kiểm soát lực kéo' },
  { abbr: 'TDI', fullForm: 'Turbocharged Direct Injection', vietnamese: 'Phun nhiên liệu trực tiếp có tăng áp' },
  { abbr: 'VIN', fullForm: 'Vehicle Identification Number', vietnamese: 'Số khung / Số nhận dạng phương tiện' },
];

/** Phụ lục A — Mẫu câu giao tiếp xưởng dịch vụ ô tô */
export const WORKSHOP_PHRASES: WorkshopPhrase[] = [
  { category: 'Hỏi thông tin', en: 'Could you tell me the vehicle model and year?', vi: 'Anh/chị có thể cho biết mẫu xe và năm sản xuất không?' },
  { category: 'Mô tả lỗi', en: 'The engine makes an unusual noise.', vi: 'Động cơ phát ra tiếng động bất thường.' },
  { category: 'Mô tả lỗi', en: 'There is a fluid leak under the vehicle.', vi: 'Có hiện tượng rò rỉ chất lỏng bên dưới xe.' },
  { category: 'Kiểm tra', en: 'I will check the tyre pressure and tread depth.', vi: 'Tôi sẽ kiểm tra áp suất và độ sâu gai lốp.' },
  { category: 'Chẩn đoán', en: 'The diagnostic scan has detected a fault code.', vi: 'Quét chẩn đoán đã phát hiện một mã lỗi (DTC).' },
  { category: 'Tư vấn', en: 'We recommend a further inspection.', vi: 'Chúng tôi khuyến nghị kiểm tra chuyên sâu thêm.' },
];
