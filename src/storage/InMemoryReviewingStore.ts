import type { Goal } from '@/domain/goal';
import type { Profile } from '@/domain/profile';
import { type Review, reviewDue } from '@/domain/review';
import type { WeighIn } from '@/domain/weighIn';

import type { InMemoryGoalStore } from './InMemoryGoalStore';
import type { InMemoryProfileStore } from './InMemoryProfileStore';
import type { InMemoryReviewStore } from './InMemoryReviewStore';
import type { InMemoryWeighInStore } from './InMemoryWeighInStore';
import type { ReviewingStore } from './ReviewingStore';

/**
 * For tests: a `ReviewingStore` over the in-memory stores, whose writes it makes. They fail only
 * where a test makes them, so it keeps its promise of both or neither by trying the review's store
 * before it writes anything.
 */
export class InMemoryReviewingStore implements ReviewingStore {
  constructor(
    private readonly stores: {
      profile: InMemoryProfileStore;
      weighIns: InMemoryWeighInStore;
      reviews: InMemoryReviewStore;
      goals: InMemoryGoalStore;
    },
  ) {}

  async saveGoal(goal: Goal): Promise<void> {
    const due = await this.due(goal.setOn, { goal, goalSet: true });
    await this.refused(due);
    await this.stores.goals.save(goal);
    if (due) await this.stores.reviews.save(due);
  }

  async saveWeighIn(weighIn: WeighIn): Promise<void> {
    const before = await this.stores.weighIns.list();
    const weighIns = [...before.filter(({ day }) => day !== weighIn.day), weighIn].sort((a, b) =>
      a.day.localeCompare(b.day),
    );
    const replacedToday = before.some(({ day }) => day === weighIn.day);
    const due = await this.due(weighIn.day, { weighIns, replacedToday });
    await this.refused(due);
    await this.stores.weighIns.save(weighIn);
    if (due) await this.stores.reviews.save(due);
  }

  async saveProfile(profile: Profile, today: string): Promise<void> {
    const due = await this.due(today, { profile });
    await this.refused(due);
    await this.stores.profile.save(profile);
    if (due) await this.stores.reviews.save(due);
  }

  /** The review due on `today` once what is being saved is kept, over what the stores hold. */
  private async due(
    today: string,
    saving: Partial<Parameters<typeof reviewDue>[0]>,
  ): Promise<Review | undefined> {
    return reviewDue({
      profile: await this.stores.profile.read(),
      weighIns: await this.stores.weighIns.list(),
      reviews: await this.stores.reviews.list(),
      goal: await this.stores.goals.read(),
      today,
      ...saving,
    });
  }

  /** Fails, having written nothing, when the review's store would refuse it. */
  private async refused(due: Review | undefined): Promise<void> {
    if (due && this.stores.reviews.unwritable) await this.stores.reviews.save(due);
  }
}
