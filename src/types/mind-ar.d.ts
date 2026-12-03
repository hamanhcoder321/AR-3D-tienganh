declare module 'mind-ar/dist/mindar-image-three.prod.js' {
  import type { Group, PerspectiveCamera, Scene, WebGLRenderer } from 'three';

  export interface MindARAnchor {
    group: Group;
    targetIndex: number;
    visible: boolean;
    onTargetFound: (() => void) | null;
    onTargetLost: (() => void) | null;
    onTargetUpdate: (() => void) | null;
  }

  export interface MindARThreeOptions {
    container: HTMLElement;
    imageTargetSrc: string;
    maxTrack?: number;
    uiLoading?: 'yes' | 'no';
    uiScanning?: 'yes' | 'no';
    uiError?: 'yes' | 'no';
    filterMinCF?: number | null;
    filterBeta?: number | null;
    warmupTolerance?: number | null;
    missTolerance?: number | null;
    userDeviceId?: string | null;
    environmentDeviceId?: string | null;
  }

  export interface MindARFilter {
    minCutOff: number;
    beta: number;
    reset(): void;
    filter(t: number, x: number[]): number[];
  }

  export interface MindARTrackingState {
    showing: boolean;
    isTracking: boolean;
    currentModelViewTransform: number[][] | null;
    trackCount: number;
    trackMiss: number;
    filter: MindARFilter;
  }

  export interface MindARCropDetector {
    width: number;
    height: number;
    cropSize: number;
    lastRandomIndex: number;
    detect(inputImageT: unknown): { featurePoints: unknown[]; debugExtra?: unknown };
    detectMoving(inputImageT: unknown): { featurePoints: unknown[]; debugExtra?: unknown };
  }

  export interface MindARDisposableTensor {
    dispose?: () => void;
  }

  export interface MindARTracker {
    featurePointsListT?: MindARDisposableTensor[];
    imagePixelsListT?: MindARDisposableTensor[];
    imagePropertiesListT?: MindARDisposableTensor[];
  }

  export interface MindARUpdateEvent {
    type: 'updateMatrix' | 'processDone';
    targetIndex?: number;
    worldMatrix?: number[] | null;
  }

  export interface MindARController {
    inputWidth: number;
    inputHeight: number;
    maxTrack: number;
    filterMinCF: number;
    filterBeta: number;
    warmupTolerance: number;
    missTolerance: number;
    processingVideo: boolean;
    interestedTargetIndex: number;
    markerDimensions: Array<[number, number]> | null;
    trackingStates: MindARTrackingState[];
    cropDetector?: MindARCropDetector;
    tracker?: MindARTracker;
    onUpdate: ((data: MindARUpdateEvent) => void) | null;
    _workerMatch?: (
      featurePoints: unknown,
      targetIndexes: number[]
    ) => Promise<{
      targetIndex: number;
      modelViewTransform: number[][] | null;
      debugExtra?: unknown;
    }>;
    processVideo(input: HTMLVideoElement): void;
    stopProcessVideo(): void;
    dispose(): void;
  }

  export class MindARThree {
    constructor(options: MindARThreeOptions);
    container: HTMLElement;
    renderer: WebGLRenderer;
    cssRenderer?: { domElement: HTMLElement };
    scene: Scene;
    camera: PerspectiveCamera;
    video: HTMLVideoElement | null;
    anchors: MindARAnchor[];
    shouldFaceUser: boolean;
    userDeviceId: string | null;
    environmentDeviceId: string | null;
    controller: MindARController;
    addAnchor(targetIndex: number): MindARAnchor;
    start(): Promise<void>;
    stop(): void;
    resize(): void;
    _startVideo(): Promise<void>;
    _startAR(): Promise<void>;
  }
}
