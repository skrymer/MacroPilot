import { InMemoryGoalStore } from './InMemoryGoalStore';
import { InMemoryProfileStore } from './InMemoryProfileStore';
import { InMemoryReviewingStore } from './InMemoryReviewingStore';
import { InMemoryReviewStore } from './InMemoryReviewStore';
import { InMemoryWeighInStore } from './InMemoryWeighInStore';

describe('InMemoryReviewingStore', () => {
  it('refuses to remove the last weigh-in, which is kept, as the SQL store does', async () => {
    // Given one weigh-in, 82 kg on the 28th
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const store = new InMemoryReviewingStore({
      profile: new InMemoryProfileStore(),
      weighIns,
      reviews: new InMemoryReviewStore(),
      goals: new InMemoryGoalStore(),
    });

    // When, on 1 December, it is removed
    const removing = store.removeWeighIn('2026-11-28', '2026-12-01');

    // Then it is refused, and kept (CONTEXT.md, *Weigh-in*)
    await expect(removing).rejects.toThrow('The last weigh-in is corrected, never removed');
    expect(await weighIns.list()).toEqual([{ day: '2026-11-28', kg: 82 }]);
  });

  it('runs today’s review again from the trend left when a weigh-in is removed, as the SQL store does', async () => {
    // Given details, 82 kg on the 28th, a typo of 72 kg on the 29th, and the 29th's review held on
    // their trend of 81 kg
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    await weighIns.save({ day: '2026-11-29', kg: 72 });
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-29',
      basis: 'seed',
      trendKg: 81,
      maintenanceKcal: 2510,
      budgetKcal: 2510,
      proteinFloorG: 162,
    });
    const store = new InMemoryReviewingStore({
      profile,
      weighIns,
      reviews,
      goals: new InMemoryGoalStore(),
    });

    // When, on the 29th, the typo is removed
    await store.removeWeighIn('2026-11-29', '2026-11-29');

    // Then the 29th's review stands on the trend without it, 82 kg
    const held = await reviews.list();
    expect(held.find((review) => review.day === '2026-11-29')?.trendKg).toBe(82);
  });

  it('keeps the weigh-ins when the removal’s review cannot be written, as the SQL store does', async () => {
    // Given details, 82 kg on the 28th, a typo of 72 kg on the 29th, the 29th's review held on their
    // trend of 81 kg, and reviews that cannot be written
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    await weighIns.save({ day: '2026-11-29', kg: 72 });
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-29',
      basis: 'seed',
      trendKg: 81,
      maintenanceKcal: 2510,
      budgetKcal: 2510,
      proteinFloorG: 162,
    });
    reviews.unwritable = true;
    const store = new InMemoryReviewingStore({
      profile,
      weighIns,
      reviews,
      goals: new InMemoryGoalStore(),
    });

    // When, on the 29th, the typo is removed
    const removing = store.removeWeighIn('2026-11-29', '2026-11-29');

    // Then it fails, and both weigh-ins are kept
    await expect(removing).rejects.toThrow('The reviews cannot be written');
    expect(await weighIns.list()).toEqual([
      { day: '2026-11-28', kg: 82 },
      { day: '2026-11-29', kg: 72 },
    ]);
  });
});
