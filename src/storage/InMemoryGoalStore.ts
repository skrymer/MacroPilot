import type { Goal } from '@/domain/goal';

import type { GoalStore } from './GoalStore';
import { held } from './held';

/** For tests: a `GoalStore` that forgets, and can be made to fail or wait as a phone's storage would. */
export class InMemoryGoalStore implements GoalStore {
  unreadable = false;
  unwritable = false;
  private writable: Promise<void> = Promise.resolve();
  private goal?: Goal;

  /** Every write waits from here until what this gives back is called. */
  holdWrites(): () => void {
    const { until, release } = held();
    this.writable = until;
    return release;
  }

  async read(): Promise<Goal | undefined> {
    if (this.unreadable) throw new Error('The goal cannot be read');
    return this.goal;
  }

  async save(goal: Goal): Promise<void> {
    await this.writable;
    if (this.unwritable) throw new Error('The goal cannot be written');
    this.goal = goal;
  }
}
