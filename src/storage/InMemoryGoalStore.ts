import type { Goal } from '@/domain/goal';

import type { GoalStore } from './GoalStore';
import { held } from './held';

/** For tests: a `GoalStore` that forgets, and can be made to fail or wait as a phone's storage would. */
export class InMemoryGoalStore implements GoalStore {
  unreadable = false;
  unwritable = false;
  private writable: Promise<void> = Promise.resolve();
  private goal?: Goal;
  /** The Goals a later one or a switch ended, newest first. */
  private readonly past: Goal[] = [];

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

  async listPast(): Promise<Goal[]> {
    if (this.unreadable) throw new Error('The goals cannot be read');
    return [...this.past];
  }

  async save(goal: Goal): Promise<void> {
    await this.writable;
    if (this.unwritable) throw new Error('The goal cannot be written');
    if (this.goal) this.past.unshift(this.goal);
    this.goal = goal;
  }

  /** Marks the running Goal reached on `day`, as `2026-11-28`. */
  async markReached(day: string): Promise<void> {
    await this.writable;
    if (this.unwritable) throw new Error('The goal cannot be written');
    if (this.goal) this.goal = { ...this.goal, reachedOn: day };
  }

  /** Ends the running Goal, which is kept past. */
  async end(): Promise<void> {
    await this.writable;
    if (this.unwritable) throw new Error('The goal cannot be written');
    if (this.goal) this.past.unshift(this.goal);
    this.goal = undefined;
  }
}
