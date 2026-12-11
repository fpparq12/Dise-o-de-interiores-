import React, { useMemo, useRef, useState } from 'react';
import {
  Armchair,
  Check,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Paintbrush,
  Ruler,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CadReference,
  ComponentPresetId,
  CoohomMaterialCategory,
  FloorplanReferenceImage,
  ModelSettings,
  ToolId,
} from '../types/cad';
import {
  COOHOM_MATERIAL_CATEGORIES,
  getMaterialSwatchUrl,
  MATERIAL_LIBRARY,
} from '../engine/materials';
import {
  FLOORPLAN_PRESETS,
  FloorplanPresetId,
} from '../engine/floorplanGenerator';

interface CoohomCatalogPanelProps {
  isOpen: boolean;
  activeTool: ToolId;
  activeMaterialId: string;
  hasSelection: boolean;
  pendingPresetId: ComponentPresetId | null;
  modelSettings: ModelSettings;
  floorplanImage: FloorplanReferenceImage | null | undefined;
  cadReference?: CadReference | null;
  onClose: () => void;
  onSelectTool: (tool: ToolId) => void;
  onSelectMaterial: (materialId: string) => void;
  onSelectPresetToPlace: (presetId: ComponentPresetId) => void;
  onGenerateFurnishedPlan: (presetId: FloorplanPresetId) => void;
  onAutoDimension: () => void;
  onOpenPdfPrint: () => void;
  onOpenDetails: () => void;
  onImportDXF: (file: File) => void;
  onImportFloorplanImage: (file: File) => void;
  onUpdateFloorplanImage: (patch: Partial<FloorplanReferenceImage> | null) => void;
  onUpdateCadReference?: (patch: Partial<CadReference> | null) => void;
  onOpenCadScaleModal?: () => void;
  onUpdateModelSettings: (patch: Partial<ModelSettings>) => void;
  onImport3DModel?: (file: File) => void;
}

function PlanSvgIcon({ kind }: { kind: string }) {
  const s = 'stroke-[#334155] dark:stroke-[#CBD5E1] fill-none';
  switch (kind) {
    case 'wall':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <path
            d="M10 36V12h26v6H16v18z"
            className="fill-[#CBD5E1] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.6"
          />
          <path d="M16 36h20v-4" className={s} strokeWidth="1.4" strokeDasharray="3 2" />
        </svg>
      );
    case 'room':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="10"
            y="10"
            width="28"
            height="28"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.8"
          />
          <rect
            x="15"
            y="15"
            width="18"
            height="18"
            className="fill-white dark:fill-[#161B22] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.4"
          />
        </svg>
      );
    case 'hole':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="10"
            y="10"
            width="28"
            height="28"
            className="fill-white dark:fill-[#161B22] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.6"
          />
          <path d="M10 10l18 8 10 20M28 18v20" className={s} strokeWidth="1.4" />
        </svg>
      );
    case 'door':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="8"
            y="32"
            width="6"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.3"
          />
          <rect
            x="34"
            y="32"
            width="6"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.3"
          />
          <line x1="14" y1="35" x2="14" y2="14" className={s} strokeWidth="2" />
          <path d="M14 14 A21 21 0 0 1 34 35" className={s} strokeWidth="1.3" />
        </svg>
      );
    case 'door_double':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="6"
            y="32"
            width="5"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <rect
            x="37"
            y="32"
            width="5"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <line x1="11" y1="35" x2="11" y2="18" className={s} strokeWidth="1.8" />
          <line x1="37" y1="35" x2="37" y2="18" className={s} strokeWidth="1.8" />
          <path d="M11 19 A13 15 0 0 1 24 35" className={s} strokeWidth="1.2" />
          <path d="M37 19 A13 15 0 0 0 24 35" className={s} strokeWidth="1.2" />
        </svg>
      );
    case 'door_unequal':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="6"
            y="32"
            width="5"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <rect
            x="37"
            y="32"
            width="5"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <line x1="11" y1="35" x2="11" y2="15" className={s} strokeWidth="1.8" />
          <line x1="37" y1="35" x2="37" y2="24" className={s} strokeWidth="1.8" />
          <path d="M11 16 A18 18 0 0 1 28 35" className={s} strokeWidth="1.2" />
          <path d="M37 24 A9 10 0 0 0 28 35" className={s} strokeWidth="1.2" />
        </svg>
      );
    case 'door_sliding':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="6"
            y="21"
            width="5"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <rect
            x="37"
            y="21"
            width="5"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <rect
            x="11"
            y="21"
            width="14"
            height="3"
            className="fill-white dark:fill-[#161B22] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.3"
          />
          <rect
            x="23"
            y="24"
            width="14"
            height="3"
            className="fill-white dark:fill-[#161B22] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.3"
          />
        </svg>
      );
    case 'door_frame':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="8"
            y="20"
            width="6"
            height="8"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <rect
            x="34"
            y="20"
            width="6"
            height="8"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <line x1="14" y1="21" x2="34" y2="21" className={s} strokeWidth="1.2" strokeDasharray="3 2" />
          <line x1="14" y1="27" x2="34" y2="27" className={s} strokeWidth="1.2" strokeDasharray="3 2" />
        </svg>
      );
    case 'window':
    case 'window_french':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="6"
            y="21"
            width="5"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <rect
            x="37"
            y="21"
            width="5"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <rect
            x="11"
            y="22"
            width="26"
            height="4"
            className="fill-[#E0F2FE] dark:fill-[#0C4A6E] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.3"
          />
          <line x1="24" y1="22" x2="24" y2="26" className={s} strokeWidth="1.4" />
        </svg>
      );
    case 'window_bay':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="8"
            y="28"
            width="5"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <rect
            x="35"
            y="28"
            width="5"
            height="6"
            className="fill-[#94A3B8] dark:fill-[#475569] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.2"
          />
          <path
            d="M10 28V16h28v12h-4V20H14v8z"
            className="fill-[#E0F2FE] dark:fill-[#0C4A6E] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.4"
          />
        </svg>
      );
    case 'window_l':
    case 'window_l_bay':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <path
            d="M14 10v22h22v6H10V10z"
            className="fill-[#E0F2FE] dark:fill-[#0C4A6E] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.4"
          />
          {kind === 'window_l_bay' && (
            <rect
              x="20"
              y="16"
              width="12"
              height="10"
              className="fill-white dark:fill-[#161B22] stroke-[#334155] dark:stroke-[#CBD5E1]"
              strokeWidth="1.2"
            />
          )}
        </svg>
      );
    case 'window_u':
    case 'window_u_bay':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <path
            d="M10 16v18h28V16h-5v13H15V16z"
            className="fill-[#E0F2FE] dark:fill-[#0C4A6E] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.4"
          />
          {kind === 'window_u_bay' && (
            <rect
              x="19"
              y="18"
              width="10"
              height="8"
              className="fill-white dark:fill-[#161B22] stroke-[#334155] dark:stroke-[#CBD5E1]"
              strokeWidth="1.2"
            />
          )}
        </svg>
      );
    case 'beam':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="8"
            y="21"
            width="32"
            height="6"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'pipe':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="12"
            y="12"
            width="24"
            height="24"
            className="fill-white dark:fill-[#161B22] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <circle
            cx="24"
            cy="24"
            r="7"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.4"
          />
        </svg>
      );
    case 'sofa_minimal':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="6"
            y="14"
            width="36"
            height="20"
            rx="2"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <line x1="6" y1="20" x2="42" y2="20" className={s} strokeWidth="1.2" />
          <rect x="8" y="10" width="32" height="6" rx="1" className={s} strokeWidth="1.2" />
        </svg>
      );
    case 'lounge_chair_icon':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <circle
            cx="24"
            cy="24"
            r="16"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <path d="M16 24h16M24 16v16" className={s} strokeWidth="1.2" />
        </svg>
      );
    case 'coffee_table_glass':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="8"
            y="14"
            width="32"
            height="20"
            rx="3"
            className="fill-[#E0F2FE] dark:fill-[#0C4A6E] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <rect x="14" y="19" width="20" height="10" className={s} strokeWidth="1" strokeDasharray="2 2" />
        </svg>
      );
    case 'bed_platform_minimal':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="10"
            y="8"
            width="28"
            height="32"
            rx="2"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <rect x="13" y="11" width="10" height="6" className="fill-white dark:fill-[#0E1117] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.1" />
          <rect x="25" y="11" width="10" height="6" className="fill-white dark:fill-[#0E1117] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.1" />
        </svg>
      );
    case 'pendant_lamp_modern':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <circle cx="24" cy="24" r="10" className="fill-[#FEF3C7] dark:fill-[#78350F] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.5" />
          <circle cx="24" cy="24" r="4" className="fill-[#334155] dark:fill-[#CBD5E1]" />
        </svg>
      );
    case 'sideboard_minimal':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="6"
            y="16"
            width="36"
            height="16"
            rx="1.5"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <line x1="18" y1="16" x2="18" y2="32" className={s} strokeWidth="1.2" />
          <line x1="30" y1="16" x2="30" y2="32" className={s} strokeWidth="1.2" />
        </svg>
      );
    case 'sofa_l':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <path
            d="M8 10h32v14H28v14H8V10z"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <line x1="8" y1="15" x2="40" y2="15" className={s} strokeWidth="1.2" />
        </svg>
      );
    case 'sofa_2':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="8"
            y="14"
            width="32"
            height="20"
            rx="2"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <line x1="8" y1="20" x2="40" y2="20" className={s} strokeWidth="1.2" />
          <line x1="24" y1="20" x2="24" y2="34" className={s} strokeWidth="1.1" />
        </svg>
      );
    case 'armchair':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="13"
            y="13"
            width="22"
            height="22"
            rx="2"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <path d="M13 19h22M18 19v16M30 19v16" className={s} strokeWidth="1.2" />
        </svg>
      );
    case 'coffee_table':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="10"
            y="16"
            width="28"
            height="16"
            rx="1.5"
            className="fill-white dark:fill-[#161B22] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.6"
          />
          <rect
            x="15"
            y="20"
            width="18"
            height="8"
            className={s}
            strokeWidth="1"
            strokeDasharray="2 2"
          />
        </svg>
      );
    case 'tv_console':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="8"
            y="18"
            width="32"
            height="12"
            className="fill-[#CBD5E1] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <line x1="12" y1="24" x2="36" y2="24" className={s} strokeWidth="2.2" />
        </svg>
      );
    case 'rug_rect':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="8"
            y="12"
            width="32"
            height="24"
            className="fill-[#F1F5F9] dark:fill-[#1E293B] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.4"
          />
          <rect
            x="12"
            y="16"
            width="24"
            height="16"
            className={s}
            strokeWidth="1"
            strokeDasharray="2 2"
          />
        </svg>
      );
    case 'dining_6':
    case 'table_set':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="10"
            y="16"
            width="28"
            height="16"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          {[14, 24, 34].map((cx) => (
            <React.Fragment key={cx}>
              <rect x={cx - 3} y="10" width="6" height="4" className={s} strokeWidth="1.2" />
              <rect x={cx - 3} y="34" width="6" height="4" className={s} strokeWidth="1.2" />
            </React.Fragment>
          ))}
        </svg>
      );
    case 'kitchen_counter':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="7"
            y="15"
            width="34"
            height="18"
            className="fill-[#F8FAFC] dark:fill-[#1E293B] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <rect x="10" y="18" width="11" height="11" className={s} strokeWidth="1.2" />
          <circle cx="31" cy="21" r="2.2" className={s} strokeWidth="1.1" />
          <circle cx="37" cy="21" r="2.2" className={s} strokeWidth="1.1" />
          <circle cx="31" cy="27" r="2.2" className={s} strokeWidth="1.1" />
          <circle cx="37" cy="27" r="2.2" className={s} strokeWidth="1.1" />
        </svg>
      );
    case 'kitchen_island':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="10"
            y="15"
            width="28"
            height="14"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <circle cx="18" cy="34" r="3" className={s} strokeWidth="1.3" />
          <circle cx="30" cy="34" r="3" className={s} strokeWidth="1.3" />
        </svg>
      );
    case 'fridge':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="14"
            y="12"
            width="20"
            height="24"
            className="fill-[#CBD5E1] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.6"
          />
          <line x1="14" y1="32" x2="34" y2="32" className={s} strokeWidth="1.3" />
        </svg>
      );
    case 'bed_double':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="12"
            y="9"
            width="24"
            height="30"
            rx="1.5"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <rect x="14.5" y="12" width="8.5" height="6" className="fill-white dark:fill-[#0E1117] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.1" />
          <rect x="25" y="12" width="8.5" height="6" className="fill-white dark:fill-[#0E1117] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.1" />
          <line x1="12" y1="22" x2="36" y2="22" className={s} strokeWidth="1.2" />
        </svg>
      );
    case 'bed_single':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="16"
            y="9"
            width="16"
            height="30"
            rx="1.5"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <rect x="18.5" y="12" width="11" height="5.5" className="fill-white dark:fill-[#0E1117] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.1" />
          <line x1="16" y1="22" x2="32" y2="22" className={s} strokeWidth="1.2" />
        </svg>
      );
    case 'wardrobe':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="8"
            y="16"
            width="32"
            height="16"
            className="fill-[#CBD5E1] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <path d="M8 16l32 16M40 16L8 32" className={s} strokeWidth="1" />
        </svg>
      );
    case 'desk_chair':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="9"
            y="12"
            width="30"
            height="14"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <circle cx="24" cy="33" r="5" className="fill-white dark:fill-[#161B22] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.4" />
        </svg>
      );
    case 'bath_wc':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="15"
            y="9"
            width="18"
            height="8"
            rx="1"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.4"
          />
          <ellipse
            cx="24"
            cy="27"
            rx="7"
            ry="10"
            className="fill-white dark:fill-[#161B22] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'bath_sink':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="11"
            y="14"
            width="26"
            height="18"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          <ellipse
            cx="24"
            cy="23"
            rx="7"
            ry="5"
            className="fill-white dark:fill-[#161B22] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.3"
          />
        </svg>
      );
    case 'bath_shower':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="10"
            y="10"
            width="28"
            height="28"
            className="fill-[#E0F2FE] dark:fill-[#0C4A6E]/60 stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.6"
          />
          <path d="M10 10l28 28M38 10L10 38" className={s} strokeWidth="1" />
          <circle cx="24" cy="24" r="2.5" className={s} strokeWidth="1.3" />
        </svg>
      );
    case 'stairs':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="12"
            y="10"
            width="24"
            height="28"
            className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.5"
          />
          {[16, 21, 26, 31].map((y) => (
            <line key={y} x1="12" y1={y} x2="36" y2={y} className={s} strokeWidth="1.2" />
          ))}
        </svg>
      );
    case 'column':
    default: {
      if (kind.startsWith('person_')) {
        const isWalking = kind.includes('walking');
        const isChild = kind.includes('boy') || kind.includes('girl');
        const isWoman = kind.includes('woman') || kind.includes('girl');
        return (
          <svg viewBox="0 0 48 48" className="w-9 h-9">
            {/* Head */}
            <circle
              cx="24"
              cy={isChild ? '16' : '11'}
              r={isChild ? '4.2' : '4.5'}
              className="fill-[#FDBA74]/50 dark:fill-[#FDBA74]/30 stroke-[#334155] dark:stroke-[#CBD5E1]"
              strokeWidth="1.4"
            />
            {/* Torso / Dress */}
            {isWoman ? (
              <path
                d={isChild ? 'M19 21h10l2.5 11H16.5z' : 'M18 16h12l2.5 13H15.5z'}
                className="fill-[#E2E8F0] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
                strokeWidth="1.4"
              />
            ) : (
              <rect
                x={isChild ? '19' : '17.5'}
                y={isChild ? '21' : '16.5'}
                width={isChild ? '10' : '13'}
                height={isChild ? '10' : '13'}
                rx="2"
                className="fill-[#DBEAFE] dark:fill-[#1E3A8A]/50 stroke-[#334155] dark:stroke-[#CBD5E1]"
                strokeWidth="1.4"
              />
            )}
            {/* Legs: Standing vs Walking stride */}
            {isWalking ? (
              <>
                <path d="M21 30l-5 11" className={s} strokeWidth="2" strokeLinecap="round" />
                <path d="M27 30l5 11" className={s} strokeWidth="2" strokeLinecap="round" />
                <path d="M18 19l-4 7M30 19l5 6" className={s} strokeWidth="1.5" strokeLinecap="round" />
              </>
            ) : (
              <>
                <path d="M21 30v11M27 30v11" className={s} strokeWidth="2" strokeLinecap="round" />
                <path d="M18 18l-2 9M30 18l2 9" className={s} strokeWidth="1.5" strokeLinecap="round" />
              </>
            )}
          </svg>
        );
      }
      if (kind.startsWith('tree_')) {
        const isPine = kind === 'tree_pine' || kind === 'tree_cypress';
        const isPalm = kind === 'tree_palm';
        const isFloral = kind === 'tree_jacaranda';
        return (
          <svg viewBox="0 0 48 48" className="w-9 h-9">
            {isPalm ? (
              <>
                <path d="M24 41c-1-9 0-16 2-23" stroke="#78350F" strokeWidth="2.4" fill="none" strokeLinecap="round" />
                <path d="M26 18c-5-4-11-3-14 1M26 18c5-4 11-3 14 1M26 18c-4-7-9-8-12-5M26 18c4-7 9-8 12-5M26 18v-8" stroke="#15803D" strokeWidth="1.8" fill="none" strokeLinecap="round" />
              </>
            ) : isPine ? (
              <>
                <rect x="22" y="34" width="4" height="8" fill="#78350F" />
                <polygon points="24,7 36,24 12,24" className="fill-[#86EFAC] dark:fill-[#166534] stroke-[#15803D] dark:stroke-[#86EFAC]" strokeWidth="1.3" />
                <polygon points="24,15 38,34 10,34" className="fill-[#4ADE80]/60 dark:fill-[#15803D] stroke-[#15803D] dark:stroke-[#86EFAC]" strokeWidth="1.3" />
              </>
            ) : (
              <>
                <rect x="22" y="29" width="4" height="12" fill="#78350F" />
                <circle
                  cx="24"
                  cy="20"
                  r="11"
                  className={
                    isFloral
                      ? 'fill-[#DDD6FE] dark:fill-[#5B21B6] stroke-[#7C3AED] dark:stroke-[#C4B5FD]'
                      : 'fill-[#BBF7D0] dark:fill-[#166534] stroke-[#15803D] dark:stroke-[#86EFAC]'
                  }
                  strokeWidth="1.4"
                />
                <circle cx="18" cy="22" r="6" className={isFloral ? 'fill-[#C4B5FD]/60' : 'fill-[#86EFAC]/50'} />
              </>
            )}
          </svg>
        );
      }
      if (kind.startsWith('shrub_')) {
        const isLinear = kind === 'shrub_hedge' || kind === 'shrub_planter_mix';
        return (
          <svg viewBox="0 0 48 48" className="w-9 h-9">
            {isLinear ? (
              <>
                <rect x="8" y="20" width="32" height="14" rx="4" className="fill-[#BBF7D0] dark:fill-[#166534] stroke-[#15803D] dark:stroke-[#86EFAC]" strokeWidth="1.4" />
                {kind === 'shrub_planter_mix' && (
                  <rect x="8" y="31" width="32" height="7" rx="1" className="fill-[#CBD5E1] dark:fill-[#475569] stroke-[#334155]" strokeWidth="1.2" />
                )}
              </>
            ) : (
              <>
                <circle cx="24" cy="27" r="10" className="fill-[#BBF7D0] dark:fill-[#166534] stroke-[#15803D] dark:stroke-[#86EFAC]" strokeWidth="1.4" />
                <circle cx="17" cy="29" r="6" className="fill-[#86EFAC]/70 dark:fill-[#15803D] stroke-[#15803D] dark:stroke-[#86EFAC]" strokeWidth="1.2" />
                <circle cx="31" cy="29" r="6" className="fill-[#86EFAC]/70 dark:fill-[#15803D] stroke-[#15803D] dark:stroke-[#86EFAC]" strokeWidth="1.2" />
              </>
            )}
          </svg>
        );
      }
      if (
        kind === 'pendant_light_industrial' ||
        kind === 'chandelier_crystal' ||
        kind === 'chandelier_linear_dining' ||
        kind === 'pendant_cluster_3' ||
        kind === 'ceiling_plafon_led' ||
        kind === 'spotlight_recessed' ||
        kind === 'track_lighting' ||
        kind === 'led_cove_strip' ||
        kind === 'wall_sconce' ||
        kind === 'wall_sconce_modern' ||
        kind === 'floor_lamp' ||
        kind === 'floor_lamp_tripod' ||
        kind === 'table_lamp' ||
        kind === 'desk_lamp_architect' ||
        kind === 'outdoor_wall_lantern' ||
        kind === 'garden_bollard_light' ||
        kind === 'garden_post_lamp' ||
        kind === 'pool_underwater_led'
      ) {
        if (kind === 'pendant_light_industrial' || kind === 'pendant_cluster_3') {
          return (
            <svg viewBox="0 0 48 48" className="w-9 h-9">
              <line x1="24" y1="6" x2="24" y2="16" className={s} strokeWidth="1.4" />
              {kind === 'pendant_cluster_3' ? (
                <>
                  <line x1="16" y1="14" x2="16" y2="25" className={s} strokeWidth="1.2" />
                  <line x1="32" y1="14" x2="32" y2="22" className={s} strokeWidth="1.2" />
                  <circle cx="24" cy="21" r="4.2" className="fill-[#FEF3C7] dark:fill-[#92400E] stroke-[#F59E0B]" strokeWidth="1.3" />
                  <circle cx="16" cy="29" r="3.8" className="fill-[#FEF3C7] dark:fill-[#92400E] stroke-[#F59E0B]" strokeWidth="1.3" />
                  <circle cx="32" cy="26" r="3.8" className="fill-[#FEF3C7] dark:fill-[#92400E] stroke-[#F59E0B]" strokeWidth="1.3" />
                </>
              ) : (
                <>
                  <path d="M13 28c0-7 5-12 11-12s11 5 11 12z" className="fill-[#334155] dark:fill-[#475569] stroke-[#1E293B] dark:stroke-[#CBD5E1]" strokeWidth="1.4" />
                  <ellipse cx="24" cy="29" rx="5" ry="2.5" className="fill-[#FDE68A] stroke-[#F59E0B]" strokeWidth="1" />
                </>
              )}
            </svg>
          );
        }
        if (kind === 'chandelier_crystal' || kind === 'chandelier_linear_dining') {
          return (
            <svg viewBox="0 0 48 48" className="w-9 h-9">
              {kind === 'chandelier_linear_dining' ? (
                <>
                  <line x1="14" y1="8" x2="14" y2="22" className={s} strokeWidth="1.3" />
                  <line x1="34" y1="8" x2="34" y2="22" className={s} strokeWidth="1.3" />
                  <rect x="7" y="22" width="34" height="5" rx="2.5" className="fill-[#FEF3C7] dark:fill-[#92400E] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.4" />
                </>
              ) : (
                <>
                  <line x1="24" y1="7" x2="24" y2="16" className={s} strokeWidth="1.4" />
                  <ellipse cx="24" cy="23" rx="13" ry="5" className="fill-[#FEF3C7]/70 dark:fill-[#78350F]/60 stroke-[#D97706] dark:stroke-[#FBBF24]" strokeWidth="1.4" />
                  <path d="M14 25v6M19 27v7M24 28v7M29 27v7M34 25v6" className="stroke-[#F59E0B]" strokeWidth="1.3" strokeLinecap="round" />
                </>
              )}
            </svg>
          );
        }
        if (kind === 'ceiling_plafon_led' || kind === 'spotlight_recessed' || kind === 'pool_underwater_led') {
          const isPool = kind === 'pool_underwater_led';
          return (
            <svg viewBox="0 0 48 48" className="w-9 h-9">
              <circle
                cx="24"
                cy="24"
                r={kind === 'spotlight_recessed' ? 9 : 13}
                className={
                  isPool
                    ? 'fill-[#CFFAFE] dark:fill-[#155E75] stroke-[#06B6D4]'
                    : 'fill-[#FEF3C7] dark:fill-[#78350F] stroke-[#334155] dark:stroke-[#CBD5E1]'
                }
                strokeWidth="1.6"
              />
              <circle
                cx="24"
                cy="24"
                r={kind === 'spotlight_recessed' ? 4.5 : 8}
                className={isPool ? 'fill-[#22D3EE]' : 'fill-[#FDE68A] dark:fill-[#FBBF24]'}
              />
            </svg>
          );
        }
        if (kind === 'track_lighting' || kind === 'led_cove_strip') {
          return (
            <svg viewBox="0 0 48 48" className="w-9 h-9">
              {kind === 'led_cove_strip' ? (
                <rect x="6" y="21" width="36" height="6" rx="3" className="fill-[#FEF08A] dark:fill-[#B45309] stroke-[#F59E0B]" strokeWidth="1.4" />
              ) : (
                <>
                  <rect x="7" y="15" width="34" height="4" rx="1" className="fill-[#334155] dark:fill-[#CBD5E1]" />
                  {[14, 24, 34].map((cx) => (
                    <g key={cx}>
                      <line x1={cx} y1="19" x2={cx} y2="23" className={s} strokeWidth="1.4" />
                      <rect x={cx - 3} y="23" width="6" height="7" rx="1.5" className="fill-[#FEF3C7] dark:fill-[#92400E] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.2" />
                    </g>
                  ))}
                </>
              )}
            </svg>
          );
        }
        if (kind === 'wall_sconce' || kind === 'wall_sconce_modern' || kind === 'outdoor_wall_lantern') {
          return (
            <svg viewBox="0 0 48 48" className="w-9 h-9">
              <line x1="12" y1="8" x2="12" y2="40" className={s} strokeWidth="2" />
              {kind === 'wall_sconce_modern' ? (
                <>
                  <rect x="16" y="13" width="6" height="22" rx="2" className="fill-[#334155] dark:fill-[#94A3B8]" />
                  <path d="M19 8l-3 5h6zM19 40l-3-5h6z" className="fill-[#FDE68A]" />
                </>
              ) : kind === 'outdoor_wall_lantern' ? (
                <>
                  <path d="M12 18h8" className={s} strokeWidth="1.8" />
                  <polygon points="18,16 32,16 30,32 20,32" className="fill-[#FEF3C7] dark:fill-[#78350F] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.4" />
                  <polygon points="17,16 25,11 33,16" className="fill-[#334155] dark:fill-[#CBD5E1]" />
                </>
              ) : (
                <>
                  <path d="M12 24h7" className={s} strokeWidth="1.6" />
                  <polygon points="18,16 30,16 33,27 15,27" className="fill-[#FEF3C7] dark:fill-[#78350F] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.4" />
                </>
              )}
            </svg>
          );
        }
        if (kind === 'floor_lamp' || kind === 'floor_lamp_tripod' || kind === 'garden_post_lamp' || kind === 'garden_bollard_light') {
          return (
            <svg viewBox="0 0 48 48" className="w-9 h-9">
              {kind === 'floor_lamp_tripod' ? (
                <>
                  <line x1="24" y1="22" x2="15" y2="41" className={s} strokeWidth="1.6" />
                  <line x1="24" y1="22" x2="24" y2="41" className={s} strokeWidth="1.6" />
                  <line x1="24" y1="22" x2="33" y2="41" className={s} strokeWidth="1.6" />
                  <polygon points="17,10 31,10 34,21 14,21" className="fill-[#FEF3C7] dark:fill-[#78350F] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.4" />
                </>
              ) : kind === 'garden_bollard_light' ? (
                <>
                  <rect x="19" y="14" width="10" height="27" rx="2" className="fill-[#334155] dark:fill-[#475569] stroke-[#1E293B] dark:stroke-[#CBD5E1]" strokeWidth="1.3" />
                  <rect x="20" y="18" width="8" height="5" className="fill-[#FDE68A]" />
                </>
              ) : kind === 'garden_post_lamp' ? (
                <>
                  <line x1="24" y1="19" x2="24" y2="41" className={s} strokeWidth="2.2" />
                  <rect x="18" y="39" width="12" height="3" className="fill-[#334155] dark:fill-[#CBD5E1]" />
                  <polygon points="17,10 31,10 29,20 19,20" className="fill-[#FEF3C7] dark:fill-[#78350F] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.4" />
                </>
              ) : (
                <>
                  <ellipse cx="16" cy="40" rx="6" ry="2" className="fill-[#334155] dark:fill-[#CBD5E1]" />
                  <path d="M16 40V18c0-7 8-10 14-6" className={s} strokeWidth="1.7" fill="none" />
                  <polygon points="25,13 36,13 38,21 23,21" className="fill-[#FEF3C7] dark:fill-[#78350F] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.3" />
                </>
              )}
            </svg>
          );
        }
        // table_lamp or desk_lamp_architect
        return (
          <svg viewBox="0 0 48 48" className="w-9 h-9">
            {kind === 'desk_lamp_architect' ? (
              <>
                <rect x="13" y="37" width="14" height="3" rx="1" className="fill-[#334155] dark:fill-[#CBD5E1]" />
                <path d="M19 37l-5-11 11-11" className={s} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <polygon points="24,13 35,17 32,23 22,18" className="fill-[#FEF3C7] dark:fill-[#78350F] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.3" />
              </>
            ) : (
              <>
                <ellipse cx="24" cy="39" rx="7" ry="2.2" className="fill-[#334155] dark:fill-[#CBD5E1]" />
                <line x1="24" y1="26" x2="24" y2="39" className={s} strokeWidth="1.8" />
                <polygon points="16,13 32,13 35,25 13,25" className="fill-[#FEF3C7] dark:fill-[#78350F] stroke-[#334155] dark:stroke-[#CBD5E1]" strokeWidth="1.4" />
              </>
            )}
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect
            x="13"
            y="13"
            width="22"
            height="22"
            className="fill-[#CBD5E1] dark:fill-[#334155] stroke-[#334155] dark:stroke-[#CBD5E1]"
            strokeWidth="1.6"
          />
        </svg>
      );
    }
  }
}

export const CoohomCatalogPanel: React.FC<CoohomCatalogPanelProps> = ({
  isOpen,
  activeTool,
  activeMaterialId,
  hasSelection,
  pendingPresetId,
  modelSettings,
  floorplanImage,
  cadReference,
  onClose,
  onSelectTool,
  onSelectMaterial,
  onSelectPresetToPlace,
  onGenerateFurnishedPlan,
  onAutoDimension,
  onOpenPdfPrint,
  onOpenDetails,
  onImportDXF,
  onImportFloorplanImage,
  onUpdateFloorplanImage,
  onUpdateCadReference,
  onOpenCadScaleModal,
  onUpdateModelSettings,
  onImport3DModel,
}) => {
  const dxfInputRef = useRef<HTMLInputElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const skpInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<'floorplan' | 'furniture' | 'materials'>('floorplan');
  const [matCategory, setMatCategory] = useState<
    | 'Integral'
    | CoohomMaterialCategory
    | 'Pinturas y Estucos'
    | 'Personas'
    | 'Árboles y Arbustos'
  >('Integral');
  const [matSearch, setMatSearch] = useState('');
  const [furnSearch, setFurnSearch] = useState('');

  const peopleCatalogItems: { id: ComponentPresetId; label: string; size: string; tag: string }[] = [
    { id: 'person_man_standing_casual', label: 'Hombre Parado (Casual)', size: '1.78m', tag: 'Parado' },
    { id: 'person_man_standing_suit', label: 'Hombre Parado (Traje)', size: '1.80m', tag: 'Parado' },
    { id: 'person_man_walking', label: 'Hombre Caminando', size: '1.78m', tag: 'Caminando' },
    { id: 'person_man_walking_briefcase', label: 'Hombre Caminando (Arq.)', size: '1.79m', tag: 'Caminando' },
    { id: 'person_woman_standing_casual', label: 'Mujer Parada (Casual)', size: '1.66m', tag: 'Parada' },
    { id: 'person_woman_standing_dress', label: 'Mujer Parada (Vestido)', size: '1.68m', tag: 'Parada' },
    { id: 'person_woman_walking', label: 'Mujer Caminando (Abrigo)', size: '1.67m', tag: 'Caminando' },
    { id: 'person_woman_walking_phone', label: 'Mujer Caminando (Ejec.)', size: '1.66m', tag: 'Caminando' },
    { id: 'person_boy_standing', label: 'Niño Parado', size: '1.28m', tag: 'Parado' },
    { id: 'person_boy_walking', label: 'Niño Caminando', size: '1.26m', tag: 'Caminando' },
    { id: 'person_girl_standing', label: 'Niña Parada', size: '1.24m', tag: 'Parada' },
    { id: 'person_girl_walking', label: 'Niña Caminando', size: '1.25m', tag: 'Caminando' },
  ];

  const treesAndShrubsCatalogItems: { id: ComponentPresetId; label: string; size: string; tag: string }[] = [
    { id: 'tree_oak', label: 'Roble Frondoso', size: '3.2×4.8m', tag: 'Árbol' },
    { id: 'tree_pine', label: 'Pino Conífero', size: '2.4×5.5m', tag: 'Árbol' },
    { id: 'tree_palm', label: 'Palmera Real', size: '3.0×5.2m', tag: 'Árbol' },
    { id: 'tree_olive', label: 'Olivo Mediterráneo', size: '2.5×3.4m', tag: 'Árbol' },
    { id: 'tree_jacaranda', label: 'Jacaranda en Flor', size: '3.0×4.2m', tag: 'Árbol' },
    { id: 'tree_birch', label: 'Abedul Esbelto', size: '2.0×4.4m', tag: 'Árbol' },
    { id: 'tree_cypress', label: 'Ciprés Italiano', size: '1.1×5.0m', tag: 'Árbol' },
    { id: 'tree_bonsai_patio', label: 'Árbol de Patio Maceta', size: '1.5×2.4m', tag: 'Árbol' },
    { id: 'shrub_boxwood', label: 'Arbusto Boj Esférico', size: '0.85×0.85m', tag: 'Arbusto' },
    { id: 'shrub_hedge', label: 'Seto Lineal Recortado', size: '1.8×1.1m', tag: 'Arbusto' },
    { id: 'shrub_lavender', label: 'Arbusto Lavanda Flor', size: '0.8×0.75m', tag: 'Arbusto' },
    { id: 'shrub_fern', label: 'Helecho Tropical', size: '0.95×0.7m', tag: 'Arbusto' },
    { id: 'shrub_agave', label: 'Agave / Suculenta', size: '0.9×0.85m', tag: 'Arbusto' },
    { id: 'shrub_planter_mix', label: 'Jardinera con Arbustos', size: '1.6×0.95m', tag: 'Arbusto' },
  ];

  const lightingCatalogItems: { id: ComponentPresetId; label: string; size: string; tag: string }[] = [
    { id: 'pendant_lamp_modern', label: 'Colgante Moderno Domo', size: '0.45×1.0m', tag: 'Techo' },
    { id: 'pendant_light_industrial', label: 'Colgante Industrial', size: '0.50×1.0m', tag: 'Techo' },
    { id: 'chandelier_crystal', label: 'Araña Cristal Clásica', size: '0.90×0.90m', tag: 'Techo' },
    { id: 'chandelier_linear_dining', label: 'Lineal Comedor LED', size: '1.60×0.90m', tag: 'Techo' },
    { id: 'pendant_cluster_3', label: 'Triple Esferas Cristal', size: '0.65×1.10m', tag: 'Techo' },
    { id: 'ceiling_plafon_led', label: 'Plafón Circular LED', size: '0.55×0.08m', tag: 'Techo' },
    { id: 'spotlight_recessed', label: 'Foco Empotrado (Ojo Buey)', size: '0.18×0.10m', tag: 'Techo' },
    { id: 'track_lighting', label: 'Riel 3 Focos Orientables', size: '1.20×0.25m', tag: 'Techo' },
    { id: 'led_cove_strip', label: 'Tira LED Foseado Lineal', size: '2.40×0.05m', tag: 'Techo' },
    { id: 'wall_sconce', label: 'Aplique Pared Pantalla', size: '0.20×0.32m', tag: 'Pared' },
    { id: 'wall_sconce_modern', label: 'Aplique Bañador LED', size: '0.14×0.65m', tag: 'Pared' },
    { id: 'outdoor_wall_lantern', label: 'Farol Fachada Exterior', size: '0.22×0.42m', tag: 'Exterior' },
    { id: 'floor_lamp', label: 'Lámpara de Pie Arco', size: '0.50×1.95m', tag: 'Pie / Mesa' },
    { id: 'floor_lamp_tripod', label: 'Lámpara Pie Trípode', size: '0.60×1.68m', tag: 'Pie / Mesa' },
    { id: 'table_lamp', label: 'Lámpara de Mesa', size: '0.35×0.52m', tag: 'Pie / Mesa' },
    { id: 'desk_lamp_architect', label: 'Flexo Arquitecto Articulado', size: '0.30×0.55m', tag: 'Pie / Mesa' },
    { id: 'garden_bollard_light', label: 'Baliza LED Jardín', size: '0.18×0.75m', tag: 'Exterior' },
    { id: 'garden_post_lamp', label: 'Farola Clásica Jardín', size: '0.45×2.55m', tag: 'Exterior' },
    { id: 'pool_underwater_led', label: 'Foco Sumergible Piscina', size: '0.26×0.06m', tag: 'Piscina' },
  ];

  const filteredMaterials = useMemo(() => {
    if (matCategory === 'Personas' || matCategory === 'Árboles y Arbustos') return [];
    const q = matSearch.trim().toLowerCase();
    return MATERIAL_LIBRARY.filter((mat) => {
      const catOk = matCategory === 'Integral' || mat.coohomCategory === matCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        mat.name.toLowerCase().includes(q) ||
        mat.coohomCategory.toLowerCase().includes(q) ||
        mat.category.toLowerCase().includes(q)
      );
    });
  }, [matCategory, matSearch]);

  const filteredPeopleCatalog = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    if (matCategory !== 'Personas' && !(matCategory === 'Integral' && q.length > 0)) return [];
    return peopleCatalogItems.filter(
      (p) => !q || p.label.toLowerCase().includes(q) || p.tag.toLowerCase().includes(q) || 'personas'.includes(q)
    );
  }, [matCategory, matSearch]);

  const filteredTreesCatalog = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    if (matCategory !== 'Árboles y Arbustos' && !(matCategory === 'Integral' && q.length > 0)) return [];
    return treesAndShrubsCatalogItems.filter(
      (t) =>
        !q ||
        t.label.toLowerCase().includes(q) ||
        t.tag.toLowerCase().includes(q) ||
        'arboles arbustos vegetacion'.includes(q)
    );
  }, [matCategory, matSearch]);

  const filteredLightingCatalog = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    if (matCategory !== 'Iluminación' && !(matCategory === 'Integral' && q.length > 0)) return [];
    return lightingCatalogItems.filter(
      (l) =>
        !q ||
        l.label.toLowerCase().includes(q) ||
        l.tag.toLowerCase().includes(q) ||
        'iluminacion luz lampara foco led'.includes(q)
    );
  }, [matCategory, matSearch]);

  if (!isOpen) return null;

  const doorsAndWindows: { id: ComponentPresetId; label: string }[] = [
    { id: 'door', label: 'Puerta simple' },
    { id: 'door_double', label: 'Puerta doble' },
    { id: 'door_unequal', label: 'Puerta doble desigual' },
    { id: 'door_sliding', label: 'Puerta corredera' },
    { id: 'door_frame', label: 'Marco de puerta' },
    { id: 'door_pocket', label: 'Puerta Embutida (Pocket)' },
    { id: 'door_pivot', label: 'Puerta Pivotante' },
    { id: 'door_folding', label: 'Puerta Plegable (Libro)' },
    { id: 'door_barn', label: 'Puerta Estilo Granero' },
    { id: 'door_louvered', label: 'Puerta con Celosía' },
    { id: 'door_glass_modern', label: 'Puerta Vidrio Templado' },
    { id: 'door_security', label: 'Puerta Blindada Seguridad' },
    { id: 'door_arch', label: 'Puerta Arqueada' },
    { id: 'door_triple', label: 'Puerta Corredera Triple' },
    { id: 'window', label: 'Ventana de división' },
    { id: 'window_french', label: 'Ventanas francesas' },
    { id: 'window_bay', label: 'Ventana saliente (Bahía)' },
    { id: 'window_l', label: 'Ventana en L' },
    { id: 'window_l_bay', label: 'Ventana saliente en L' },
    { id: 'window_u', label: 'Ventana en U' },
    { id: 'window_u_bay', label: 'Ventana saliente en U' },
    { id: 'window_casement', label: 'Ventana Abatible' },
    { id: 'window_awning', label: 'Ventana Proyectante' },
    { id: 'window_sliding', label: 'Ventana Corredera' },
    { id: 'window_fixed', label: 'Ventana Fija Panorámica' },
    { id: 'window_hopper', label: 'Ventana Basculante Sup.' },
    { id: 'window_clerestory', label: 'Ventana Claraboya (Strip)' },
    { id: 'window_pivot', label: 'Ventana Pivotante' },
    { id: 'window_jalousie', label: 'Ventana de Lamas / Persiana' },
    { id: 'window_corner_90', label: 'Ventana Esquinera 90°' },
    { id: 'window_arch', label: 'Ventana Arqueada' },
  ];

  const structuralItems: { id: ComponentPresetId; label: string }[] = [
    { id: 'beam', label: 'Viga' },
    { id: 'pipe', label: 'Tubo' },
    { id: 'column', label: 'Columna' },
    { id: 'stairs', label: 'Escalera' },
  ];

  const furnitureSections: {
    title: string;
    items: { id: ComponentPresetId; label: string; size: string }[];
  }[] = [
    {
      title: 'Sala y Estar (20 items)',
      items: [
        { id: 'sofa_l', label: 'Sofá en L (Chaise)', size: '2.5×1.65m' },
        { id: 'sofa_2', label: 'Sofá 3 Plazas', size: '2.1×0.92m' },
        { id: 'armchair', label: 'Butaca / Sillón', size: '0.85×0.85m' },
        { id: 'coffee_table', label: 'Mesa de Centro', size: '1.15×0.68m' },
        { id: 'tv_console', label: 'Mueble + Pantalla TV', size: '1.8×0.44m' },
        { id: 'rug_rect', label: 'Alfombra de Salón', size: '2.6×1.8m' },
        { id: 'sofa_chesterfield', label: 'Sofá Chesterfield Cuero', size: '2.2×0.95m' },
        { id: 'sofa_sectionale', label: 'Sofá Seccional Amplio', size: '3.0×1.8m' },
        { id: 'pouf_round', label: 'Puf Circular Tapizado', size: '0.65×0.65m' },
        { id: 'armchair_velvet', label: 'Butaca de Terciopelo', size: '0.88×0.85m' },
        { id: 'coffee_table_wood', label: 'Mesa Centro Madera', size: '1.2×0.65m' },
        { id: 'console_table', label: 'Consola Recibidor', size: '1.4×0.35m' },
        { id: 'fireplace_modern', label: 'Chimenea Bioetanol', size: '1.2×0.4m' },
        { id: 'bookshelf_tall', label: 'Librería Alta Abierta', size: '1.0×0.35m' },
        { id: 'tv_wall_unit', label: 'Mural TV Integrado', size: '2.4×0.45m' },
        { id: 'wine_rack', label: 'Vinoteca de Madera', size: '0.9×0.45m' },
        { id: 'room_divider', label: 'Biombo Separador', size: '1.5×0.25m' },
        { id: 'rocking_chair', label: 'Mecedora de Diseño', size: '0.75×0.95m' },
        { id: 'bench_entryway', label: 'Banco Recibidor Zapatero', size: '1.1×0.4m' },
        { id: 'curved_sofa', label: 'Sofá Curvo Contemporáneo', size: '2.8×1.3m' },
      ],
    },
    {
      title: 'Cocina y Comedor (18 items)',
      items: [
        { id: 'dining_6', label: 'Comedor 6 Plazas', size: '1.9×1.35m' },
        { id: 'table_set', label: 'Mesa y Sillas 4p', size: '1.6×1.1m' },
        { id: 'kitchen_counter', label: 'Módulo Cocina', size: '2.4×0.65m' },
        { id: 'kitchen_island', label: 'Isla de Cocina + Sillas', size: '1.8×0.95m' },
        { id: 'fridge', label: 'Refrigerador Doble', size: '0.85×0.72m' },
        { id: 'dining_8p', label: 'Comedor 8 Plazas', size: '2.4×1.1m' },
        { id: 'dining_10p', label: 'Comedor / Juntas 10p', size: '3.2×1.2m' },
        { id: 'bar_stool', label: 'Taburete Alto Barra', size: '0.45×0.45m' },
        { id: 'kitchen_island_l', label: 'Isla en L Desayunador', size: '2.6×1.4m' },
        { id: 'range_hood', label: 'Campana Extractora', size: '0.9×0.6m' },
        { id: 'built_in_oven', label: 'Horno y Microondas', size: '0.7×0.65m' },
        { id: 'microwave_unit', label: 'Microondas Sobremesa', size: '0.55×0.4m' },
        { id: 'double_sink_counter', label: 'Fregadero Doble Mueble', size: '1.6×0.65m' },
        { id: 'coffee_machine_bar', label: 'Cafetera Espresso Bar', size: '0.75×0.5m' },
        { id: 'pantry_cabinet', label: 'Alacena Despensero Alto', size: '0.9×0.6m' },
        { id: 'bar_cart', label: 'Carro Bar con Ruedas', size: '0.9×0.5m' },
        { id: 'buffet_cabinet', label: 'Mueble Buffet Comedor', size: '1.9×0.5m' },
        { id: 'kitchen_cart', label: 'Carrito Auxiliar Cocina', size: '0.8×0.5m' },
      ],
    },
    {
      title: 'Dormitorio y Vestidor (16 items)',
      items: [
        { id: 'bed_double', label: 'Cama Doble + Mesitas', size: '2.45×2.1m' },
        { id: 'bed_single', label: 'Cama Individual', size: '1.05×2.0m' },
        { id: 'wardrobe', label: 'Armario / Clóset', size: '1.8×0.6m' },
        { id: 'bed_king', label: 'Cama King Size', size: '2.1×2.2m' },
        { id: 'bed_queen', label: 'Cama Queen Size', size: '1.7×2.15m' },
        { id: 'bunk_bed', label: 'Litera Infantil', size: '1.05×2.05m' },
        { id: 'crib_baby', label: 'Cuna de Bebé', size: '0.75×1.35m' },
        { id: 'dressing_table', label: 'Tocador con Espejo', size: '1.2×0.5m' },
        { id: 'shoe_cabinet', label: 'Zapatero Organizador', size: '0.85×0.3m' },
        { id: 'corner_wardrobe', label: 'Clóset Esquinero', size: '1.6×1.6m' },
        { id: 'bed_bench', label: 'Pie de Cama Tapizado', size: '1.4×0.45m' },
        { id: 'nightstand', label: 'Mesita de Noche', size: '0.5×0.45m' },
        { id: 'valet_stand', label: 'Galán de Noche Ropa', size: '0.48×0.38m' },
        { id: 'storage_bench', label: 'Banco con Almacenaje', size: '1.3×0.45m' },
        { id: 'daybed', label: 'Cama de Día / Sofá Cama', size: '2.0×0.9m' },
        { id: 'futon_sofa', label: 'Sofá Futón Convertible', size: '1.9×0.9m' },
      ],
    },
    {
      title: 'Baño y Spa (10 items)',
      items: [
        { id: 'bath_wc', label: 'Inodoro / WC', size: '0.42×0.68m' },
        { id: 'bath_sink', label: 'Lavabo + Espejo', size: '0.85×0.5m' },
        { id: 'bath_shower', label: 'Ducha con Mampara', size: '1.05×1.05m' },
        { id: 'freestanding_tub', label: 'Bañera Exenta Ovalada', size: '1.75×0.8m' },
        { id: 'jacuzzi_spa', label: 'Jacuzzi Hidromasaje', size: '1.9×1.9m' },
        { id: 'double_vanity', label: 'Lavabo Doble Suspendido', size: '1.5×0.55m' },
        { id: 'wall_hung_wc', label: 'Inodoro Suspendido', size: '0.42×0.58m' },
        { id: 'urinal', label: 'Urinario Mural', size: '0.38×0.42m' },
        { id: 'hydro_shower', label: 'Cabina Ducha Hidro', size: '1.2×1.2m' },
        { id: 'led_mirror', label: 'Espejo Baño LED', size: '1.0×0.08m' },
      ],
    },
    {
      title: 'Oficina y Estudio (10 items)',
      items: [
        { id: 'desk_chair', label: 'Escritorio + Silla', size: '1.4×0.95m' },
        { id: 'executive_desk', label: 'Escritorio Gerencial Lujo', size: '2.0×1.0m' },
        { id: 'ergonomic_chair', label: 'Silla Ergonómica', size: '0.7×0.7m' },
        { id: 'tall_bookshelf', label: 'Librero Ejecutivo', size: '1.8×0.4m' },
        { id: 'conference_table', label: 'Mesa de Conferencias', size: '3.5×1.4m' },
        { id: 'metal_file_cabinet', label: 'Archivero Metálico', size: '0.9×0.5m' },
        { id: 'reception_desk', label: 'Mostrador Recepción', size: '2.4×1.1m' },
        { id: 'gaming_desk', label: 'Escritorio Gaming RGB', size: '1.6×0.8m' },
        { id: 'standing_desk', label: 'Escritorio Elevable', size: '1.5×0.75m' },
        { id: 'credenza', label: 'Credenza Ejecutiva', size: '1.8×0.5m' },
      ],
    },
    {
      title: 'Iluminación y Decoración (29 items)',
      items: [
        { id: 'pendant_lamp_modern', label: 'Colgante Moderno Domo', size: '0.45×0.45m' },
        { id: 'pendant_light_industrial', label: 'Colgante Industrial', size: '0.50×0.50m' },
        { id: 'chandelier_crystal', label: 'Araña Cristal Clásica', size: '0.90×0.90m' },
        { id: 'chandelier_linear_dining', label: 'Lineal Comedor LED', size: '1.60×0.25m' },
        { id: 'pendant_cluster_3', label: 'Triple Esferas Cristal', size: '0.65×0.65m' },
        { id: 'ceiling_plafon_led', label: 'Plafón Circular LED', size: '0.55×0.55m' },
        { id: 'spotlight_recessed', label: 'Foco Empotrado Techo', size: '0.18×0.18m' },
        { id: 'track_lighting', label: 'Riel 3 Focos Orientables', size: '1.20×0.25m' },
        { id: 'led_cove_strip', label: 'Tira LED Foseado Lineal', size: '2.40×0.08m' },
        { id: 'wall_sconce', label: 'Aplique de Pared', size: '0.20×0.25m' },
        { id: 'wall_sconce_modern', label: 'Aplique Bañador LED', size: '0.14×0.10m' },
        { id: 'floor_lamp', label: 'Lámpara de Pie Arco', size: '0.50×1.20m' },
        { id: 'floor_lamp_tripod', label: 'Lámpara Pie Trípode', size: '0.60×0.60m' },
        { id: 'table_lamp', label: 'Lámpara de Mesa', size: '0.35×0.35m' },
        { id: 'desk_lamp_architect', label: 'Flexo Arquitecto', size: '0.30×0.45m' },
        { id: 'outdoor_wall_lantern', label: 'Farol Fachada Exterior', size: '0.22×0.28m' },
        { id: 'garden_bollard_light', label: 'Baliza LED Jardín', size: '0.18×0.18m' },
        { id: 'garden_post_lamp', label: 'Farola Clásica Jardín', size: '0.45×0.45m' },
        { id: 'pool_underwater_led', label: 'Foco Sumergible Piscina', size: '0.26×0.06m' },
        { id: 'abstract_painting', label: 'Cuadro Abstracto', size: '1.4×0.08m' },
        { id: 'decorative_mirror', label: 'Espejo Redondo', size: '0.9×0.06m' },
        { id: 'sculpture_art', label: 'Escultura Pedestal', size: '0.5×0.5m' },
        { id: 'ceramic_vase', label: 'Jarrón Cerámica', size: '0.3×0.3m' },
        { id: 'motorized_curtains', label: 'Cortinas Dobles', size: '2.2×0.2m' },
        { id: 'round_rug', label: 'Alfombra Redonda', size: '2.0×2.0m' },
        { id: 'oval_rug', label: 'Alfombra Ovalada', size: '2.4×1.6m' },
        { id: 'geometric_rug', label: 'Alfombra Geométrica', size: '2.6×2.0m' },
        { id: 'wall_panel_3d', label: 'Panel Pared 3D', size: '1.2×0.08m' },
        { id: 'acoustic_panel', label: 'Panel Acústico Ranurado', size: '0.6×0.06m' },
      ],
    },
    {
      title: 'Exterior y Jardín (10 items)',
      items: [
        { id: 'indoor_plant_monstera', label: 'Planta Monstera Maceta', size: '0.75×0.75m' },
        { id: 'indoor_plant_ficus', label: 'Ficus Lyrata Interior', size: '0.8×0.8m' },
        { id: 'indoor_plant_palm', label: 'Palmera Areca Salón', size: '0.9×0.9m' },
        { id: 'pool_lounger', label: 'Tumbona de Piscina', size: '2.0×0.75m' },
        { id: 'garden_umbrella', label: 'Sombrilla de Terraza', size: '2.5×2.5m' },
        { id: 'outdoor_dining_set', label: 'Comedor Exterior 6p', size: '2.0×1.2m' },
        { id: 'bbq_grill', label: 'Barbacoa / Parrilla Gas', size: '1.4×0.65m' },
        { id: 'bioclimatic_pergola', label: 'Pérgola Bioclimática', size: '3.5×3.5m' },
        { id: 'water_fountain', label: 'Fuente Ornamental', size: '1.5×1.5m' },
        { id: 'garden_swing', label: 'Columpio de Jardín', size: '2.0×1.2m' },
      ],
    },
    {
      title: 'Personas Reales - Escala Humana (12 items)',
      items: peopleCatalogItems.map((p) => ({ id: p.id, label: p.label, size: p.size })),
    },
    {
      title: 'Árboles y Arbustos Paisajismo (14 items)',
      items: treesAndShrubsCatalogItems.map((t) => ({ id: t.id, label: t.label, size: t.size })),
    },
  ];

  const qFurn = furnSearch.trim().toLowerCase();
  const filteredFurnitureSections = furnitureSections
    .map((sec) => ({
      ...sec,
      items: sec.items.filter(
        (it) =>
          !qFurn ||
          it.label.toLowerCase().includes(qFurn) ||
          sec.title.toLowerCase().includes(qFurn)
      ),
    }))
    .filter((sec) => sec.items.length > 0);

  return (
    <aside className="w-80 bg-white dark:bg-[#161B22] border-r border-[#E2E6EC] dark:border-[#2A313D] flex flex-col shrink-0 z-20 overflow-hidden transition-colors">
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-[#E2E6EC] dark:border-[#2A313D] flex items-center justify-between bg-[#F8F9FB] dark:bg-[#1C212B]">
        <h2 className="text-xs font-bold text-[#181B20] dark:text-[#F1F5F9]">
          {activeTab === 'floorplan'
            ? 'Dibujar plano de planta'
            : activeTab === 'furniture'
            ? 'Catálogo de mobiliario'
            : 'Materiales y acabados'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          title="Ocultar panel"
          className="p-1 rounded text-[var(--ui-icon)] hover:text-[#181B20] dark:hover:text-white hover:bg-[#E2E6EC]/60 dark:hover:bg-[#262E3B]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Panel 3-Tab Switcher */}
      <div className="grid grid-cols-3 border-b border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] p-1 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('floorplan')}
          className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'floorplan'
              ? 'bg-white dark:bg-[#0E1117] text-[var(--ui-accent-text)] shadow-xs border border-[#E2E6EC] dark:border-[#2A313D]'
              : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span>Plano</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('furniture')}
          className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'furniture'
              ? 'bg-white dark:bg-[#0E1117] text-[var(--ui-accent-text)] shadow-xs border border-[#E2E6EC] dark:border-[#2A313D]'
              : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white'
          }`}
        >
          <Armchair className="w-3.5 h-3.5 shrink-0" />
          <span>Muebles</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('materials')}
          className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'materials'
              ? 'bg-white dark:bg-[#0E1117] text-[var(--ui-accent-text)] shadow-xs border border-[#E2E6EC] dark:border-[#2A313D]'
              : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white'
          }`}
        >
          <Paintbrush className="w-3.5 h-3.5 shrink-0" />
          <span>Materiales</span>
        </button>
      </div>

      {activeTab === 'furniture' ? (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="p-2.5 border-b border-[#E2E6EC] dark:border-[#2A313D] shrink-0 space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="file"
                ref={skpInputRef}
                accept=".skp,.glb,.gltf,.obj"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file && onImport3DModel) {
                    onImport3DModel(file);
                  }
                  if (e.target) e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => skpInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 bg-[var(--ui-accent)] hover:bg-[var(--ui-accent-hover)] text-white text-xs font-semibold rounded-md shadow-xs transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importar 3D (.skp, .glb, .obj)</span>
              </button>
            </div>
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[var(--ui-icon)] absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={furnSearch}
                onChange={(e) => setFurnSearch(e.target.value)}
                placeholder="Buscar sofá, cama, cocina, baño..."
                className="w-full h-8 pl-8 pr-7 bg-[#F4F5F7] dark:bg-[#0E1117] focus:bg-white dark:focus:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D] focus:border-[var(--ui-accent)] rounded-md text-xs text-[#181B20] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] outline-none transition-colors"
              />
              {furnSearch && (
                <button
                  type="button"
                  onClick={() => setFurnSearch('')}
                  className="absolute right-2 text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
              Clic para colocar en planta o 3D · Tecla <kbd className="px-1 py-0.5 rounded bg-[#E2E6EC] dark:bg-[#262E3B] font-mono text-[9px]">R</kbd> rota 90°
            </p>
          </div>

          <div className="flex-1 overflow-y-auto cad-scroll p-3 space-y-4">
            {filteredFurnitureSections.map((sec) => (
              <section key={sec.title}>
                <h3 className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-2">
                  {sec.title}
                </h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {sec.items.map((item) => {
                    const isAct =
                      activeTool === 'place_component' && pendingPresetId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectPresetToPlace(item.id)}
                        className={`flex flex-col items-center p-1.5 rounded-md border text-center transition-colors ${
                          isAct
                            ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                            : 'bg-[#F8F9FB] dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] text-[#334155] dark:text-[#E2E8F0] hover:bg-white dark:hover:bg-[#262E3B] hover:border-[#94A3B8]'
                        }`}
                      >
                        <PlanSvgIcon kind={item.id} />
                        <span className="text-[10px] font-medium mt-1 leading-tight">
                          {item.label}
                        </span>
                        <span className="text-[9px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                          {item.size}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      ) : activeTab === 'materials' ? (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Search Bar */}
          <div className="p-2.5 border-b border-[#E2E6EC] dark:border-[#2A313D] shrink-0">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[var(--ui-icon)] absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={matSearch}
                onChange={(e) => setMatSearch(e.target.value)}
                placeholder="Categoría de búsqueda..."
                className="w-full h-8 pl-8 pr-7 bg-[#F4F5F7] dark:bg-[#0E1117] focus:bg-white dark:focus:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D] focus:border-[var(--ui-accent)] rounded-md text-xs text-[#181B20] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] outline-none transition-colors"
              />
              {matSearch && (
                <button
                  type="button"
                  onClick={() => setMatSearch('')}
                  className="absolute right-2 text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Split Category Rail + 2-Col Material Swatches */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            <nav
              aria-label="Categorías de materiales"
              className="w-[96px] shrink-0 border-r border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] overflow-y-auto cad-scroll py-1.5 space-y-0.5"
            >
              {COOHOM_MATERIAL_CATEGORIES.map((cat) => {
                const isSelected = matCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setMatCategory(cat)}
                    className={`w-full text-left px-2 py-2 text-[11px] leading-tight transition-colors ${
                      isSelected
                        ? 'bg-white dark:bg-[#0E1117] text-[var(--ui-accent-text)] font-semibold border-r-2 border-[var(--ui-accent)]'
                        : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#181B20] dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#262E3B]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </nav>

            <div className="flex-1 overflow-y-auto cad-scroll p-2.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#181B20] dark:text-[#F1F5F9]">
                  {matCategory}
                </span>
                <span className="text-[10px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                  {matCategory === 'Personas'
                    ? filteredPeopleCatalog.length
                    : matCategory === 'Árboles y Arbustos'
                    ? filteredTreesCatalog.length
                    : matCategory === 'Iluminación'
                    ? filteredLightingCatalog.length + filteredMaterials.length
                    : filteredMaterials.length +
                      filteredPeopleCatalog.length +
                      filteredTreesCatalog.length +
                      filteredLightingCatalog.length}
                </span>
              </div>

              {(matCategory === 'Personas' || matCategory === 'Árboles y Arbustos') ? (
                <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                  Clic para colocar en la escena · Tecla <kbd className="px-1 py-0.5 rounded bg-[#E2E6EC] dark:bg-[#262E3B] font-mono text-[9px]">R</kbd> rota 90°
                </p>
              ) : matCategory === 'Iluminación' ? (
                <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                  Coloca luminarias con luz real (<kbd className="px-1 py-0.5 rounded bg-[#E2E6EC] dark:bg-[#262E3B] font-mono text-[9px]">R</kbd> rota) o aplica LED emisivos para cambiar temperatura de color.
                </p>
              ) : (
                <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                  {hasSelection
                    ? 'Clic para aplicar a la selección'
                    : 'Clic para activar brocha Pintar (B)'}
                </p>
              )}

              {filteredLightingCatalog.length > 0 && (
                <div>
                  <div className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                    Luminarias 3D ({filteredLightingCatalog.length})
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {filteredLightingCatalog.map((item) => {
                      const isAct = activeTool === 'place_component' && pendingPresetId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectPresetToPlace(item.id)}
                          className={`flex flex-col items-center p-2 rounded-md border text-center transition-colors ${
                            isAct
                              ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                              : 'bg-[#F8F9FB] dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] text-[#334155] dark:text-[#E2E8F0] hover:bg-white dark:hover:bg-[#262E3B] hover:border-[#94A3B8]'
                          }`}
                        >
                          <PlanSvgIcon kind={item.id} />
                          <span className="text-[10px] font-medium mt-1 leading-tight">
                            {item.label}
                          </span>
                          <span className="text-[9px] font-mono text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                            {item.tag} · {item.size}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredPeopleCatalog.length > 0 && (
                <div>
                  {matCategory === 'Integral' && (
                    <div className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                      Personas reales
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    {filteredPeopleCatalog.map((item) => {
                      const isAct = activeTool === 'place_component' && pendingPresetId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectPresetToPlace(item.id)}
                          className={`flex flex-col items-center p-2 rounded-md border text-center transition-colors ${
                            isAct
                              ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                              : 'bg-[#F8F9FB] dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] text-[#334155] dark:text-[#E2E8F0] hover:bg-white dark:hover:bg-[#262E3B] hover:border-[#94A3B8]'
                          }`}
                        >
                          <PlanSvgIcon kind={item.id} />
                          <span className="text-[10px] font-medium mt-1 leading-tight">
                            {item.label}
                          </span>
                          <span className="text-[9px] font-mono text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                            {item.tag} · {item.size}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredTreesCatalog.length > 0 && (
                <div>
                  {matCategory === 'Integral' && (
                    <div className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                      Árboles y Arbustos
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    {filteredTreesCatalog.map((item) => {
                      const isAct = activeTool === 'place_component' && pendingPresetId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectPresetToPlace(item.id)}
                          className={`flex flex-col items-center p-2 rounded-md border text-center transition-colors ${
                            isAct
                              ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                              : 'bg-[#F8F9FB] dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] text-[#334155] dark:text-[#E2E8F0] hover:bg-white dark:hover:bg-[#262E3B] hover:border-[#94A3B8]'
                          }`}
                        >
                          <PlanSvgIcon kind={item.id} />
                          <span className="text-[10px] font-medium mt-1 leading-tight">
                            {item.label}
                          </span>
                          <span className="text-[9px] font-mono text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                            {item.tag} · {item.size}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {matCategory !== 'Personas' && matCategory !== 'Árboles y Arbustos' && (
                filteredMaterials.length === 0 &&
                filteredPeopleCatalog.length === 0 &&
                filteredTreesCatalog.length === 0 &&
                filteredLightingCatalog.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Sin materiales coincidentes.
                  </div>
                ) : filteredMaterials.length > 0 ? (
                  <div>
                    {matCategory === 'Iluminación' && (
                      <div className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                        Acabados LED emisivos ({filteredMaterials.length})
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      {filteredMaterials.map((mat) => {
                        const isActive = activeMaterialId === mat.id;
                        const swatchUrl = getMaterialSwatchUrl(mat);
                        return (
                          <button
                            key={mat.id}
                            type="button"
                            onClick={() => onSelectMaterial(mat.id)}
                            title={mat.name}
                            className={`group flex flex-col text-left rounded-md border overflow-hidden transition-all ${
                              isActive
                                ? 'border-[var(--ui-accent)] ring-1 ring-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
                                : 'border-[#E2E6EC] dark:border-[#2A313D] bg-white dark:bg-[#1C212B] hover:border-[#94A3B8] dark:hover:border-[#475569]'
                            }`}
                          >
                            <div
                              className="relative w-full aspect-square overflow-hidden"
                              style={{ backgroundColor: mat.color }}
                            >
                              {swatchUrl && (
                                <img
                                  src={swatchUrl}
                                  alt={mat.name}
                                  className="w-full h-full object-cover"
                                />
                              )}
                              {isActive && (
                                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[var(--ui-accent)] text-white flex items-center justify-center shadow-xs">
                                  <Check className="w-2.5 h-2.5" />
                                </span>
                              )}
                            </div>
                            <div className="px-1.5 py-1">
                              <div className="text-[10px] font-medium text-[#181B20] dark:text-[#F1F5F9] truncate">
                                {mat.name}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto cad-scroll p-3 space-y-5">
          {/* 0. Plantas Amuebladas y Acotadas + Plano PDF */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[var(--ui-accent-text)]" />
                <span>Plantas Amuebladas y Acotadas</span>
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onAutoDimension}
                title="Generar cotas perimetrales e interiores automáticamente"
                className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] hover:border-[var(--ui-accent)] hover:text-[var(--ui-accent-text)] text-[11px] font-semibold text-[#181B20] dark:text-[#F1F5F9] transition-colors"
              >
                <Ruler className="w-3.5 h-3.5 text-[var(--ui-icon-colored)] shrink-0" />
                <span>Auto-acotar</span>
              </button>
              <button
                type="button"
                onClick={onOpenPdfPrint}
                title="Previsualizar, guardar en PDF e imprimir plano arquitectónico"
                className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-md bg-[var(--ui-accent)] hover:bg-[var(--ui-accent-hover)] text-white text-[11px] font-semibold shadow-xs transition-colors"
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>Plano PDF</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenDetails}
              title="Generar detalles constructivos a escala 1:20 / 1:10 en PDF"
              className="w-full flex items-center justify-center gap-1.5 px-2 py-2 rounded-md border border-[#CBD5E1] dark:border-[#334155] bg-white dark:bg-[#0E1117] hover:border-[var(--ui-accent)] hover:text-[var(--ui-accent-text)] text-[11px] font-semibold text-[#181B20] dark:text-[#F1F5F9] transition-colors"
            >
              <Layers className="w-3.5 h-3.5 text-[var(--ui-icon-colored)] shrink-0" />
              <span>Detalles Constructivos 1:20</span>
            </button>

            <div className="space-y-1.5">
              {FLOORPLAN_PRESETS.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onGenerateFurnishedPlan(tpl.id)}
                  className="w-full text-left p-2 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] hover:bg-white dark:hover:bg-[#262E3B] hover:border-[var(--ui-accent)] transition-colors group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#181B20] dark:text-[#F1F5F9] group-hover:text-[var(--ui-accent-text)] truncate">
                      {tpl.name}
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-[var(--ui-accent-text)] shrink-0">
                      {tpl.areaLabel}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate">{tpl.subtitle}</span>
                    <span className="font-mono shrink-0">{tpl.dimensionsLabel}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
          {/* 1. Importar CAD / Imagen */}
          <section>
            <h3 className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-2">
              Importar referencia
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => dxfInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] hover:bg-white dark:hover:bg-[#262E3B] hover:border-[var(--ui-accent)] transition-colors"
              >
                <span className="px-2 py-1 rounded bg-[var(--ui-accent)] text-white font-mono text-[11px] font-bold">
                  CAD
                </span>
                <span className="text-[11px] font-medium text-[#181B20] dark:text-[#F1F5F9]">
                  Importar CAD
                </span>
              </button>
              <input
                ref={dxfInputRef}
                type="file"
                accept=".dxf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportDXF(f);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => imgInputRef.current?.click()}
                className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] hover:bg-white dark:hover:bg-[#262E3B] hover:border-[var(--ui-accent)] transition-colors"
              >
                <span className="px-2 py-1 rounded bg-[#0EA5E9] text-white text-[11px] font-bold">
                  IMG
                </span>
                <span className="text-[11px] font-medium text-[#181B20] dark:text-[#F1F5F9]">
                  Importar imagen
                </span>
              </button>
              <input
                ref={imgInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportFloorplanImage(f);
                  e.target.value = '';
                }}
              />
            </div>

            {floorplanImage && (
              <div className="mt-2 p-2.5 rounded-md border border-[#E2E6EC] dark:border-[#2A313D] bg-[#F8F9FB] dark:bg-[#1C212B] space-y-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#181B20] dark:text-[#F1F5F9] truncate">
                    {floorplanImage.name}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateFloorplanImage({ visible: !floorplanImage.visible })
                      }
                      className="p-1 rounded hover:bg-white dark:hover:bg-[#262E3B] text-[var(--ui-icon)]"
                      title="Mostrar / ocultar plano"
                    >
                      {floorplanImage.visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateFloorplanImage(null)}
                      className="p-1 rounded hover:bg-white dark:hover:bg-[#262E3B] text-[#DC2626] dark:text-[#F87171]"
                      title="Quitar imagen de plano"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[#64748B] dark:text-[#94A3B8]">Ancho plano (m)</span>
                    <input
                      type="number"
                      min="2"
                      max="100"
                      step="0.5"
                      value={Number(floorplanImage.widthMeters.toFixed(1))}
                      onChange={(e) => {
                        const newW = Math.max(2, parseFloat(e.target.value) || 12);
                        const ratio = floorplanImage.depthMeters / floorplanImage.widthMeters;
                        onUpdateFloorplanImage({
                          widthMeters: newW,
                          depthMeters: Number((newW * ratio).toFixed(2)),
                        });
                      }}
                      className="mt-0.5 w-full px-1.5 py-1 bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[#64748B] dark:text-[#94A3B8]">Opacidad</span>
                    <input
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.05"
                      value={floorplanImage.opacity}
                      onChange={(e) =>
                        onUpdateFloorplanImage({ opacity: parseFloat(e.target.value) })
                      }
                      className="mt-2 w-full accent-[var(--ui-accent)]"
                    />
                  </label>
                </div>
              </div>
            )}

            {cadReference && (
              <div className="mt-2.5 p-2.5 rounded-md border border-[#0284C7]/40 dark:border-[#0284C7]/50 bg-[#F0F9FF] dark:bg-[#075985]/20 space-y-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0369A1] dark:text-[#38BDF8] truncate flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-[#0284C7] text-white font-mono text-[9px]">CAD</span>
                    <span className="truncate">{cadReference.name}</span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCadReference?.({
                          visible: !(cadReference.visible !== false),
                        })
                      }
                      className="p-1 rounded hover:bg-white dark:hover:bg-[#262E3B] text-[var(--ui-icon)]"
                      title={cadReference.visible !== false ? 'Ocultar CAD' : 'Mostrar CAD'}
                    >
                      {cadReference.visible !== false ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateCadReference?.(null)}
                      className="p-1 rounded hover:bg-white dark:hover:bg-[#262E3B] text-[#DC2626] dark:text-[#F87171]"
                      title="Eliminar CAD importado"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {cadReference.widthMeters && (
                  <div className="font-mono text-[10px] text-[#0369A1] dark:text-[#7DD3FC] bg-white/70 dark:bg-[#0E1117]/60 p-1.5 rounded border border-[#0284C7]/20 flex items-center justify-between">
                    <span>Dimensiones:</span>
                    <span className="font-bold">
                      {cadReference.widthMeters.toFixed(2)} m × {cadReference.depthMeters?.toFixed(2) ?? ''} m
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onOpenCadScaleModal}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-xs transition-colors shadow-xs"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>Calibrar / Ajustar Escala del CAD</span>
                </button>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="block">
                    <span className="text-[#0369A1] dark:text-[#38BDF8]">Unidad dibujo</span>
                    <select
                      value={cadReference.unit}
                      onChange={(e) =>
                        onUpdateCadReference?.({ unit: e.target.value as any })
                      }
                      className="mt-0.5 w-full px-1.5 py-1 bg-white dark:bg-[#0E1117] border border-[#0284C7]/30 dark:border-[#0284C7]/40 rounded font-medium text-xs text-[#181B20] dark:text-[#F1F5F9]"
                    >
                      <option value="m">Metros (m)</option>
                      <option value="cm">Centímetros (cm)</option>
                      <option value="mm">Milímetros (mm)</option>
                      <option value="ft">Pies (ft)</option>
                      <option value="in">Pulgadas (in)</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[#0369A1] dark:text-[#38BDF8]">Multiplicador</span>
                    <input
                      type="number"
                      min="0.001"
                      max="1000"
                      step="0.1"
                      value={cadReference.customMultiplier}
                      onChange={(e) =>
                        onUpdateCadReference?.({
                          customMultiplier: Math.max(0.001, parseFloat(e.target.value) || 1),
                        })
                      }
                      className="mt-0.5 w-full px-1.5 py-1 bg-white dark:bg-[#0E1117] border border-[#0284C7]/30 dark:border-[#0284C7]/40 rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-1 pt-0.5">
                  <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Rápido:</span>
                  {[
                    { label: '÷10', mult: cadReference.customMultiplier / 10 },
                    { label: '1x', mult: 1.0 },
                    { label: '×10', mult: cadReference.customMultiplier * 10 },
                    { label: '×100', mult: cadReference.customMultiplier * 100 },
                    { label: '×1000', mult: cadReference.customMultiplier * 1000 },
                  ].map((btn, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        onUpdateCadReference?.({
                          customMultiplier: Math.max(0.0001, Number(btn.mult.toFixed(4))),
                        })
                      }
                      className="px-1.5 py-0.5 rounded border border-[#0284C7]/30 bg-white dark:bg-[#0E1117] text-[10px] font-mono font-semibold text-[#0369A1] dark:text-[#38BDF8] hover:bg-[#0284C7] hover:text-white transition-colors"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 2. Estructuras de pared */}
          <section>
            <h3 className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-2">
              Estructuras de pared
            </h3>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'wall' as ToolId, label: 'Pared (W)', icon: 'wall' },
                { id: 'room' as ToolId, label: 'Habitación', icon: 'room' },
                { id: 'hole' as ToolId, label: 'Agujero', icon: 'hole' },
              ].map((item) => {
                const isAct = activeTool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTool(item.id)}
                    className={`flex flex-col items-center p-2 rounded-md border text-center transition-colors ${
                      isAct
                        ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                        : 'bg-[#F8F9FB] dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] text-[#334155] dark:text-[#E2E8F0] hover:bg-white dark:hover:bg-[#262E3B] hover:border-[#94A3B8]'
                    }`}
                  >
                    <PlanSvgIcon kind={item.icon} />
                    <span className="text-[11px] font-medium mt-1 leading-tight">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 mt-2 p-2 rounded bg-[#F8F9FB] dark:bg-[#1C212B] border border-[#E2E6EC] dark:border-[#2A313D] text-[11px]">
              <label className="block">
                <span className="text-[#64748B] dark:text-[#94A3B8]">Espesor muro (m)</span>
                <input
                  type="number"
                  min="0.05"
                  max="1.0"
                  step="0.02"
                  value={modelSettings.wallThickness}
                  onChange={(e) =>
                    onUpdateModelSettings({
                      wallThickness: Math.max(0.05, parseFloat(e.target.value) || 0.18),
                    })
                  }
                  className="mt-0.5 w-full px-1.5 py-0.5 bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
                />
              </label>
              <label className="block">
                <span className="text-[#64748B] dark:text-[#94A3B8]">Altura muro (m)</span>
                <input
                  type="number"
                  min="0.5"
                  max="12.0"
                  step="0.1"
                  value={modelSettings.wallHeight}
                  onChange={(e) =>
                    onUpdateModelSettings({
                      wallHeight: Math.max(0.5, parseFloat(e.target.value) || 2.8),
                    })
                  }
                  className="mt-0.5 w-full px-1.5 py-0.5 bg-white dark:bg-[#0E1117] border border-[#E2E6EC] dark:border-[#2A313D] rounded font-mono text-xs text-[#181B20] dark:text-[#F1F5F9]"
                />
              </label>
            </div>
          </section>

          {/* 3. Puertas y Ventanas */}
          <section>
            <h3 className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-2">
              Puertas y Ventanas
            </h3>
            <div className="grid grid-cols-3 gap-1.5">
              {doorsAndWindows.map((item) => {
                const isAct =
                  activeTool === 'place_component' && pendingPresetId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPresetToPlace(item.id)}
                    className={`flex flex-col items-center p-1.5 rounded-md border text-center transition-colors ${
                      isAct
                        ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                        : 'bg-[#F8F9FB] dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] text-[#334155] dark:text-[#E2E8F0] hover:bg-white dark:hover:bg-[#262E3B] hover:border-[#94A3B8]'
                    }`}
                  >
                    <PlanSvgIcon kind={item.id} />
                    <span className="text-[10px] font-medium mt-1 leading-tight">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Componentes estructurales */}
          <section>
            <h3 className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] mb-2">
              Componentes estructurales
            </h3>
            <div className="grid grid-cols-3 gap-1.5">
              {structuralItems.map((item) => {
                const isAct =
                  activeTool === 'place_component' && pendingPresetId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPresetToPlace(item.id)}
                    className={`flex flex-col items-center p-2 rounded-md border text-center transition-colors ${
                      isAct
                        ? 'bg-[var(--ui-accent-soft)] border-[var(--ui-accent)] text-[var(--ui-accent-text)]'
                        : 'bg-[#F8F9FB] dark:bg-[#1C212B] border-[#E2E6EC] dark:border-[#2A313D] text-[#334155] dark:text-[#E2E8F0] hover:bg-white dark:hover:bg-[#262E3B] hover:border-[#94A3B8]'
                    }`}
                  >
                    <PlanSvgIcon kind={item.id} />
                    <span className="text-[11px] font-medium mt-1 leading-tight">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </aside>
  );
};
