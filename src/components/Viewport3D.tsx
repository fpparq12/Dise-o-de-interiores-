import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  Eye,
  EyeOff,
  Footprints,
  Layers,
  Maximize2,
  Pause,
  Play,
  Plus,
  Ruler,
  Square,
  Trash2,
  Video,
} from 'lucide-react';
import {
  AxisLock,
  CADEntity,
  CADTag,
  CadReference,
  CameraPreset,
  ComponentEntity,
  ComponentPresetId,
  DimensionAnnotation,
  ExtrusionEntity,
  FloorLevel,
  FloorplanReferenceImage,
  InferenceSnap,
  LevelFilterMode,
  LineEntity,
  ModelSettings,
  RenderAtmosphere,
  SceneBookmark,
  SectionPlaneState,
  ShadowSettings,
  StyleSettings,
  ToolId,
  Vec3,
  ViewMode,
  WorkingScale,
} from '../types/cad';
import {
  buildComponentMeshGroup,
  buildExtrusionGeometry,
  buildWallWithOpeningsGroup,
  COMPONENT_PRESET_META,
  computeEntityMetrics,
  computeWallOpeningsForWall,
  getWallDimensions,
  isWallOpeningPreset,
  offsetPolygon2D,
} from '../engine/geometry';
import { createThreeMaterial } from '../engine/materials';
import {
  preparePhotorealisticRenderRig,
  renderPhotorealisticHighRes,
} from '../engine/renderStudio';
import {
  applyPushPullDelta,
  ARCHITECTURAL_SCALES,
  collectSnapCandidates,
  formatMeasurement,
  getScaleMeta,
  resolveInference,
  SnapCandidate,
} from '../engine/inference';

export interface Viewport3DHandle {
  applyCameraPreset: (preset: CameraPreset) => void;
  zoomExtents: () => void;
  focusEntity: (id: string) => void;
  flyToCamera: (pos: Vec3, target: Vec3, orthographic: boolean) => void;
  getCameraState: () => { position: Vec3; target: Vec3; orthographic: boolean };
  captureScreenshot: () => string | null;
  captureHighResRender: (opts: {
    width: number;
    height: number;
    atmosphere: RenderAtmosphere;
  }) => string | null;
  capturePanorama360: (opts: { atmosphere: RenderAtmosphere }) => string | null;
  startVirtualTour: () => void;
  stopVirtualTour: () => void;
  captureVirtualTour: (opts: {
    atmosphere: RenderAtmosphere;
  }) => { dataUrl: string; tourFrames: string[] } | null;
  getSceneEntitiesGroup: () => THREE.Group | null;
  applyVcbCommand: (raw: string) => boolean;
}

interface Viewport3DProps {
  entities: CADEntity[];
  dimensions: DimensionAnnotation[];
  tags: CADTag[];
  scenes: SceneBookmark[];
  selectedIds: string[];
  activeTool: ToolId;
  activeMaterialId: string;
  pendingPresetId: ComponentPresetId | null;
  viewMode: ViewMode;
  levels: FloorLevel[];
  activeLevelId: string;
  levelFilterMode: LevelFilterMode;
  floorplanImage: FloorplanReferenceImage | null | undefined;
  styleSettings: StyleSettings;
  shadowSettings: ShadowSettings;
  sectionPlane: SectionPlaneState;
  modelSettings: ModelSettings;
  orthographic: boolean;
  cadReference?: CadReference | null;
  onOpenCadScaleModal?: () => void;
  onUpdateCadReference?: (patch: Partial<CadReference> | null) => void;
  onSelectIds: (ids: string[]) => void;
  onAddEntity: (entity: CADEntity, selectNew?: boolean) => void;
  onBatchAddEntities: (entities: CADEntity[]) => void;
  onUpdateEntity: (entity: CADEntity, pushHistory?: boolean) => void;
  onDeleteEntity: (id: string) => void;
  onAddDimension: (dim: DimensionAnnotation) => void;
  onDeleteDimension: (id: string) => void;
  onToggleOrthographic: (ortho: boolean) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onSelectLevel: (levelId: string) => void;
  onAddLevel: () => void;
  onDeleteLevel: (levelId: string) => void;
  onUpdateLevelHeight: (levelId: string, height: number) => void;
  onChangeLevelFilterMode: (mode: LevelFilterMode) => void;
  onUpdateModelSettings?: (patch: Partial<ModelSettings>) => void;
  onTourStateChange?: (active: boolean) => void;
  onStatusUpdate: (info: {
    vcbLabel: string;
    vcbValue: string;
    cursorPos: Vec3 | null;
    inferenceLabel: string;
    axisLock: AxisLock;
  }) => void;
}

const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpV3 = new THREE.Vector3();
const _tmpQ = new THREE.Quaternion();

interface ProjectedDim {
  id: string;
  x: number;
  y: number;
  text: string;
  visible: boolean;
  isArea?: boolean;
}

export const Viewport3D = React.forwardRef<Viewport3DHandle, Viewport3DProps>((props, ref) => {
  const {
    entities,
    dimensions,
    tags,
    selectedIds,
    activeTool,
    activeMaterialId,
    pendingPresetId,
    viewMode,
    levels,
    activeLevelId,
    levelFilterMode,
    floorplanImage,
    styleSettings,
    shadowSettings,
    sectionPlane,
    modelSettings,
    orthographic,
    cadReference,
    onOpenCadScaleModal,
    onUpdateCadReference,
    onSelectIds,
    onAddEntity,
    onBatchAddEntities,
    onUpdateEntity,
    onDeleteEntity,
    onAddDimension,
    onDeleteDimension,
    onChangeViewMode,
    onSelectLevel,
    onAddLevel,
    onDeleteLevel,
    onUpdateLevelHeight,
    onChangeLevelFilterMode,
    onUpdateModelSettings,
    onStatusUpdate,
  } = props;

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [tourPaused, setTourPaused] = useState(false);
  const [tourSpeed, setTourSpeed] = useState<0.5 | 1 | 2>(1);
  const [levelsMenuOpen, setLevelsMenuOpen] = useState(false);
  const [viewportScaleMenuOpen, setViewportScaleMenuOpen] = useState(false);
  const [hoverTooltip, setHoverTooltip] = useState<{
    x: number;
    y: number;
    snap: InferenceSnap;
  } | null>(null);
  const [projectedDims, setProjectedDims] = useState<ProjectedDim[]>([]);

  const activeLevelIndex = Math.max(
    0,
    levels.findIndex((l) => l.id === activeLevelId)
  );
  const activeLevel = levels[activeLevelIndex] ?? levels[0];
  const prevLevelElevRef = useRef<number>(activeLevel?.elevation ?? 0);
  const prevViewModeRef = useRef<ViewMode>(viewMode);

  // Latest props ref so Three.js event handlers never go stale
  const propsRef = useRef(props);
  propsRef.current = props;

  // Engine refs
  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    perspCamera: THREE.PerspectiveCamera;
    orthoCamera: THREE.OrthographicCamera;
    activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
    orbit: OrbitControls;
    transform: TransformControls;
    entitiesGroup: THREE.Group;
    dimensionsGroup: THREE.Group;
    previewGroup: THREE.Group;
    axesGroup: THREE.Group;
    gridHelper: THREE.GridHelper;
    groundShadowMesh: THREE.Mesh;
    floorplanMesh: THREE.Mesh;
    sunLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    clipPlane: THREE.Plane;
    sectionVisualGroup: THREE.Group;
    snapIndicator: THREE.Mesh;
    isSoftwareGl: boolean;
    requestRender: () => void;
    cameraAnim: {
      active: boolean;
      targetPos: THREE.Vector3;
      targetLook: THREE.Vector3;
    };
    tourState: {
      active: boolean;
      paused: boolean;
      progress: number;
      speed: number;
      curve: THREE.CatmullRomCurve3 | null;
      centerLook: THREE.Vector3;
    };
    walkState: {
      active: boolean;
      yaw: number;
      pitch: number;
      eyeHeightOffset: number;
      keys: Set<string>;
      dragging: boolean;
      lastX: number;
      lastY: number;
      prevFov: number;
      hudForward: number;
      hudStrafe: number;
    };
    snapCandidates: SnapCandidate[];
    axisLock: AxisLock;
    // Interactive tool state
    drawPoints: THREE.Vector3[];
    wallStart: THREE.Vector3 | null;
    roomStart: THREE.Vector3 | null;
    holeStart: THREE.Vector3 | null;
    placementRotationY: number;
    previewHiddenWallId: string | null;
    lastPlacementCursor: THREE.Vector3 | null;
    rectStart: { point: THREE.Vector3; normal: THREE.Vector3 } | null;
    circleCenter: { point: THREE.Vector3; normal: THREE.Vector3 } | null;
    arcState: { start: THREE.Vector3; end?: THREE.Vector3 } | null;
    tapeStart: THREE.Vector3 | null;
    dimStart: THREE.Vector3 | null;
    pushPullState: {
      entity: ExtrusionEntity;
      normal: THREE.Vector3;
      startMouseY: number;
      startWorldPoint: THREE.Vector3;
      currentDelta: number;
      camPlane: THREE.Plane;
    } | null;
    offsetState: {
      entity: ExtrusionEntity;
      center: THREE.Vector3;
      startDist: number;
      currentOffset: number;
    } | null;
    transformDragging: boolean;
    transformCommitted: boolean;
    transformStartPos: THREE.Vector3;
    directMoveState: {
      entityId: string;
      origPos: THREE.Vector3;
      startGroundPt: THREE.Vector3;
      startClientX: number;
      startClientY: number;
      active: boolean;
      moved: boolean;
      lastDelta: THREE.Vector3;
    } | null;
    lastOperation:
      | { type: 'extrude'; entityId: string; normal: Vec3 }
      | { type: 'rect'; normal: Vec3; start: Vec3 }
      | { type: 'circle'; normal: Vec3; center: Vec3 }
      | { type: 'line'; start: Vec3; dir: Vec3 }
      | { type: 'move'; entityId: string; dir: Vec3 }
      | null;
  } | null>(null);

  // Helper to update sun position from shadowSettings
  const updateSunLight = (
    sun: THREE.DirectionalLight,
    settings: ShadowSettings
  ) => {
    // Map timeOfDay (6..20) to elevation angle & azimuth
    const t = Math.max(6, Math.min(20, settings.timeOfDay));
    const norm = (t - 6) / 14; // 0..1
    const elevation = Math.sin(norm * Math.PI) * 1.15 + 0.18; // radians
    const azimuth = (norm - 0.5) * Math.PI * 1.35 + ((settings.dayOfYear % 365) / 365 - 0.5) * 0.4;

    const dist = 28;
    const x = Math.sin(azimuth) * Math.cos(elevation) * dist;
    const y = Math.sin(elevation) * dist;
    const z = Math.cos(azimuth) * Math.cos(elevation) * dist;
    sun.position.set(x, y, z);
    sun.intensity = settings.enabled ? 1.45 + settings.darkness * 0.45 : 1.3;
    sun.castShadow = settings.enabled;
  };

  // Initialize WebGL Scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const aspect = width / height;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(propsRef.current.styleSettings.skyColor);
    scene.fog = new THREE.FogExp2(propsRef.current.styleSettings.skyColor, 0.0085);

    // Studio RoomEnvironment PMREM reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Cameras
    const perspCamera = new THREE.PerspectiveCamera(42, aspect, 0.1, 400);
    perspCamera.position.set(11.5, 8.2, 12.2);

    const frustumSize = 14;
    const orthoCamera = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      -frustumSize / 2,
      -200,
      400
    );
    orthoCamera.position.copy(perspCamera.position);
    orthoCamera.zoom = 1;

    const activeCamera = propsRef.current.orthographic ? orthoCamera : perspCamera;

    // 3-Point Warm/Cool Architectural Lighting
    const hemiLight = new THREE.HemisphereLight('#DCE9F7', '#B6ADA2', 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFF6E8', 1.75);
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 90;
    const d = 16;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    updateSunLight(sunLight, propsRef.current.shadowSettings);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#D2E4FF', 0.45);
    rimLight.position.set(-14, 9, -16);
    scene.add(rimLight);

    // Ground shadow catcher
    const groundShadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.ShadowMaterial({ opacity: 0.18 })
    );
    groundShadowMesh.rotation.x = -Math.PI / 2;
    groundShadowMesh.position.y = -0.003;
    groundShadowMesh.receiveShadow = true;
    groundShadowMesh.userData.isHelper = true;
    scene.add(groundShadowMesh);

    // Reference Floorplan Image Mesh (for blueprint tracing)
    const floorplanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    floorplanMesh.rotation.x = -Math.PI / 2;
    floorplanMesh.position.y = -0.001;
    floorplanMesh.visible = false;
    floorplanMesh.userData.isHelper = true;
    scene.add(floorplanMesh);

    // Architectural Grid
    const gridHelper = new THREE.GridHelper(60, 60, '#C8D0DC', '#E2E7EE');
    gridHelper.position.y = -0.002;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.75;
    gridHelper.userData.isHelper = true;
    scene.add(gridHelper);

    // SketchUp Colored Axes Group (Red=X, Green=Z depth, Blue=Y vertical)
    const axesGroup = new THREE.Group();
    const makeAxisLine = (
      start: THREE.Vector3,
      end: THREE.Vector3,
      color: string,
      dashed = false
    ) => {
      const g = new THREE.BufferGeometry().setFromPoints([start, end]);
      const mat = dashed
        ? new THREE.LineDashedMaterial({ color, dashSize: 0.35, gapSize: 0.25, opacity: 0.55, transparent: true })
        : new THREE.LineBasicMaterial({ color });
      const l = new THREE.Line(g, mat);
      if (dashed) l.computeLineDistances();
      return l;
    };
    axesGroup.add(makeAxisLine(new THREE.Vector3(0, 0.002, 0), new THREE.Vector3(30, 0.002, 0), '#DC2626'));
    axesGroup.add(makeAxisLine(new THREE.Vector3(0, 0.002, 0), new THREE.Vector3(-30, 0.002, 0), '#DC2626', true));
    axesGroup.add(makeAxisLine(new THREE.Vector3(0, 0.002, 0), new THREE.Vector3(0, 0.002, 30), '#16A34A'));
    axesGroup.add(makeAxisLine(new THREE.Vector3(0, 0.002, 0), new THREE.Vector3(0, 0.002, -30), '#16A34A', true));
    axesGroup.add(makeAxisLine(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 20, 0), '#2563EB'));
    axesGroup.add(makeAxisLine(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -10, 0), '#2563EB', true));
    scene.add(axesGroup);

    // Scene containers
    const entitiesGroup = new THREE.Group();
    scene.add(entitiesGroup);

    const dimensionsGroup = new THREE.Group();
    scene.add(dimensionsGroup);

    const previewGroup = new THREE.Group();
    scene.add(previewGroup);

    // Section Plane & visual frame
    const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);
    const sectionVisualGroup = new THREE.Group();
    const secPlaneGeo = new THREE.PlaneGeometry(14, 14);
    const secEdges = new THREE.EdgesGeometry(secPlaneGeo);
    const secFrame = new THREE.LineSegments(
      secEdges,
      new THREE.LineBasicMaterial({ color: '#D97706' })
    );
    const secFill = new THREE.Mesh(
      secPlaneGeo,
      new THREE.MeshBasicMaterial({
        color: '#F59E0B',
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    secFill.userData.isHelper = true;
    sectionVisualGroup.add(secFrame, secFill);
    sectionVisualGroup.visible = false;
    scene.add(sectionVisualGroup);

    // Inference snap sphere indicator
    const snapIndicator = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 14, 14),
      new THREE.MeshBasicMaterial({ color: '#16A34A', depthTest: false })
    );
    snapIndicator.renderOrder = 999;
    snapIndicator.visible = false;
    snapIndicator.userData.isHelper = true;
    scene.add(snapIndicator);

    // Controls
    const orbit = new OrbitControls(activeCamera, renderer.domElement);
    orbit.target.set(0, 1.4, 0);
    orbit.enableDamping = !isSoftwareGl;
    orbit.dampingFactor = 0.08;
    orbit.maxDistance = 120;
    orbit.minDistance = 0.8;
    orbit.mouseButtons = {
      LEFT: null as unknown as THREE.MOUSE,
      MIDDLE: THREE.MOUSE.ROTATE,
      RIGHT: THREE.MOUSE.PAN,
    };

    const transform = new TransformControls(activeCamera, renderer.domElement);
    transform.setSize(0.85);
    const transformHelper = transform.getHelper();
    scene.add(transformHelper);

    // Coalesced On-Demand Render Loop with Software WebGL pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    const clock = new THREE.Clock();

    const cameraAnim = {
      active: false,
      targetPos: new THREE.Vector3(),
      targetLook: new THREE.Vector3(),
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const updateProjectedDimensions = (cam: THREE.Camera) => {
      const dims = propsRef.current.dimensions;
      const show = propsRef.current.styleSettings.showDimensions;
      const is2D = propsRef.current.viewMode === '2d';
      const visibleTags = new Set(
        propsRef.current.tags.filter((t) => t.visible).map((t) => t.id)
      );
      const w = renderer.domElement.clientWidth;
      const h = renderer.domElement.clientHeight;
      const next: ProjectedDim[] = [];

      if (show && dims.length > 0) {
        for (const dim of dims) {
          if (!visibleTags.has(dim.tagId)) continue;
          const p1 = _tmpV1.set(
            dim.start.x + dim.offset.x,
            dim.start.y + dim.offset.y,
            dim.start.z + dim.offset.z
          );
          const p2 = _tmpV2.set(
            dim.end.x + dim.offset.x,
            dim.end.y + dim.offset.y,
            dim.end.z + dim.offset.z
          );
          const mid = _tmpV3.addVectors(p1, p2).multiplyScalar(0.5);
          const dist = Math.hypot(
            dim.end.x - dim.start.x,
            dim.end.y - dim.start.y,
            dim.end.z - dim.start.z
          );
          mid.project(cam);
          const inFront = mid.z < 1 && mid.z > -1;
          next.push({
            id: dim.id,
            x: ((mid.x + 1) / 2) * w,
            y: ((-mid.y + 1) / 2) * h,
            text: formatMeasurement(dist, propsRef.current.modelSettings.units),
            visible: inFront,
          });
        }
      }

      if (is2D) {
        for (const ent of propsRef.current.entities) {
          if (
            ent.kind === 'extrusion' &&
            ent.visible &&
            visibleTags.has(ent.tagId) &&
            ent.archRole === 'floor'
          ) {
            const metrics = computeEntityMetrics(ent);
            const floorArea = metrics.width * metrics.depth;
            if (floorArea > 0.25) {
              const p = _tmpV1.set(ent.position.x, ent.position.y + 0.15, ent.position.z);
              p.project(cam);
              next.push({
                id: `area_${ent.id}`,
                x: ((p.x + 1) / 2) * w,
                y: ((-p.y + 1) / 2) * h,
                text: `${ent.name} · ${floorArea.toFixed(1)} m²`,
                visible: p.z < 1 && p.z > -1,
                isArea: true,
              });
            }
          }
        }
      }

      setProjectedDims(next);
    };

    const tourState = {
      active: false,
      paused: false,
      progress: 0,
      speed: 1,
      curve: null as THREE.CatmullRomCurve3 | null,
      centerLook: new THREE.Vector3(0, 1.4, 0),
    };

    const walkState = {
      active: false,
      yaw: 0,
      pitch: 0,
      eyeHeightOffset: 1.65,
      keys: new Set<string>(),
      dragging: false,
      lastX: 0,
      lastY: 0,
      prevFov: 42,
      hudForward: 0,
      hudStrafe: 0,
    };
    const walkRaycaster = new THREE.Raycaster();
    const walkEuler = new THREE.Euler(0, 0, 0, 'YXZ');

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const delta = Math.min(clock.getDelta(), 0.1);
        const eng = engineRef.current;
        const cam = eng ? eng.activeCamera : activeCamera;

        if (walkState.active) {
          const curLevels = propsRef.current.levels;
          const curLvl =
            curLevels.find((l) => l.id === propsRef.current.activeLevelId) ?? curLevels[0];
          const baseElev = curLvl?.elevation ?? 0;

          let moveFwd = walkState.hudForward;
          let moveRight = walkState.hudStrafe;
          if (walkState.keys.has('w') || walkState.keys.has('arrowup')) moveFwd += 1;
          if (walkState.keys.has('s') || walkState.keys.has('arrowdown')) moveFwd -= 1;
          if (walkState.keys.has('d') || walkState.keys.has('arrowright')) moveRight += 1;
          if (walkState.keys.has('a') || walkState.keys.has('arrowleft')) moveRight -= 1;

          const fast = walkState.keys.has('shift');
          const speed = (fast ? 6.8 : 3.6) * delta;

          if (moveFwd !== 0 || moveRight !== 0) {
            const len = Math.hypot(moveFwd, moveRight) || 1;
            const nf = moveFwd / len;
            const nr = moveRight / len;
            const sinY = Math.sin(walkState.yaw);
            const cosY = Math.cos(walkState.yaw);
            // Forward is (-sinY, -cosY), Right is (cosY, -sinY)
            perspCamera.position.x += (-sinY * nf + cosY * nr) * speed;
            perspCamera.position.z += (-cosY * nf - sinY * nr) * speed;
            renderDirty = true;
          }

          // Smooth floor/slab elevation stepping on active level
          walkRaycaster.set(
            new THREE.Vector3(perspCamera.position.x, baseElev + 1.35, perspCamera.position.z),
            new THREE.Vector3(0, -1, 0)
          );
          walkRaycaster.far = 2.0;
          const floorHits = walkRaycaster.intersectObjects(entitiesGroup.children, true);
          let supportY = baseElev;
          for (const fh of floorHits) {
            if (fh.object.userData.isEdge || fh.object instanceof THREE.Line || fh.object instanceof THREE.LineSegments) {
              continue;
            }
            if (fh.point.y >= baseElev - 0.15 && fh.point.y <= baseElev + 1.25) {
              supportY = fh.point.y;
              break;
            }
          }
          const targetEyeY = supportY + walkState.eyeHeightOffset;
          perspCamera.position.y = THREE.MathUtils.lerp(perspCamera.position.y, targetEyeY, Math.min(1, delta * 12 + 0.25));
          if (Math.abs(perspCamera.position.y - targetEyeY) > 0.005) {
            renderDirty = true;
          }

          walkEuler.set(walkState.pitch, walkState.yaw, 0, 'YXZ');
          perspCamera.quaternion.setFromEuler(walkEuler);
        } else if (tourState.active && tourState.curve) {
          if (!tourState.paused) {
            tourState.progress = (tourState.progress + delta * 0.045 * tourState.speed) % 1;
            renderDirty = true;
          }
          const pt = tourState.curve.getPointAt(tourState.progress);
          const aheadPt = tourState.curve.getPointAt((tourState.progress + 0.045) % 1);
          const blendedLook = aheadPt.clone().lerp(tourState.centerLook, 0.55);
          cam.position.copy(pt);
          orbit.target.copy(blendedLook);
        } else if (cameraAnim.active) {
          const lambda = 9;
          cam.position.x = THREE.MathUtils.damp(cam.position.x, cameraAnim.targetPos.x, lambda, delta);
          cam.position.y = THREE.MathUtils.damp(cam.position.y, cameraAnim.targetPos.y, lambda, delta);
          cam.position.z = THREE.MathUtils.damp(cam.position.z, cameraAnim.targetPos.z, lambda, delta);
          orbit.target.x = THREE.MathUtils.damp(orbit.target.x, cameraAnim.targetLook.x, lambda, delta);
          orbit.target.y = THREE.MathUtils.damp(orbit.target.y, cameraAnim.targetLook.y, lambda, delta);
          orbit.target.z = THREE.MathUtils.damp(orbit.target.z, cameraAnim.targetLook.z, lambda, delta);
          if (
            cam.position.distanceTo(cameraAnim.targetPos) < 0.03 &&
            orbit.target.distanceTo(cameraAnim.targetLook) < 0.03
          ) {
            cam.position.copy(cameraAnim.targetPos);
            orbit.target.copy(cameraAnim.targetLook);
            cameraAnim.active = false;
          } else {
            renderDirty = true;
          }
        }

        if (!walkState.active) {
          const stillDamping = orbit.update();
          if (stillDamping && orbit.enableDamping) {
            renderDirty = true;
          }
        }

        renderer.render(scene, cam);
        updateProjectedDimensions(cam);

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    orbit.addEventListener('change', requestRender);
    orbit.addEventListener('start', () => {
      cameraAnim.active = false;
    });

    const commitAttachedTransform = () => {
      const attached = transform.object;
      if (!attached) return;
      const entId = attached.userData.entityId as string | undefined;
      if (!entId) return;
      const ent = propsRef.current.entities.find((e) => e.id === entId);
      if (!ent || ent.kind === 'line' || ent.locked) return;
      const dx = attached.position.x - (engineRef.current?.transformStartPos.x ?? attached.position.x);
      const dy = attached.position.y - (engineRef.current?.transformStartPos.y ?? attached.position.y);
      const dz = attached.position.z - (engineRef.current?.transformStartPos.z ?? attached.position.z);
      if (engineRef.current && (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4 || Math.abs(dz) > 1e-4)) {
        const dir = new THREE.Vector3(dx, dy, dz).normalize();
        engineRef.current.lastOperation = {
          type: 'move',
          entityId: ent.id,
          dir: { x: dir.x, y: dir.y, z: dir.z },
        };
      }
      propsRef.current.onUpdateEntity(
        {
          ...ent,
          position: {
            x: Number(attached.position.x.toFixed(4)),
            y: Number(attached.position.y.toFixed(4)),
            z: Number(attached.position.z.toFixed(4)),
          },
          quaternion: {
            x: Number(attached.quaternion.x.toFixed(5)),
            y: Number(attached.quaternion.y.toFixed(5)),
            z: Number(attached.quaternion.z.toFixed(5)),
            w: Number(attached.quaternion.w.toFixed(5)),
          },
          scale: {
            x: Number(Math.max(0.05, attached.scale.x).toFixed(4)),
            y: Number(Math.max(0.05, attached.scale.y).toFixed(4)),
            z: Number(Math.max(0.05, attached.scale.z).toFixed(4)),
          },
        },
        true
      );
    };

    transform.addEventListener('dragging-changed', (ev) => {
      const dragging = Boolean(ev.value);
      orbit.enabled = !dragging;
      if (engineRef.current) {
        engineRef.current.transformDragging = dragging;
        if (dragging) {
          engineRef.current.transformCommitted = false;
          if (transform.object) {
            engineRef.current.transformStartPos.copy(transform.object.position);
          }
        } else if (!engineRef.current.transformCommitted) {
          engineRef.current.transformCommitted = true;
          commitAttachedTransform();
        }
      }
    });
    transform.addEventListener('change', () => {
      requestRender();
    });
    transform.addEventListener('objectChange', () => {
      const attached = transform.object;
      if (!attached || !engineRef.current) return;
      const units = propsRef.current.modelSettings.units;
      const mode = transform.getMode();
      if (mode === 'translate') {
        const dist = attached.position.distanceTo(engineRef.current.transformStartPos);
        propsRef.current.onStatusUpdate({
          vcbLabel: 'Mover',
          vcbValue: formatMeasurement(dist, units),
          cursorPos: {
            x: attached.position.x,
            y: attached.position.y,
            z: attached.position.z,
          },
          inferenceLabel: 'Moviendo entidad seleccionada',
          axisLock: 'none',
        });
      } else if (mode === 'scale') {
        propsRef.current.onStatusUpdate({
          vcbLabel: 'Escala',
          vcbValue: `${attached.scale.x.toFixed(2)}×`,
          cursorPos: null,
          inferenceLabel: 'Escalando entidad',
          axisLock: 'none',
        });
      }
      requestRender();
    });
    transform.addEventListener('mouseUp', () => {
      if (engineRef.current) {
        engineRef.current.transformCommitted = true;
        engineRef.current.transformDragging = false;
      }
      commitAttachedTransform();
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, activeCamera);
    }

    engineRef.current = {
      renderer,
      scene,
      perspCamera,
      orthoCamera,
      activeCamera,
      orbit,
      transform,
      entitiesGroup,
      dimensionsGroup,
      previewGroup,
      axesGroup,
      gridHelper,
      groundShadowMesh,
      floorplanMesh,
      sunLight,
      hemiLight,
      clipPlane,
      sectionVisualGroup,
      snapIndicator,
      isSoftwareGl,
      requestRender,
      cameraAnim,
      tourState,
      walkState,
      snapCandidates: [],
      axisLock: 'none',
      drawPoints: [],
      wallStart: null,
      roomStart: null,
      holeStart: null,
      placementRotationY: 0,
      previewHiddenWallId: null,
      lastPlacementCursor: null,
      rectStart: null,
      circleCenter: null,
      arcState: null,
      tapeStart: null,
      dimStart: null,
      pushPullState: null,
      offsetState: null,
      transformDragging: false,
      transformCommitted: true,
      transformStartPos: new THREE.Vector3(),
      directMoveState: null,
      lastOperation: null,
    };

    requestRender();

    // ResizeObserver
    const ro = new ResizeObserver(() => {
      if (!container || !engineRef.current) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const asp = w / h;
      perspCamera.aspect = asp;
      perspCamera.updateProjectionMatrix();

      const fSize = 14;
      orthoCamera.left = (-fSize * asp) / 2;
      orthoCamera.right = (fSize * asp) / 2;
      orthoCamera.top = fSize / 2;
      orthoCamera.bottom = -fSize / 2;
      orthoCamera.updateProjectionMatrix();

      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      orbit.dispose();
      transform.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, []);

  // Sync camera projection (Perspective vs Orthographic) & Orbit mouse bindings per activeTool
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    const targetCam = orthographic ? eng.orthoCamera : eng.perspCamera;
    if (eng.activeCamera !== targetCam) {
      const prevCam = eng.activeCamera;
      targetCam.position.copy(prevCam.position);
      targetCam.quaternion.copy(prevCam.quaternion);
      if (targetCam instanceof THREE.OrthographicCamera) {
        const dist = prevCam.position.distanceTo(eng.orbit.target);
        targetCam.zoom = Math.max(0.2, Math.min(8, 12 / Math.max(1, dist)));
        targetCam.updateProjectionMatrix();
      }
      eng.activeCamera = targetCam;
      eng.orbit.object = targetCam;
      eng.transform.camera = targetCam;
      eng.orbit.update();
    }

    // Configure mouse buttons based on active tool (Middle always orbits, Right always pans)
    if (activeTool === 'orbit') {
      eng.orbit.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.ROTATE,
        RIGHT: THREE.MOUSE.PAN,
      };
    } else if (activeTool === 'pan') {
      eng.orbit.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.ROTATE,
        RIGHT: THREE.MOUSE.PAN,
      };
    } else if (activeTool === 'zoom') {
      eng.orbit.mouseButtons = {
        LEFT: THREE.MOUSE.DOLLY,
        MIDDLE: THREE.MOUSE.ROTATE,
        RIGHT: THREE.MOUSE.PAN,
      };
    } else {
      eng.orbit.mouseButtons = {
        LEFT: null as unknown as THREE.MOUSE,
        MIDDLE: THREE.MOUSE.ROTATE,
        RIGHT: THREE.MOUSE.PAN,
      };
    }

    // Clear active in-progress drawing when switching tools
    eng.drawPoints = [];
    eng.wallStart = null;
    eng.roomStart = null;
    eng.holeStart = null;
    eng.rectStart = null;
    eng.circleCenter = null;
    eng.arcState = null;
    eng.tapeStart = null;
    eng.dimStart = null;
    eng.pushPullState = null;
    eng.offsetState = null;
    eng.axisLock = 'none';
    while (eng.previewGroup.children.length > 0) {
      eng.previewGroup.remove(eng.previewGroup.children[0]);
    }

    eng.requestRender();
  }, [orthographic, activeTool, pendingPresetId]);

  // Sync Walk ('Caminar') first-person camera entry/exit
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const prevMode = prevViewModeRef.current;
    prevViewModeRef.current = viewMode;
    if (prevMode === viewMode) return;

    if (viewMode === 'walk') {
      eng.walkState.active = true;
      eng.walkState.prevFov = eng.perspCamera.fov;
      eng.perspCamera.fov = 56;
      eng.perspCamera.updateProjectionMatrix();
      eng.activeCamera = eng.perspCamera;
      eng.orbit.enabled = false;
      eng.transform.detach();
      eng.cameraAnim.active = false;
      eng.walkState.keys.clear();
      eng.walkState.hudForward = 0;
      eng.walkState.hudStrafe = 0;

      const curLevels = propsRef.current.levels;
      const curLvl =
        curLevels.find((l) => l.id === propsRef.current.activeLevelId) ?? curLevels[0];
      const baseElev = curLvl?.elevation ?? 0;

      const box = new THREE.Box3().setFromObject(eng.entitiesGroup);
      const center = box.isEmpty()
        ? new THREE.Vector3(0, baseElev + 1.4, 0)
        : box.getCenter(new THREE.Vector3());
      const span = box.isEmpty() ? 10 : box.getSize(new THREE.Vector3()).length();

      // If coming from far/aerial view or 2D, start at eye-level entrance vantage facing model
      if (
        prevMode === '2d' ||
        eng.perspCamera.position.y > baseElev + 4.5 ||
        eng.perspCamera.position.distanceTo(center) > Math.max(18, span * 1.4)
      ) {
        const dist = Math.min(8.5, Math.max(4.8, span * 0.45));
        eng.perspCamera.position.set(
          center.x + dist * 0.35,
          baseElev + eng.walkState.eyeHeightOffset,
          center.z + dist
        );
        eng.perspCamera.lookAt(center.x, baseElev + 1.5, center.z);
      } else {
        eng.perspCamera.position.y = baseElev + eng.walkState.eyeHeightOffset;
      }

      const euler = new THREE.Euler().setFromQuaternion(eng.perspCamera.quaternion, 'YXZ');
      eng.walkState.yaw = euler.y;
      eng.walkState.pitch = THREE.MathUtils.clamp(euler.x, -1.1, 1.1);
      eng.renderer.domElement.style.cursor = 'grab';
      eng.requestRender();
    } else if (prevMode === 'walk') {
      eng.walkState.active = false;
      eng.walkState.keys.clear();
      eng.walkState.dragging = false;
      eng.walkState.hudForward = 0;
      eng.walkState.hudStrafe = 0;
      eng.perspCamera.fov = eng.walkState.prevFov || 42;
      eng.perspCamera.updateProjectionMatrix();
      eng.orbit.enabled = true;

      if (viewMode === '3d') {
        const dir = new THREE.Vector3();
        eng.perspCamera.getWorldDirection(dir);
        eng.orbit.target.copy(eng.perspCamera.position).addScaledVector(dir, 5.0);
        eng.perspCamera.position.addScaledVector(dir, -3.2);
        eng.perspCamera.position.y += 1.6;
        eng.orbit.update();
      }
      eng.renderer.domElement.style.cursor = 'default';
      eng.requestRender();
    }
  }, [viewMode]);

  // Adjust working plane & camera height cleanly when switching active Floor Level
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const prevElev = prevLevelElevRef.current;
    const nextElev = activeLevel?.elevation ?? 0;
    const deltaY = nextElev - prevElev;
    prevLevelElevRef.current = nextElev;

    eng.gridHelper.position.y = nextElev;
    eng.axesGroup.position.y = nextElev;

    if (Math.abs(deltaY) > 0.001) {
      if (eng.walkState.active) {
        eng.perspCamera.position.y = nextElev + eng.walkState.eyeHeightOffset;
      } else {
        eng.perspCamera.position.y += deltaY;
        eng.orthoCamera.position.y += deltaY;
        eng.orbit.target.y += deltaY;
        eng.orbit.update();
      }
    }
    eng.requestRender();
  }, [activeLevel?.elevation]);

  // Sync Scene Entities, Dimensions, Styles, Section Plane, Shadows
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    const visibleTags = new Set(tags.filter((t) => t.visible).map((t) => t.id));
    const levelIdxMap = new Map<string, number>();
    levels.forEach((l, idx) => levelIdxMap.set(l.id, idx));
    const curLevelIdx = Math.max(0, levels.findIndex((l) => l.id === activeLevelId));
    const isLevelVisible = (lvlId?: string): boolean => {
      if (levelFilterMode === 'all') return true;
      const idx = lvlId !== undefined && levelIdxMap.has(lvlId) ? levelIdxMap.get(lvlId)! : 0;
      if (levelFilterMode === 'active_only') return idx === curLevelIdx;
      return idx <= curLevelIdx;
    };

    eng.snapCandidates = collectSnapCandidates(
      entities.filter((e) => isLevelVisible(e.levelId)),
      visibleTags
    );

    // Update sky, fog, grid, axes
    const sky =
      styleSettings.renderStyle === 'hidden_line' ? '#FFFFFF' : styleSettings.skyColor;
    eng.scene.background = new THREE.Color(sky);
    eng.scene.fog = new THREE.FogExp2(sky, styleSettings.renderStyle === 'hidden_line' ? 0 : 0.0075);
    eng.axesGroup.visible = styleSettings.showAxes;
    eng.gridHelper.visible = styleSettings.showGrid;
    eng.gridHelper.position.y = activeLevel?.elevation ?? 0;
    eng.axesGroup.position.y = activeLevel?.elevation ?? 0;
    eng.groundShadowMesh.visible = shadowSettings.enabled && !eng.isSoftwareGl;
    eng.groundShadowMesh.material = new THREE.ShadowMaterial({
      opacity: 0.12 + shadowSettings.darkness * 0.14,
    });

    updateSunLight(eng.sunLight, shadowSettings);

    // Update section plane
    if (sectionPlane.enabled && sectionPlane.active) {
      const sign = sectionPlane.flipped ? 1 : -1;
      if (sectionPlane.axis === 'y') eng.clipPlane.normal.set(0, sign, 0);
      else if (sectionPlane.axis === 'x') eng.clipPlane.normal.set(sign, 0, 0);
      else eng.clipPlane.normal.set(0, 0, sign);
      eng.clipPlane.constant = sectionPlane.flipped ? -sectionPlane.offset : sectionPlane.offset;
    } else {
      eng.clipPlane.normal.set(0, -1, 0);
      eng.clipPlane.constant = 1000;
    }

    eng.sectionVisualGroup.visible = sectionPlane.enabled && sectionPlane.showPlane;
    if (eng.sectionVisualGroup.visible) {
      eng.sectionVisualGroup.position.set(0, 0, 0);
      eng.sectionVisualGroup.rotation.set(0, 0, 0);
      if (sectionPlane.axis === 'y') {
        eng.sectionVisualGroup.rotation.x = -Math.PI / 2;
        eng.sectionVisualGroup.position.y = sectionPlane.offset;
      } else if (sectionPlane.axis === 'x') {
        eng.sectionVisualGroup.rotation.y = Math.PI / 2;
        eng.sectionVisualGroup.position.x = sectionPlane.offset;
      } else {
        eng.sectionVisualGroup.position.z = sectionPlane.offset;
      }
    }

    const activeClipPlanes = sectionPlane.enabled && sectionPlane.active ? [eng.clipPlane] : [];
    const maxAniso = eng.renderer.capabilities.getMaxAnisotropy();

    // Do not detach or rebuild scene mid-drag while TransformControls or direct plane drag is active
    if (eng.transformDragging || eng.directMoveState?.active) return;

    // Rebuild entitiesGroup cleanly
    eng.transform.detach();
    while (eng.entitiesGroup.children.length > 0) {
      const child = eng.entitiesGroup.children[0];
      eng.entitiesGroup.remove(child);
      child.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments || o instanceof THREE.Line) {
          o.geometry?.dispose();
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material?.dispose();
        }
      });
    }

    let selectedObject: THREE.Object3D | null = null;
    let activeFixtureLights = 0;

    // Collect visible wall-opening components (doors & windows) & wall entities for thickness/cut sync
    const visibleOpenings = entities.filter(
      (e): e is ComponentEntity =>
        e.kind === 'component' &&
        e.visible &&
        visibleTags.has(e.tagId) &&
        isLevelVisible(e.levelId) &&
        isWallOpeningPreset(e.presetId)
    );
    const visibleWalls = entities.filter(
      (e): e is ExtrusionEntity =>
        e.kind === 'extrusion' &&
        e.visible &&
        visibleTags.has(e.tagId) &&
        isLevelVisible(e.levelId) &&
        (e.archRole === 'wall' || e.tagId === 'tag_walls')
    );

    const findHostWallThickness = (comp: ComponentEntity): number | undefined => {
      const cPos = new THREE.Vector3(comp.position.x, comp.position.y, comp.position.z);
      for (const w of visibleWalls) {
        const dims = getWallDimensions(w);
        const wPos = new THREE.Vector3(w.position.x, w.position.y, w.position.z);
        const wQuat = new THREE.Quaternion(w.quaternion.x, w.quaternion.y, w.quaternion.z, w.quaternion.w);
        const local = cPos.clone().sub(wPos).applyQuaternion(wQuat.invert());
        const cx = ((dims.minX + dims.maxX) * 0.5) * w.scale.x;
        const cz = ((dims.minZ + dims.maxZ) * 0.5) * w.scale.z;
        const longCoord = dims.wallAlongX ? local.x - cx : local.z - cz;
        const perpCoord = dims.wallAlongX ? local.z - cz : local.x - cx;
        if (
          Math.abs(longCoord) <= dims.length * 0.5 + 0.25 &&
          Math.abs(perpCoord) <= dims.thickness * 0.5 + 0.18
        ) {
          return dims.thickness;
        }
      }
      return undefined;
    };

    for (const ent of entities) {
      if (!ent.visible || !visibleTags.has(ent.tagId) || !isLevelVisible(ent.levelId)) continue;
      if (ent.kind === 'line' && ent.isGuide && !styleSettings.showGuides) continue;
      if (cadReference && cadReference.visible === false && ent.tagId === 'tag_cad_import') continue;

      const isSelected = selectedIds.includes(ent.id);

      if (ent.kind === 'line') {
        const pts = ent.points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
        if (pts.length < 2) continue;
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const lineColor = isSelected
          ? '#2563EB'
          : ent.isGuide
          ? '#64748B'
          : ent.color ?? styleSettings.edgeColor;
        const mat = ent.isGuide
          ? new THREE.LineDashedMaterial({
              color: lineColor,
              dashSize: 0.18,
              gapSize: 0.12,
            })
          : new THREE.LineBasicMaterial({ color: lineColor });
        const lineObj = new THREE.Line(geo, mat);
        if (ent.isGuide) lineObj.computeLineDistances();
        lineObj.userData.entityId = ent.id;
        eng.entitiesGroup.add(lineObj);
        continue;
      }

      if (ent.kind === 'component') {
        const hostWallThick = isWallOpeningPreset(ent.presetId)
          ? findHostWallThickness(ent)
          : undefined;
        const compGroup = buildComponentMeshGroup(ent.presetId, {
          materialId: ent.materialId,
          customColor: ent.customColor,
          renderStyle: styleSettings.renderStyle,
          isSelected,
          showEdges: styleSettings.showEdges,
          edgeColor: styleSettings.edgeColor,
          clippingPlanes: activeClipPlanes,
          maxAnisotropy: maxAniso,
          castShadow: ent.castShadow && shadowSettings.enabled,
          receiveShadow: ent.receiveShadow,
          is2DMode: viewMode === '2d',
          wallThickness: hostWallThick,
        });
        compGroup.position.set(ent.position.x, ent.position.y, ent.position.z);
        compGroup.quaternion.set(
          ent.quaternion.x,
          ent.quaternion.y,
          ent.quaternion.z,
          ent.quaternion.w
        );
        compGroup.scale.set(ent.scale.x, ent.scale.y, ent.scale.z);
        compGroup.userData.entityId = ent.id;
        compGroup.traverse((c) => {
          c.userData.entityId = ent.id;
          if (c instanceof THREE.PointLight && c.userData.isFixtureLight) {
            if (activeFixtureLights < 8) {
              c.visible = true;
              activeFixtureLights++;
            } else {
              c.visible = false;
            }
          }
        });
        eng.entitiesGroup.add(compGroup);
        if (isSelected && selectedIds.length === 1) selectedObject = compGroup;
        continue;
      }

      // ExtrusionEntity (check for pierced wall openings)
      const isWallLike = ent.archRole === 'wall' || ent.tagId === 'tag_walls';
      const wallSlices =
        isWallLike && (!ent.holes || ent.holes.length === 0)
          ? computeWallOpeningsForWall(ent, visibleOpenings)
          : [];

      if (wallSlices.length > 0) {
        const wallGroup = buildWallWithOpeningsGroup(ent, wallSlices, {
          is2DMode: viewMode === '2d',
          isSelected,
          renderStyle: styleSettings.renderStyle,
          showEdges: styleSettings.showEdges,
          showProfiles: styleSettings.showProfiles,
          edgeColor: styleSettings.edgeColor,
          clippingPlanes: activeClipPlanes,
          maxAnisotropy: maxAniso,
          castShadow: ent.castShadow && shadowSettings.enabled,
          receiveShadow: ent.receiveShadow,
        });
        wallGroup.position.set(ent.position.x, ent.position.y, ent.position.z);
        wallGroup.quaternion.set(
          ent.quaternion.x,
          ent.quaternion.y,
          ent.quaternion.z,
          ent.quaternion.w
        );
        wallGroup.scale.set(ent.scale.x, ent.scale.y, ent.scale.z);
        wallGroup.userData.entityId = ent.id;
        eng.entitiesGroup.add(wallGroup);
        if (isSelected && selectedIds.length === 1) selectedObject = wallGroup;
        continue;
      }

      const geom = buildExtrusionGeometry(ent);
      const mat = createThreeMaterial({
        materialId: ent.materialId,
        customColor: ent.customColor,
        customRoughness: ent.customRoughness,
        customMetalness: ent.customMetalness,
        renderStyle: styleSettings.renderStyle,
        isSelected,
        clippingPlanes: activeClipPlanes,
        maxAnisotropy: maxAniso,
      });

      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(ent.position.x, ent.position.y, ent.position.z);
      mesh.quaternion.set(
        ent.quaternion.x,
        ent.quaternion.y,
        ent.quaternion.z,
        ent.quaternion.w
      );
      mesh.scale.set(ent.scale.x, ent.scale.y, ent.scale.z);
      mesh.castShadow = ent.castShadow && shadowSettings.enabled;
      mesh.receiveShadow = ent.receiveShadow;
      mesh.userData.entityId = ent.id;

      // Crisp SketchUp edges
      if (styleSettings.showEdges && styleSettings.renderStyle !== 'wireframe') {
        const edgesGeo = new THREE.EdgesGeometry(geom, styleSettings.showProfiles ? 18 : 35);
        const edgeMat = new THREE.LineBasicMaterial({
          color: isSelected ? '#2563EB' : styleSettings.edgeColor,
          clippingPlanes: activeClipPlanes,
        });
        const edgeLines = new THREE.LineSegments(edgesGeo, edgeMat);
        edgeLines.userData.entityId = ent.id;
        edgeLines.userData.isEdge = true;
        mesh.add(edgeLines);
      }

      eng.entitiesGroup.add(mesh);
      if (isSelected && selectedIds.length === 1) selectedObject = mesh;
    }

    // Attach TransformControls when Move / Rotate / Scale active & 1 item selected
    if (
      selectedObject &&
      (activeTool === 'move' || activeTool === 'rotate' || activeTool === 'scale')
    ) {
      const selEnt = entities.find((e) => e.id === selectedIds[0]);
      if (selEnt && !selEnt.locked) {
        eng.transform.setMode(
          activeTool === 'move' ? 'translate' : activeTool === 'rotate' ? 'rotate' : 'scale'
        );
        eng.transform.attach(selectedObject);
      }
    }

    // Rebuild 3D Dimension lines
    while (eng.dimensionsGroup.children.length > 0) {
      const ch = eng.dimensionsGroup.children[0];
      eng.dimensionsGroup.remove(ch);
    }
    if (styleSettings.showDimensions) {
      for (const dim of dimensions) {
        if (!visibleTags.has(dim.tagId) || !isLevelVisible(dim.levelId)) continue;
        const p1 = new THREE.Vector3(dim.start.x, dim.start.y, dim.start.z);
        const p2 = new THREE.Vector3(dim.end.x, dim.end.y, dim.end.z);
        const o1 = p1.clone().add(new THREE.Vector3(dim.offset.x, dim.offset.y, dim.offset.z));
        const o2 = p2.clone().add(new THREE.Vector3(dim.offset.x, dim.offset.y, dim.offset.z));

        const dimLineMat = new THREE.LineBasicMaterial({ color: '#1E293B' });
        const extMat = new THREE.LineBasicMaterial({
          color: '#64748B',
          transparent: true,
          opacity: 0.65,
        });

        const mainLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([o1, o2]),
          dimLineMat
        );
        mainLine.userData.dimensionId = dim.id;

        const ext1 = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([p1, o1]),
          extMat
        );
        const ext2 = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([p2, o2]),
          extMat
        );
        eng.dimensionsGroup.add(mainLine, ext1, ext2);
      }
    }

    eng.requestRender();
  }, [entities, dimensions, tags, selectedIds, activeTool, styleSettings, shadowSettings, sectionPlane, viewMode, levels, activeLevelId, levelFilterMode, activeLevel?.elevation]);

  // Sync Floorplan Reference Image Mesh
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    if (!floorplanImage || !floorplanImage.visible) {
      eng.floorplanMesh.visible = false;
      eng.requestRender();
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.load(floorplanImage.dataUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, eng.renderer.capabilities.getMaxAnisotropy());
      const mat = eng.floorplanMesh.material as THREE.MeshBasicMaterial;
      if (mat.map && mat.map !== tex) mat.map.dispose();
      mat.map = tex;
      mat.opacity = floorplanImage.opacity;
      mat.needsUpdate = true;

      eng.floorplanMesh.scale.set(
        floorplanImage.widthMeters,
        floorplanImage.depthMeters,
        1
      );
      eng.floorplanMesh.position.set(
        floorplanImage.offsetX,
        -0.001,
        floorplanImage.offsetZ
      );
      eng.floorplanMesh.visible = true;
      eng.requestRender();
    });
  }, [floorplanImage]);

  // Pointer & Keyboard Handlers for CAD Modeling Tools
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const dom = eng.renderer.domElement;
    const raycaster = new THREE.Raycaster();
    raycaster.params.Line.threshold = 0.2;
    const mouseNDC = new THREE.Vector2();

    const updateMouseNDC = (e: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const getRaycastHit = (e: PointerEvent) => {
      updateMouseNDC(e);
      raycaster.setFromCamera(mouseNDC, eng.activeCamera);
      const hits = raycaster.intersectObjects(eng.entitiesGroup.children, true);
      for (const hit of hits) {
        if (hit.object.userData.isEdge) continue;
        const entityId = hit.object.userData.entityId as string | undefined;
        if (!entityId) continue;
        let worldNormal = new THREE.Vector3(0, 1, 0);
        if (hit.face) {
          worldNormal
            .copy(hit.face.normal)
            .transformDirection(hit.object.matrixWorld)
            .normalize();
        }
        return {
          hit,
          entityId,
          point: hit.point.clone(),
          normal: worldNormal,
          faceIndex: hit.faceIndex ?? 0,
        };
      }
      return null;
    };

    const clearPreview = () => {
      if (eng.previewHiddenWallId) {
        for (const child of eng.entitiesGroup.children) {
          if (child.userData.entityId === eng.previewHiddenWallId) {
            child.visible = true;
          }
        }
        eng.previewHiddenWallId = null;
      }
      while (eng.previewGroup.children.length > 0) {
        const c = eng.previewGroup.children[0];
        eng.previewGroup.remove(c);
        c.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
            obj.geometry?.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material?.dispose();
          }
        });
      }
    };

    const makeQuaternionFromNormal = (normal: THREE.Vector3): THREE.Quaternion => {
      const up = new THREE.Vector3(0, 1, 0);
      const q = new THREE.Quaternion();
      if (Math.abs(normal.dot(up)) > 0.999) {
        if (normal.y < 0) q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
        return q;
      }
      q.setFromUnitVectors(up, normal.clone().normalize());
      return q;
    };

    const finishPolyline = (closed: boolean) => {
      const pts = eng.drawPoints;
      if (pts.length >= 3 && closed) {
        // Project into best-fit local plane (use horizontal XZ if mostly flat, else first 3 points plane)
        const p0 = pts[0];
        const p1 = pts[1];
        const p2 = pts[2];
        const v1 = new THREE.Vector3().subVectors(p1, p0);
        const v2 = new THREE.Vector3().subVectors(p2, p0);
        const normal = new THREE.Vector3().crossVectors(v1, v2);
        if (normal.lengthSq() < 1e-5) normal.set(0, 1, 0);
        else normal.normalize();
        if (Math.abs(normal.y) > 0.95) normal.set(0, 1, 0);

        const quat = makeQuaternionFromNormal(normal);
        const invQuat = quat.clone().invert();
        const center = pts
          .reduce((acc, p) => acc.add(p), new THREE.Vector3())
          .divideScalar(pts.length);

        const profile: [number, number][] = pts.map((p) => {
          const local = p.clone().sub(center).applyQuaternion(invQuat);
          return [Number(local.x.toFixed(4)), Number(local.z.toFixed(4))];
        });

        const newFace: ExtrusionEntity = {
          id: `ent_${Date.now()}`,
          kind: 'extrusion',
          name: 'Cara Poligonal',
          tagId: 'tag_structure',
          materialId: propsRef.current.activeMaterialId,
          position: { x: center.x, y: center.y, z: center.z },
          quaternion: { x: quat.x, y: quat.y, z: quat.z, w: quat.w },
          scale: { x: 1, y: 1, z: 1 },
          profile,
          height: 0,
          castShadow: true,
          receiveShadow: true,
          locked: false,
          visible: true,
        };
        propsRef.current.onAddEntity(newFace, true);
      } else if (pts.length >= 2) {
        const newLine: LineEntity = {
          id: `line_${Date.now()}`,
          kind: 'line',
          name: 'Arista 3D',
          tagId: 'tag_structure',
          points: pts.map((p) => ({ x: p.x, y: p.y, z: p.z })),
          locked: false,
          visible: true,
        };
        propsRef.current.onAddEntity(newLine, false);
      }
      eng.drawPoints = [];
      clearPreview();
      eng.requestRender();
    };

    let lastWallDir = new THREE.Vector3(1, 0, 0);

    const buildWallEntity = (
      p1: THREE.Vector3,
      p2: THREE.Vector3,
      thickness: number,
      height: number,
      name = 'Muro'
    ): ExtrusionEntity => {
      const dx = p2.x - p1.x;
      const dz = p2.z - p1.z;
      const len = Math.hypot(dx, dz);
      const rotY = Math.atan2(-dz, dx);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      const hw = len * 0.5;
      const ht = thickness * 0.5;
      return {
        id: `wall_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'extrusion',
        name,
        tagId: 'tag_walls',
        materialId: 'plaster_white',
        archRole: 'wall',
        position: {
          x: Number(((p1.x + p2.x) * 0.5).toFixed(4)),
          y: Number(Math.min(p1.y, p2.y).toFixed(4)),
          z: Number(((p1.z + p2.z) * 0.5).toFixed(4)),
        },
        quaternion: {
          x: Number(q.x.toFixed(5)),
          y: Number(q.y.toFixed(5)),
          z: Number(q.z.toFixed(5)),
          w: Number(q.w.toFixed(5)),
        },
        scale: { x: 1, y: 1, z: 1 },
        profile: [
          [-hw, -ht],
          [hw, -ht],
          [hw, ht],
          [-hw, ht],
        ],
        height,
        castShadow: true,
        receiveShadow: true,
        locked: false,
        visible: true,
      };
    };

    const findWallAlignment = (
      worldPt: THREE.Vector3,
      extraRotY: number,
      presetId?: ComponentPresetId
    ) => {
      const visibleTags = new Set(propsRef.current.tags.filter((t) => t.visible).map((t) => t.id));
      const isOpening = presetId ? isWallOpeningPreset(presetId) : false;
      let bestDist = isOpening ? 1.15 : 0.55;
      let alignedPos = worldPt.clone();
      let alignedQuat = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        extraRotY
      );
      let snappedToWall = false;
      let wallEntity: ExtrusionEntity | null = null;
      let wallThickness = propsRef.current.modelSettings.wallThickness || 0.18;

      for (const ent of propsRef.current.entities) {
        if (ent.kind !== 'extrusion' || !ent.visible || !visibleTags.has(ent.tagId)) continue;
        const isWallLike = ent.archRole === 'wall' || ent.tagId === 'tag_walls';
        if (!isWallLike) continue;

        const dims = getWallDimensions(ent);
        const cx = ((dims.minX + dims.maxX) * 0.5) * ent.scale.x;
        const cz = ((dims.minZ + dims.maxZ) * 0.5) * ent.scale.z;

        const wPos = new THREE.Vector3(ent.position.x, ent.position.y, ent.position.z);
        const wQuat = new THREE.Quaternion(
          ent.quaternion.x,
          ent.quaternion.y,
          ent.quaternion.z,
          ent.quaternion.w
        );
        const invQ = wQuat.clone().invert();
        const local = worldPt.clone().sub(wPos).applyQuaternion(invQ);

        const halfLong = dims.length * 0.5;
        const halfThick = dims.thickness * 0.5;
        const longCoord = dims.wallAlongX ? local.x - cx : local.z - cz;
        const perpCoord = dims.wallAlongX ? local.z - cz : local.x - cx;

        if (Math.abs(longCoord) <= halfLong + 0.25 && Math.abs(perpCoord) < bestDist + halfThick) {
          bestDist = Math.abs(perpCoord);
          snappedToWall = true;
          wallEntity = ent;
          wallThickness = Math.max(0.1, dims.thickness);
          const clampedLong = Math.max(-halfLong, Math.min(halfLong, longCoord));
          const snappedLocal = dims.wallAlongX
            ? new THREE.Vector3(cx + clampedLong, 0, cz)
            : new THREE.Vector3(cx, 0, cz + clampedLong);
          alignedPos = snappedLocal.applyQuaternion(wQuat).add(wPos);
          alignedPos.y = ent.position.y;

          const baseOrient = dims.wallAlongX ? 0 : Math.PI / 2;
          // For doors/windows inside walls, pressing R flips swing direction 180 deg while keeping flush inside the wall
          const wallRotOffset = isOpening
            ? (Math.round(extraRotY / (Math.PI / 2)) % 2 === 1 ? Math.PI : 0)
            : extraRotY;
          alignedQuat = wQuat
            .clone()
            .multiply(
              new THREE.Quaternion().setFromAxisAngle(
                new THREE.Vector3(0, 1, 0),
                baseOrient + wallRotOffset
              )
            );
        }
      }

      return { position: alignedPos, quaternion: alignedQuat, snappedToWall, wallEntity, wallThickness };
    };

    const getActiveLevelElevation = () => {
      const lvls = propsRef.current.levels;
      const cur = lvls.find((l) => l.id === propsRef.current.activeLevelId) ?? lvls[0];
      return cur?.elevation ?? 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (propsRef.current.viewMode === 'walk') {
        if (eng.walkState.dragging) {
          const dx = e.clientX - eng.walkState.lastX;
          const dy = e.clientY - eng.walkState.lastY;
          eng.walkState.lastX = e.clientX;
          eng.walkState.lastY = e.clientY;
          eng.walkState.yaw -= dx * 0.0042;
          eng.walkState.pitch = THREE.MathUtils.clamp(
            eng.walkState.pitch - dy * 0.0036,
            -1.25,
            1.25
          );
          eng.requestRender();
        }
        dom.style.cursor = eng.walkState.dragging ? 'grabbing' : 'grab';
        return;
      }

      const tool = propsRef.current.activeTool;
      const units = propsRef.current.modelSettings.units;

      // Active Direct Plane Dragging for Move tool (drag directly on furniture or walls)
      if (eng.directMoveState && tool === 'move') {
        const distPx = Math.hypot(
          e.clientX - eng.directMoveState.startClientX,
          e.clientY - eng.directMoveState.startClientY
        );
        if (!eng.directMoveState.active && distPx > 3) {
          eng.directMoveState.active = true;
        }
        if (eng.directMoveState.active) {
          updateMouseNDC(e);
          raycaster.setFromCamera(mouseNDC, eng.activeCamera);
          const dragPlane = new THREE.Plane(
            new THREE.Vector3(0, 1, 0),
            -eng.directMoveState.startGroundPt.y
          );
          const hitPt = new THREE.Vector3();
          if (raycaster.ray.intersectPlane(dragPlane, hitPt)) {
            let dx = hitPt.x - eng.directMoveState.startGroundPt.x;
            let dz = hitPt.z - eng.directMoveState.startGroundPt.z;
            if (eng.axisLock === 'x') dz = 0;
            else if (eng.axisLock === 'z') dx = 0;

            if (propsRef.current.modelSettings.snapEnabled) {
              const snapStep = Math.min(propsRef.current.modelSettings.gridStep || 0.25, 0.05);
              dx = Math.round(dx / snapStep) * snapStep;
              dz = Math.round(dz / snapStep) * snapStep;
            }

            const targetX = eng.directMoveState.origPos.x + dx;
            const targetY = eng.directMoveState.origPos.y;
            const targetZ = eng.directMoveState.origPos.z + dz;
            eng.directMoveState.lastDelta.set(dx, 0, dz);
            eng.directMoveState.moved = Math.hypot(dx, dz) > 0.002;

            const liveObj = eng.entitiesGroup.children.find(
              (c) => c.userData.entityId === eng.directMoveState!.entityId
            );
            if (liveObj) {
              liveObj.position.set(targetX, targetY, targetZ);
            }
            dom.style.cursor = 'grabbing';
            propsRef.current.onStatusUpdate({
              vcbLabel: 'Mover',
              vcbValue: formatMeasurement(Math.hypot(dx, dz), units),
              cursorPos: { x: targetX, y: targetY, z: targetZ },
              inferenceLabel: 'Moviendo por el plano (Arrow locks X/Y)',
              axisLock: eng.axisLock,
            });
            eng.requestRender();
          }
        }
        return;
      }

      // Active Push/Pull Dragging
      if (eng.pushPullState && tool === 'pushpull') {
        updateMouseNDC(e);
        raycaster.setFromCamera(mouseNDC, eng.activeCamera);
        const hitPt = new THREE.Vector3();
        const intersected = raycaster.ray.intersectPlane(eng.pushPullState.camPlane, hitPt);
        if (intersected) {
          const moveVec = hitPt.sub(eng.pushPullState.startWorldPoint);
          const delta = moveVec.dot(eng.pushPullState.normal);
          const snappedDelta = propsRef.current.modelSettings.snapEnabled
            ? Math.round(delta / 0.05) * 0.05
            : delta;
          eng.pushPullState.currentDelta = snappedDelta;

          const updated = applyPushPullDelta(
            eng.pushPullState.entity,
            {
              x: eng.pushPullState.normal.x,
              y: eng.pushPullState.normal.y,
              z: eng.pushPullState.normal.z,
            },
            snappedDelta
          );
          propsRef.current.onUpdateEntity(updated, false);
          propsRef.current.onStatusUpdate({
            vcbLabel: 'Distancia',
            vcbValue: formatMeasurement(snappedDelta, units),
            cursorPos: null,
            inferenceLabel: 'Empujando / Tirando cara',
            axisLock: 'none',
          });
        }
        return;
      }

      // Active Offset Dragging
      if (eng.offsetState && tool === 'offset') {
        updateMouseNDC(e);
        raycaster.setFromCamera(mouseNDC, eng.activeCamera);
        const ground = new THREE.Plane(
          new THREE.Vector3(0, 1, 0),
          -eng.offsetState.center.y
        );
        const hitPt = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(ground, hitPt)) {
          const curDist = hitPt.distanceTo(eng.offsetState.center);
          const offsetAmt = Number((eng.offsetState.startDist - curDist).toFixed(3));
          eng.offsetState.currentOffset = offsetAmt;

          clearPreview();
          const newLoop = offsetPolygon2D(eng.offsetState.entity.profile, offsetAmt);
          const yTop = eng.offsetState.entity.height;
          const q = new THREE.Quaternion(
            eng.offsetState.entity.quaternion.x,
            eng.offsetState.entity.quaternion.y,
            eng.offsetState.entity.quaternion.z,
            eng.offsetState.entity.quaternion.w
          );
          const p = new THREE.Vector3(
            eng.offsetState.entity.position.x,
            eng.offsetState.entity.position.y,
            eng.offsetState.entity.position.z
          );
          const worldPts = newLoop.map(([lx, lz]) =>
            new THREE.Vector3(lx, yTop + 0.01, lz).applyQuaternion(q).add(p)
          );
          if (worldPts.length > 0) worldPts.push(worldPts[0].clone());
          const line = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(worldPts),
            new THREE.LineBasicMaterial({ color: '#2563EB' })
          );
          eng.previewGroup.add(line);
          eng.requestRender();

          propsRef.current.onStatusUpdate({
            vcbLabel: 'Equidistancia',
            vcbValue: formatMeasurement(offsetAmt, units),
            cursorPos: null,
            inferenceLabel: 'Desfase de perfil',
            axisLock: 'none',
          });
        }
        return;
      }

      // Standard inference resolution for drawing & inspection tools
      const drawingTools: ToolId[] = [
        'line',
        'wall',
        'room',
        'hole',
        'rectangle',
        'circle',
        'polygon',
        'arc',
        'tape',
        'dimension',
        'place_component',
      ];
      if (!drawingTools.includes(tool)) {
        eng.snapIndicator.visible = false;
        setHoverTooltip(null);
        // Hover cursor hints for pushpull, paint, eraser, move, rotate, scale
        if (tool === 'move') {
          const hit = getRaycastHit(e);
          dom.style.cursor = hit ? 'grab' : 'default';
        } else if (
          tool === 'pushpull' ||
          tool === 'paint' ||
          tool === 'eraser' ||
          tool === 'offset' ||
          tool === 'rotate' ||
          tool === 'scale'
        ) {
          const hit = getRaycastHit(e);
          dom.style.cursor = hit ? 'pointer' : 'default';
        } else {
          dom.style.cursor = tool === 'orbit' ? 'grab' : tool === 'pan' ? 'move' : 'default';
        }
        return;
      }

      const faceHit = getRaycastHit(e);
      const anchor =
        eng.drawPoints.length > 0
          ? eng.drawPoints[eng.drawPoints.length - 1]
          : eng.wallStart ??
            eng.roomStart ??
            eng.holeStart ??
            eng.rectStart?.point ??
            eng.circleCenter?.point ??
            eng.tapeStart ??
            eng.dimStart ??
            null;

      const snap = resolveInference({
        raycaster,
        camera: eng.activeCamera,
        candidates: eng.snapCandidates,
        faceHit,
        anchorPoint: anchor,
        axisLock: eng.axisLock,
        snapEnabled: propsRef.current.modelSettings.snapEnabled,
        gridStep: propsRef.current.modelSettings.gridStep,
        allowVerticalAxis: tool === 'line' || tool === 'tape' || tool === 'dimension',
        defaultElevation: getActiveLevelElevation(),
      });

      if (!snap) {
        eng.snapIndicator.visible = false;
        setHoverTooltip(null);
        return;
      }

      // Position 3D snap dot
      eng.snapIndicator.position.set(snap.point.x, snap.point.y, snap.point.z);
      eng.snapIndicator.visible = true;
      const snapColors: Record<string, string> = {
        origin: '#EAB308',
        endpoint: '#16A34A',
        midpoint: '#06B6D4',
        face: '#2563EB',
        axis: snap.axis === 'x' ? '#DC2626' : snap.axis === 'z' ? '#16A34A' : '#2563EB',
        grid: '#64748B',
      };
      (eng.snapIndicator.material as THREE.MeshBasicMaterial).color.set(
        snapColors[snap.type] ?? '#16A34A'
      );

      const rect = dom.getBoundingClientRect();
      setHoverTooltip({
        x: e.clientX - rect.left + 14,
        y: e.clientY - rect.top + 14,
        snap,
      });

      // Live tool preview geometry
      clearPreview();
      const curVec = new THREE.Vector3(snap.point.x, snap.point.y, snap.point.z);

      if (tool === 'line' && eng.drawPoints.length > 0) {
        const prev = eng.drawPoints[eng.drawPoints.length - 1];
        const allPts = [...eng.drawPoints, curVec];
        const lineColor =
          snap.axis === 'x'
            ? '#DC2626'
            : snap.axis === 'z'
            ? '#16A34A'
            : snap.axis === 'y'
            ? '#2563EB'
            : '#181B20';
        const seg = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([prev, curVec]),
          new THREE.LineBasicMaterial({ color: lineColor })
        );
        eng.previewGroup.add(seg);

        if (eng.drawPoints.length > 1) {
          const historyLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(allPts.slice(0, -1)),
            new THREE.LineBasicMaterial({ color: '#181B20' })
          );
          eng.previewGroup.add(historyLine);
        }

        const len = prev.distanceTo(curVec);
        propsRef.current.onStatusUpdate({
          vcbLabel: 'Longitud',
          vcbValue: formatMeasurement(len, units),
          cursorPos: snap.point,
          inferenceLabel: snap.label,
          axisLock: snap.axis ?? 'none',
        });
      } else if (tool === 'rectangle' && eng.rectStart) {
        const q = makeQuaternionFromNormal(eng.rectStart.normal);
        const invQ = q.clone().invert();
        const localDelta = curVec.clone().sub(eng.rectStart.point).applyQuaternion(invQ);
        const corners = [
          new THREE.Vector3(0, 0.005, 0),
          new THREE.Vector3(localDelta.x, 0.005, 0),
          new THREE.Vector3(localDelta.x, 0.005, localDelta.z),
          new THREE.Vector3(0, 0.005, localDelta.z),
          new THREE.Vector3(0, 0.005, 0),
        ].map((v) => v.applyQuaternion(q).add(eng.rectStart!.point));

        const rectLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(corners),
          new THREE.LineBasicMaterial({ color: '#2563EB' })
        );
        eng.previewGroup.add(rectLine);
        propsRef.current.onStatusUpdate({
          vcbLabel: 'Dimensiones',
          vcbValue: `${formatMeasurement(Math.abs(localDelta.x), units)}, ${formatMeasurement(
            Math.abs(localDelta.z),
            units
          )}`,
          cursorPos: snap.point,
          inferenceLabel: snap.label,
          axisLock: 'none',
        });
      } else if ((tool === 'circle' || tool === 'polygon') && eng.circleCenter) {
        const segs =
          tool === 'circle'
            ? propsRef.current.modelSettings.circleSegments
            : propsRef.current.modelSettings.polygonSides;
        const q = makeQuaternionFromNormal(eng.circleCenter.normal);
        const radius = eng.circleCenter.point.distanceTo(curVec);
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          const p = new THREE.Vector3(Math.cos(ang) * radius, 0.006, Math.sin(ang) * radius)
            .applyQuaternion(q)
            .add(eng.circleCenter.point);
          pts.push(p);
        }
        const circLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: '#2563EB' })
        );
        eng.previewGroup.add(circLine);
        propsRef.current.onStatusUpdate({
          vcbLabel: 'Radio',
          vcbValue: formatMeasurement(radius, units),
          cursorPos: snap.point,
          inferenceLabel: snap.label,
          axisLock: 'none',
        });
      } else if (tool === 'arc' && eng.arcState) {
        if (!eng.arcState.end) {
          const line = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([eng.arcState.start, curVec]),
            new THREE.LineBasicMaterial({ color: '#2563EB' })
          );
          eng.previewGroup.add(line);
          propsRef.current.onStatusUpdate({
            vcbLabel: 'Cuerda',
            vcbValue: formatMeasurement(eng.arcState.start.distanceTo(curVec), units),
            cursorPos: snap.point,
            inferenceLabel: snap.label,
            axisLock: 'none',
          });
        } else {
          const mid = new THREE.Vector3()
            .addVectors(eng.arcState.start, eng.arcState.end)
            .multiplyScalar(0.5);
          const curve = new THREE.QuadraticBezierCurve3(
            eng.arcState.start,
            curVec.clone().multiplyScalar(2).sub(mid),
            eng.arcState.end
          );
          const pts = curve.getPoints(20);
          eng.previewGroup.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(pts),
              new THREE.LineBasicMaterial({ color: '#2563EB' })
            )
          );
          propsRef.current.onStatusUpdate({
            vcbLabel: 'Curvatura',
            vcbValue: formatMeasurement(mid.distanceTo(curVec), units),
            cursorPos: snap.point,
            inferenceLabel: snap.label,
            axisLock: 'none',
          });
        }
      } else if (tool === 'wall' && eng.wallStart) {
        const dx = curVec.x - eng.wallStart.x;
        const dz = curVec.z - eng.wallStart.z;
        const len = Math.hypot(dx, dz);
        if (len > 0.02) {
          lastWallDir.set(dx / len, 0, dz / len);
          const ht = propsRef.current.modelSettings.wallThickness * 0.5;
          const nx = (-dz / len) * ht;
          const nz = (dx / len) * ht;
          const yOff = curVec.y + 0.02;
          const outline = [
            new THREE.Vector3(eng.wallStart.x + nx, yOff, eng.wallStart.z + nz),
            new THREE.Vector3(curVec.x + nx, yOff, curVec.z + nz),
            new THREE.Vector3(curVec.x - nx, yOff, curVec.z - nz),
            new THREE.Vector3(eng.wallStart.x - nx, yOff, eng.wallStart.z - nz),
            new THREE.Vector3(eng.wallStart.x + nx, yOff, eng.wallStart.z + nz),
          ];
          eng.previewGroup.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(outline),
              new THREE.LineBasicMaterial({ color: '#2563EB' })
            )
          );
          const axisLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(eng.wallStart.x, yOff + 0.01, eng.wallStart.z),
              new THREE.Vector3(curVec.x, yOff + 0.01, curVec.z),
            ]),
            new THREE.LineBasicMaterial({ color: '#1E293B' })
          );
          eng.previewGroup.add(axisLine);
        }
        propsRef.current.onStatusUpdate({
          vcbLabel: 'Longitud muro',
          vcbValue: formatMeasurement(len, units),
          cursorPos: snap.point,
          inferenceLabel: snap.label,
          axisLock: snap.axis ?? 'none',
        });
      } else if (tool === 'room' && eng.roomStart) {
        const minX = Math.min(eng.roomStart.x, curVec.x);
        const maxX = Math.max(eng.roomStart.x, curVec.x);
        const minZ = Math.min(eng.roomStart.z, curVec.z);
        const maxZ = Math.max(eng.roomStart.z, curVec.z);
        const w = maxX - minX;
        const d = maxZ - minZ;
        const t = propsRef.current.modelSettings.wallThickness;
        const yOff = eng.roomStart.y + 0.02;

        const outerPts = [
          new THREE.Vector3(minX - t * 0.5, yOff, minZ - t * 0.5),
          new THREE.Vector3(maxX + t * 0.5, yOff, minZ - t * 0.5),
          new THREE.Vector3(maxX + t * 0.5, yOff, maxZ + t * 0.5),
          new THREE.Vector3(minX - t * 0.5, yOff, maxZ + t * 0.5),
          new THREE.Vector3(minX - t * 0.5, yOff, minZ - t * 0.5),
        ];
        const innerPts = [
          new THREE.Vector3(minX + t * 0.5, yOff, minZ + t * 0.5),
          new THREE.Vector3(maxX - t * 0.5, yOff, minZ + t * 0.5),
          new THREE.Vector3(maxX - t * 0.5, yOff, maxZ - t * 0.5),
          new THREE.Vector3(minX + t * 0.5, yOff, maxZ - t * 0.5),
          new THREE.Vector3(minX + t * 0.5, yOff, minZ + t * 0.5),
        ];
        eng.previewGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(outerPts),
            new THREE.LineBasicMaterial({ color: '#2563EB' })
          ),
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(innerPts),
            new THREE.LineBasicMaterial({ color: '#0284C7' })
          )
        );
        propsRef.current.onStatusUpdate({
          vcbLabel: 'Habitación',
          vcbValue: `${formatMeasurement(w, units)} × ${formatMeasurement(d, units)} (${(w * d).toFixed(1)} m²)`,
          cursorPos: snap.point,
          inferenceLabel: snap.label,
          axisLock: 'none',
        });
      } else if (tool === 'hole' && eng.holeStart) {
        const minX = Math.min(eng.holeStart.x, curVec.x);
        const maxX = Math.max(eng.holeStart.x, curVec.x);
        const minZ = Math.min(eng.holeStart.z, curVec.z);
        const maxZ = Math.max(eng.holeStart.z, curVec.z);
        const yOff = curVec.y + 0.03;
        const holePts = [
          new THREE.Vector3(minX, yOff, minZ),
          new THREE.Vector3(maxX, yOff, minZ),
          new THREE.Vector3(maxX, yOff, maxZ),
          new THREE.Vector3(minX, yOff, maxZ),
          new THREE.Vector3(minX, yOff, minZ),
        ];
        const holeLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(holePts),
          new THREE.LineDashedMaterial({ color: '#DC2626', dashSize: 0.16, gapSize: 0.09 })
        );
        holeLine.computeLineDistances();
        eng.previewGroup.add(holeLine);
        propsRef.current.onStatusUpdate({
          vcbLabel: 'Agujero',
          vcbValue: `${formatMeasurement(maxX - minX, units)} × ${formatMeasurement(maxZ - minZ, units)}`,
          cursorPos: snap.point,
          inferenceLabel: snap.label,
          axisLock: 'none',
        });
      } else if (tool === 'place_component' && propsRef.current.pendingPresetId) {
        eng.lastPlacementCursor = curVec.clone();
        const presetId = propsRef.current.pendingPresetId;
        const meta = COMPONENT_PRESET_META[presetId];
        const isOpening = isWallOpeningPreset(presetId);
        const { position, quaternion, snappedToWall, wallEntity, wallThickness } = findWallAlignment(
          curVec,
          eng.placementRotationY,
          presetId
        );

        if (isOpening && snappedToWall && wallEntity) {
          // Temporarily hide the intact wall mesh and show a live-pierced wall preview around the door/window
          for (const child of eng.entitiesGroup.children) {
            if (child.userData.entityId === wallEntity.id) {
              child.visible = false;
              eng.previewHiddenWallId = wallEntity.id;
            }
          }
          const existingWallOpenings = propsRef.current.entities.filter(
            (e): e is ComponentEntity =>
              e.kind === 'component' && e.visible && isWallOpeningPreset(e.presetId)
          );
          const previewOp = {
            id: '__preview_opening__',
            presetId,
            position: {
              x: position.x,
              y: position.y + (meta.defaultElevation ?? 0),
              z: position.z,
            },
            quaternion: {
              x: quaternion.x,
              y: quaternion.y,
              z: quaternion.z,
              w: quaternion.w,
            },
          };
          const wallSlices = computeWallOpeningsForWall(wallEntity, [
            ...existingWallOpenings,
            previewOp,
          ]);
          const previewWallGroup = buildWallWithOpeningsGroup(wallEntity, wallSlices, {
            is2DMode: propsRef.current.viewMode === '2d',
            isSelected: false,
            renderStyle: propsRef.current.styleSettings.renderStyle,
            showEdges: propsRef.current.styleSettings.showEdges,
            showProfiles: propsRef.current.styleSettings.showProfiles,
            edgeColor: propsRef.current.styleSettings.edgeColor,
            clippingPlanes: [],
            maxAnisotropy: 1,
            castShadow: false,
            receiveShadow: false,
            isPreview: true,
          });
          previewWallGroup.position.set(wallEntity.position.x, wallEntity.position.y, wallEntity.position.z);
          previewWallGroup.quaternion.set(
            wallEntity.quaternion.x,
            wallEntity.quaternion.y,
            wallEntity.quaternion.z,
            wallEntity.quaternion.w
          );
          previewWallGroup.scale.set(wallEntity.scale.x, wallEntity.scale.y, wallEntity.scale.z);
          eng.previewGroup.add(previewWallGroup);
        }

        const ghost = buildComponentMeshGroup(presetId, {
          materialId: meta.defaultMaterialId,
          renderStyle: 'architectural',
          isSelected: true,
          showEdges: true,
          edgeColor: isOpening && !snappedToWall ? '#D97706' : '#2563EB',
          clippingPlanes: [],
          maxAnisotropy: 1,
          castShadow: false,
          receiveShadow: false,
          is2DMode: propsRef.current.viewMode === '2d',
          wallThickness: snappedToWall ? wallThickness : undefined,
          isPreview: true,
        });
        ghost.position.set(position.x, position.y + (meta.defaultElevation ?? 0), position.z);
        ghost.quaternion.copy(quaternion);
        eng.previewGroup.add(ghost);
        propsRef.current.onStatusUpdate({
          vcbLabel: isOpening ? (snappedToWall ? 'Insertar en muro (R invertir)' : 'Mover sobre muro') : 'Colocar (R rotar)',
          vcbValue: meta.name,
          cursorPos: { x: position.x, y: position.y, z: position.z },
          inferenceLabel: snappedToWall
            ? isOpening
              ? 'Encajado en muro (cortará hueco)'
              : 'Alineado al muro'
            : isOpening
            ? 'Acerca el cursor a un muro para insertar'
            : snap.label,
          axisLock: 'none',
        });
      } else if ((tool === 'tape' || tool === 'dimension') && (eng.tapeStart || eng.dimStart)) {
        const start = (tool === 'tape' ? eng.tapeStart : eng.dimStart)!;
        const mat = new THREE.LineDashedMaterial({
          color: tool === 'tape' ? '#D97706' : '#2563EB',
          dashSize: 0.15,
          gapSize: 0.1,
        });
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([start, curVec]), mat);
        l.computeLineDistances();
        eng.previewGroup.add(l);
        propsRef.current.onStatusUpdate({
          vcbLabel: tool === 'tape' ? 'Medida' : 'Cota',
          vcbValue: formatMeasurement(start.distanceTo(curVec), units),
          cursorPos: snap.point,
          inferenceLabel: snap.label,
          axisLock: snap.axis ?? 'none',
        });
      } else {
        propsRef.current.onStatusUpdate({
          vcbLabel: 'Medidas',
          vcbValue: '',
          cursorPos: snap.point,
          inferenceLabel: snap.label,
          axisLock: snap.axis ?? 'none',
        });
      }

      eng.requestRender();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (propsRef.current.viewMode === 'walk') {
        if (e.button === 0 || e.button === 2) {
          eng.walkState.dragging = true;
          eng.walkState.lastX = e.clientX;
          eng.walkState.lastY = e.clientY;
          dom.style.cursor = 'grabbing';
        }
        return;
      }

      // Only handle primary left click (middle & right are Orbit/Pan)
      if (e.button !== 0) return;
      const tool = propsRef.current.activeTool;
      if (tool === 'orbit' || tool === 'pan' || tool === 'zoom') return;

      // Ignore clicks when TransformControls gizmo is hovered/active
      if ((eng.transform as unknown as { axis: string | null }).axis) return;

      const faceHit = getRaycastHit(e);

      if (tool === 'select') {
        if (faceHit) {
          if (e.shiftKey) {
            const exists = propsRef.current.selectedIds.includes(faceHit.entityId);
            const next = exists
              ? propsRef.current.selectedIds.filter((id) => id !== faceHit.entityId)
              : [...propsRef.current.selectedIds, faceHit.entityId];
            propsRef.current.onSelectIds(next);
          } else {
            propsRef.current.onSelectIds([faceHit.entityId]);
          }
        } else if (!e.shiftKey) {
          propsRef.current.onSelectIds([]);
        }
        return;
      }

      if (tool === 'move' || tool === 'rotate' || tool === 'scale') {
        if (faceHit) {
          propsRef.current.onSelectIds([faceHit.entityId]);
          if (tool === 'move') {
            const ent = propsRef.current.entities.find((item) => item.id === faceHit.entityId);
            if (ent && ent.kind !== 'line' && !ent.locked) {
              updateMouseNDC(e);
              raycaster.setFromCamera(mouseNDC, eng.activeCamera);
              const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -faceHit.point.y);
              const startGroundPt = new THREE.Vector3();
              if (!raycaster.ray.intersectPlane(dragPlane, startGroundPt)) {
                startGroundPt.copy(faceHit.point);
              }
              eng.directMoveState = {
                entityId: ent.id,
                origPos: new THREE.Vector3(ent.position.x, ent.position.y, ent.position.z),
                startGroundPt,
                startClientX: e.clientX,
                startClientY: e.clientY,
                active: false,
                moved: false,
                lastDelta: new THREE.Vector3(),
              };
              eng.orbit.enabled = false;
            }
          }
        }
        return;
      }

      if (tool === 'paint') {
        if (faceHit) {
          const ent = propsRef.current.entities.find((item) => item.id === faceHit.entityId);
          if (ent && ent.kind !== 'line' && !ent.locked) {
            propsRef.current.onUpdateEntity(
              {
                ...ent,
                materialId: propsRef.current.activeMaterialId,
                customColor: undefined,
              },
              true
            );
          }
        }
        return;
      }

      if (tool === 'eraser') {
        if (faceHit) {
          propsRef.current.onDeleteEntity(faceHit.entityId);
        } else {
          // Check dimension lines
          updateMouseNDC(e);
          raycaster.setFromCamera(mouseNDC, eng.activeCamera);
          const dimHits = raycaster.intersectObjects(eng.dimensionsGroup.children, true);
          if (dimHits.length > 0 && dimHits[0].object.userData.dimensionId) {
            propsRef.current.onDeleteDimension(dimHits[0].object.userData.dimensionId);
          }
        }
        return;
      }

      if (tool === 'pushpull') {
        if (!faceHit) return;
        const ent = propsRef.current.entities.find((item) => item.id === faceHit.entityId);
        if (!ent || ent.kind !== 'extrusion' || ent.locked) return;

        propsRef.current.onSelectIds([ent.id]);
        eng.orbit.enabled = false;

        // Build drag plane containing faceHit.normal and perpendicular to camera view
        const camDir = new THREE.Vector3();
        eng.activeCamera.getWorldDirection(camDir);
        const tangent = new THREE.Vector3().crossVectors(faceHit.normal, camDir);
        if (tangent.lengthSq() < 1e-4) tangent.set(1, 0, 0);
        const planeNormal = new THREE.Vector3().crossVectors(faceHit.normal, tangent).normalize();
        const camPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(
          planeNormal,
          faceHit.point
        );

        eng.pushPullState = {
          entity: ent,
          normal: faceHit.normal.clone(),
          startMouseY: e.clientY,
          startWorldPoint: faceHit.point.clone(),
          currentDelta: 0,
          camPlane,
        };
        return;
      }

      if (tool === 'offset') {
        if (!faceHit) return;
        const ent = propsRef.current.entities.find((item) => item.id === faceHit.entityId);
        if (!ent || ent.kind !== 'extrusion' || ent.locked) return;

        propsRef.current.onSelectIds([ent.id]);
        eng.orbit.enabled = false;
        const center = new THREE.Vector3(ent.position.x, faceHit.point.y, ent.position.z);
        eng.offsetState = {
          entity: ent,
          center,
          startDist: faceHit.point.distanceTo(center),
          currentOffset: 0,
        };
        return;
      }

      // Drawing tools with Inference
      const anchor =
        eng.drawPoints.length > 0
          ? eng.drawPoints[eng.drawPoints.length - 1]
          : eng.wallStart ??
            eng.roomStart ??
            eng.holeStart ??
            eng.rectStart?.point ??
            eng.circleCenter?.point ??
            eng.tapeStart ??
            eng.dimStart ??
            null;

      const snap = resolveInference({
        raycaster,
        camera: eng.activeCamera,
        candidates: eng.snapCandidates,
        faceHit,
        anchorPoint: anchor,
        axisLock: eng.axisLock,
        snapEnabled: propsRef.current.modelSettings.snapEnabled,
        gridStep: propsRef.current.modelSettings.gridStep,
        allowVerticalAxis: tool === 'line' || tool === 'tape' || tool === 'dimension',
        defaultElevation: getActiveLevelElevation(),
      });
      if (!snap) return;

      const pt = new THREE.Vector3(snap.point.x, snap.point.y, snap.point.z);
      const faceNorm = snap.faceNormal
        ? new THREE.Vector3(snap.faceNormal.x, snap.faceNormal.y, snap.faceNormal.z)
        : new THREE.Vector3(0, 1, 0);

      if (tool === 'line') {
        if (eng.drawPoints.length >= 3 && pt.distanceTo(eng.drawPoints[0]) < 0.2) {
          finishPolyline(true);
          return;
        }
        eng.drawPoints.push(pt);
        eng.axisLock = 'none';
        eng.requestRender();
      } else if (tool === 'rectangle') {
        if (!eng.rectStart) {
          eng.rectStart = { point: pt, normal: faceNorm };
        } else {
          const q = makeQuaternionFromNormal(eng.rectStart.normal);
          const invQ = q.clone().invert();
          const localDelta = pt.clone().sub(eng.rectStart.point).applyQuaternion(invQ);
          const w = Math.abs(localDelta.x);
          const d = Math.abs(localDelta.z);
          if (w > 0.02 && d > 0.02) {
            const localCenter = new THREE.Vector3(localDelta.x * 0.5, 0.001, localDelta.z * 0.5);
            const worldCenter = localCenter.applyQuaternion(q).add(eng.rectStart.point);
            const newRect: ExtrusionEntity = {
              id: `ent_${Date.now()}`,
              kind: 'extrusion',
              name: 'Rectángulo',
              tagId: 'tag_structure',
              materialId: propsRef.current.activeMaterialId,
              position: { x: worldCenter.x, y: worldCenter.y, z: worldCenter.z },
              quaternion: { x: q.x, y: q.y, z: q.z, w: q.w },
              scale: { x: 1, y: 1, z: 1 },
              profile: [
                [-w / 2, -d / 2],
                [w / 2, -d / 2],
                [w / 2, d / 2],
                [-w / 2, d / 2],
              ],
              height: 0,
              castShadow: true,
              receiveShadow: true,
              locked: false,
              visible: true,
            };
            propsRef.current.onAddEntity(newRect, true);
            eng.lastOperation = {
              type: 'rect',
              normal: {
                x: eng.rectStart.normal.x,
                y: eng.rectStart.normal.y,
                z: eng.rectStart.normal.z,
              },
              start: {
                x: eng.rectStart.point.x,
                y: eng.rectStart.point.y,
                z: eng.rectStart.point.z,
              },
            };
          }
          eng.rectStart = null;
          clearPreview();
        }
      } else if (tool === 'circle' || tool === 'polygon') {
        if (!eng.circleCenter) {
          eng.circleCenter = { point: pt, normal: faceNorm };
        } else {
          const radius = eng.circleCenter.point.distanceTo(pt);
          if (radius > 0.03) {
            const q = makeQuaternionFromNormal(eng.circleCenter.normal);
            const segs =
              tool === 'circle'
                ? propsRef.current.modelSettings.circleSegments
                : propsRef.current.modelSettings.polygonSides;
            const profile: [number, number][] = [];
            for (let i = 0; i < segs; i++) {
              const ang = (i / segs) * Math.PI * 2;
              profile.push([
                Number((Math.cos(ang) * radius).toFixed(4)),
                Number((Math.sin(ang) * radius).toFixed(4)),
              ]);
            }
            const worldPos = eng.circleCenter.point
              .clone()
              .add(new THREE.Vector3(0, 0.001, 0).applyQuaternion(q));
            const newShape: ExtrusionEntity = {
              id: `ent_${Date.now()}`,
              kind: 'extrusion',
              name: tool === 'circle' ? 'Círculo' : `Polígono (${segs} lados)`,
              tagId: 'tag_structure',
              materialId: propsRef.current.activeMaterialId,
              position: { x: worldPos.x, y: worldPos.y, z: worldPos.z },
              quaternion: { x: q.x, y: q.y, z: q.z, w: q.w },
              scale: { x: 1, y: 1, z: 1 },
              profile,
              height: 0,
              castShadow: true,
              receiveShadow: true,
              locked: false,
              visible: true,
            };
            propsRef.current.onAddEntity(newShape, true);
            eng.lastOperation = {
              type: 'circle',
              normal: {
                x: eng.circleCenter.normal.x,
                y: eng.circleCenter.normal.y,
                z: eng.circleCenter.normal.z,
              },
              center: {
                x: eng.circleCenter.point.x,
                y: eng.circleCenter.point.y,
                z: eng.circleCenter.point.z,
              },
            };
          }
          eng.circleCenter = null;
          clearPreview();
        }
      } else if (tool === 'arc') {
        if (!eng.arcState) {
          eng.arcState = { start: pt };
        } else if (!eng.arcState.end) {
          eng.arcState.end = pt;
        } else {
          const mid = new THREE.Vector3()
            .addVectors(eng.arcState.start, eng.arcState.end)
            .multiplyScalar(0.5);
          const curve = new THREE.QuadraticBezierCurve3(
            eng.arcState.start,
            pt.clone().multiplyScalar(2).sub(mid),
            eng.arcState.end
          );
          const arcPts = curve.getPoints(20);
          propsRef.current.onAddEntity(
            {
              id: `arc_${Date.now()}`,
              kind: 'line',
              name: 'Arco',
              tagId: 'tag_structure',
              points: arcPts.map((v) => ({ x: v.x, y: v.y, z: v.z })),
              locked: false,
              visible: true,
            },
            false
          );
          eng.arcState = null;
          clearPreview();
        }
      } else if (tool === 'tape') {
        if (!eng.tapeStart) {
          eng.tapeStart = pt;
        } else {
          if (eng.tapeStart.distanceTo(pt) > 0.02) {
            propsRef.current.onAddEntity(
              {
                id: `guide_${Date.now()}`,
                kind: 'line',
                name: 'Línea Guía',
                tagId: 'tag_dimensions',
                points: [
                  { x: eng.tapeStart.x, y: eng.tapeStart.y, z: eng.tapeStart.z },
                  { x: pt.x, y: pt.y, z: pt.z },
                ],
                isGuide: true,
                locked: false,
                visible: true,
              },
              false
            );
          }
          eng.tapeStart = null;
          clearPreview();
        }
      } else if (tool === 'dimension') {
        if (!eng.dimStart) {
          eng.dimStart = pt;
        } else {
          if (eng.dimStart.distanceTo(pt) > 0.05) {
            propsRef.current.onAddDimension({
              id: `dim_${Date.now()}`,
              start: { x: eng.dimStart.x, y: eng.dimStart.y, z: eng.dimStart.z },
              end: { x: pt.x, y: pt.y, z: pt.z },
              offset: { x: 0, y: 0.35, z: 0 },
              tagId: 'tag_dimensions',
            });
          }
          eng.dimStart = null;
          clearPreview();
        }
      } else if (tool === 'wall') {
        if (!eng.wallStart) {
          eng.wallStart = pt.clone();
        } else {
          const dist = Math.hypot(pt.x - eng.wallStart.x, pt.z - eng.wallStart.z);
          if (dist > 0.08) {
            const wallEnt = buildWallEntity(
              eng.wallStart,
              pt,
              propsRef.current.modelSettings.wallThickness,
              propsRef.current.modelSettings.wallHeight
            );
            propsRef.current.onAddEntity(wallEnt, true);
            eng.wallStart = pt.clone();
            eng.axisLock = 'none';
            clearPreview();
          }
        }
      } else if (tool === 'room') {
        if (!eng.roomStart) {
          eng.roomStart = pt.clone();
        } else {
          const minX = Math.min(eng.roomStart.x, pt.x);
          const maxX = Math.max(eng.roomStart.x, pt.x);
          const minZ = Math.min(eng.roomStart.z, pt.z);
          const maxZ = Math.max(eng.roomStart.z, pt.z);
          const w = maxX - minX;
          const d = maxZ - minZ;
          if (w > 0.3 && d > 0.3) {
            const t = propsRef.current.modelSettings.wallThickness;
            const h = propsRef.current.modelSettings.wallHeight;
            const baseY = Math.min(eng.roomStart.y, pt.y);
            const wallN = buildWallEntity(
              new THREE.Vector3(minX - t * 0.5, baseY, minZ),
              new THREE.Vector3(maxX + t * 0.5, baseY, minZ),
              t,
              h,
              'Muro Norte'
            );
            const wallS = buildWallEntity(
              new THREE.Vector3(minX - t * 0.5, baseY, maxZ),
              new THREE.Vector3(maxX + t * 0.5, baseY, maxZ),
              t,
              h,
              'Muro Sur'
            );
            const wallW = buildWallEntity(
              new THREE.Vector3(minX, baseY, minZ + t * 0.5),
              new THREE.Vector3(minX, baseY, maxZ - t * 0.5),
              t,
              h,
              'Muro Oeste'
            );
            const wallE = buildWallEntity(
              new THREE.Vector3(maxX, baseY, minZ + t * 0.5),
              new THREE.Vector3(maxX, baseY, maxZ - t * 0.5),
              t,
              h,
              'Muro Este'
            );
            const iw = Math.max(0.2, w - t);
            const id = Math.max(0.2, d - t);
            const floorSlab: ExtrusionEntity = {
              id: `floor_${Date.now()}`,
              kind: 'extrusion',
              name: 'Habitación',
              tagId: 'tag_structure',
              materialId: 'wood_oak',
              archRole: 'floor',
              position: {
                x: Number(((minX + maxX) * 0.5).toFixed(4)),
                y: Number(baseY.toFixed(4)),
                z: Number(((minZ + maxZ) * 0.5).toFixed(4)),
              },
              quaternion: { x: 0, y: 0, z: 0, w: 1 },
              scale: { x: 1, y: 1, z: 1 },
              profile: [
                [-iw * 0.5, -id * 0.5],
                [iw * 0.5, -id * 0.5],
                [iw * 0.5, id * 0.5],
                [-iw * 0.5, id * 0.5],
              ],
              height: 0.06,
              castShadow: true,
              receiveShadow: true,
              locked: false,
              visible: true,
            };
            propsRef.current.onBatchAddEntities([floorSlab, wallN, wallS, wallW, wallE]);
            if (propsRef.current.styleSettings.showDimensions) {
              const dimY = Number((baseY + 0.08).toFixed(3));
              propsRef.current.onAddDimension({
                id: `dim_rw_${Date.now()}`,
                start: { x: Number(minX.toFixed(3)), y: dimY, z: Number(maxZ.toFixed(3)) },
                end: { x: Number(maxX.toFixed(3)), y: dimY, z: Number(maxZ.toFixed(3)) },
                offset: { x: 0, y: 0, z: 0.7 },
                tagId: 'tag_dimensions',
              });
              propsRef.current.onAddDimension({
                id: `dim_rd_${Date.now() + 1}`,
                start: { x: Number(maxX.toFixed(3)), y: dimY, z: Number(minZ.toFixed(3)) },
                end: { x: Number(maxX.toFixed(3)), y: dimY, z: Number(maxZ.toFixed(3)) },
                offset: { x: 0.7, y: 0, z: 0 },
                tagId: 'tag_dimensions',
              });
            }
          }
          eng.roomStart = null;
          clearPreview();
        }
      } else if (tool === 'hole') {
        if (!eng.holeStart) {
          eng.holeStart = pt.clone();
        } else {
          const minX = Math.min(eng.holeStart.x, pt.x);
          const maxX = Math.max(eng.holeStart.x, pt.x);
          const minZ = Math.min(eng.holeStart.z, pt.z);
          const maxZ = Math.max(eng.holeStart.z, pt.z);
          if (maxX - minX > 0.12 && maxZ - minZ > 0.12) {
            const worldCorners = [
              new THREE.Vector3(minX, 0, minZ),
              new THREE.Vector3(maxX, 0, minZ),
              new THREE.Vector3(maxX, 0, maxZ),
              new THREE.Vector3(minX, 0, maxZ),
            ];
            const cx = (minX + maxX) * 0.5;
            const cz = (minZ + maxZ) * 0.5;
            for (const ent of propsRef.current.entities) {
              if (ent.kind !== 'extrusion' || ent.locked || !ent.visible) continue;
              const q = new THREE.Quaternion(
                ent.quaternion.x,
                ent.quaternion.y,
                ent.quaternion.z,
                ent.quaternion.w
              );
              const invQ = q.clone().invert();
              const pos = new THREE.Vector3(ent.position.x, ent.position.y, ent.position.z);
              const localCenter = new THREE.Vector3(cx, ent.position.y, cz)
                .sub(pos)
                .applyQuaternion(invQ);

              let pMinX = Infinity,
                pMaxX = -Infinity,
                pMinZ = Infinity,
                pMaxZ = -Infinity;
              for (const [px, pz] of ent.profile) {
                if (px < pMinX) pMinX = px;
                if (px > pMaxX) pMaxX = px;
                if (pz < pMinZ) pMinZ = pz;
                if (pz > pMaxZ) pMaxZ = pz;
              }
              if (
                localCenter.x >= pMinX &&
                localCenter.x <= pMaxX &&
                localCenter.z >= pMinZ &&
                localCenter.z <= pMaxZ
              ) {
                const holeLoop: [number, number][] = worldCorners.map((wc) => {
                  const lc = wc.clone().sub(pos).applyQuaternion(invQ);
                  return [Number(lc.x.toFixed(4)), Number(lc.z.toFixed(4))];
                });
                propsRef.current.onUpdateEntity(
                  {
                    ...ent,
                    holes: [...(ent.holes ?? []), holeLoop],
                  },
                  true
                );
              }
            }
          }
          eng.holeStart = null;
          clearPreview();
        }
      } else if (tool === 'place_component' && propsRef.current.pendingPresetId) {
        const presetId = propsRef.current.pendingPresetId;
        const meta = COMPONENT_PRESET_META[presetId];
        const isOpening = isWallOpeningPreset(presetId);
        const { position, quaternion, snappedToWall } = findWallAlignment(
          pt,
          eng.placementRotationY,
          presetId
        );
        if (isOpening && !snappedToWall) {
          propsRef.current.onStatusUpdate({
            vcbLabel: 'Requiere muro',
            vcbValue: meta.name,
            cursorPos: { x: pt.x, y: pt.y, z: pt.z },
            inferenceLabel: 'Haz clic sobre un muro para insertar dentro',
            axisLock: 'none',
          });
          return;
        }
        const comp: ComponentEntity = {
          id: `comp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          kind: 'component',
          presetId,
          name: meta.name,
          tagId: meta.defaultTagId,
          materialId: meta.defaultMaterialId,
          position: {
            x: Number(position.x.toFixed(4)),
            y: Number((position.y + (meta.defaultElevation ?? 0)).toFixed(4)),
            z: Number(position.z.toFixed(4)),
          },
          quaternion: {
            x: Number(quaternion.x.toFixed(5)),
            y: Number(quaternion.y.toFixed(5)),
            z: Number(quaternion.z.toFixed(5)),
            w: Number(quaternion.w.toFixed(5)),
          },
          scale: { x: 1, y: 1, z: 1 },
          castShadow: true,
          receiveShadow: true,
          locked: false,
          visible: true,
        };
        clearPreview();
        propsRef.current.onAddEntity(comp, true);
      }
    };

    const onPointerUp = () => {
      if (eng.walkState.dragging) {
        eng.walkState.dragging = false;
        if (propsRef.current.viewMode === 'walk') {
          dom.style.cursor = 'grab';
        }
      }
      if (eng.directMoveState) {
        const moveState = eng.directMoveState;
        eng.directMoveState = null;
        eng.orbit.enabled = true;
        dom.style.cursor = 'default';
        if (moveState.moved) {
          const ent = propsRef.current.entities.find((item) => item.id === moveState.entityId);
          if (ent && ent.kind !== 'line' && !ent.locked) {
            const newPos = {
              x: Number((moveState.origPos.x + moveState.lastDelta.x).toFixed(4)),
              y: moveState.origPos.y,
              z: Number((moveState.origPos.z + moveState.lastDelta.z).toFixed(4)),
            };
            const dirLen = moveState.lastDelta.length();
            if (dirLen > 1e-4) {
              const dir = moveState.lastDelta.clone().divideScalar(dirLen);
              eng.lastOperation = {
                type: 'move',
                entityId: ent.id,
                dir: { x: dir.x, y: dir.y, z: dir.z },
              };
            }
            propsRef.current.onUpdateEntity({ ...ent, position: newPos }, true);
          }
        }
      }
      if (eng.pushPullState) {
        const finalEnt = propsRef.current.entities.find(
          (item) => item.id === eng.pushPullState!.entity.id
        );
        if (finalEnt && Math.abs(eng.pushPullState.currentDelta) > 0.005) {
          propsRef.current.onUpdateEntity(finalEnt, true);
          eng.lastOperation = {
            type: 'extrude',
            entityId: finalEnt.id,
            normal: {
              x: eng.pushPullState.normal.x,
              y: eng.pushPullState.normal.y,
              z: eng.pushPullState.normal.z,
            },
          };
        }
        eng.pushPullState = null;
        eng.orbit.enabled = true;
      }

      if (eng.offsetState) {
        const amt = eng.offsetState.currentOffset;
        const target = eng.offsetState.entity;
        if (Math.abs(amt) > 0.03) {
          const innerProfile = offsetPolygon2D(target.profile, amt);
          if (amt > 0) {
            // Create frame with hole + inner face if height ~ 0
            const frameEnt: ExtrusionEntity = {
              ...target,
              holes: [...(target.holes ?? []), innerProfile],
            };
            propsRef.current.onUpdateEntity(frameEnt, true);
            if (Math.abs(target.height) < 0.01) {
              propsRef.current.onAddEntity(
                {
                  ...target,
                  id: `ent_${Date.now()}`,
                  name: `${target.name} (Interior)`,
                  profile: innerProfile,
                  holes: undefined,
                },
                false
              );
            }
          } else {
            propsRef.current.onUpdateEntity(
              {
                ...target,
                profile: innerProfile,
              },
              true
            );
          }
        }
        eng.offsetState = null;
        clearPreview();
        eng.orbit.enabled = true;
        eng.requestRender();
      }
    };

    const onDoubleClick = () => {
      if (propsRef.current.activeTool === 'line' && eng.drawPoints.length >= 2) {
        finishPolyline(false);
      } else if (propsRef.current.activeTool === 'wall' && eng.wallStart) {
        eng.wallStart = null;
        clearPreview();
        eng.requestRender();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement ||
        document.activeElement instanceof HTMLSelectElement
      ) {
        return;
      }

      if (propsRef.current.viewMode === 'walk') {
        const k = e.key.toLowerCase();
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) {
          e.preventDefault();
          eng.walkState.keys.add(k);
          eng.requestRender();
          return;
        }
        if (k === 'q' || k === 'pageup') {
          e.preventDefault();
          eng.walkState.eyeHeightOffset = Math.min(3.5, eng.walkState.eyeHeightOffset + 0.2);
          eng.requestRender();
          return;
        }
        if (k === 'e' || k === 'pagedown') {
          e.preventDefault();
          eng.walkState.eyeHeightOffset = Math.max(0.8, eng.walkState.eyeHeightOffset - 0.2);
          eng.requestRender();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          propsRef.current.onChangeViewMode('3d');
          return;
        }
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        eng.axisLock = eng.axisLock === 'x' ? 'none' : 'x';
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        eng.axisLock = eng.axisLock === 'z' ? 'none' : 'z';
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        eng.axisLock = eng.axisLock === 'y' ? 'none' : 'y';
      } else if (
        (e.key === 'r' || e.key === 'R') &&
        propsRef.current.activeTool === 'place_component'
      ) {
        e.preventDefault();
        eng.placementRotationY += Math.PI / 2;
        if (eng.lastPlacementCursor && propsRef.current.pendingPresetId) {
          const presetId = propsRef.current.pendingPresetId;
          const meta = COMPONENT_PRESET_META[presetId];
          const isOpening = isWallOpeningPreset(presetId);
          clearPreview();
          const { position, quaternion, snappedToWall, wallEntity, wallThickness } = findWallAlignment(
            eng.lastPlacementCursor,
            eng.placementRotationY,
            presetId
          );
          if (isOpening && snappedToWall && wallEntity) {
            for (const child of eng.entitiesGroup.children) {
              if (child.userData.entityId === wallEntity.id) {
                child.visible = false;
                eng.previewHiddenWallId = wallEntity.id;
              }
            }
            const existingWallOpenings = propsRef.current.entities.filter(
              (ent): ent is ComponentEntity =>
                ent.kind === 'component' && ent.visible && isWallOpeningPreset(ent.presetId)
            );
            const wallSlices = computeWallOpeningsForWall(wallEntity, [
              ...existingWallOpenings,
              {
                id: '__preview_opening__',
                presetId,
                position: {
                  x: position.x,
                  y: position.y + (meta.defaultElevation ?? 0),
                  z: position.z,
                },
                quaternion: {
                  x: quaternion.x,
                  y: quaternion.y,
                  z: quaternion.z,
                  w: quaternion.w,
                },
              },
            ]);
            const previewWallGroup = buildWallWithOpeningsGroup(wallEntity, wallSlices, {
              is2DMode: propsRef.current.viewMode === '2d',
              isSelected: false,
              renderStyle: propsRef.current.styleSettings.renderStyle,
              showEdges: propsRef.current.styleSettings.showEdges,
              showProfiles: propsRef.current.styleSettings.showProfiles,
              edgeColor: propsRef.current.styleSettings.edgeColor,
              clippingPlanes: [],
              maxAnisotropy: 1,
              castShadow: false,
              receiveShadow: false,
              isPreview: true,
            });
            previewWallGroup.position.set(wallEntity.position.x, wallEntity.position.y, wallEntity.position.z);
            previewWallGroup.quaternion.set(
              wallEntity.quaternion.x,
              wallEntity.quaternion.y,
              wallEntity.quaternion.z,
              wallEntity.quaternion.w
            );
            previewWallGroup.scale.set(wallEntity.scale.x, wallEntity.scale.y, wallEntity.scale.z);
            eng.previewGroup.add(previewWallGroup);
          }
          const ghost = buildComponentMeshGroup(presetId, {
            materialId: meta.defaultMaterialId,
            renderStyle: 'architectural',
            isSelected: true,
            showEdges: true,
            edgeColor: isOpening && !snappedToWall ? '#D97706' : '#2563EB',
            clippingPlanes: [],
            maxAnisotropy: 1,
            castShadow: false,
            receiveShadow: false,
            is2DMode: propsRef.current.viewMode === '2d',
            wallThickness: snappedToWall ? wallThickness : undefined,
            isPreview: true,
          });
          ghost.position.set(position.x, position.y + (meta.defaultElevation ?? 0), position.z);
          ghost.quaternion.copy(quaternion);
          eng.previewGroup.add(ghost);
        }
        eng.requestRender();
      } else if (e.key === 'Escape') {
        eng.drawPoints = [];
        eng.wallStart = null;
        eng.roomStart = null;
        eng.holeStart = null;
        eng.placementRotationY = 0;
        eng.rectStart = null;
        eng.circleCenter = null;
        eng.arcState = null;
        eng.tapeStart = null;
        eng.dimStart = null;
        eng.axisLock = 'none';
        clearPreview();
        eng.requestRender();
      } else if (e.key === 'Enter' && propsRef.current.activeTool === 'line') {
        if (eng.drawPoints.length >= 2) finishPolyline(false);
      } else if (e.key === 'Enter' && propsRef.current.activeTool === 'wall' && eng.wallStart) {
        eng.wallStart = null;
        clearPreview();
        eng.requestRender();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      eng.walkState.keys.delete(e.key.toLowerCase());
    };

    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.viewMode !== 'walk') return;
      e.preventDefault();
      const step = (e.deltaY < 0 ? 1 : -1) * 0.75;
      const sinY = Math.sin(eng.walkState.yaw);
      const cosY = Math.cos(eng.walkState.yaw);
      eng.perspCamera.position.x += -sinY * step;
      eng.perspCamera.position.z += -cosY * step;
      eng.requestRender();
    };

    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('dblclick', onDoubleClick);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('dblclick', onDoubleClick);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Expose imperative camera & VCB API to App
  useImperativeHandle(ref, () => ({
    applyCameraPreset: (preset: CameraPreset) => {
      const eng = engineRef.current;
      if (!eng) return;
      const box = new THREE.Box3().setFromObject(eng.entitiesGroup);
      const center = box.isEmpty()
        ? new THREE.Vector3(0, 1, 0)
        : box.getCenter(new THREE.Vector3());
      const size = box.isEmpty() ? 12 : box.getSize(new THREE.Vector3()).length();
      const dist = Math.max(8, size * 1.15);

      const offsets: Record<CameraPreset, THREE.Vector3> = {
        iso: new THREE.Vector3(dist * 0.65, dist * 0.48, dist * 0.7),
        top: new THREE.Vector3(0, dist * 1.1, 0.01),
        front: new THREE.Vector3(0, 0, dist),
        right: new THREE.Vector3(dist, 0, 0),
        back: new THREE.Vector3(0, 0, -dist),
        left: new THREE.Vector3(-dist, 0, 0),
      };

      eng.cameraAnim.targetLook.copy(center);
      eng.cameraAnim.targetPos.copy(center).add(offsets[preset]);
      eng.cameraAnim.active = true;
      eng.requestRender();
    },

    zoomExtents: () => {
      const eng = engineRef.current;
      if (!eng) return;
      const box = new THREE.Box3().setFromObject(eng.entitiesGroup);
      if (box.isEmpty()) return;
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3()).length();
      const dir = eng.activeCamera.position
        .clone()
        .sub(eng.orbit.target)
        .normalize();
      if (dir.lengthSq() < 0.01) dir.set(0.6, 0.45, 0.65).normalize();

      eng.cameraAnim.targetLook.copy(center);
      eng.cameraAnim.targetPos.copy(center).add(dir.multiplyScalar(Math.max(7, size * 1.1)));
      eng.cameraAnim.active = true;
      eng.requestRender();
    },

    focusEntity: (id: string) => {
      const eng = engineRef.current;
      if (!eng) return;
      let targetObj: THREE.Object3D | null = null;
      eng.entitiesGroup.traverse((c) => {
        if (c.userData.entityId === id && !targetObj) targetObj = c;
      });
      if (!targetObj) return;
      const box = new THREE.Box3().setFromObject(targetObj);
      if (box.isEmpty()) return;
      const center = box.getCenter(new THREE.Vector3());
      const size = Math.max(3, box.getSize(new THREE.Vector3()).length() * 2.1);
      const dir = eng.activeCamera.position.clone().sub(eng.orbit.target).normalize();
      eng.cameraAnim.targetLook.copy(center);
      eng.cameraAnim.targetPos.copy(center).add(dir.multiplyScalar(size));
      eng.cameraAnim.active = true;
      eng.requestRender();
    },

    flyToCamera: (pos: Vec3, target: Vec3, ortho: boolean) => {
      const eng = engineRef.current;
      if (!eng) return;
      propsRef.current.onToggleOrthographic(ortho);
      eng.cameraAnim.targetPos.set(pos.x, pos.y, pos.z);
      eng.cameraAnim.targetLook.set(target.x, target.y, target.z);
      eng.cameraAnim.active = true;
      eng.requestRender();
    },

    getCameraState: () => {
      const eng = engineRef.current;
      if (!eng) {
        return {
          position: { x: 11.5, y: 8.2, z: 12.2 },
          target: { x: 0, y: 1.4, z: 0 },
          orthographic: false,
        };
      }
      return {
        position: {
          x: Number(eng.activeCamera.position.x.toFixed(3)),
          y: Number(eng.activeCamera.position.y.toFixed(3)),
          z: Number(eng.activeCamera.position.z.toFixed(3)),
        },
        target: {
          x: Number(eng.orbit.target.x.toFixed(3)),
          y: Number(eng.orbit.target.y.toFixed(3)),
          z: Number(eng.orbit.target.z.toFixed(3)),
        },
        orthographic: propsRef.current.orthographic,
      };
    },

    captureScreenshot: () => {
      const eng = engineRef.current;
      if (!eng) return null;
      eng.renderer.render(eng.scene, eng.activeCamera);
      return eng.renderer.domElement.toDataURL('image/png');
    },

    captureHighResRender: ({ width, height, atmosphere }) => {
      const eng = engineRef.current;
      if (!eng) return null;
      const prevSize = eng.renderer.getSize(new THREE.Vector2());
      const prevPR = eng.renderer.getPixelRatio();
      const prevAspect = eng.perspCamera.aspect;
      const prevPos = eng.perspCamera.position.clone();
      const prevQuat = eng.perspCamera.quaternion.clone();

      const prevAxes = eng.axesGroup.visible;
      const prevGrid = eng.gridHelper.visible;
      const prevSnap = eng.snapIndicator.visible;
      const prevSecVis = eng.sectionVisualGroup.visible;
      const prevDimVis = eng.dimensionsGroup.visible;
      const prevGroundShadowVis = eng.groundShadowMesh.visible;

      const rig = preparePhotorealisticRenderRig({
        renderer: eng.renderer,
        scene: eng.scene,
        entitiesGroup: eng.entitiesGroup,
        sunLight: eng.sunLight,
        hemiLight: eng.hemiLight,
        atmosphere,
        isSoftwareGl: eng.isSoftwareGl,
        includeGround: true,
      });

      try {
        eng.axesGroup.visible = false;
        eng.gridHelper.visible = false;
        eng.snapIndicator.visible = false;
        eng.sectionVisualGroup.visible = false;
        eng.dimensionsGroup.visible = false;
        eng.groundShadowMesh.visible = false;

        if (eng.activeCamera === eng.orthoCamera) {
          eng.perspCamera.position.copy(eng.orthoCamera.position);
          eng.perspCamera.lookAt(eng.orbit.target);
        }

        return renderPhotorealisticHighRes({
          renderer: eng.renderer,
          scene: eng.scene,
          camera: eng.perspCamera,
          width,
          height,
          atmosphere,
          isSoftwareGl: eng.isSoftwareGl,
        });
      } finally {
        rig.restore();

        eng.axesGroup.visible = prevAxes;
        eng.gridHelper.visible = prevGrid;
        eng.snapIndicator.visible = prevSnap;
        eng.sectionVisualGroup.visible = prevSecVis;
        eng.dimensionsGroup.visible = prevDimVis;
        eng.groundShadowMesh.visible = prevGroundShadowVis;

        eng.perspCamera.position.copy(prevPos);
        eng.perspCamera.quaternion.copy(prevQuat);
        eng.perspCamera.aspect = prevAspect;
        eng.perspCamera.updateProjectionMatrix();

        eng.renderer.setPixelRatio(prevPR);
        eng.renderer.setSize(prevSize.x, prevSize.y, false);
        eng.requestRender();
      }
    },

    capturePanorama360: ({ atmosphere }) => {
      const eng = engineRef.current;
      if (!eng) return null;
      const dom = eng.renderer.domElement;
      const prevSize = eng.renderer.getSize(new THREE.Vector2());
      const prevPR = eng.renderer.getPixelRatio();
      const prevAxes = eng.axesGroup.visible;
      const prevGrid = eng.gridHelper.visible;
      const prevSnap = eng.snapIndicator.visible;
      const prevSecVis = eng.sectionVisualGroup.visible;
      const prevDimVis = eng.dimensionsGroup.visible;
      const prevGroundShadowVis = eng.groundShadowMesh.visible;

      const cubeSize = eng.isSoftwareGl ? 512 : 1024;
      const outWidth = eng.isSoftwareGl ? 1600 : 2048;
      const outHeight = eng.isSoftwareGl ? 800 : 1024;

      const cubeRT = new THREE.WebGLCubeRenderTarget(cubeSize, {
        type: eng.isSoftwareGl ? THREE.UnsignedByteType : THREE.HalfFloatType,
        generateMipmaps: false,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });
      const cubeCam = new THREE.CubeCamera(0.08, 280, cubeRT);
      const quadScene = new THREE.Scene();
      const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const quadGeo = new THREE.PlaneGeometry(2, 2);
      const quadMat = new THREE.ShaderMaterial({
        uniforms: {
          envMap: { value: cubeRT.texture },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
          }
        `,
        fragmentShader: `
          uniform samplerCube envMap;
          varying vec2 vUv;
          void main() {
            float phi = (vUv.x - 0.5) * 6.28318530718;
            float theta = (1.0 - vUv.y) * 3.14159265359;
            vec3 dir = vec3(sin(theta) * sin(phi), cos(theta), -sin(theta) * cos(phi));
            gl_FragColor = textureCube(envMap, dir);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      quadScene.add(new THREE.Mesh(quadGeo, quadMat));

      const rig = preparePhotorealisticRenderRig({
        renderer: eng.renderer,
        scene: eng.scene,
        entitiesGroup: eng.entitiesGroup,
        sunLight: eng.sunLight,
        hemiLight: eng.hemiLight,
        atmosphere,
        isSoftwareGl: eng.isSoftwareGl,
        includeGround: true,
      });

      try {
        eng.axesGroup.visible = false;
        eng.gridHelper.visible = false;
        eng.snapIndicator.visible = false;
        eng.sectionVisualGroup.visible = false;
        eng.dimensionsGroup.visible = false;
        eng.groundShadowMesh.visible = false;

        // Place 360 camera at eye height around the orbit target
        cubeCam.position.set(
          eng.orbit.target.x,
          Math.max(1.55, eng.orbit.target.y),
          eng.orbit.target.z
        );
        cubeCam.update(eng.renderer, eng.scene);

        eng.renderer.setPixelRatio(1);
        eng.renderer.setSize(outWidth, outHeight, false);
        eng.renderer.render(quadScene, quadCam);
        return dom.toDataURL('image/png');
      } finally {
        rig.restore();
        cubeRT.dispose();
        quadGeo.dispose();
        quadMat.dispose();

        eng.axesGroup.visible = prevAxes;
        eng.gridHelper.visible = prevGrid;
        eng.snapIndicator.visible = prevSnap;
        eng.sectionVisualGroup.visible = prevSecVis;
        eng.dimensionsGroup.visible = prevDimVis;
        eng.groundShadowMesh.visible = prevGroundShadowVis;

        eng.renderer.setPixelRatio(prevPR);
        eng.renderer.setSize(prevSize.x, prevSize.y, false);
        eng.requestRender();
      }
    },

    startVirtualTour: () => {
      const eng = engineRef.current;
      if (!eng) return;
      const box = new THREE.Box3().setFromObject(eng.entitiesGroup);
      const center = box.isEmpty()
        ? new THREE.Vector3(0, 1.3, 0)
        : box.getCenter(new THREE.Vector3());
      const span = box.isEmpty() ? 10 : box.getSize(new THREE.Vector3()).length();
      const r = Math.max(5.5, span * 0.68);
      const eyeH = Math.max(1.7, center.y + 0.5);

      const pts: THREE.Vector3[] = [];
      for (const sc of propsRef.current.scenes) {
        if (!sc.orthographic) {
          pts.push(new THREE.Vector3(sc.cameraPosition.x, sc.cameraPosition.y, sc.cameraPosition.z));
        }
      }
      if (pts.length < 3) {
        pts.length = 0;
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          pts.push(
            new THREE.Vector3(
              center.x + Math.cos(ang) * r,
              eyeH + (i % 2 === 0 ? 1.1 : 0.2),
              center.z + Math.sin(ang) * r
            )
          );
        }
      }

      propsRef.current.onToggleOrthographic(false);
      eng.tourState.curve = new THREE.CatmullRomCurve3(pts, true);
      eng.tourState.centerLook.set(center.x, Math.max(1.2, center.y), center.z);
      eng.tourState.progress = 0;
      eng.tourState.paused = false;
      eng.tourState.speed = 1;
      eng.tourState.active = true;
      setTourPaused(false);
      setTourSpeed(1);
      setTourActive(true);
      propsRef.current.onTourStateChange?.(true);
      eng.requestRender();
    },

    stopVirtualTour: () => {
      const eng = engineRef.current;
      if (!eng) return;
      eng.tourState.active = false;
      setTourActive(false);
      propsRef.current.onTourStateChange?.(false);
      eng.requestRender();
    },

    captureVirtualTour: ({ atmosphere }) => {
      const eng = engineRef.current;
      if (!eng) return null;
      const box = new THREE.Box3().setFromObject(eng.entitiesGroup);
      const center = box.isEmpty()
        ? new THREE.Vector3(0, 1.3, 0)
        : box.getCenter(new THREE.Vector3());
      const span = box.isEmpty() ? 10 : box.getSize(new THREE.Vector3()).length();
      const r = Math.max(5.5, span * 0.68);
      const eyeH = Math.max(1.7, center.y + 0.5);

      const pts: THREE.Vector3[] = [];
      for (const sc of propsRef.current.scenes) {
        if (!sc.orthographic) {
          pts.push(new THREE.Vector3(sc.cameraPosition.x, sc.cameraPosition.y, sc.cameraPosition.z));
        }
      }
      if (pts.length < 3) {
        pts.length = 0;
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          pts.push(
            new THREE.Vector3(
              center.x + Math.cos(ang) * r,
              eyeH + (i % 2 === 0 ? 1.1 : 0.2),
              center.z + Math.sin(ang) * r
            )
          );
        }
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);

      const dom = eng.renderer.domElement;
      const prevSize = eng.renderer.getSize(new THREE.Vector2());
      const prevPR = eng.renderer.getPixelRatio();
      const prevAspect = eng.perspCamera.aspect;
      const prevPos = eng.perspCamera.position.clone();
      const prevQuat = eng.perspCamera.quaternion.clone();
      const prevAxes = eng.axesGroup.visible;
      const prevGrid = eng.gridHelper.visible;
      const prevSnap = eng.snapIndicator.visible;
      const prevSecVis = eng.sectionVisualGroup.visible;
      const prevDimVis = eng.dimensionsGroup.visible;
      const prevGroundShadowVis = eng.groundShadowMesh.visible;

      const rig = preparePhotorealisticRenderRig({
        renderer: eng.renderer,
        scene: eng.scene,
        entitiesGroup: eng.entitiesGroup,
        sunLight: eng.sunLight,
        hemiLight: eng.hemiLight,
        atmosphere,
        isSoftwareGl: eng.isSoftwareGl,
        includeGround: true,
      });

      try {
        eng.axesGroup.visible = false;
        eng.gridHelper.visible = false;
        eng.snapIndicator.visible = false;
        eng.sectionVisualGroup.visible = false;
        eng.dimensionsGroup.visible = false;
        eng.groundShadowMesh.visible = false;

        const w = eng.isSoftwareGl ? 960 : 1280;
        const h = eng.isSoftwareGl ? 540 : 720;
        eng.perspCamera.aspect = w / h;
        eng.perspCamera.updateProjectionMatrix();
        eng.renderer.setPixelRatio(1);
        eng.renderer.setSize(w, h, false);

        const frames: string[] = [];
        const total = 12;
        for (let i = 0; i < total; i++) {
          const t = i / total;
          const p = curve.getPointAt(t);
          const ahead = curve.getPointAt((t + 0.05) % 1);
          const look = ahead.clone().lerp(center, 0.6);
          eng.perspCamera.position.copy(p);
          eng.perspCamera.lookAt(look);
          eng.renderer.render(eng.scene, eng.perspCamera);
          frames.push(dom.toDataURL('image/png'));
        }
        return { dataUrl: frames[0], tourFrames: frames };
      } finally {
        rig.restore();

        eng.axesGroup.visible = prevAxes;
        eng.gridHelper.visible = prevGrid;
        eng.snapIndicator.visible = prevSnap;
        eng.sectionVisualGroup.visible = prevSecVis;
        eng.dimensionsGroup.visible = prevDimVis;
        eng.groundShadowMesh.visible = prevGroundShadowVis;
        eng.perspCamera.position.copy(prevPos);
        eng.perspCamera.quaternion.copy(prevQuat);
        eng.perspCamera.aspect = prevAspect;
        eng.perspCamera.updateProjectionMatrix();
        eng.renderer.setPixelRatio(prevPR);
        eng.renderer.setSize(prevSize.x, prevSize.y, false);
        eng.requestRender();
      }
    },

    getSceneEntitiesGroup: () => engineRef.current?.entitiesGroup ?? null,

    applyVcbCommand: (raw: string) => {
      const eng = engineRef.current;
      if (!eng) return false;
      const units = propsRef.current.modelSettings.units;
      const factor = units === 'cm' ? 0.01 : units === 'mm' ? 0.001 : units === 'ft' ? 0.3048 : 1;

      const clean = raw.trim();
      if (!clean) return false;

      const curLvl =
        propsRef.current.levels.find((l) => l.id === propsRef.current.activeLevelId) ??
        propsRef.current.levels[0];
      const baseElev = curLvl?.elevation ?? 0;

      // Check dual dimensions like "4.5, 3.2" for Rectangle
      const parts = clean.split(/[;,]/).map((s) => parseFloat(s.trim()));
      if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
        const w = Math.abs(parts[0] * factor);
        const d = Math.abs(parts[1] * factor);
        if (w > 0.01 && d > 0.01) {
          const origin = eng.rectStart?.point ?? new THREE.Vector3(0, baseElev + 0.001, 0);
          const newRect: ExtrusionEntity = {
            id: `ent_${Date.now()}`,
            kind: 'extrusion',
            name: `Rectángulo ${w.toFixed(2)}×${d.toFixed(2)}`,
            tagId: 'tag_structure',
            materialId: propsRef.current.activeMaterialId,
            position: { x: origin.x + w / 2, y: origin.y, z: origin.z + d / 2 },
            quaternion: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
            profile: [
              [-w / 2, -d / 2],
              [w / 2, -d / 2],
              [w / 2, d / 2],
              [-w / 2, d / 2],
            ],
            height: 0,
            castShadow: true,
            receiveShadow: true,
            locked: false,
            visible: true,
          };
          propsRef.current.onAddEntity(newRect, true);
          eng.rectStart = null;
          return true;
        }
      }

      const val = parseFloat(clean);
      if (Number.isNaN(val)) return false;
      const meters = val * factor;

      // If Wall active & wallStart placed -> create exact wall segment along locked axis or +X
      if (propsRef.current.activeTool === 'wall' && eng.wallStart && meters > 0.05) {
        const dir =
          eng.axisLock === 'z'
            ? new THREE.Vector3(0, 0, 1)
            : eng.axisLock === 'x'
            ? new THREE.Vector3(1, 0, 0)
            : new THREE.Vector3(1, 0, 0);
        const endPt = eng.wallStart.clone().addScaledVector(dir, meters);
        const rotY = Math.atan2(-(endPt.z - eng.wallStart.z), endPt.x - eng.wallStart.x);
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
        const hw = meters * 0.5;
        const ht = propsRef.current.modelSettings.wallThickness * 0.5;
        propsRef.current.onAddEntity(
          {
            id: `wall_${Date.now()}`,
            kind: 'extrusion',
            name: 'Muro',
            tagId: 'tag_walls',
            materialId: 'plaster_white',
            archRole: 'wall',
            position: {
              x: (eng.wallStart.x + endPt.x) * 0.5,
              y: eng.wallStart.y,
              z: (eng.wallStart.z + endPt.z) * 0.5,
            },
            quaternion: { x: q.x, y: q.y, z: q.z, w: q.w },
            scale: { x: 1, y: 1, z: 1 },
            profile: [
              [-hw, -ht],
              [hw, -ht],
              [hw, ht],
              [-hw, ht],
            ],
            height: propsRef.current.modelSettings.wallHeight,
            castShadow: true,
            receiveShadow: true,
            locked: false,
            visible: true,
          },
          true
        );
        eng.wallStart = endPt;
        return true;
      }

      // If Push/Pull or selected extrusion -> extrude height directly to `meters`
      if (propsRef.current.activeTool === 'pushpull' && propsRef.current.selectedIds.length === 1) {
        const ent = propsRef.current.entities.find(
          (e) => e.id === propsRef.current.selectedIds[0]
        );
        if (ent && ent.kind === 'extrusion' && !ent.locked) {
          propsRef.current.onUpdateEntity(
            { ...ent, height: Math.max(0.02, meters) },
            true
          );
          return true;
        }
      }

      // If Circle/Polygon active & center placed -> create exact radius
      if (
        (propsRef.current.activeTool === 'circle' || propsRef.current.activeTool === 'polygon') &&
        eng.circleCenter &&
        meters > 0.01
      ) {
        const segs =
          propsRef.current.activeTool === 'circle'
            ? propsRef.current.modelSettings.circleSegments
            : propsRef.current.modelSettings.polygonSides;
        const profile: [number, number][] = [];
        for (let i = 0; i < segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          profile.push([
            Number((Math.cos(ang) * meters).toFixed(4)),
            Number((Math.sin(ang) * meters).toFixed(4)),
          ]);
        }
        propsRef.current.onAddEntity(
          {
            id: `ent_${Date.now()}`,
            kind: 'extrusion',
            name: propsRef.current.activeTool === 'circle' ? 'Círculo' : `Polígono (${segs})`,
            tagId: 'tag_structure',
            materialId: propsRef.current.activeMaterialId,
            position: {
              x: eng.circleCenter.point.x,
              y: eng.circleCenter.point.y + 0.001,
              z: eng.circleCenter.point.z,
            },
            quaternion: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
            profile,
            height: 0,
            castShadow: true,
            receiveShadow: true,
            locked: false,
            visible: true,
          },
          true
        );
        eng.circleCenter = null;
        return true;
      }

      // If Move tool & 1 selected -> move along last move dir or active axisLock (default +X)
      if (propsRef.current.activeTool === 'move' && propsRef.current.selectedIds.length === 1) {
        const ent = propsRef.current.entities.find(
          (e) => e.id === propsRef.current.selectedIds[0]
        );
        if (ent && ent.kind !== 'line' && !ent.locked) {
          const dir =
            eng.axisLock === 'x'
              ? new THREE.Vector3(1, 0, 0)
              : eng.axisLock === 'z'
              ? new THREE.Vector3(0, 0, 1)
              : eng.axisLock === 'y'
              ? new THREE.Vector3(0, 1, 0)
              : eng.lastOperation?.type === 'move' && eng.lastOperation.entityId === ent.id
              ? new THREE.Vector3(
                  eng.lastOperation.dir.x,
                  eng.lastOperation.dir.y,
                  eng.lastOperation.dir.z
                )
              : new THREE.Vector3(1, 0, 0);
          propsRef.current.onUpdateEntity(
            {
              ...ent,
              position: {
                x: Number((ent.position.x + dir.x * meters).toFixed(4)),
                y: Number((ent.position.y + dir.y * meters).toFixed(4)),
                z: Number((ent.position.z + dir.z * meters).toFixed(4)),
              },
            },
            true
          );
          return true;
        }
      }

      // If Scale tool & 1 selected -> uniform scale
      if (propsRef.current.activeTool === 'scale' && propsRef.current.selectedIds.length === 1 && val > 0.05) {
        const ent = propsRef.current.entities.find(
          (e) => e.id === propsRef.current.selectedIds[0]
        );
        if (ent && ent.kind !== 'line' && !ent.locked) {
          propsRef.current.onUpdateEntity(
            { ...ent, scale: { x: val, y: val, z: val } },
            true
          );
          return true;
        }
      }

      // If Rotate tool & 1 selected -> rotate Y by degrees
      if (propsRef.current.activeTool === 'rotate' && propsRef.current.selectedIds.length === 1) {
        const ent = propsRef.current.entities.find(
          (e) => e.id === propsRef.current.selectedIds[0]
        );
        if (ent && ent.kind !== 'line' && !ent.locked) {
          _tmpQ.set(ent.quaternion.x, ent.quaternion.y, ent.quaternion.z, ent.quaternion.w);
          const rotY = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            THREE.MathUtils.degToRad(val)
          );
          _tmpQ.multiply(rotY);
          propsRef.current.onUpdateEntity(
            {
              ...ent,
              quaternion: { x: _tmpQ.x, y: _tmpQ.y, z: _tmpQ.z, w: _tmpQ.w },
            },
            true
          );
          return true;
        }
      }

      return false;
    },
  }));

  const handleFocusCad = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const box = new THREE.Box3();
    let count = 0;
    eng.entitiesGroup.traverse((c) => {
      const ent = propsRef.current.entities.find((e) => e.id === c.userData.entityId);
      if (ent && ent.tagId === 'tag_cad_import') {
        box.expandByObject(c);
        count++;
      }
    });
    if (count > 0 && !box.isEmpty()) {
      const center = box.getCenter(new THREE.Vector3());
      const size = Math.max(3, box.getSize(new THREE.Vector3()).length());
      eng.cameraAnim.targetLook.copy(center);
      eng.cameraAnim.targetPos.set(center.x, center.y + size * 1.15, center.z + 0.01);
      eng.cameraAnim.active = true;
      eng.requestRender();
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div ref={mountRef} className="w-full h-full" />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#F4F5F7] dark:bg-[#0E1117] text-[#181B20] dark:text-[#F1F5F9] p-6">
          <p className="text-base font-semibold">Contexto WebGL suspendido</p>
          <p className="text-sm text-[#5A6475] dark:text-[#94A3B8] mt-1">
            El visor 3D se está restaurando automáticamente.
          </p>
        </div>
      )}

      {/* Projected 3D Architectural Dimension Labels & 2D Room Area Badges */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {projectedDims.map(
          (d) =>
            d.visible && (
              <div
                key={d.id}
                style={{ transform: `translate(${d.x}px, ${d.y}px) translate(-50%, -50%)` }}
                className={
                  d.isArea
                    ? 'absolute px-2 py-0.5 bg-[#181B20]/90 text-white font-mono text-[11px] font-semibold rounded shadow-sm whitespace-nowrap'
                    : 'absolute px-1.5 py-0.5 bg-white/95 dark:bg-[#1C212B]/95 border border-[#CBD5E1] dark:border-[#334155] text-[#0F172A] dark:text-[#F1F5F9] font-mono text-[11px] font-medium rounded shadow-xs whitespace-nowrap'
                }
              >
                {d.text}
              </div>
            )
        )}
      </div>

      {/* Floating CAD Reference Pill Widget */}
      {cadReference && (
        <div className="absolute top-14 left-3 z-20 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/95 dark:bg-[#161B22]/95 border border-[#0284C7]/40 shadow-xl text-xs backdrop-blur-xs">
          <div className="flex items-center gap-1.5 text-[#0284C7] dark:text-[#38BDF8] font-bold">
            <span className="px-1.5 py-0.5 rounded bg-[#0284C7] text-white font-mono text-[9px]">CAD</span>
            <span className="truncate max-w-[130px] sm:max-w-[200px]" title={cadReference.name}>
              {cadReference.name}
            </span>
          </div>
          {cadReference.widthMeters !== undefined && (
            <span className="hidden sm:inline font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {cadReference.widthMeters.toFixed(1)}m × {cadReference.depthMeters?.toFixed(1) ?? ''}m
            </span>
          )}
          <button
            type="button"
            onClick={onOpenCadScaleModal}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-xs shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            title="Ajustar y calibrar escala del CAD"
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>Ajustar Escala</span>
          </button>
          <button
            type="button"
            onClick={handleFocusCad}
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#F1F5F9] dark:bg-[#1E293B] hover:bg-[#E2E8F0] dark:hover:bg-[#334155] text-[#0284C7] dark:text-[#38BDF8] font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer"
            title="Enfocar y centrar plano CAD en pantalla"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Enfocar</span>
          </button>
          <div className="flex items-center gap-0.5 pl-1 border-l border-[#CBD5E1] dark:border-[#334155]">
            <button
              type="button"
              onClick={() => onUpdateCadReference?.({ visible: !(cadReference.visible !== false) })}
              className="p-1 rounded text-[#64748B] dark:text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white cursor-pointer"
              title={cadReference.visible !== false ? 'Ocultar CAD' : 'Mostrar CAD'}
            >
              {cadReference.visible !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onUpdateCadReference?.(null)}
              className="p-1 rounded text-[#DC2626] dark:text-[#F87171] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              title="Eliminar plano CAD importado"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Live Virtual Walkthrough Control Bar */}
      {tourActive && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-[#181B20]/95 text-white px-3 py-1.5 rounded-md shadow-lg border border-white/15">
          <Video className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
          <span className="text-xs font-semibold whitespace-nowrap">Recorrido Virtual</span>
          <button
            type="button"
            onClick={() => {
              const eng = engineRef.current;
              if (!eng) return;
              const next = !tourPaused;
              eng.tourState.paused = next;
              setTourPaused(next);
              if (!next) eng.requestRender();
            }}
            className="p-1 rounded hover:bg-white/15 transition-colors"
            title={tourPaused ? 'Reanudar' : 'Pausar'}
          >
            {tourPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <div className="flex items-center gap-0.5 bg-white/10 rounded p-0.5">
            {([0.5, 1, 2] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => {
                  const eng = engineRef.current;
                  if (eng) eng.tourState.speed = spd;
                  setTourSpeed(spd);
                }}
                className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold transition-colors ${
                  tourSpeed === spd ? 'bg-[var(--ui-accent)] text-white' : 'text-white/75 hover:text-white'
                }`}
              >
                {spd}×
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              const eng = engineRef.current;
              if (eng) eng.tourState.active = false;
              setTourActive(false);
              propsRef.current.onTourStateChange?.(false);
            }}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-[11px] font-semibold transition-colors whitespace-nowrap"
          >
            <Square className="w-2.5 h-2.5 fill-current" />
            <span>Salir</span>
          </button>
        </div>
      )}

      {/* First-Person Walk ('Caminar') Floating HUD */}
      {viewMode === 'walk' && !tourActive && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-[#181B20]/95 text-white px-3 py-1.5 rounded-md shadow-lg border border-white/15">
          <Footprints className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
          <span className="text-xs font-semibold whitespace-nowrap">Caminar</span>
          <div className="flex items-center gap-0.5 bg-white/10 rounded p-0.5">
            <button
              type="button"
              title="Paso izquierda (A)"
              onPointerDown={() => {
                const eng = engineRef.current;
                if (eng) {
                  eng.walkState.hudStrafe = -1;
                  eng.requestRender();
                }
              }}
              onPointerUp={() => {
                if (engineRef.current) engineRef.current.walkState.hudStrafe = 0;
              }}
              onPointerLeave={() => {
                if (engineRef.current) engineRef.current.walkState.hudStrafe = 0;
              }}
              className="p-1 rounded hover:bg-white/15 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Avanzar (W)"
              onPointerDown={() => {
                const eng = engineRef.current;
                if (eng) {
                  eng.walkState.hudForward = 1;
                  eng.requestRender();
                }
              }}
              onPointerUp={() => {
                if (engineRef.current) engineRef.current.walkState.hudForward = 0;
              }}
              onPointerLeave={() => {
                if (engineRef.current) engineRef.current.walkState.hudForward = 0;
              }}
              className="p-1 rounded hover:bg-white/15 transition-colors"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Retroceder (S)"
              onPointerDown={() => {
                const eng = engineRef.current;
                if (eng) {
                  eng.walkState.hudForward = -1;
                  eng.requestRender();
                }
              }}
              onPointerUp={() => {
                if (engineRef.current) engineRef.current.walkState.hudForward = 0;
              }}
              onPointerLeave={() => {
                if (engineRef.current) engineRef.current.walkState.hudForward = 0;
              }}
              className="p-1 rounded hover:bg-white/15 transition-colors"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Paso derecha (D)"
              onPointerDown={() => {
                const eng = engineRef.current;
                if (eng) {
                  eng.walkState.hudStrafe = 1;
                  eng.requestRender();
                }
              }}
              onPointerUp={() => {
                if (engineRef.current) engineRef.current.walkState.hudStrafe = 0;
              }}
              onPointerLeave={() => {
                if (engineRef.current) engineRef.current.walkState.hudStrafe = 0;
              }}
              className="p-1 rounded hover:bg-white/15 transition-colors"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="hidden lg:inline text-[11px] text-white/75 whitespace-nowrap">
            Arrastra para mirar · WASD o rueda para caminar
          </span>
          <button
            type="button"
            onClick={() => onChangeViewMode('3d')}
            className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[11px] font-semibold transition-colors whitespace-nowrap"
          >
            Salir
          </button>
        </div>
      )}

      {/* Floating Graphic Scale & Working Scale Selector (Bottom-Left) */}
      {viewMode !== 'walk' && !tourActive && (
        <div className="hidden sm:block absolute bottom-4 left-4 z-20">
          {viewportScaleMenuOpen && (
            <div className="absolute bottom-full left-0 mb-2 w-64 bg-white dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D] rounded-lg shadow-xl p-2 space-y-1.5 z-30">
              <div className="flex items-center justify-between pb-1 border-b border-[#E2E6EC] dark:border-[#2A313D]">
                <span className="text-[11px] font-bold text-[#181B20] dark:text-[#F1F5F9]">
                  Escala del proyecto
                </span>
                <span className="font-mono text-[10px] text-[#64748B] dark:text-[#94A3B8] uppercase">
                  Unid: {modelSettings.units}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1 max-h-48 overflow-y-auto cad-scroll">
                {ARCHITECTURAL_SCALES.map((s) => {
                  const isAct = (modelSettings.workingScale ?? '1:100') === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onUpdateModelSettings?.({
                          workingScale: s.id,
                          gridStep: s.suggestedGridStep,
                        });
                        setViewportScaleMenuOpen(false);
                      }}
                      className={`px-2 py-1 rounded border text-left transition-colors ${
                        isAct
                          ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                          : 'bg-[#F8F9FB] dark:bg-[#161B22] border-[#E2E6EC] dark:border-[#2A313D] text-[#334155] dark:text-[#CBD5E1] hover:bg-white dark:hover:bg-[#262E3B]'
                      }`}
                    >
                      <div className="font-mono text-[11px] font-bold">{s.id}</div>
                      <div className="text-[9px] opacity-75 truncate">{s.category}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setViewportScaleMenuOpen((v) => !v);
              setLevelsMenuOpen(false);
            }}
            title="Cambiar escala de trabajo activa"
            className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] bg-white/95 dark:bg-[#1C212B]/95 shadow-md text-xs text-[#181B20] dark:text-[#F1F5F9] hover:border-[var(--ui-accent)] transition-colors"
          >
            <Ruler className="w-3.5 h-3.5 text-[var(--ui-icon-colored)] shrink-0" />
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
              <span>{modelSettings.workingScale ?? '1:100'}</span>
            </div>
            {/* Graphic Scale Bar */}
            <div className="hidden md:flex flex-col items-start pl-2 border-l border-[#E2E6EC] dark:border-[#2A313D]">
              <div className="flex w-16 h-1.5 border border-[#181B20] dark:border-[#CBD5E1] overflow-hidden">
                <span className="w-1/4 h-full bg-[#181B20] dark:bg-[#E2E8F0]" />
                <span className="w-1/4 h-full bg-white dark:bg-[#0E1117]" />
                <span className="w-1/4 h-full bg-[#181B20] dark:bg-[#E2E8F0]" />
                <span className="w-1/4 h-full bg-white dark:bg-[#0E1117]" />
              </div>
              <div className="w-16 flex justify-between font-mono text-[9px] leading-tight text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                <span>0</span>
                <span>
                  {formatMeasurement(
                    getScaleMeta(modelSettings.workingScale).barMeters,
                    modelSettings.units,
                    1
                  )}
                </span>
              </div>
            </div>
            <ChevronDown
              className={`w-3 h-3 text-[#64748B] transition-transform ${
                viewportScaleMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      )}

      {/* Floating Floor Levels Selector + 2D / 3D / Caminar Switcher */}
      <div className="absolute bottom-4 right-4 z-20 flex items-center gap-2">
        {/* Floor Level Picker & Creator */}
        <div className="relative">
          {levelsMenuOpen && (
            <div className="absolute bottom-full right-0 mb-2 w-72 bg-white dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D] rounded-lg shadow-xl p-2.5 space-y-2 z-30">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E2E6EC] dark:border-[#2A313D]">
                <span className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
                  Niveles de piso
                </span>
                <div className="flex items-center bg-[#F1F5F9] dark:bg-[#0E1117] rounded p-0.5 text-[10px] font-medium">
                  {(
                    [
                      { id: 'up_to_active', label: 'Hasta nivel' },
                      { id: 'active_only', label: 'Solo activo' },
                      { id: 'all', label: 'Todos' },
                    ] as { id: LevelFilterMode; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeLevelFilterMode(opt.id)}
                      className={`px-1.5 py-0.5 rounded transition-colors whitespace-nowrap ${
                        levelFilterMode === opt.id
                          ? 'bg-white dark:bg-[#1C212B] text-[var(--ui-accent-text)] shadow-xs font-semibold'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto cad-scroll space-y-1">
                {levels.map((lvl) => {
                  const isActive = lvl.id === activeLevel.id;
                  return (
                    <div
                      key={lvl.id}
                      className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded border text-xs transition-colors ${
                        isActive
                          ? 'border-[var(--ui-accent)] bg-[#EFF6FF] dark:bg-[#1E293B] text-[#181B20] dark:text-white'
                          : 'border-[#E2E6EC] dark:border-[#2A313D] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B] text-[#334155] dark:text-[#CBD5E1]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectLevel(lvl.id);
                        }}
                        className="flex-1 flex items-center justify-between text-left min-w-0"
                      >
                        <span className="font-semibold truncate">{lvl.name}</span>
                        <span className="font-mono text-[10px] text-[#64748B] dark:text-[#94A3B8] ml-2 shrink-0">
                          {lvl.elevation >= 0 ? '+' : ''}
                          {lvl.elevation.toFixed(2)} m
                        </span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          min={2}
                          max={8}
                          step={0.1}
                          value={lvl.height}
                          title="Altura entre pisos (m)"
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!Number.isNaN(val)) onUpdateLevelHeight(lvl.id, val);
                          }}
                          className="w-12 px-1 py-0.5 text-right font-mono text-[10px] bg-white dark:bg-[#0E1117] border border-[#CBD5E1] dark:border-[#334155] rounded outline-none"
                        />
                        {levels.length > 1 && lvl.id !== 'level_1' && (
                          <button
                            type="button"
                            onClick={() => onDeleteLevel(lvl.id)}
                            title={`Eliminar ${lvl.name}`}
                            className="p-1 rounded text-[#94A3B8] hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onAddLevel}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded bg-[var(--ui-accent)] hover:bg-[var(--ui-accent-hover)] text-white text-xs font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar nivel</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setLevelsMenuOpen((v) => !v)}
            title="Seleccionar o agregar niveles de piso"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border shadow-md text-xs font-semibold transition-colors whitespace-nowrap ${
              levelsMenuOpen
                ? 'bg-[#181B20] dark:bg-[var(--ui-accent)] text-white border-[#181B20] dark:border-[var(--ui-accent)]'
                : 'bg-white dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] text-[#181B20] dark:text-[#F1F5F9] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[var(--ui-icon-colored)]" />
            <span>{activeLevel.name}</span>
            <span className="font-mono text-[10px] opacity-75">
              ({activeLevel.elevation >= 0 ? '+' : ''}
              {activeLevel.elevation.toFixed(1)}m)
            </span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${levelsMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {/* 2D / 3D / Caminar Switcher */}
        <div className="flex items-center bg-white dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D] rounded-md shadow-md p-0.5">
          <button
            type="button"
            onClick={() => onChangeViewMode('2d')}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === '2d'
                ? 'bg-[var(--ui-accent)] text-white'
                : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B]'
            }`}
          >
            2D
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('3d')}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === '3d'
                ? 'bg-[var(--ui-accent)] text-white'
                : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B]'
            }`}
          >
            3D
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('walk')}
            title="Caminar en primera persona por el proyecto (WASD / Flechas + ratón)"
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'walk'
                ? 'bg-[var(--ui-accent)] text-white'
                : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#262E3B]'
            }`}
          >
            <Footprints className="w-3.5 h-3.5" />
            <span>Caminar</span>
          </button>
        </div>
      </div>

      {/* SketchUp Inference Floating Tooltip */}
      {hoverTooltip && (
        <div
          style={{
            transform: `translate(${hoverTooltip.x}px, ${hoverTooltip.y}px)`,
          }}
          className="pointer-events-none absolute top-0 left-0 z-20 flex items-center gap-1.5 px-2 py-1 bg-[#181B20] text-white text-[11px] font-medium rounded shadow-sm whitespace-nowrap"
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{
              backgroundColor:
                hoverTooltip.snap.type === 'origin'
                  ? '#EAB308'
                  : hoverTooltip.snap.type === 'endpoint'
                  ? '#22C55E'
                  : hoverTooltip.snap.type === 'midpoint'
                  ? '#06B6D4'
                  : hoverTooltip.snap.axis === 'x'
                  ? '#EF4444'
                  : hoverTooltip.snap.axis === 'z'
                  ? '#22C55E'
                  : '#3B82F6',
            }}
          />
          <span>{hoverTooltip.snap.label}</span>
        </div>
      )}
    </div>
  );
});

Viewport3D.displayName = 'Viewport3D';
