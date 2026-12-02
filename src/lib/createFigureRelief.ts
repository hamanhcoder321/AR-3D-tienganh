import * as THREE from 'three';

export interface FigureRelief {
  root: THREE.Group;
  dispose: () => void;
}

const SEGMENTS_X = 96;
const RELIEF_DEPTH = 0.1; // độ nổi tối đa (đơn vị = chiều rộng hình)

/** Thu nhỏ + làm mờ ảnh thành bản đồ độ cao: vùng sáng nổi lên, vùng tối lõm xuống (không bị gai nhiễu). */
function createHeightMap(image: CanvasImageSource & { width: number; height: number }): THREE.CanvasTexture {
  const w = 128;
  const h = Math.max(8, Math.round((w * image.height) / image.width));
  const small = document.createElement('canvas');
  small.width = w;
  small.height = h;
  const ctx = small.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D không khả dụng');
  ctx.filter = 'grayscale(1) blur(1.5px) contrast(1.1)';
  ctx.drawImage(image, 0, 0, w, h);
  const tex = new THREE.CanvasTexture(small);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Dựng "phù điêu 3D" từ CHÍNH tấm hình trong PDF: tấm hình nổi lên khỏi trang, độ sâu lấy từ độ sáng của ảnh.
 * Hình hiển thị giống hệt hình gốc nên không thể khác với ảnh trong sách. Kích thước: rộng 1, cao `aspect`
 * (khớp đơn vị của anchor MindAR, trùng khít vị trí hình trên trang).
 */
export async function createFigureRelief(url: string, aspect: number): Promise<FigureRelief> {
  const texture = await new THREE.TextureLoader().loadAsync(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const heightMap = createHeightMap(texture.image as HTMLImageElement);

  const segY = Math.max(8, Math.round(SEGMENTS_X * aspect));
  const geometry = new THREE.PlaneGeometry(1, aspect, SEGMENTS_X, segY);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    displacementMap: heightMap,
    displacementScale: RELIEF_DEPTH,
    displacementBias: 0,
    roughness: 0.9,
    metalness: 0,
    // Tự phát sáng bằng chính ảnh để màu giữ nguyên như hình gốc, bất kể ánh sáng
    emissive: new THREE.Color(0xffffff),
    emissiveMap: texture,
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide,
  });

  const root = new THREE.Group();
  root.add(new THREE.Mesh(geometry, material));

  return {
    root,
    dispose: () => {
      geometry.dispose();
      material.dispose();
      texture.dispose();
      heightMap.dispose();
    },
  };
}
