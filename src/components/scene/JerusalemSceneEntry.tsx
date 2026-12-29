import { useCallback, useMemo, useRef, useState } from 'react';
import { getSceneByPlaceId } from '../../data/scenes';
import {
  buildJerusalemWorld,
  type SceneQuality,
} from './jerusalemArchitecture';
import { getTerrainHeight, type JerusalemEraId } from './jerusalemMath';
import { buildDavidWorld } from './jerusalem/eras/davidWorld';
import { buildHezekiahWorld } from './jerusalem/eras/hezekiahWorld';
import { buildNehemiahWorld } from './jerusalem/eras/nehemiahWorld';
import { buildSolomonWorld } from './jerusalem/eras/solomonWorld';
import {
  JERUSALEM_ERA_META,
  JERUSALEM_ERA_OPTIONS,
  JERUSALEM_SHARED_TERRAIN_LABELS,
} from './jerusalem/jerusalemEraData';
import type { GenericSceneViewerProps } from './registry';
import { SceneViewerShell, type BuiltSceneWorld } from './shared/SceneViewerShell';

/**
 * Lazy 5-Era Jerusalem entry powered by `SceneViewerShell`:
 *  - Switches seamlessly inside ONE WebGL context:
 *    다윗(BC 1000) | 솔로몬(BC 950) | 히스기야(BC 701) | 느헤미야(BC 445) | 헤롯(AD 30)
 *  - Atomic world swap: build new -> attach -> camera Y delta -> dispose old.
 */
export default function JerusalemSceneEntry({
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: GenericSceneViewerProps) {
  const [activeEra, setActiveEra] = useState<JerusalemEraId>('herod');
  const [siegeFocus, setSiegeFocus] = useState(false);
  const siegeFocusRef = useRef(siegeFocus);
  siegeFocusRef.current = siegeFocus;

  const herodScene = useMemo(() => getSceneByPlaceId('jerusalem'), []);
  const eraMeta = JERUSALEM_ERA_META[activeEra];

  const viewpoints =
    activeEra === 'herod' && herodScene ? herodScene.viewpoints : eraMeta.viewpoints;
  const hotspots =
    activeEra === 'herod' && herodScene ? herodScene.hotspots : eraMeta.hotspots;
  const defaultViewpointId =
    activeEra === 'herod' && herodScene
      ? herodScene.defaultViewpointId
      : eraMeta.defaultViewpointId;

  const buildWorld = useCallback(
    (
      quality: SceneQuality,
      shared: Parameters<typeof buildSolomonWorld>[1],
      atmo: Parameters<typeof buildJerusalemWorld>[1],
      eraKey: string,
    ): BuiltSceneWorld => {
      if (eraKey === 'david') return buildDavidWorld(quality, shared);
      if (eraKey === 'solomon') return buildSolomonWorld(quality, shared);
      if (eraKey === 'hezekiah') {
        return buildHezekiahWorld(quality, shared, () => siegeFocusRef.current);
      }
      if (eraKey === 'nehemiah') return buildNehemiahWorld(quality, shared);
      const herod = buildJerusalemWorld(quality, atmo, shared, true);
      return {
        group: herod.group,
        stats: herod.stats,
        getTerrainHeight,
        altarLightPos: herodScene?.altarLightPosition ?? null,
        altarParticleMat: herod.altarParticleMat,
        onFrame: (elapsedSec) => {
          herod.altarParticleMat.uniforms.uTime.value = elapsedSec;
        },
      };
    },
    [herodScene],
  );

  const eraTimeline = useMemo(
    () => ({
      options: JERUSALEM_ERA_OPTIONS,
      activeId: activeEra,
      onSelect: (id: string) => {
        setSiegeFocus(false);
        setActiveEra(id as JerusalemEraId);
      },
    }),
    [activeEra],
  );

  const eventToggles = useMemo(
    () =>
      activeEra === 'hezekiah'
        ? [
            {
              id: 'hez-siege',
              labelKo: siegeFocus ? '앗수르 진영 강조 ON' : '앗수르 진영 강조',
              active: siegeFocus,
              onToggle: () => setSiegeFocus((v) => !v),
            },
          ]
        : [],
    [activeEra, siegeFocus],
  );

  return (
    <SceneViewerShell
      titleKo={eraMeta.titleKo}
      eraLabel={eraMeta.eraLabel}
      disclaimerNote={eraMeta.disclaimerNote}
      defaultViewpointId={defaultViewpointId}
      viewpoints={viewpoints}
      hotspots={hotspots}
      terrainLabels={JERUSALEM_SHARED_TERRAIN_LABELS}
      atmosphere={atmosphere}
      onChangeAtmosphere={onChangeAtmosphere}
      onExit={onExit}
      buildWorld={buildWorld}
      worldKey={activeEra}
      eraTimeline={eraTimeline}
      eventToggles={eventToggles}
      cameraBoundsHalf={1240}
      shadowConfig={{ sunDistance: 1550, near: 600, far: 2500, extents: [280, 540, 1120] }}
      minDistance={12}
      maxDistance={2600}
    />
  );
}
