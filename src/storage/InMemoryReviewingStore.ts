import { ADAPTIVE_WINDOW_DAYS } from '@/domain/adaptive';
import { daysBefore } from '@/domain/day';
import { reachedChange, type Goal } from '@/domain/goal';
import type { Profile } from '@/domain/profile';
import { type Review, reviewDue } from '@/domain/review';
import { isRemovable, type WeighIn, weighingIn } from '@/domain/weighIn';

import type { InMemoryEntryStore } from './InMemoryEntryStore';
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
      /** The entries a review's window reads; none when a test hands none. */
      entries?: InMemoryEntryStore;
    },
  ) {}

  async saveGoal(goal: Goal): Promise<void> {
    const due = await this.due(goal.setOn, { goal, goalSet: true });
    await this.keep(due, () => this.stores.goals.save(goal));
  }

  async saveWeighIn(weighIn: WeighIn, today: string): Promise<void> {
    const before = await this.stores.weighIns.list();
    const weighIns = [...before.filter(({ day }) => day !== weighIn.day), weighIn].sort((a, b) =>
      a.day.localeCompare(b.day),
    );
    const due = await this.due(today, {
      weighIns,
      weighedIn: weighingIn(before, weighIn.day, today),
      catchUp: true,
    });
    // As the SQL store's: the weigh-in is the moment a Goal can be Reached.
    const change = reachedChange(await this.stores.goals.read(), weighIns, today);
    await this.keep(due, async () => {
      await this.stores.weighIns.save(weighIn);
      if (change) await this.stores.goals.markReached(change.reachedOn);
    });
  }

  async removeWeighIn(day: string, today: string): Promise<void> {
    const weighIns = await this.stores.weighIns.list();
    if (!isRemovable(weighIns)) throw new Error('The last weigh-in is corrected, never removed');
    const left = weighIns.filter((weighIn) => weighIn.day !== day);
    // As the SQL store's: removing moves the trend, so Reached is judged again.
    const change = reachedChange(await this.stores.goals.read(), left, today);
    const due = await this.due(today, { weighIns: left, removedFrom: weighIns });
    await this.keep(due, async () => {
      await this.stores.weighIns.remove(day);
      if (change) await this.stores.goals.markReached(change.reachedOn);
    });
  }

  async saveProfile(profile: Profile, today: string): Promise<void> {
    const due = await this.due(today, { profile });
    await this.keep(due, () => this.stores.profile.save(profile));
  }

  async switchToMaintenance(today: string): Promise<void> {
    const due = await this.due(today, { goal: undefined, goalEnded: true });
    await this.keep(due, () => this.stores.goals.end());
  }

  async runReviewByHand(today: string): Promise<void> {
    await this.keep(await this.due(today, { byHand: true }), async () => {});
  }

  async catchUp(today: string): Promise<void> {
    await this.keep(await this.due(today, { catchUp: true }), async () => {});
  }

  /**
   * Makes `save`, then keeps `due`. When the review's store would refuse it, fails first, having
   * written nothing.
   */
  private async keep(due: Review | undefined, save: () => Promise<void>): Promise<void> {
    if (due && this.stores.reviews.unwritable) await this.stores.reviews.save(due);
    await save();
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
      entries:
        this.stores.entries === undefined
          ? []
          : await this.stores.entries.listCaloriesFrom(daysBefore(today, ADAPTIVE_WINDOW_DAYS)),
      today,
      ...saving,
    });
  }
}
