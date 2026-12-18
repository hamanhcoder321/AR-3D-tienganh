import * as THREE from 'three';

export type ProceduralTextureKey =
  | 'tyreTreadColor'
  | 'tyreTreadBump'
  | 'hexGrilleColor'
  | 'hexGrilleBump'
  | 'bumperScuffMap'
  | 'wingScratchMap'
  | 'rustEdgeMap'
  | 'brushedMetalColor'
  | 'brushedMetalBump'
  | 'mirrorReflectionMap'
  | 'rearDemisterLines'
  | 'rearFrostMap'
  | 'licensePlateMap';

interface CacheEntry {
  texture: THREE.CanvasTexture;
  refs: number;
}

const textureCache = new Map<ProceduralTextureKey, CacheEntry>();

/** Bộ sinh số giả ngẫu nhiên cố định để texture procedural nhất quán mọi lần dựng */
function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  options: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    wrap?: THREE.Wrapping;
  } = {}
): THREE.CanvasTexture {
  const { srgb = true, repeatX = 1, repeatY = 1, wrap = THREE.ClampToEdgeWrapping } = options;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildTyreTread(isBump: boolean): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;

  // Nền cao su (trên bumpMap: sáng = khối gai nổi cao, tối = rãnh sâu)
  ctx.fillStyle = isBump ? '#d4d4d4' : '#24262b';
  ctx.fillRect(0, 0, 512, 256);

  // Nhiễu hạt cao su mịn
  const rand = createSeededRandom(1301);
  for (let i = 0; i < 1400; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const v = isBump ? 195 + Math.floor(rand() * 35) : 30 + Math.floor(rand() * 14);
    ctx.fillStyle = `rgb(${v},${v},${v + (isBump ? 0 : 3)})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // 4 rãnh thoát nước chính chạy dọc chu vi lốp (trục X)
  const groovesY = [54, 102, 154, 202];
  ctx.fillStyle = isBump ? '#1a1a1a' : '#0f1013';
  for (const gy of groovesY) {
    ctx.fillRect(0, gy - 7, 512, 14);
    if (isBump) {
      // Mép vát nhẹ ở rìa rãnh
      ctx.fillStyle = '#737373';
      ctx.fillRect(0, gy - 9, 512, 2);
      ctx.fillRect(0, gy + 7, 512, 2);
      ctx.fillStyle = '#1a1a1a';
    }
  }

  // Các rãnh gai chéo chữ V / bất đối xứng hai vai và tâm lốp
  ctx.strokeStyle = isBump ? '#222222' : '#111216';
  ctx.lineCap = 'round';
  const pitch = 32;
  for (let x = -pitch; x < 512 + pitch; x += pitch) {
    // Vai trên & vai dưới (rãnh thoát nước ngang dày)
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(x, 4);
    ctx.lineTo(x + 14, 48);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 16, 252);
    ctx.lineTo(x + 2, 208);
    ctx.stroke();

    // Khối gai giữa (rãnh chéo xen kẽ)
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 4, 62);
    ctx.lineTo(x + 18, 94);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 20, 110);
    ctx.lineTo(x + 6, 146);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 6, 162);
    ctx.lineTo(x + 20, 194);
    ctx.stroke();

    // Rãnh sipe nhỏ cắt ngang tăng độ thật
    ctx.lineWidth = 2;
    ctx.strokeStyle = isBump ? '#4a4a4a' : '#17191f';
    ctx.beginPath();
    ctx.moveTo(x + 18, 18);
    ctx.lineTo(x + 26, 40);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 2, 238);
    ctx.lineTo(x + 10, 216);
    ctx.stroke();
    ctx.strokeStyle = isBump ? '#222222' : '#111216';
  }

  return finalizeTexture(canvas, {
    srgb: !isBump,
    repeatX: 3,
    repeatY: 1,
    wrap: THREE.RepeatWrapping,
  });
}

function buildHexGrille(isBump: boolean): THREE.CanvasTexture | null {
  const pair = makeCanvas(256, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;

  // Lỗ hốc tổ ong sâu màu tối
  ctx.fillStyle = isBump ? '#181818' : '#080b12';
  ctx.fillRect(0, 0, 256, 256);

  // Vẽ lưới tổ ong sắc nét
  const r = 14;
  const dx = r * 1.75;
  const dy = r * 1.5;
  ctx.strokeStyle = isBump ? '#e5e5e5' : '#263042';
  ctx.lineWidth = isBump ? 4.2 : 3.6;

  for (let row = -1; row < 256 / dy + 2; row++) {
    for (let col = -1; col < 256 / dx + 2; col++) {
      const cx = col * dx + (row % 2 === 0 ? 0 : dx * 0.5);
      const cy = row * dy;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        const px = cx + Math.cos(a) * (r * 0.92);
        const py = cy + Math.sin(a) * (r * 0.92);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  return finalizeTexture(canvas, {
    srgb: !isBump,
    repeatX: 2.5,
    repeatY: 1.4,
    wrap: THREE.RepeatWrapping,
  });
}

function buildBumperScuff(): THREE.CanvasTexture | null {
  const pair = makeCanvas(256, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  ctx.clearRect(0, 0, 256, 256);

  // Quầng trầy nhựa đen / lớp sơn lót xám nhẹ ở góc dưới cản va chạm
  const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 108);
  grad.addColorStop(0, 'rgba(20, 24, 33, 0.88)');
  grad.addColorStop(0.5, 'rgba(65, 76, 94, 0.52)');
  grad.addColorStop(1, 'rgba(65, 76, 94, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(128, 128, 108, 64, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Các vệt xước trắng bạc kéo ngang dọc theo hướng cọ quẹt
  const rand = createSeededRandom(508);
  for (let i = 0; i < 24; i++) {
    const y = 84 + rand() * 88;
    const x1 = 36 + rand() * 72;
    const len = 48 + rand() * 112;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(226, 232, 240, 0.88)' : 'rgba(148, 163, 184, 0.65)';
    ctx.lineWidth = 1.2 + rand() * 2.8;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.quadraticCurveTo(x1 + len * 0.5, y - 6 + rand() * 12, x1 + len, y - 10 + rand() * 8);
    ctx.stroke();
  }

  return finalizeTexture(canvas, { srgb: true });
}

function buildWingScratch(): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  ctx.clearRect(0, 0, 512, 256);

  // Vệt xước sơn trắng bạc chạy ngang thân vè trước (khớp IMG_3739.jpg)
  const streaks = [
    { x0: 42, y0: 96, x1: 455, y1: 112, w: 6.5, alpha: 0.92 },
    { x0: 78, y0: 118, x1: 472, y1: 128, w: 4.5, alpha: 0.88 },
    { x0: 120, y0: 136, x1: 430, y1: 145, w: 3.4, alpha: 0.78 },
    { x0: 160, y0: 84, x1: 390, y1: 96, w: 2.6, alpha: 0.62 },
    { x0: 195, y0: 154, x1: 448, y1: 160, w: 2.2, alpha: 0.55 },
  ];

  for (const s of streaks) {
    const grad = ctx.createLinearGradient(s.x0, s.y0, s.x1, s.y1);
    grad.addColorStop(0, 'rgba(241, 245, 249, 0)');
    grad.addColorStop(0.18, `rgba(241, 245, 249, ${s.alpha})`);
    grad.addColorStop(0.75, `rgba(226, 232, 240, ${s.alpha * 0.92})`);
    grad.addColorStop(1, 'rgba(203, 213, 225, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = s.w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x0, s.y0);
    ctx.quadraticCurveTo((s.x0 + s.x1) * 0.5, (s.y0 + s.y1) * 0.5 - 5, s.x1, s.y1);
    ctx.stroke();
  }

  // Các sợi xước mảnh li ti xung quanh
  const rand = createSeededRandom(610);
  for (let i = 0; i < 32; i++) {
    const x0 = 60 + rand() * 240;
    const y0 = 78 + rand() * 98;
    const len = 40 + rand() * 140;
    ctx.strokeStyle = `rgba(248, 250, 252, ${0.28 + rand() * 0.45})`;
    ctx.lineWidth = 0.9 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + len, y0 + (rand() - 0.35) * 14);
    ctx.stroke();
  }

  return finalizeTexture(canvas, { srgb: true });
}

function buildRustEdge(): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 128);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  ctx.clearRect(0, 0, 512, 128);

  const rand = createSeededRandom(711);
  // Các cụm rỉ sét cam nâu tự nhiên bám dọc mép dưới vòm bánh xe
  const clusters = [
    { cx: 118, cy: 86, rx: 68, ry: 28 },
    { cx: 245, cy: 94, rx: 84, ry: 24 },
    { cx: 368, cy: 84, rx: 74, ry: 26 },
  ];

  for (const c of clusters) {
    const grad = ctx.createRadialGradient(c.cx, c.cy, 4, c.cx, c.cy, c.rx);
    grad.addColorStop(0, 'rgba(124, 45, 18, 0.92)');
    grad.addColorStop(0.45, 'rgba(180, 83, 9, 0.72)');
    grad.addColorStop(0.8, 'rgba(146, 64, 14, 0.32)');
    grad.addColorStop(1, 'rgba(124, 45, 18, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(c.cx, c.cy, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Đốm rỉ nhỏ lấm tấm & bong sơn quanh mép vòm
  for (let i = 0; i < 240; i++) {
    const x = 44 + rand() * 424;
    const y = 52 + rand() * 68;
    const r = 1.2 + rand() * 4.5;
    const tone = rand();
    ctx.fillStyle =
      tone < 0.4
        ? `rgba(120, 40, 15, ${0.45 + rand() * 0.45})`
        : tone < 0.75
          ? `rgba(194, 88, 22, ${0.4 + rand() * 0.42})`
          : `rgba(82, 34, 16, ${0.45 + rand() * 0.4})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { srgb: true });
}

function buildBrushedMetal(isBump: boolean): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;

  // Nền nhôm phay xước bạc sáng
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (isBump) {
    grad.addColorStop(0, '#888888');
    grad.addColorStop(0.5, '#a8a8a8');
    grad.addColorStop(1, '#787878');
  } else {
    grad.addColorStop(0, '#cbd5e1');
    grad.addColorStop(0.32, '#f1f5f9');
    grad.addColorStop(0.62, '#cbd5e1');
    grad.addColorStop(1, '#94a3b8');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Vệt phay xước mảnh chạy ngang (brushed stainless steel)
  const rand = createSeededRandom(712);
  for (let y = 0; y < 256; y += 1) {
    const bright = rand() > 0.5;
    const alpha = 0.06 + rand() * 0.16;
    ctx.fillStyle = bright
      ? `rgba(255, 255, 255, ${alpha})`
      : `rgba(30, 41, 59, ${alpha * (isBump ? 1.15 : 0.75)})`;
    ctx.fillRect(0, y, 512, 1);
  }

  // 3 rãnh gân chống trượt dọc chạy suốt thanh nẹp bậc cửa
  const grooveRows = [64, 128, 192];
  for (const gy of grooveRows) {
    ctx.fillStyle = isBump ? '#2d2d2d' : 'rgba(51, 65, 85, 0.55)';
    ctx.fillRect(28, gy - 5, 456, 10);
    ctx.fillStyle = isBump ? '#e5e5e5' : 'rgba(248, 250, 252, 0.7)';
    ctx.fillRect(28, gy + 5, 456, 3);
  }

  return finalizeTexture(canvas, { srgb: !isBump });
}

function buildMirrorReflection(): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;

  // Bầu trời xanh trong + đường chân trời (khớp ảnh gương IMG_3742.jpg)
  const sky = ctx.createLinearGradient(0, 0, 0, 126);
  sky.addColorStop(0, '#2563eb');
  sky.addColorStop(0.55, '#60a5fa');
  sky.addColorStop(1, '#dbeafe');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 128);

  // Mây trắng mềm
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  const clouds = [
    [180, 44, 52, 16],
    [225, 38, 42, 14],
    [340, 52, 60, 15],
    [400, 46, 38, 12],
  ];
  for (const [x, y, rx, ry] of clouds) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hàng cây xanh ven đường bên phải
  ctx.fillStyle = '#15803d';
  const trees = [
    [275, 118, 24],
    [325, 108, 34],
    [388, 96, 44],
    [462, 86, 56],
  ];
  for (const [x, y, r] of trees) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#15803d';
  }

  // Mặt đường nhựa asphalt phối cảnh tụ về chân trời
  const roadGrad = ctx.createLinearGradient(0, 126, 0, 256);
  roadGrad.addColorStop(0, '#64748b');
  roadGrad.addColorStop(1, '#334155');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, 126, 512, 130);

  // Lề cỏ bên phải
  ctx.fillStyle = '#3f6212';
  ctx.beginPath();
  ctx.moveTo(260, 126);
  ctx.lineTo(512, 126);
  ctx.lineTo(512, 185);
  ctx.closePath();
  ctx.fill();

  // Vạch kẻ đường trắng phối cảnh
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(230, 128);
  ctx.lineTo(500, 238);
  ctx.stroke();

  ctx.setLineDash([16, 14]);
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(205, 130);
  ctx.lineTo(315, 254);
  ctx.stroke();
  ctx.setLineDash([]);

  // Mép hông thân xe màu bạc phản chiếu bên cạnh trái gương
  const flankGrad = ctx.createLinearGradient(0, 0, 130, 0);
  flankGrad.addColorStop(0, '#94a3b8');
  flankGrad.addColorStop(0.55, '#e2e8f0');
  flankGrad.addColorStop(1, '#475569');
  ctx.fillStyle = flankGrad;
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.quadraticCurveTo(105, 118, 122, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  // Đường cửa sổ tối trên hông xe phản chiếu
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(0, 52);
  ctx.quadraticCurveTo(64, 96, 86, 134);
  ctx.lineTo(0, 134);
  ctx.closePath();
  ctx.fill();

  return finalizeTexture(canvas, { srgb: true });
}

function buildRearDemisterLines(): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  ctx.clearRect(0, 0, 512, 256);

  // 2 thanh dẫn điện đứng hai bên mép kính
  ctx.strokeStyle = '#c2410c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(34, 24);
  ctx.lineTo(34, 232);
  ctx.moveTo(478, 24);
  ctx.lineTo(478, 232);
  ctx.stroke();

  // 11 dây sấy nhiệt mảnh màu cam nâu ngang kính sau (heated rear window demister)
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 2.6;
  const rows = 11;
  for (let i = 0; i < rows; i++) {
    const y = 26 + (i * 204) / (rows - 1);
    ctx.beginPath();
    ctx.moveTo(34, y);
    ctx.lineTo(478, y);
    ctx.stroke();
  }

  return finalizeTexture(canvas, { srgb: true });
}

function buildRearFrost(): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  ctx.clearRect(0, 0, 512, 256);

  // Mảng sương giá lạnh phủ đều, dày hơn ở rìa kính
  const edgeGrad = ctx.createRadialGradient(256, 128, 35, 256, 128, 275);
  edgeGrad.addColorStop(0, 'rgba(224, 242, 254, 0.36)');
  edgeGrad.addColorStop(0.55, 'rgba(240, 249, 255, 0.62)');
  edgeGrad.addColorStop(1, 'rgba(248, 250, 252, 0.88)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, 512, 256);

  // Tinh thể băng tuyết nhỏ li ti tạo cảm giác frost thật
  const rand = createSeededRandom(1018);
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const r = 1.5 + rand() * 7.5;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.14 + rand() * 0.34})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Một vài nhánh tinh thể sương giá quanh góc kính
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 48; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const len = 8 + rand() * 18;
    const ang = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  return finalizeTexture(canvas, { srgb: true });
}

function buildLicensePlate(): THREE.CanvasTexture | null {
  const pair = makeCanvas(256, 96);
  if (!pair) return null;
  const { canvas, ctx } = pair;

  // Nền biển số trắng sạch có viền mảnh (khớp khung biển số trắng trên IMG_3738.jpg)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 96);

  // Viền đen bo ngoài
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);

  // Gợi ý vạch xanh nhỏ chuẩn biển số châu Âu ở mép trái nhưng giữ sạch gọn
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(8, 8, 20, 80);

  return finalizeTexture(canvas, { srgb: true });
}

function createTextureByKey(key: ProceduralTextureKey): THREE.CanvasTexture | null {
  switch (key) {
    case 'tyreTreadColor':
      return buildTyreTread(false);
    case 'tyreTreadBump':
      return buildTyreTread(true);
    case 'hexGrilleColor':
      return buildHexGrille(false);
    case 'hexGrilleBump':
      return buildHexGrille(true);
    case 'bumperScuffMap':
      return buildBumperScuff();
    case 'wingScratchMap':
      return buildWingScratch();
    case 'rustEdgeMap':
      return buildRustEdge();
    case 'brushedMetalColor':
      return buildBrushedMetal(false);
    case 'brushedMetalBump':
      return buildBrushedMetal(true);
    case 'mirrorReflectionMap':
      return buildMirrorReflection();
    case 'rearDemisterLines':
      return buildRearDemisterLines();
    case 'rearFrostMap':
      return buildRearFrost();
    case 'licensePlateMap':
      return buildLicensePlate();
  }
}

/**
 * Kho texture procedural theo vòng đời từng rig 3D:
 * - Tái sử dụng cache toàn cục (không vẽ lại canvas khi chuyển bộ phận/target)
 * - Đếm tham chiếu (ref-count) để tự động gọi texture.dispose() sạch GPU khi rig unmount.
 */
export class ProceduralTextureScope {
  private readonly acquired = new Set<ProceduralTextureKey>();

  get(key: ProceduralTextureKey): THREE.CanvasTexture | null {
    const existing = textureCache.get(key);
    if (existing) {
      if (!this.acquired.has(key)) {
        existing.refs += 1;
        this.acquired.add(key);
      }
      return existing.texture;
    }

    const created = createTextureByKey(key);
    if (!created) return null;
    textureCache.set(key, { texture: created, refs: 1 });
    this.acquired.add(key);
    return created;
  }

  dispose(): void {
    this.acquired.forEach((key) => {
      const entry = textureCache.get(key);
      if (!entry) return;
      entry.refs -= 1;
      if (entry.refs <= 0) {
        entry.texture.dispose();
        textureCache.delete(key);
      }
    });
    this.acquired.clear();
  }
}

/** Dọn toàn bộ cache texture procedural nếu cần thu hồi VRAM khẩn cấp */
export function disposeAllProceduralTextures(): void {
  textureCache.forEach((entry) => entry.texture.dispose());
  textureCache.clear();
}
