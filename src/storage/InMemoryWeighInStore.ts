import type { WeighIn } from '@/domain/weighIn';

import { held } from './held';
import type { WeighInStore } from './WeighInStore';

/** For tests: a `WeighInStore` that forgets, and can be made to fail or wait as a phone's storage would. */
export class InMemoryWeighInStore implements WeighInStore {
  unreadable = false;
  unwritable = false;
  private writable: Promise<void> = Promise.resolve();
  private readable: Promise<void> = Promise.resolve();
  private weighIns = new Map<string, WeighIn>();

  /** Every write waits from here until what this gives back is called. */
  holdWrites(): () => void {
    const { until, release } = held();
    this.writable = until;
    return release;
  }

  async save(weighIn: WeighIn): Promise<void> {
    await this.write(() => this.weighIns.set(weighIn.day, weighIn));
  }

  async remove(day: string): Promise<void> {
    await this.write(() => this.weighIns.delete(day));
  }

  /** Makes `change` once writes are let through, unless they fail. */
  private async write(change: () => void): Promise<void> {
    await this.writable;
    if (this.unwritable) throw new Error('The weigh-ins cannot be written');
    change();
  }

  /** Every read waits from here until what this gives back is called. */
  holdReads(): () => void {
    const { until, release } = held();
    this.readable = until;
    return release;
  }

  async list(): Promise<WeighIn[]> {
    await this.readable;
    if (this.unreadable) throw new Error('The weigh-ins cannot be read');
    return [...this.weighIns.values()].sort((a, b) => a.day.localeCompare(b.day));
  }
}
