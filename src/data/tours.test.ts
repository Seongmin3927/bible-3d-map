import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getPlaceById } from './places';
import { STORY_TOURS, getTourById } from './tours';

describe('story tours integrity', () => {
  it('defines at least 14 unique youth-focused story tours including split Paul journeys and M31 additions', () => {
    expect(STORY_TOURS.length).toBeGreaterThanOrEqual(14);
    const ids = STORY_TOURS.map((tour) => tour.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of [
      'paul-1st-journey',
      'paul-2nd-journey',
      'paul-3rd-journey',
      'paul-voyage-to-rome',
      'revelation-seven-churches',
      'jonah-tarshish-nineveh',
      'jesus-galilee-extended',
      'ot-prophets-judges',
    ]) {
      expect(ids).toContain(id);
    }
    expect(ids).not.toContain('paul-missionary-journeys');
  });

  it('references only valid biblical place IDs and has complete narration steps', () => {
    const stepIds = new Set<string>();

    for (const tour of STORY_TOURS) {
      expect(tour.titleKo.trim().length, `${tour.id} titleKo`).toBeGreaterThan(0);
      expect(tour.subtitle.trim().length, `${tour.id} subtitle`).toBeGreaterThan(0);
      expect(tour.estimatedMinutes, `${tour.id} estimatedMinutes`).toBeGreaterThan(0);
      expect(tour.accentColor, `${tour.id} accentColor`).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(tour.steps.length, `${tour.id} steps`).toBeGreaterThanOrEqual(2);

      for (const step of tour.steps) {
        expect(stepIds.has(step.id), `duplicate step id: ${step.id}`).toBe(false);
        stepIds.add(step.id);

        expect(
          getPlaceById(step.placeId),
          `missing placeId "${step.placeId}" in tour "${tour.id}"`,
        ).toBeDefined();
        expect(step.titleKo.trim().length, `${step.id} titleKo`).toBeGreaterThan(0);
        expect(step.narration.trim().length, `${step.id} narration`).toBeGreaterThan(0);
        if (step.travelMode !== undefined) {
          expect(['walk', 'sea']).toContain(step.travelMode);
        }
      }
    }
  });

  it('safely looks up tours by ID and preserves legacy Paul tour alias', () => {
    expect(getTourById('jesus-ministry')?.titleKo).toContain('예수님');
    expect(getTourById('  EXODUS-PROMISED-LAND ')?.id).toBe('exodus-promised-land');
    expect(getTourById('paul-missionary-journeys')?.id).toBe('paul-1st-journey');
    expect(getTourById('exodus-promised-land')?.steps.length).toBe(14);
    expect(getTourById('david-journey')?.steps.length).toBe(8);
    expect(getTourById('paul-1st-journey')?.steps.length).toBe(11);
    expect(getTourById('paul-2nd-journey')?.steps.length).toBe(16);
    expect(getTourById('paul-3rd-journey')?.steps.length).toBe(16);
    expect(getTourById('paul-voyage-to-rome')?.steps.length).toBe(12);
    expect(getTourById('revelation-seven-churches')?.steps.length).toBe(8);
    expect(getTourById('jonah-tarshish-nineveh')?.steps.length).toBe(4);
    expect(getTourById('jesus-galilee-extended')?.steps.length).toBe(9);
    expect(getTourById('ot-prophets-judges')?.steps.length).toBe(8);
    expect(getTourById('non-existent')).toBeUndefined();
    expect(getTourById('')).toBeUndefined();
    expect(getTourById(null)).toBeUndefined();
  });

  it('keeps imperative telemetry ref spans childless in TourPlayerBar to prevent removeChild crashes on walk<->sea switches', () => {
    const src = readFileSync(
      resolve(__dirname, '../components/panel/TourPlayerBar.tsx'),
      'utf8',
    );
    expect(src).toMatch(/<span\s+ref=\{elevTextRef\}[^>]*\/>/);
    expect(src).toMatch(/<span\s+ref=\{slopeBadgeRef\}[^>]*\/>/);
    expect(src).toMatch(/<span\s+ref=\{distTextRef\}[^>]*\/>/);
    expect(src).toContain('useLayoutEffect');
  });
});
