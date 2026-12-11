export type ToolId =
  | 'select'
  | 'line'
  | 'rectangle'
  | 'circle'
  | 'polygon'
  | 'arc'
  | 'wall'
  | 'room'
  | 'hole'
  | 'place_component'
  | 'pushpull'
  | 'offset'
  | 'move'
  | 'rotate'
  | 'scale'
  | 'paint'
  | 'eraser'
  | 'tape'
  | 'dimension'
  | 'section'
  | 'orbit'
  | 'pan'
  | 'zoom';

export type UnitSystem = 'm' | 'cm' | 'mm' | 'ft';

export type ViewMode = '2d' | '3d' | 'walk';

export type LevelFilterMode = 'all' | 'up_to_active' | 'active_only';

export interface FloorLevel {
  id: string;
  name: string;
  elevation: number; // base height in meters
  height: number; // floor-to-floor height in meters
}

export type RenderStyle =
  | 'architectural'
  | 'shaded'
  | 'monochrome'
  | 'hidden_line'
  | 'wireframe'
  | 'xray';

export type CameraPreset = 'iso' | 'top' | 'front' | 'right' | 'back' | 'left';

export type AxisLock = 'none' | 'x' | 'y' | 'z';

export type InferenceType =
  | 'endpoint'
  | 'midpoint'
  | 'edge'
  | 'face'
  | 'origin'
  | 'grid'
  | 'axis';

export type ComponentPresetId =
  | 'scale_figure'
  | 'door'
  | 'door_double'
  | 'door_unequal'
  | 'door_sliding'
  | 'door_frame'
  | 'door_pocket'
  | 'door_pivot'
  | 'door_folding'
  | 'door_barn'
  | 'door_louvered'
  | 'door_glass_modern'
  | 'door_security'
  | 'door_arch'
  | 'door_triple'
  | 'window'
  | 'window_french'
  | 'window_bay'
  | 'window_l'
  | 'window_l_bay'
  | 'window_u'
  | 'window_u_bay'
  | 'window_casement'
  | 'window_awning'
  | 'window_sliding'
  | 'window_fixed'
  | 'window_hopper'
  | 'window_clerestory'
  | 'window_pivot'
  | 'window_jalousie'
  | 'window_corner_90'
  | 'window_arch'
  | 'beam'
  | 'pipe'
  | 'column'
  | 'stairs'
  | 'table_set'
  | 'tree'
  | 'sofa_l'
  | 'sofa_2'
  | 'armchair'
  | 'coffee_table'
  | 'tv_console'
  | 'rug_rect'
  | 'dining_6'
  | 'kitchen_counter'
  | 'kitchen_island'
  | 'fridge'
  | 'bed_double'
  | 'bed_single'
  | 'wardrobe'
  | 'desk_chair'
  | 'bath_wc'
  | 'bath_sink'
  | 'bath_shower'
  | 'sofa_minimal'
  | 'lounge_chair_icon'
  | 'coffee_table_glass'
  | 'bed_platform_minimal'
  | 'pendant_lamp_modern'
  | 'sideboard_minimal'
  | 'sofa_chesterfield'
  | 'sofa_sectionale'
  | 'pouf_round'
  | 'armchair_velvet'
  | 'coffee_table_wood'
  | 'console_table'
  | 'fireplace_modern'
  | 'bookshelf_tall'
  | 'tv_wall_unit'
  | 'wine_rack'
  | 'room_divider'
  | 'rocking_chair'
  | 'bench_entryway'
  | 'dining_8p'
  | 'dining_10p'
  | 'bar_stool'
  | 'kitchen_island_l'
  | 'range_hood'
  | 'built_in_oven'
  | 'microwave_unit'
  | 'double_sink_counter'
  | 'coffee_machine_bar'
  | 'pantry_cabinet'
  | 'bed_king'
  | 'bed_queen'
  | 'bunk_bed'
  | 'crib_baby'
  | 'dressing_table'
  | 'shoe_cabinet'
  | 'corner_wardrobe'
  | 'bed_bench'
  | 'nightstand'
  | 'freestanding_tub'
  | 'jacuzzi_spa'
  | 'double_vanity'
  | 'wall_hung_wc'
  | 'urinal'
  | 'hydro_shower'
  | 'led_mirror'
  | 'bathroom_cabinet'
  | 'towel_warmer'
  | 'executive_desk'
  | 'ergonomic_chair'
  | 'tall_bookshelf'
  | 'conference_table'
  | 'metal_file_cabinet'
  | 'reception_desk'
  | 'floor_lamp'
  | 'table_lamp'
  | 'wall_sconce'
  | 'abstract_painting'
  | 'decorative_mirror'
  | 'sculpture_art'
  | 'indoor_plant_monstera'
  | 'indoor_plant_ficus'
  | 'indoor_plant_palm'
  | 'ceramic_vase'
  | 'motorized_curtains'
  | 'round_rug'
  | 'oval_rug'
  | 'geometric_rug'
  | 'pool_lounger'
  | 'garden_umbrella'
  | 'outdoor_dining_set'
  | 'bbq_grill'
  | 'bioclimatic_pergola'
  | 'designer_planter'
  | 'water_fountain'
  | 'garden_swing'
  | 'pendant_light_industrial'
  | 'chandelier_crystal'
  | 'track_lighting'
  | 'spotlight_recessed'
  | 'wall_panel_3d'
  | 'acoustic_panel'
  | 'curved_sofa'
  | 'nesting_tables'
  | 'bar_cart'
  | 'valet_stand'
  | 'coat_rack'
  | 'umbrella_stand'
  | 'storage_bench'
  | 'bean_bag'
  | 'chaise_longue'
  | 'daybed'
  | 'futon_sofa'
  | 'nesting_coffee_table'
  | 'gaming_desk'
  | 'drafting_table'
  | 'standing_desk'
  | 'file_pedestal'
  | 'credenza'
  | 'sideboard_wood'
  | 'buffet_cabinet'
  | 'china_cabinet'
  | 'kitchen_pantry'
  | 'kitchen_cart'
  | 'person_man_standing_casual'
  | 'person_man_standing_suit'
  | 'person_man_walking'
  | 'person_man_walking_briefcase'
  | 'person_woman_standing_casual'
  | 'person_woman_standing_dress'
  | 'person_woman_walking'
  | 'person_woman_walking_phone'
  | 'person_boy_standing'
  | 'person_boy_walking'
  | 'person_girl_standing'
  | 'person_girl_walking'
  | 'tree_oak'
  | 'tree_pine'
  | 'tree_palm'
  | 'tree_olive'
  | 'tree_jacaranda'
  | 'tree_birch'
  | 'tree_cypress'
  | 'tree_bonsai_patio'
  | 'shrub_boxwood'
  | 'shrub_hedge'
  | 'shrub_lavender'
  | 'shrub_fern'
  | 'shrub_agave'
  | 'shrub_planter_mix'
  | 'chandelier_linear_dining'
  | 'pendant_cluster_3'
  | 'ceiling_plafon_led'
  | 'led_cove_strip'
  | 'wall_sconce_modern'
  | 'floor_lamp_tripod'
  | 'desk_lamp_architect'
  | 'outdoor_wall_lantern'
  | 'garden_bollard_light'
  | 'garden_post_lamp'
  | 'pool_underwater_led'
  | string;

export type CoohomMaterialCategory =
  | 'Cartografía'
  | 'Molduras'
  | 'Cerámica'
  | 'Piedra'
  | 'Suelo'
  | 'Placa de hebilla'
  | 'Panel de pared'
  | 'Revestimiento'
  | 'Alfombras'
  | 'Vidrios'
  | 'Metales'
  | 'Iluminación';

export interface MaterialDef {
  id: string;
  name: string;
  category:
    | 'Hormigón y Piedra'
    | 'Maderas'
    | 'Metales'
    | 'Vidrios'
    | 'Acabados'
    | 'Paisaje'
    | 'Iluminación';
  coohomCategory: CoohomMaterialCategory;
  color: string;
  roughness: number;
  metalness: number;
  opacity?: number;
  emissiveColor?: string;
  emissiveIntensity?: number;
  pattern?:
    | 'concrete'
    | 'wood'
    | 'brick'
    | 'tile'
    | 'mosaic'
    | 'lattice_tile'
    | 'marble'
    | 'terrazzo'
    | 'parquet'
    | 'slats'
    | 'woven'
    | 'brushed'
    | 'water'
    | 'grass'
    | 'plaster';
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface ExtrusionEntity {
  id: string;
  kind: 'extrusion';
  name: string;
  tagId: string;
  levelId?: string;
  groupId?: string;
  materialId: string;
  customColor?: string;
  customRoughness?: number;
  customMetalness?: number;
  position: Vec3;
  quaternion: Quat;
  scale: Vec3;
  /** 2D footprint points in local XZ plane */
  profile: [number, number][];
  /** Optional inner cutout loops in local XZ plane */
  holes?: [number, number][][];
  /** Extrusion height along local +Y (0 = planar face) */
  height: number;
  /** Optional semantic architectural role for 2D plan labels */
  archRole?: 'wall' | 'floor' | 'roof' | 'generic';
  castShadow: boolean;
  receiveShadow: boolean;
  locked: boolean;
  visible: boolean;
}

export interface LineEntity {
  id: string;
  kind: 'line';
  name: string;
  tagId: string;
  levelId?: string;
  groupId?: string;
  points: Vec3[];
  isGuide?: boolean;
  color?: string;
  locked: boolean;
  visible: boolean;
}

export interface ComponentEntity {
  id: string;
  kind: 'component';
  presetId: ComponentPresetId;
  name: string;
  tagId: string;
  levelId?: string;
  groupId?: string;
  materialId: string;
  customColor?: string;
  position: Vec3;
  quaternion: Quat;
  scale: Vec3;
  castShadow: boolean;
  receiveShadow: boolean;
  locked: boolean;
  visible: boolean;
}

export type CADEntity = ExtrusionEntity | LineEntity | ComponentEntity;

export interface DimensionAnnotation {
  id: string;
  start: Vec3;
  end: Vec3;
  offset: Vec3;
  tagId: string;
  levelId?: string;
}

export interface CADTag {
  id: string;
  name: string;
  color: string;
  visible: boolean;
}

export interface FloorplanReferenceImage {
  dataUrl: string;
  name: string;
  widthMeters: number;
  depthMeters: number;
  opacity: number;
  visible: boolean;
  offsetX: number;
  offsetZ: number;
}

export interface SectionPlaneState {
  enabled: boolean;
  active: boolean;
  axis: 'y' | 'x' | 'z';
  offset: number;
  flipped: boolean;
  showPlane: boolean;
}

export interface ShadowSettings {
  enabled: boolean;
  timeOfDay: number; // 6.0 to 20.0 hours
  dayOfYear: number; // 0 to 365
  darkness: number; // 0.2 to 1.0
}

export interface StyleSettings {
  renderStyle: RenderStyle;
  showEdges: boolean;
  showProfiles: boolean;
  showAxes: boolean;
  showGrid: boolean;
  showGuides: boolean;
  showDimensions: boolean;
  skyColor: string;
  edgeColor: string;
}

export type WorkingScale =
  | '1:10'
  | '1:20'
  | '1:25'
  | '1:50'
  | '1:75'
  | '1:100'
  | '1:125'
  | '1:200'
  | '1:250'
  | '1:500';

export interface ModelSettings {
  units: UnitSystem;
  workingScale?: WorkingScale;
  snapEnabled: boolean;
  gridStep: number; // in meters
  circleSegments: number;
  polygonSides: number;
  wallThickness: number; // default wall thickness in meters (e.g. 0.18)
  wallHeight: number; // default wall height in meters (e.g. 2.8)
}

export interface SceneBookmark {
  id: string;
  name: string;
  cameraPosition: Vec3;
  cameraTarget: Vec3;
  orthographic: boolean;
  style: RenderStyle;
  timeOfDay: number;
  shadowsEnabled: boolean;
}

export interface InferenceSnap {
  point: Vec3;
  type: InferenceType;
  label: string;
  axis?: AxisLock;
  entityId?: string;
  faceNormal?: Vec3;
  faceIndex?: number;
}

export interface EntityMetrics {
  width: number;
  depth: number;
  height: number;
  area: number;
  volume: number;
  facesCount: number;
  edgesCount: number;
}

export type CadUnit = 'auto' | 'mm' | 'cm' | 'm' | 'ft' | 'in';

export interface CadReference {
  name: string;
  rawContent: string;
  unit: CadUnit;
  customMultiplier: number;
  detectedUnit?: CadUnit;
  rawSpanX?: number;
  rawSpanZ?: number;
  widthMeters?: number;
  depthMeters?: number;
  visible?: boolean;
}

export interface CADProjectDocument {
  version: number;
  name: string;
  entities: CADEntity[];
  dimensions: DimensionAnnotation[];
  tags: CADTag[];
  scenes: SceneBookmark[];
  levels?: FloorLevel[];
  activeLevelId?: string;
  levelFilterMode?: LevelFilterMode;
  styleSettings: StyleSettings;
  shadowSettings: ShadowSettings;
  sectionPlane: SectionPlaneState;
  modelSettings: ModelSettings;
  floorplanImage?: FloorplanReferenceImage | null;
  cadReference?: CadReference | null;
}

export type RenderKind = 'render' | 'panorama_360' | 'virtual_tour';
export type RenderAtmosphere = 'daylight' | 'sunset' | 'studio' | 'night';
export type RenderQuality = 'fast' | 'fhd' | 'uhd' | '4k';
export type AiRenderStylePreset =
  | 'photoreal'
  | 'interior_warm'
  | 'architectural_editorial'
  | 'cinematic';
export type AiRenderFidelity = 'strict' | 'balanced' | 'creative';

export interface RenderGalleryItem {
  id: string;
  title: string;
  kind: RenderKind;
  createdAt: string;
  resolution: string;
  atmosphere: RenderAtmosphere;
  dataUrl: string;
  tourFrames?: string[];
  isAiEnhanced?: boolean;
  aiModel?: string;
  aiStylePreset?: AiRenderStylePreset;
  originalDataUrl?: string;
}

export type UIThemeMode = 'light' | 'dark';
export type UIIconPaletteId =
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'cyan'
  | 'violet'
  | 'rose'
  | 'slate';

export interface UIThemeSettings {
  mode: UIThemeMode;
  iconPalette: UIIconPaletteId;
  colorizeIcons: boolean;
  syncViewportBg: boolean;
}

export type PDFPaperSize = 'A4' | 'A3' | 'LETTER' | 'TABLOID';
export type PDFOrientation = 'landscape' | 'portrait';
export type PDFScaleOption = 'auto' | WorkingScale;

export interface FloorplanPrintConfig {
  paperSize: PDFPaperSize;
  orientation: PDFOrientation;
  scale: PDFScaleOption;
  planTitle: string;
  planSubtitle: string;
  authorName: string;
  sheetCode: string;
  showDimensions: boolean;
  showFurniture: boolean;
  showRoomLabels: boolean;
  showGrid: boolean;
  showNorthArrow: boolean;
  showTitleBlock: boolean;
}
