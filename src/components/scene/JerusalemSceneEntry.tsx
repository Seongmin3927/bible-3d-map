import { getSceneByPlaceId } from '../../data/scenes';
import JerusalemSceneViewer from './JerusalemSceneViewer';
import type { GenericSceneViewerProps } from './registry';

/**
 * Lazy entry wrapper so App.tsx never statically imports `src/data/scenes.ts`
 * or Jerusalem architecture/Three.js modules!
 */
export default function JerusalemSceneEntry({
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: GenericSceneViewerProps) {
  const scene = getSceneByPlaceId('jerusalem');
  if (!scene) return null;
  return (
    <JerusalemSceneViewer
      scene={scene}
      atmosphere={atmosphere}
      onChangeAtmosphere={onChangeAtmosphere}
      onExit={onExit}
    />
  );
}
