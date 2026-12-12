import type { ARModelType } from '@/lib/constants/vocabulary';
import {
  enhanceProceduralRig,
  loadConfiguredModel3D,
  loadGLTFModelRig,
} from '@/lib/models/modelLoader';
import type { ARContentItem } from '@/lib/ar/contentManager';
import {
  setupStudioLighting,
  type ARModelRig,
  type StudioLightingHandle,
  type StudioLightingOptions,
} from '@/lib/models/modelUtils';
export { setupStudioLighting, type StudioLightingHandle, type StudioLightingOptions };
import {
  createDrivetrainModel,
  createEngineBayModel,
  createEngineLayoutsModel,
  createGDICylinderModel,
  createV8EngineModel,
} from '@/lib/models/engineModels';
import { createExteriorPartShowcaseModel } from '@/lib/models/exteriorPartModels';
import {
  createCarDimensionsModel,
  createCarExteriorModel,
  createCarInteriorModel,
  createCarTypesModel,
  createFuelCellCarModel,
  createInstrumentPanelModel,
  createSafetyAirbagModel,
  createSpaceFrameModel,
} from '@/lib/models/vehicleModels';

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
    case 'exteriorPartShowcase':
      return createExteriorPartShowcaseModel();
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
 * Factory thống nhất: ưu tiên tải mô hình GLB/GLTF (hỗ trợ Draco & Meshopt) qua ARContentItem
 * hoặc glbUrl; fallback an toàn sang mô hình 3D chuyển động sẵn có trong dự án.
 */
export async function loadARModel(
  modelType: ARModelType,
  glbUrl?: string,
  contentItem?: ARContentItem | null,
  signal?: AbortSignal
): Promise<ARModelRig> {
  if (contentItem) {
    return loadConfiguredModel3D(
      {
        ...contentItem,
        src: contentItem.src || glbUrl,
        fallbackProceduralType: contentItem.fallbackProceduralType ?? modelType,
      },
      createProceduralARModel,
      signal
    );
  }

  if (glbUrl) {
    try {
      return await loadGLTFModelRig({ url: glbUrl, signal });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      // Fallback sang mô hình 3D chuyển động sẵn có nếu file .glb chưa được đưa vào public/models/
    }
  }

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const rig = createProceduralARModel(modelType);
  const dt = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
  return enhanceProceduralRig(rig, dt);
}
