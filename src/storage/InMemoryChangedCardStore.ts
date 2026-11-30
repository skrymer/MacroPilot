import type { ChangedCardStore } from './ChangedCardStore';

/** For tests: a `ChangedCardStore` that forgets, and can be made to fail as a phone's storage would. */
export class InMemoryChangedCardStore implements ChangedCardStore {
  unreadable = false;
  unwritable = false;
  private days: string[] = [];

  async closed(): Promise<string[]> {
    if (this.unreadable) throw new Error('The closed cards cannot be read');
    return [...this.days];
  }

  async close(day: string): Promise<void> {
    if (this.unwritable) throw new Error('The closed cards cannot be written');
    if (!this.days.includes(day)) this.days = [...this.days, day].sort();
  }
}
