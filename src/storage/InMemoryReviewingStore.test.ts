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
});
