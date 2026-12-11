import { keptGrams, type AgainstFloor } from '@/domain/verdict';

import { grams, spokenGrams, wholeDown, wholeUp } from './figures';

/**
 * Protein short of its floor, both in g, as wholes: what is known down and the floor up, each kept
 * first, so a floor not yet met never reads as reached.
 */
export const shortOfFloor = (knownG: number, floorG: number) => ({
  known: wholeDown(keptGrams(knownG)),
  floor: wholeUp(keptGrams(floorG)),
});

/** A day's protein against its floor, as the ring card shows it and as a screen reader says it. */
export function proteinWords(against: AgainstFloor, floorG: number) {
  switch (against.standing) {
    case 'not stated':
      return { shown: 'protein not stated', spoken: 'protein not stated' };
    case 'met':
      return { shown: 'protein floor met', spoken: 'protein floor met' };
    case 'at least': {
      const { known, floor } = shortOfFloor(against.grams, floorG);
      return {
        shown: `at least ${grams(known)}, floor ${grams(floor)}`,
        spoken: `at least ${spokenGrams(known)} of protein, floor ${spokenGrams(floor)}`,
      };
    }
    case 'to go': {
      // Up: a floor not yet met never has 0 g to go.
      const left = wholeUp(against.grams);
      return {
        shown: `${grams(left)} protein to go`,
        spoken: `${spokenGrams(left)} of protein to go`,
      };
    }
  }
}
