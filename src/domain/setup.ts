import type { Profile } from './profile';
import { setsTargets } from './maintenance';
import { maintenanceOn, type Review } from './review';
import type { WeighIn } from './weighIn';

/**
 * Whether a complete Setup gives no calorie budget on `day`, as `2026-11-28`: its maintenance is 0
 * or less, so no review is run from it. Before Setup is complete it is not so, nor while a review is
 * held, whose budget a change of details does not undo (ADR 0012).
 */
export function givesNoBudget(
  profile: Profile | undefined,
  weighIns: readonly WeighIn[],
  day: string,
  reviews: readonly Review[],
) {
  if (reviews.length > 0 || profile === undefined) return false;
  const maintenance = maintenanceOn(profile, weighIns, day);
  return maintenance !== undefined && !setsTargets(maintenance);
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
