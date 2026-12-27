import { describe, expect, it } from 'vitest';
import { getPlaceById } from './places';
import { STORY_TOURS, getTourById } from './tours';

describe('story tours integrity', () => {
  it('defines at least 4 unique youth-focused story tours', () => {
    expect(STORY_TOURS.length).toBeGreaterThanOrEqual(4);
    const ids = STORY_TOURS.map((tour) => tour.id);
    expect(new Set(ids).size).toBe(ids.length);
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
      }
    }
  });

  it('safely looks up tours by ID', () => {
    expect(getTourById('jesus-ministry')?.titleKo).toContain('예수님');
    expect(getTourById('  EXODUS-PROMISED-LAND ')?.id).toBe('exodus-promised-land');
    expect(getTourById('non-existent')).toBeUndefined();
    expect(getTourById('')).toBeUndefined();
    expect(getTourById(null)).toBeUndefined();
  });
});
