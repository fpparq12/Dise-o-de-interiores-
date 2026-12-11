import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AiRenderFidelity,
  AiRenderStylePreset,
  AxisLock,
  CADEntity,
  CADProjectDocument,
  CadReference,
  ComponentEntity,
  ComponentPresetId,
  DimensionAnnotation,
  FloorLevel,
  FloorplanReferenceImage,
  LevelFilterMode,
  RenderAtmosphere,
  RenderGalleryItem,
  RenderQuality,
  SceneBookmark,
  ToolId,
  UIThemeSettings,
  Vec3,
  ViewMode,
} from './types/cad';
import { createEmptyProject, createStarterProject, DEFAULT_LEVELS } from './engine/starterModel';
import { COMPONENT_PRESET_META, isWallOpeningPreset } from './engine/geometry';
import { analyzeDXFFile, getUnitScaleFactor, parseDXFToLineEntities } from './engine/cadImporter';
import { exportProjectJSON, exportSceneOBJ, exportSceneSTL } from './engine/exporters';
import { AiRenderProgress, runFreeAiPhotorealRender } from './engine/aiRenderClient';
import { Viewport3D, Viewport3DHandle } from './components/Viewport3D';
import { TopBar } from './components/TopBar';
import { ToolPalette } from './components/ToolPalette';
import { CoohomCatalogPanel } from './components/CoohomCatalogPanel';
import { SceneTabs } from './components/SceneTabs';
import { InspectorTray } from './components/InspectorTray';
import { StatusVCBBar } from './components/StatusVCBBar';
import { RenderGalleryModal } from './components/RenderGalleryModal';
import { SupportSponsorsModal } from './components/SupportSponsorsModal';
import { FloorplanPrintModal } from './components/FloorplanPrintModal';
import { ArchitecturalDetailModal } from './components/ArchitecturalDetailModal';
import { VideoTutorialModal } from './components/VideoTutorialModal';
import { CadScaleModal } from './components/CadScaleModal';
import {
  createFurnishedFloorplanPreset,
  FloorplanPresetId,
  generateAutoDimensions,
} from './engine/floorplanGenerator';

const STORAGE_KEY = 'archisketch_studio_project_v1';
const UI_THEME_STORAGE_KEY = 'archisketch_ui_theme_v1';

const DEFAULT_UI_THEME: UIThemeSettings = {
  mode: 'light',
  iconPalette: 'blue',
  colorizeIcons: false,
  syncViewportBg: true,
};

function loadInitialUITheme(): UIThemeSettings {
  try {
    const raw = localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UIThemeSettings>;
      return { ...DEFAULT_UI_THEME, ...parsed };
    }
  } catch {
    // Fallback to default
  }
  return DEFAULT_UI_THEME;
}

function loadInitialProject(): CADProjectDocument {
  const starter = createStarterProject();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CADProjectDocument;
      if (parsed && Array.isArray(parsed.entities) && Array.isArray(parsed.tags)) {
        const extraTags = [...parsed.tags];
        if (!extraTags.some((t) => t.id === 'tag_cad_import')) {
          extraTags.push({ id: 'tag_cad_import', name: 'Plano CAD / Imagen', color: '#0284C7', visible: true });
        }
        if (!extraTags.some((t) => t.id === 'tag_furniture')) {
          extraTags.push({ id: 'tag_furniture', name: 'Mobiliario y Equipamiento', color: '#7C3AED', visible: true });
        }
        let cadRef = parsed.cadReference ?? null;
        let entities = parsed.entities;
        if (cadRef?.rawContent) {
          const analysis = analyzeDXFFile(cadRef.rawContent);
          if (!cadRef.widthMeters || cadRef.widthMeters < 1.5) {
            cadRef = {
              ...cadRef,
              unit: analysis.detectedUnit,
              customMultiplier: analysis.suggestedMultiplier,
              detectedUnit: analysis.detectedUnit,
              rawSpanX: analysis.rawSpanX,
              rawSpanZ: analysis.rawSpanZ,
              widthMeters: analysis.suggestedWidthMeters,
              depthMeters: analysis.suggestedDepthMeters,
              visible: true,
            };
            const correctedLines = parseDXFToLineEntities(
              cadRef.rawContent,
              'tag_cad_import',
              analysis.detectedUnit,
              analysis.suggestedMultiplier
            );
            entities = [...entities.filter((e) => e.tagId !== 'tag_cad_import'), ...correctedLines];
          }
        }

        return {
          ...starter,
          ...parsed,
          cadReference: cadRef,
          entities,
          tags: extraTags,
          levels:
            Array.isArray(parsed.levels) && parsed.levels.length > 0
              ? parsed.levels
              : DEFAULT_LEVELS.map((l) => ({ ...l })),
          activeLevelId: parsed.activeLevelId || DEFAULT_LEVELS[0].id,
          levelFilterMode: parsed.levelFilterMode ?? 'up_to_active',
          modelSettings: {
            ...starter.modelSettings,
            ...parsed.modelSettings,
          },
          floorplanImage: parsed.floorplanImage ?? null,
        };
      }
    }
  } catch {
    // Fallback to starter project
  }
  return starter;
}

export default function App() {
  const viewportRef = useRef<Viewport3DHandle | null>(null);

  const [doc, setDoc] = useState<CADProjectDocument>(() => loadInitialProject());
  const [undoStack, setUndoStack] = useState<CADProjectDocument[]>([]);
  const [redoStack, setRedoStack] = useState<CADProjectDocument[]>([]);

  const [activeTool, setActiveTool] = useState<ToolId>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeMaterialId, setActiveMaterialId] = useState<string>('concrete_raw');
  const [orthographic, setOrthographic] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [catalogOpen, setCatalogOpen] = useState<boolean>(true);
  const [pendingPresetId, setPendingPresetId] = useState<ComponentPresetId | null>(null);
  const [trayOpen, setTrayOpen] = useState<boolean>(true);
  const [activeSceneId, setActiveSceneId] = useState<string | null>('scene_iso');
  const [galleryItems, setGalleryItems] = useState<RenderGalleryItem[]>([]);
  const [galleryOpen, setGalleryOpen] = useState<boolean>(false);
  const [selectedGalleryId, setSelectedGalleryId] = useState<string | null>(null);
  const [aiRendering, setAiRendering] = useState<boolean>(false);
  const [aiProgress, setAiProgress] = useState<AiRenderProgress | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const [tourActive, setTourActive] = useState<boolean>(false);
  const [supportOpen, setSupportOpen] = useState<boolean>(false);
  const [tutorialsOpen, setTutorialsOpen] = useState<boolean>(false);
  const [pdfPrintOpen, setPdfPrintOpen] = useState<boolean>(false);
  const [detailOpen, setDetailOpen] = useState<boolean>(false);
  const [cadScaleOpen, setCadScaleOpen] = useState<boolean>(false);
  const [uiTheme, setUiTheme] = useState<UIThemeSettings>(() => loadInitialUITheme());

  const [statusInfo, setStatusInfo] = useState<{
    vcbLabel: string;
    vcbValue: string;
    cursorPos: Vec3 | null;
    inferenceLabel: string;
    axisLock: AxisLock;
  }>({
    vcbLabel: 'Medidas',
    vcbValue: '',
    cursorPos: null,
    inferenceLabel: '',
    axisLock: 'none',
  });

  // Sync UI Theme (light/dark, icon palette, icon tinting) to <html> & localStorage
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', uiTheme.mode === 'dark');
    root.setAttribute('data-icon-palette', uiTheme.iconPalette);
    root.setAttribute('data-icon-tint', uiTheme.colorizeIcons ? 'all' : 'accent');
    try {
      localStorage.setItem(UI_THEME_STORAGE_KEY, JSON.stringify(uiTheme));
    } catch {
      // Ignore storage quota issues
    }
  }, [uiTheme]);

  useEffect(() => {
    if (!uiTheme.syncViewportBg) return;
    const targetSky = uiTheme.mode === 'dark' ? '#161B24' : '#EEF2F6';
    setDoc((d) =>
      d.styleSettings.skyColor === targetSky
        ? d
        : { ...d, styleSettings: { ...d.styleSettings, skyColor: targetSky } }
    );
  }, [uiTheme.mode, uiTheme.syncViewportBg]);

  const handleUpdateUiTheme = useCallback((patch: Partial<UIThemeSettings>) => {
    setUiTheme((prev) => ({ ...prev, ...patch }));
  }, []);

  // Auto-save project to localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
      } catch {
        // Ignore storage quota issues
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [doc]);

  const commitDoc = useCallback((updater: (prev: CADProjectDocument) => CADProjectDocument) => {
    setDoc((prev) => {
      setUndoStack((u) => [...u.slice(-29), prev]);
      setRedoStack([]);
      return updater(prev);
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setDoc((cur) => {
        setRedoStack((r) => [...r, cur]);
        return previous;
      });
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setDoc((cur) => {
        setUndoStack((u) => [...u, cur]);
        return next;
      });
      return r.slice(0, -1);
    });
  }, []);

  const levels = doc.levels && doc.levels.length > 0 ? doc.levels : DEFAULT_LEVELS;
  const activeLevel = levels.find((l) => l.id === doc.activeLevelId) ?? levels[0];
  const levelFilterMode: LevelFilterMode = doc.levelFilterMode ?? 'up_to_active';

  const handleAddEntity = useCallback(
    (entity: CADEntity, selectNew = true) => {
      const stamped: CADEntity = {
        ...entity,
        levelId: entity.levelId ?? activeLevel.id,
      };
      commitDoc((prev) => ({
        ...prev,
        entities: [...prev.entities, stamped],
      }));
      if (selectNew) setSelectedIds([stamped.id]);
    },
    [commitDoc, activeLevel.id]
  );

  const handleBatchAddEntities = useCallback(
    (newEntities: CADEntity[]) => {
      if (newEntities.length === 0) return;
      const stamped = newEntities.map((e) => ({
        ...e,
        levelId: e.levelId ?? activeLevel.id,
      }));
      commitDoc((prev) => ({
        ...prev,
        entities: [...prev.entities, ...stamped],
      }));
      setSelectedIds(stamped.map((e) => e.id));
    },
    [commitDoc, activeLevel.id]
  );

  const handleUpdateEntity = useCallback((entity: CADEntity, pushHistory = true) => {
    if (pushHistory) {
      setDoc((prev) => {
        setUndoStack((u) => [...u.slice(-29), prev]);
        setRedoStack([]);
        return {
          ...prev,
          entities: prev.entities.map((e) => (e.id === entity.id ? entity : e)),
        };
      });
    } else {
      setDoc((prev) => ({
        ...prev,
        entities: prev.entities.map((e) => (e.id === entity.id ? entity : e)),
      }));
    }
  }, []);

  const handleDeleteEntity = useCallback(
    (id: string) => {
      commitDoc((prev) => ({
        ...prev,
        entities: prev.entities.filter((e) => e.id !== id),
      }));
      setSelectedIds((prev) => prev.filter((sid) => sid !== id));
    },
    [commitDoc]
  );

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const toRemove = new Set(selectedIds);
    commitDoc((prev) => ({
      ...prev,
      entities: prev.entities.filter((e) => !toRemove.has(e.id) || e.locked),
    }));
    setSelectedIds([]);
  }, [selectedIds, commitDoc]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const clones: CADEntity[] = [];
    for (const id of selectedIds) {
      const orig = doc.entities.find((e) => e.id === id);
      if (!orig) continue;
      if (orig.kind === 'line') {
        clones.push({
          ...orig,
          id: `line_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: `${orig.name} (Copia)`,
          points: orig.points.map((p) => ({ x: p.x + 1, y: p.y, z: p.z + 1 })),
        });
      } else {
        clones.push({
          ...orig,
          id: `ent_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: `${orig.name} (Copia)`,
          position: {
            x: orig.position.x + 1.2,
            y: orig.position.y,
            z: orig.position.z + 1.2,
          },
        });
      }
    }
    if (clones.length > 0) {
      commitDoc((prev) => ({
        ...prev,
        entities: [...prev.entities, ...clones],
      }));
      setSelectedIds(clones.map((c) => c.id));
    }
  }, [selectedIds, doc.entities, commitDoc]);

  const handleAddDimension = useCallback(
    (dim: DimensionAnnotation) => {
      commitDoc((prev) => ({
        ...prev,
        dimensions: [...prev.dimensions, { ...dim, levelId: dim.levelId ?? activeLevel.id }],
      }));
    },
    [commitDoc, activeLevel.id]
  );

  const handleDeleteDimension = useCallback(
    (id: string) => {
      commitDoc((prev) => ({
        ...prev,
        dimensions: prev.dimensions.filter((d) => d.id !== id),
      }));
    },
    [commitDoc]
  );

  const handleSelectPresetToPlace = useCallback((presetId: ComponentPresetId) => {
    setPendingPresetId(presetId);
    setActiveTool('place_component');
  }, []);

  const handleInsertComponent = useCallback(
    (presetId: ComponentPresetId) => {
      if (isWallOpeningPreset(presetId)) {
        handleSelectPresetToPlace(presetId);
        return;
      }
      const meta = COMPONENT_PRESET_META[presetId];
      const newComp: ComponentEntity = {
        id: `comp_${Date.now()}`,
        kind: 'component',
        presetId,
        name: meta.name,
        tagId: meta.defaultTagId,
        levelId: activeLevel.id,
        materialId: meta.defaultMaterialId,
        position: {
          x: 0,
          y: Number((activeLevel.elevation + (meta.defaultElevation ?? 0)).toFixed(4)),
          z: 0,
        },
        quaternion: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
        castShadow: true,
        receiveShadow: true,
        locked: false,
        visible: true,
      };
      handleAddEntity(newComp, true);
      setActiveTool('move');
    },
    [handleAddEntity, handleSelectPresetToPlace, activeLevel.id, activeLevel.elevation]
  );

  const handleImport3DModel = useCallback((file: File) => {
    const customId = `imported_3d_${Date.now()}`;
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    COMPONENT_PRESET_META[customId] = {
      id: customId,
      name: `3D/SKP: ${cleanName}`,
      defaultMaterialId: 'wood_oak',
      defaultTagId: 'tag_furniture',
      dims: [1.5, 1.5, 1.5],
    };
    handleSelectPresetToPlace(customId);
  }, [handleSelectPresetToPlace]);

  const handleChangeViewMode = useCallback(
    (mode: ViewMode) => {
      const prevMode = viewMode;
      setViewMode(mode);
      setOrthographic(mode === '2d');
      setActiveSceneId(null);
      if (mode === '2d') {
        viewportRef.current?.applyCameraPreset('top');
      } else if (mode === '3d' && prevMode === '2d') {
        viewportRef.current?.applyCameraPreset('iso');
      }
    },
    [viewMode]
  );

  const handleSelectLevel = useCallback((levelId: string) => {
    setDoc((prev) => ({
      ...prev,
      activeLevelId: levelId,
    }));
  }, []);

  const handleAddLevel = useCallback(() => {
    commitDoc((prev) => {
      const curLevels = prev.levels && prev.levels.length > 0 ? prev.levels : DEFAULT_LEVELS;
      const last = curLevels[curLevels.length - 1];
      const nextNum = curLevels.length + 1;
      const newHeight = Number((prev.modelSettings.wallHeight || last.height || 3.0).toFixed(2));
      const newLevel: FloorLevel = {
        id: `level_${Date.now()}`,
        name: `Nivel ${nextNum}`,
        elevation: Number((last.elevation + last.height).toFixed(3)),
        height: newHeight,
      };
      return {
        ...prev,
        levels: [...curLevels, newLevel],
        activeLevelId: newLevel.id,
      };
    });
  }, [commitDoc]);

  const handleDeleteLevel = useCallback(
    (levelId: string) => {
      commitDoc((prev) => {
        const curLevels = prev.levels && prev.levels.length > 0 ? prev.levels : DEFAULT_LEVELS;
        if (curLevels.length <= 1) return prev;
        const nextLevels = curLevels.filter((l) => l.id !== levelId);
        // Recompute elevations cleanly above deleted level
        let runningElev = nextLevels[0].elevation;
        const normalized = nextLevels.map((lvl, idx) => {
          const updated = idx === 0 ? lvl : { ...lvl, elevation: Number(runningElev.toFixed(3)) };
          runningElev = updated.elevation + updated.height;
          return updated;
        });
        const fallbackId = normalized[0].id;
        return {
          ...prev,
          levels: normalized,
          activeLevelId: prev.activeLevelId === levelId ? fallbackId : prev.activeLevelId,
          entities: prev.entities.map((e) =>
            e.levelId === levelId ? { ...e, levelId: fallbackId } : e
          ),
          dimensions: prev.dimensions.map((d) =>
            d.levelId === levelId ? { ...d, levelId: fallbackId } : d
          ),
        };
      });
    },
    [commitDoc]
  );

  const handleUpdateLevelHeight = useCallback(
    (levelId: string, height: number) => {
      const clampedH = Math.max(2.0, Math.min(8.0, Number(height.toFixed(2))));
      commitDoc((prev) => {
        const curLevels = prev.levels && prev.levels.length > 0 ? prev.levels : DEFAULT_LEVELS;
        let runningElev = curLevels[0].elevation;
        const updatedLevels = curLevels.map((lvl, idx) => {
          const nextH = lvl.id === levelId ? clampedH : lvl.height;
          const elev = idx === 0 ? lvl.elevation : Number(runningElev.toFixed(3));
          runningElev = elev + nextH;
          return { ...lvl, elevation: elev, height: nextH };
        });
        return {
          ...prev,
          levels: updatedLevels,
        };
      });
    },
    [commitDoc]
  );

  const handleChangeLevelFilterMode = useCallback((mode: LevelFilterMode) => {
    setDoc((prev) => ({
      ...prev,
      levelFilterMode: mode,
    }));
  }, []);

  const handleGenerateFurnishedPlan = useCallback(
    (presetId: FloorplanPresetId) => {
      const generated = createFurnishedFloorplanPreset(presetId, doc.modelSettings);
      commitDoc((prev) => ({
        ...prev,
        name: generated.name,
        entities: generated.entities,
        dimensions: generated.dimensions,
        styleSettings: {
          ...prev.styleSettings,
          showDimensions: true,
        },
      }));
      setSelectedIds([]);
      handleChangeViewMode('2d');
      window.setTimeout(() => viewportRef.current?.zoomExtents(), 120);
    },
    [doc.modelSettings, commitDoc, handleChangeViewMode]
  );

  const handleAutoDimension = useCallback(() => {
    commitDoc((prev) => {
      const generated = generateAutoDimensions(prev.entities);
      if (generated.length === 0) return prev;
      const existingKeys = new Set(
        prev.dimensions.map((d) => {
          const a = `${d.start.x.toFixed(2)},${d.start.z.toFixed(2)}`;
          const b = `${d.end.x.toFixed(2)},${d.end.z.toFixed(2)}`;
          return a < b ? `${a}|${b}` : `${b}|${a}`;
        })
      );
      const uniqueNew = generated.filter((d) => {
        const a = `${d.start.x.toFixed(2)},${d.start.z.toFixed(2)}`;
        const b = `${d.end.x.toFixed(2)},${d.end.z.toFixed(2)}`;
        const key = a < b ? `${a}|${b}` : `${b}|${a}`;
        if (existingKeys.has(key)) return false;
        existingKeys.add(key);
        return true;
      });
      return {
        ...prev,
        dimensions: [...prev.dimensions, ...uniqueNew],
        styleSettings: {
          ...prev.styleSettings,
          showDimensions: true,
        },
      };
    });
  }, [commitDoc]);

  const handleImportDXF = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || '');
        const analysis = analyzeDXFFile(text);

        const cadRef: CadReference = {
          name: file.name,
          rawContent: text,
          unit: analysis.detectedUnit,
          customMultiplier: analysis.suggestedMultiplier,
          detectedUnit: analysis.detectedUnit,
          rawSpanX: analysis.rawSpanX,
          rawSpanZ: analysis.rawSpanZ,
          widthMeters: analysis.suggestedWidthMeters,
          depthMeters: analysis.suggestedDepthMeters,
          visible: true,
        };
        const lines = parseDXFToLineEntities(
          text,
          'tag_cad_import',
          analysis.detectedUnit,
          analysis.suggestedMultiplier
        );
        commitDoc((prev) => ({
          ...prev,
          cadReference: cadRef,
          entities: [...prev.entities.filter((e) => e.tagId !== 'tag_cad_import'), ...lines],
        }));
        handleChangeViewMode('2d');
        setCadScaleOpen(true);
        window.setTimeout(() => viewportRef.current?.zoomExtents(), 150);
      };
      reader.readAsText(file);
    },
    [commitDoc, handleChangeViewMode]
  );

  const handleUpdateCadReference = useCallback(
    (patch: Partial<CadReference> | null) => {
      setDoc((prev) => {
        if (patch === null) {
          return {
            ...prev,
            cadReference: null,
            entities: prev.entities.filter((e) => e.tagId !== 'tag_cad_import'),
          };
        }
        if (!prev.cadReference) return prev;
        const updatedRef: CadReference = { ...prev.cadReference, ...patch };
        if (updatedRef.rawSpanX === undefined || updatedRef.rawSpanZ === undefined) {
          const analysis = analyzeDXFFile(updatedRef.rawContent);
          updatedRef.rawSpanX = analysis.rawSpanX;
          updatedRef.rawSpanZ = analysis.rawSpanZ;
        }
        const unitFactor = getUnitScaleFactor(updatedRef.unit);
        const totalScale =
          unitFactor * (updatedRef.customMultiplier > 0 ? updatedRef.customMultiplier : 1.0);
        if (updatedRef.rawSpanX !== undefined && updatedRef.rawSpanZ !== undefined) {
          updatedRef.widthMeters = Number((updatedRef.rawSpanX * totalScale).toFixed(2));
          updatedRef.depthMeters = Number((updatedRef.rawSpanZ * totalScale).toFixed(2));
        }

        const newLines = parseDXFToLineEntities(
          updatedRef.rawContent,
          'tag_cad_import',
          updatedRef.unit,
          updatedRef.customMultiplier
        );
        const filteredEntities = prev.entities.filter((e) => e.tagId !== 'tag_cad_import');
        return {
          ...prev,
          cadReference: updatedRef,
          entities: [...filteredEntities, ...newLines],
        };
      });
    },
    []
  );

  const handleImportFloorplanImage = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        if (!dataUrl) return;
        const img = new Image();
        img.onload = () => {
          const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
          const widthMeters = 16;
          const depthMeters = Number((widthMeters * aspect).toFixed(2));
          setDoc((prev) => ({
            ...prev,
            floorplanImage: {
              dataUrl,
              name: file.name,
              widthMeters,
              depthMeters,
              opacity: 0.45,
              visible: true,
              offsetX: 0,
              offsetZ: 0,
            },
          }));
          handleChangeViewMode('2d');
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    },
    [handleChangeViewMode]
  );

  const handleUpdateFloorplanImage = useCallback(
    (patch: Partial<FloorplanReferenceImage> | null) => {
      setDoc((prev) => {
        if (patch === null) return { ...prev, floorplanImage: null };
        if (!prev.floorplanImage) return prev;
        return {
          ...prev,
          floorplanImage: { ...prev.floorplanImage, ...patch },
        };
      });
    },
    []
  );

  const handleSelectScene = useCallback((scene: SceneBookmark) => {
    setActiveSceneId(scene.id);
    setDoc((prev) => ({
      ...prev,
      styleSettings: { ...prev.styleSettings, renderStyle: scene.style },
      shadowSettings: {
        ...prev.shadowSettings,
        timeOfDay: scene.timeOfDay,
        enabled: scene.shadowsEnabled,
      },
    }));
    viewportRef.current?.flyToCamera(
      scene.cameraPosition,
      scene.cameraTarget,
      scene.orthographic
    );
  }, []);

  const handleAddScene = useCallback(() => {
    const cam = viewportRef.current?.getCameraState();
    if (!cam) return;
    const newScene: SceneBookmark = {
      id: `scene_${Date.now()}`,
      name: `Escena ${doc.scenes.length + 1}`,
      cameraPosition: cam.position,
      cameraTarget: cam.target,
      orthographic: cam.orthographic,
      style: doc.styleSettings.renderStyle,
      timeOfDay: doc.shadowSettings.timeOfDay,
      shadowsEnabled: doc.shadowSettings.enabled,
    };
    setDoc((prev) => ({ ...prev, scenes: [...prev.scenes, newScene] }));
    setActiveSceneId(newScene.id);
  }, [doc.scenes.length, doc.styleSettings.renderStyle, doc.shadowSettings]);

  const handleDeleteScene = useCallback((id: string) => {
    setDoc((prev) => ({
      ...prev,
      scenes: prev.scenes.filter((s) => s.id !== id),
    }));
    setActiveSceneId((cur) => (cur === id ? null : cur));
  }, []);

  const handleOpenJSON = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as CADProjectDocument;
        if (parsed && Array.isArray(parsed.entities)) {
          setDoc({
            ...parsed,
            levels:
              Array.isArray(parsed.levels) && parsed.levels.length > 0
                ? parsed.levels
                : DEFAULT_LEVELS.map((l) => ({ ...l })),
            activeLevelId: parsed.activeLevelId || DEFAULT_LEVELS[0].id,
            levelFilterMode: parsed.levelFilterMode ?? 'up_to_active',
          });
          setUndoStack([]);
          setRedoStack([]);
          setSelectedIds([]);
          if (parsed.scenes?.[0]) {
            setActiveSceneId(parsed.scenes[0].id);
            viewportRef.current?.flyToCamera(
              parsed.scenes[0].cameraPosition,
              parsed.scenes[0].cameraTarget,
              parsed.scenes[0].orthographic
            );
          }
        }
      } catch {
        // Invalid JSON file ignored gracefully
      }
    };
    reader.readAsText(file);
  }, []);

  const handleExportPNG = useCallback(() => {
    const dataUrl = viewportRef.current?.captureScreenshot();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${doc.name.toLowerCase().replace(/[^a-z0-9]+/gi, '_') || 'vista'}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [doc.name]);

  const executeAiRenderPipeline = useCallback(
    async (params: {
      baseUrl: string;
      atmosphere: RenderAtmosphere;
      stylePreset: AiRenderStylePreset;
      fidelity: AiRenderFidelity;
      customPrompt?: string;
      titlePrefix: string;
    }) => {
      aiAbortRef.current?.abort();
      const controller = new AbortController();
      aiAbortRef.current = controller;

      setAiRendering(true);
      setAiError(null);
      setAiProgress({
        stage: 'analyzing',
        message: 'Preparando render base y analizando escena con IA gratuita...',
      });
      setGalleryOpen(true);

      try {
        const res = await runFreeAiPhotorealRender({
          baseImageDataUrl: params.baseUrl,
          atmosphere: params.atmosphere,
          stylePreset: params.stylePreset,
          fidelity: params.fidelity,
          customPrompt: params.customPrompt,
          upscale: true,
          signal: controller.signal,
          onProgress: (p) => setAiProgress(p),
        });

        const aiItem: RenderGalleryItem = {
          id: `airnd_${Date.now()}`,
          title: `${params.titlePrefix} · IA Fotorealista`,
          kind: 'render',
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          resolution: res.outputResolution,
          atmosphere: params.atmosphere,
          dataUrl: res.imageDataUrl,
          isAiEnhanced: true,
          aiModel: res.modelUsed,
          aiStylePreset: params.stylePreset,
          originalDataUrl: params.baseUrl,
        };
        setGalleryItems((prev) => [aiItem, ...prev]);
        setSelectedGalleryId(aiItem.id);
      } catch (err) {
        if (!controller.signal.aborted) {
          setAiError(
            err instanceof Error
              ? err.message
              : 'No se pudo completar el render con IA gratuita.'
          );
        }
      } finally {
        if (aiAbortRef.current === controller) {
          setAiRendering(false);
          setAiProgress(null);
        }
      }
    },
    []
  );

  const handleRenderAiFromViewport = useCallback(
    (
      atmosphere: RenderAtmosphere,
      stylePreset: AiRenderStylePreset,
      fidelity: AiRenderFidelity,
      customPrompt?: string
    ) => {
      const baseUrl = viewportRef.current?.captureHighResRender({
        width: 1920,
        height: 1080,
        atmosphere,
      });
      if (!baseUrl) return;

      const baseItem: RenderGalleryItem = {
        id: `rnd_${Date.now()}`,
        title: `${doc.name} · Base 3D`,
        kind: 'render',
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        resolution: '1920×1080 FHD',
        atmosphere,
        dataUrl: baseUrl,
      };
      setGalleryItems((prev) => [baseItem, ...prev]);
      setSelectedGalleryId(baseItem.id);

      void executeAiRenderPipeline({
        baseUrl,
        atmosphere,
        stylePreset,
        fidelity,
        customPrompt,
        titlePrefix: doc.name,
      });
    },
    [doc.name, executeAiRenderPipeline]
  );

  const handleEnhanceGalleryItemWithAi = useCallback(
    (itemId: string, stylePreset: AiRenderStylePreset, fidelity: AiRenderFidelity) => {
      const item = galleryItems.find((i) => i.id === itemId);
      if (!item) return;
      const sourceUrl = item.originalDataUrl || item.dataUrl;
      void executeAiRenderPipeline({
        baseUrl: sourceUrl,
        atmosphere: item.atmosphere,
        stylePreset,
        fidelity,
        titlePrefix: doc.name,
      });
    },
    [galleryItems, doc.name, executeAiRenderPipeline]
  );

  // Global SketchUp keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement ||
        document.activeElement instanceof HTMLSelectElement
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (viewMode === 'walk') return;

      const shortcutMap: Record<string, ToolId> = {
        ' ': 'select',
        w: 'wall',
        k: 'room',
        l: 'line',
        r: 'rectangle',
        c: 'circle',
        g: 'polygon',
        a: 'arc',
        p: 'pushpull',
        f: 'offset',
        m: 'move',
        q: 'rotate',
        s: 'scale',
        b: 'paint',
        e: 'eraser',
        t: 'tape',
        d: 'dimension',
        o: 'orbit',
        h: 'pan',
        z: 'zoom',
      };

      const keyLower = e.key.toLowerCase();
      if (keyLower === 'r' && activeTool === 'place_component') {
        return;
      }

      const tool = shortcutMap[keyLower];
      if (tool) {
        e.preventDefault();
        setActiveTool(tool);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setTrayOpen((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTool, viewMode, handleUndo, handleRedo, handleDeleteSelected, handleDuplicateSelected]);

  return (
    <div className="w-screen h-screen flex flex-col overflow-hidden bg-[#F4F5F7] dark:bg-[#0E1117] text-[#181B20] dark:text-[#F1F5F9] transition-colors">
      <TopBar
        projectName={doc.name}
        onProjectNameChange={(name) => setDoc((prev) => ({ ...prev, name }))}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        hasSelection={selectedIds.length > 0}
        orthographic={orthographic}
        sectionEnabled={doc.sectionPlane.enabled}
        trayOpen={trayOpen}
        galleryCount={galleryItems.length}
        tourActive={tourActive}
        uiTheme={uiTheme}
        onUpdateUiTheme={handleUpdateUiTheme}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onDuplicate={handleDuplicateSelected}
        onDeleteSelected={handleDeleteSelected}
        onNewProject={() => {
          const fresh = createEmptyProject();
          setDoc(fresh);
          setUndoStack([]);
          setRedoStack([]);
          setSelectedIds([]);
          setActiveSceneId(fresh.scenes[0].id);
          viewportRef.current?.flyToCamera(
            fresh.scenes[0].cameraPosition,
            fresh.scenes[0].cameraTarget,
            false
          );
        }}
        onOpenJSON={handleOpenJSON}
        onSaveJSON={() => exportProjectJSON(doc)}
        onExportOBJ={() => {
          const grp = viewportRef.current?.getSceneEntitiesGroup();
          if (grp) exportSceneOBJ(grp, doc.name);
        }}
        onExportSTL={() => {
          const grp = viewportRef.current?.getSceneEntitiesGroup();
          if (grp) exportSceneSTL(grp, doc.name);
        }}
        onExportPNG={handleExportPNG}
        onOpenPdfPrint={() => setPdfPrintOpen(true)}
        onOpenDetails={() => setDetailOpen(true)}
        onCameraPreset={(preset) => {
          setActiveSceneId(null);
          viewportRef.current?.applyCameraPreset(preset);
        }}
        onZoomExtents={() => viewportRef.current?.zoomExtents()}
        onToggleOrthographic={() => {
          setOrthographic((v) => {
            const next = !v;
            setViewMode(next ? '2d' : '3d');
            return next;
          });
        }}
        onToggleSection={() =>
          setDoc((prev) => ({
            ...prev,
            sectionPlane: {
              ...prev.sectionPlane,
              enabled: !prev.sectionPlane.enabled,
            },
          }))
        }
        onToggleTray={() => setTrayOpen((v) => !v)}
        onRenderImage={(atmosphere: RenderAtmosphere, quality: RenderQuality) => {
          const dims =
            quality === '4k'
              ? { w: 3840, h: 2160, label: '3840×2160 4K' }
              : quality === 'uhd'
              ? { w: 2560, h: 1440, label: '2560×1440 2K' }
              : quality === 'fhd'
              ? { w: 1920, h: 1080, label: '1920×1080 FHD' }
              : { w: 1280, h: 720, label: '1280×720 HD' };
          const url = viewportRef.current?.captureHighResRender({
            width: dims.w,
            height: dims.h,
            atmosphere,
          });
          if (!url) return;
          const item: RenderGalleryItem = {
            id: `rnd_${Date.now()}`,
            title: `${doc.name} · Render`,
            kind: 'render',
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            resolution: dims.label,
            atmosphere,
            dataUrl: url,
          };
          setGalleryItems((prev) => [item, ...prev]);
          setSelectedGalleryId(item.id);
          setGalleryOpen(true);
        }}
        onRenderAiImage={handleRenderAiFromViewport}
        onRender360={(atmosphere: RenderAtmosphere) => {
          const url = viewportRef.current?.capturePanorama360({ atmosphere });
          if (!url) return;
          const item: RenderGalleryItem = {
            id: `p360_${Date.now()}`,
            title: `${doc.name} · Panorama 360°`,
            kind: 'panorama_360',
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            resolution: '2048×1024 360°',
            atmosphere,
            dataUrl: url,
          };
          setGalleryItems((prev) => [item, ...prev]);
          setSelectedGalleryId(item.id);
          setGalleryOpen(true);
        }}
        onStartLiveTour={() => {
          setViewMode('3d');
          viewportRef.current?.startVirtualTour();
        }}
        onCaptureTour={(atmosphere: RenderAtmosphere) => {
          const res = viewportRef.current?.captureVirtualTour({ atmosphere });
          if (!res) return;
          const item: RenderGalleryItem = {
            id: `tour_${Date.now()}`,
            title: `${doc.name} · Recorrido Virtual`,
            kind: 'virtual_tour',
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            resolution: `${res.tourFrames.length} fotogramas HD`,
            atmosphere,
            dataUrl: res.dataUrl,
            tourFrames: res.tourFrames,
          };
          setGalleryItems((prev) => [item, ...prev]);
          setSelectedGalleryId(item.id);
          setGalleryOpen(true);
        }}
        onOpenGallery={() => setGalleryOpen(true)}
        onOpenTutorials={() => setTutorialsOpen(true)}
        onOpenSupport={() => setSupportOpen(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <ToolPalette
          activeTool={activeTool}
          catalogOpen={catalogOpen}
          onToggleCatalog={() => setCatalogOpen((v) => !v)}
          onSelectTool={setActiveTool}
          onInsertComponent={handleInsertComponent}
        />

        <CoohomCatalogPanel
          isOpen={catalogOpen}
          activeTool={activeTool}
          activeMaterialId={activeMaterialId}
          hasSelection={selectedIds.length > 0}
          pendingPresetId={pendingPresetId}
          modelSettings={doc.modelSettings}
          floorplanImage={doc.floorplanImage}
          cadReference={doc.cadReference}
          onClose={() => setCatalogOpen(false)}
          onSelectTool={setActiveTool}
          onSelectMaterial={(matId) => {
            setActiveMaterialId(matId);
            if (selectedIds.length > 0) {
              commitDoc((prev) => ({
                ...prev,
                entities: prev.entities.map((e) =>
                  selectedIds.includes(e.id) && e.kind !== 'line' && !e.locked
                    ? { ...e, materialId: matId, customColor: undefined }
                    : e
                ),
              }));
            } else {
              setActiveTool('paint');
            }
          }}
          onSelectPresetToPlace={handleSelectPresetToPlace}
          onGenerateFurnishedPlan={handleGenerateFurnishedPlan}
          onAutoDimension={handleAutoDimension}
          onOpenPdfPrint={() => setPdfPrintOpen(true)}
          onOpenDetails={() => setDetailOpen(true)}
          onImportDXF={handleImportDXF}
          onImportFloorplanImage={handleImportFloorplanImage}
          onUpdateFloorplanImage={handleUpdateFloorplanImage}
          onUpdateCadReference={handleUpdateCadReference}
          onOpenCadScaleModal={() => setCadScaleOpen(true)}
          onUpdateModelSettings={(patch) =>
            setDoc((prev) => ({
              ...prev,
              modelSettings: { ...prev.modelSettings, ...patch },
            }))
          }
          onImport3DModel={handleImport3DModel}
        />

        <main className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
          <SceneTabs
            scenes={doc.scenes}
            activeSceneId={activeSceneId}
            onSelectScene={handleSelectScene}
            onAddScene={handleAddScene}
            onDeleteScene={handleDeleteScene}
          />

          <Viewport3D
            ref={viewportRef}
            entities={doc.entities}
            dimensions={doc.dimensions}
            tags={doc.tags}
            scenes={doc.scenes}
            selectedIds={selectedIds}
            activeTool={activeTool}
            activeMaterialId={activeMaterialId}
            pendingPresetId={pendingPresetId}
            viewMode={viewMode}
            levels={levels}
            activeLevelId={activeLevel.id}
            levelFilterMode={levelFilterMode}
            floorplanImage={doc.floorplanImage}
            cadReference={doc.cadReference}
            onOpenCadScaleModal={() => setCadScaleOpen(true)}
            onUpdateCadReference={handleUpdateCadReference}
            styleSettings={doc.styleSettings}
            shadowSettings={doc.shadowSettings}
            sectionPlane={doc.sectionPlane}
            modelSettings={doc.modelSettings}
            orthographic={orthographic}
            onSelectIds={setSelectedIds}
            onAddEntity={handleAddEntity}
            onBatchAddEntities={handleBatchAddEntities}
            onUpdateEntity={handleUpdateEntity}
            onDeleteEntity={handleDeleteEntity}
            onAddDimension={handleAddDimension}
            onDeleteDimension={handleDeleteDimension}
            onToggleOrthographic={setOrthographic}
            onChangeViewMode={handleChangeViewMode}
            onSelectLevel={handleSelectLevel}
            onAddLevel={handleAddLevel}
            onDeleteLevel={handleDeleteLevel}
            onUpdateLevelHeight={handleUpdateLevelHeight}
            onChangeLevelFilterMode={handleChangeLevelFilterMode}
            onUpdateModelSettings={(patch) =>
              setDoc((prev) => ({
                ...prev,
                modelSettings: { ...prev.modelSettings, ...patch },
              }))
            }
            onTourStateChange={setTourActive}
            onStatusUpdate={setStatusInfo}
          />
        </main>

        {trayOpen && (
          <InspectorTray
            entities={doc.entities}
            selectedIds={selectedIds}
            tags={doc.tags}
            activeMaterialId={activeMaterialId}
            styleSettings={doc.styleSettings}
            shadowSettings={doc.shadowSettings}
            sectionPlane={doc.sectionPlane}
            modelSettings={doc.modelSettings}
            onSelectIds={setSelectedIds}
            onFocusEntity={(id) => viewportRef.current?.focusEntity(id)}
            onUpdateEntity={handleUpdateEntity}
            onSelectMaterial={(matId) => {
              setActiveMaterialId(matId);
              if (selectedIds.length === 0) setActiveTool('paint');
            }}
            onApplyMaterialToSelection={(matId) => {
              commitDoc((prev) => ({
                ...prev,
                entities: prev.entities.map((e) =>
                  selectedIds.includes(e.id) && e.kind !== 'line' && !e.locked
                    ? { ...e, materialId: matId, customColor: undefined }
                    : e
                ),
              }));
            }}
            onUpdateStyle={(patch) =>
              setDoc((prev) => ({
                ...prev,
                styleSettings: { ...prev.styleSettings, ...patch },
              }))
            }
            onUpdateShadows={(patch) =>
              setDoc((prev) => ({
                ...prev,
                shadowSettings: { ...prev.shadowSettings, ...patch },
              }))
            }
            onUpdateSection={(patch) =>
              setDoc((prev) => ({
                ...prev,
                sectionPlane: { ...prev.sectionPlane, ...patch },
              }))
            }
            onUpdateModelSettings={(patch) =>
              setDoc((prev) => ({
                ...prev,
                modelSettings: { ...prev.modelSettings, ...patch },
              }))
            }
            onToggleTag={(tagId) =>
              setDoc((prev) => ({
                ...prev,
                tags: prev.tags.map((t) =>
                  t.id === tagId ? { ...t, visible: !t.visible } : t
                ),
              }))
            }
            onAddTag={(name) => {
              const colors = ['#2563EB', '#16A34A', '#D97706', '#DC2626', '#7C3AED'];
              setDoc((prev) => ({
                ...prev,
                tags: [
                  ...prev.tags,
                  {
                    id: `tag_${Date.now()}`,
                    name,
                    color: colors[prev.tags.length % colors.length],
                    visible: true,
                  },
                ],
              }));
            }}
          />
        )}
      </div>

      <StatusVCBBar
        activeTool={activeTool}
        vcbLabel={statusInfo.vcbLabel}
        vcbValue={statusInfo.vcbValue}
        cursorPos={statusInfo.cursorPos}
        inferenceLabel={statusInfo.inferenceLabel}
        axisLock={statusInfo.axisLock}
        units={doc.modelSettings.units}
        workingScale={doc.modelSettings.workingScale ?? '1:100'}
        onUpdateModelSettings={(patch) =>
          setDoc((prev) => ({
            ...prev,
            modelSettings: { ...prev.modelSettings, ...patch },
          }))
        }
        onSubmitVcb={(val) => viewportRef.current?.applyVcbCommand(val) ?? false}
        onOpenSupport={() => setSupportOpen(true)}
      />

      <RenderGalleryModal
        isOpen={galleryOpen}
        items={galleryItems}
        selectedId={selectedGalleryId}
        aiRendering={aiRendering}
        aiProgress={aiProgress}
        aiError={aiError}
        onSelectId={setSelectedGalleryId}
        onDeleteItem={(id) => {
          setGalleryItems((prev) => prev.filter((item) => item.id !== id));
          setSelectedGalleryId((cur) => (cur === id ? null : cur));
        }}
        onEnhanceItemWithAi={handleEnhanceGalleryItemWithAi}
        onCancelAiRender={() => {
          aiAbortRef.current?.abort();
          setAiRendering(false);
          setAiProgress(null);
        }}
        onClearAiError={() => setAiError(null)}
        onClose={() => setGalleryOpen(false)}
      />

      <SupportSponsorsModal
        isOpen={supportOpen}
        onClose={() => setSupportOpen(false)}
      />

      <FloorplanPrintModal
        isOpen={pdfPrintOpen}
        doc={doc}
        onAutoDimension={handleAutoDimension}
        onClose={() => setPdfPrintOpen(false)}
      />

      <ArchitecturalDetailModal
        isOpen={detailOpen}
        doc={doc}
        onClose={() => setDetailOpen(false)}
      />

      <VideoTutorialModal
        isOpen={tutorialsOpen}
        onClose={() => setTutorialsOpen(false)}
        onPracticeLesson={({ tool, viewMode: nextViewMode }) => {
          if (nextViewMode) handleChangeViewMode(nextViewMode);
          if (tool) setActiveTool(tool);
        }}
      />

      <CadScaleModal
        isOpen={cadScaleOpen}
        cadRef={doc.cadReference ?? null}
        onApply={(patch) => {
          handleUpdateCadReference(patch);
          setCadScaleOpen(false);
          window.setTimeout(() => viewportRef.current?.zoomExtents(), 100);
        }}
        onClose={() => setCadScaleOpen(false)}
      />
    </div>
  );
}
