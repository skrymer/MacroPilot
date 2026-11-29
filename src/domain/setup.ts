import { seedMaintenance } from './maintenance';
import type { Profile } from './profile';
import { trendWeight } from './trend';
import type { WeighIn } from './weighIn';

/**
 * Whether a complete Setup gives no calorie budget on `day`, as `2026-11-28`: its maintenance is 0
 * or less, so no review is run from it. Before Setup is complete it is not so.
 */
export function givesNoBudget(
  profile: Profile | undefined,
  weighIns: readonly WeighIn[],
  day: string,
) {
  const trendKg = trendWeight(weighIns);
  return (
    profile !== undefined && trendKg !== undefined && seedMaintenance(profile, trendKg, day) <= 0
  );
}

/** What Setup still lacks: details (a Profile), a weigh-in, both, or nothing once it is complete. */
export function missingForSetup(
  profile: Profile | undefined,
  weighIns: readonly WeighIn[],
): ('details' | 'weigh-in')[] {
  return [
    ...(profile === undefined ? (['details'] as const) : []),
    ...(weighIns.length === 0 ? (['weigh-in'] as const) : []),
  ];
}
