import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ARModelType } from '@/data/arVocabulary';
import type { ARModelRig } from './models/modelUtils';
import {
  createDrivetrainModel,
  createEngineBayModel,
  createEngineLayoutsModel,
  createGDICylinderModel,
  createV8EngineModel,
} from './models/engineModels';
import {
  createCarDimensionsModel,
  createCarExteriorModel,
  createCarInteriorModel,
  createCarTypesModel,
  createFuelCellCarModel,
  createInstrumentPanelModel,
  createSafetyAirbagModel,
  createSpaceFrameModel,
} from './models/vehicleModels';

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((mat) => {
      Object.values(mat).forEach((val) => {
        if (val instanceof THREE.Texture) val.dispose();
      });
      mat.dispose();
    });
  });
}

/**
 * Dựng mô hình 3D AR chuyển động theo đúng loại sơ đồ từ vựng (KHÔNG chiếu lại ảnh phẳng 2D).
 */
export function createProceduralARModel(modelType: ARModelType): ARModelRig {
  switch (modelType) {
    case 'carTypes':
      return createCarTypesModel();
    case 'carExteriorFront':
      return createCarExteriorModel('front');
    case 'carExteriorRear':
      return createCarExteriorModel('rear');
    case 'carInterior':
      return createCarInteriorModel();
    case 'instrumentPanel':
      return createInstrumentPanelModel();
    case 'drivetrain':
      return createDrivetrainModel();
    case 'v8Engine':
      return createV8EngineModel();
    case 'engineLayouts':
      return createEngineLayoutsModel();
    case 'gdiCylinder':
      return createGDICylinderModel();
    case 'carDimensions':
      return createCarDimensionsModel();
    case 'spaceFrame':
      return createSpaceFrameModel();
    case 'safetyAirbag':
      return createSafetyAirbagModel();
    case 'fuelCellCar':
      return createFuelCellCarModel();
    case 'engineBayA':
      return createEngineBayModel('A');
    case 'engineBayB':
      return createEngineBayModel('B');
  }
}

/**
 * Factory thống nhất: nếu trang có gắn đường dẫn file .glb trong public/models/ thì thử tải bằng GLTFLoader
 * (tự căn giữa + chuẩn hóa tỷ lệ + chạy animation có sẵn trong file GLB);
 * nếu chưa có file .glb hoặc tải lỗi 404 thì lập tức dùng mô hình 3D AR chuyển động tương ứng.
 */
export async function loadARModel(
  modelType: ARModelType,
  glbUrl?: string
): Promise<ARModelRig> {
  if (glbUrl) {
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(glbUrl);
      const sceneRoot = gltf.scene;

      // Chuẩn hóa kích thước về ~0.85 đơn vị và đưa tâm về gốc tọa độ
      const box = new THREE.Box3().setFromObject(sceneRoot);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = 0.85 / maxDim;

      sceneRoot.scale.setScalar(scale);
      sceneRoot.position.sub(center.multiplyScalar(scale));

      const root = new THREE.Group();
      root.add(sceneRoot);

      let mixer: THREE.AnimationMixer | null = null;
      if (gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(sceneRoot);
        gltf.animations.forEach((clip) => mixer!.clipAction(clip).play());
      }

      let lastTime = 0;
      return {
        root,
        update: (elapsedTime) => {
          const dt = Math.max(0, Math.min(0.1, elapsedTime - lastTime));
          lastTime = elapsedTime;
          mixer?.update(dt);
        },
        dispose: () => {
          mixer?.stopAllAction();
          disposeObject3D(root);
        },
      };
    } catch {
      // Fallback sang mô hình 3D chuyển động thủ công không gây lỗi 404
    }
  }

  return createProceduralARModel(modelType);
}
