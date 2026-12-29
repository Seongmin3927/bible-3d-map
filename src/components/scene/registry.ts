import type { ComponentType } from 'react';
import type { AtmospherePreset } from '../../types/bibleMap';

export interface GenericSceneViewerProps {
  atmosphere: AtmospherePreset;
  onChangeAtmosphere: (preset: AtmospherePreset) => void;
  onExit: () => void;
}

export type SceneLoader = () => Promise<{ default: ComponentType<GenericSceneViewerProps> }>;

/**
 * Dynamic import registry for independent lazy 3D scene chunks.
 * New scenes (Wave 1/2/3) register here without bloating the initial map bundle!
 */
export const SCENE_LOADERS: Record<string, SceneLoader> = {
  jerusalem: () => import('./JerusalemSceneEntry'),
  capernaum: () => import('./capernaum/CapernaumSceneViewer'),
  'mount-sinai': () => import('./sinai/SinaiSceneViewer'),
  ephesus: () => import('./ephesus/EphesusSceneViewer'),
  'mount-carmel': () => import('./carmel/CarmelSceneViewer'),
  bethlehem: () => import('./bethlehem/BethlehemSceneViewer'),
  jericho: () => import('./jericho/JerichoSceneViewer'),
  athens: () => import('./athens/AthensSceneViewer'),
};

export function getSceneLoader(placeId: string | null | undefined): SceneLoader | undefined {
  if (!placeId) return undefined;
  return SCENE_LOADERS[placeId.trim().toLowerCase()];
}
