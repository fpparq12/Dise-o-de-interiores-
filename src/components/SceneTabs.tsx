import React from 'react';
import { Plus, X } from 'lucide-react';
import { SceneBookmark } from '../types/cad';

interface SceneTabsProps {
  scenes: SceneBookmark[];
  activeSceneId: string | null;
  onSelectScene: (scene: SceneBookmark) => void;
  onAddScene: () => void;
  onDeleteScene: (id: string) => void;
}

export const SceneTabs: React.FC<SceneTabsProps> = ({
  scenes,
  activeSceneId,
  onSelectScene,
  onAddScene,
  onDeleteScene,
}) => {
  return (
    <div className="absolute top-3 left-3 z-20 flex items-center gap-1 max-w-[calc(100%-24px)] overflow-x-auto no-scrollbar">
      {scenes.map((scene) => {
        const isActive = activeSceneId === scene.id;
        return (
          <div
            key={scene.id}
            className={`group flex items-center gap-1 rounded border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isActive
                ? 'bg-[#181B20] dark:bg-[var(--ui-accent)] text-white border-[#181B20] dark:border-[var(--ui-accent)]'
                : 'bg-white dark:bg-[#1C212B] text-[#334155] dark:text-[#E2E8F0] border-[#E2E6EC] dark:border-[#2A313D] hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B]'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectScene(scene)}
              className="px-2.5 py-1 whitespace-nowrap"
            >
              {scene.name}
            </button>
            {scenes.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteScene(scene.id);
                }}
                aria-label={`Eliminar escena ${scene.name}`}
                className={`pr-1.5 py-1 opacity-0 group-hover:opacity-100 transition-opacity ${
                  isActive ? 'text-slate-300 hover:text-white' : 'text-slate-400 hover:text-red-600 dark:hover:text-red-400'
                }`}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={onAddScene}
        title="Guardar vista actual como nueva Escena"
        className="flex items-center gap-1 px-2 py-1 rounded border border-[#E2E6EC] dark:border-[#2A313D] bg-white dark:bg-[#1C212B] text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#181B20] dark:hover:text-white hover:bg-[#F8F9FB] dark:hover:bg-[#262E3B] transition-colors whitespace-nowrap shrink-0"
      >
        <Plus className="w-3.5 h-3.5 text-[var(--ui-icon)]" />
        <span>Escena</span>
      </button>
    </div>
  );
};
