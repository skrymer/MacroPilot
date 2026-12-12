import {
  dailyDeficit,
  fastestRate,
  goalRoom,
  isRate,
  isReduced,
  isTargetWeight,
  leavesFood,
  maintenanceSince,
  newGoal,
  plannedWeightOn,
  reachedChange,
  ratePast,
  reachedOn,
  roomForGoal,
} from './goal';

describe('plannedWeightOn', () => {
  const goal = { setOn: '2026-11-01', startKg: 90, targetKg: 85, rateKgPerWeek: 0.5 };

  it('plans no weight on a day before the Goal was set', () => {
    // Given a Goal set on 1 November 2026
    // When the plan is read for 31 October
    const planned = plannedWeightOn(goal, '2026-10-31');

    // Then there is none: the plan did not exist yet
    expect(planned).toBeUndefined();
  });

  it('plans the start weight less the rate for each week since the Goal was set', () => {
    // Given a Goal set on 1 November 2026 at 90 kg, 0.5 kg a week
    // When the plan is read for 15 November, two weeks on
    const planned = plannedWeightOn(goal, '2026-11-15');

    // Then it is 90 less 2 × 0.5: 89 kg
    expect(planned).toBe(89);
  });

  it('plans the target, never under it, once the weeks would take it past', () => {
    // Given a Goal set on 1 November 2026 at 90 kg, 0.5 kg a week, down to 85 kg
    // When the plan is read for 3 January 2027, nine weeks on, and for 28 February 2027, seventeen
    const atNine = plannedWeightOn(goal, '2027-01-03');
    const atSeventeen = plannedWeightOn(goal, '2027-02-28');

    // Then nine weeks plan 90 less 4.5, 85.5 kg; seventeen would be 81.5, so it is held at 85 kg
    expect(atNine).toBe(85.5);
    expect(atSeventeen).toBe(85);
  });

  it('plans the start weight on the day the Goal was set', () => {
    // Given a Goal set on 1 November 2026 at 90 kg
    // When the plan is read for 1 November itself
    const planned = plannedWeightOn(goal, '2026-11-01');

    // Then it is the start weight, 90 kg: no week has passed
    expect(planned).toBe(90);
  });
});

describe('newGoal', () => {
  it('starts from the trend weight on the day it is set', () => {
    // Given a trend weight of 82.4 kg and a maintenance of 2529 kcal

    // When a goal of 75 kg at 0.5 kg a week is set on 28 November 2026
    const goal = newGoal(
      { targetKg: 75, rateKgPerWeek: 0.5 },
      { trendKg: 82.4, maintenanceKcal: 2529 },
      '2026-11-28',
    );

    // Then it starts at the trend, that day
    expect(goal).toEqual({ setOn: '2026-11-28', startKg: 82.4, targetKg: 75, rateKgPerWeek: 0.5 });
  });

  it('refuses a target not below the trend weight', () => {
    // Given a trend weight of 82.4 kg

    // When a goal of 82.4 kg is set
    const setting = () =>
      newGoal(
        { targetKg: 82.4, rateKgPerWeek: 0.5 },
        { trendKg: 82.4, maintenanceKcal: 2529 },
        '2026-11-28',
      );

    // Then it is refused
    expect(setting).toThrow('A Goal needs a target weight above 0 and below the Trend Weight');
  });

  it('refuses a rate faster than 1.5 kg a week', () => {
    // Given a trend weight of 82.4 kg

    // When a goal at 1.51 kg a week is set
    const setting = () =>
      newGoal(
        { targetKg: 75, rateKgPerWeek: 1.51 },
        { trendKg: 82.4, maintenanceKcal: 2529 },
        '2026-11-28',
      );

    // Then it is refused
    expect(setting).toThrow('A rate is from 0.05 to 1.5 kg a week');
  });

  it('refuses a rate whose deficit would take the budget under the 1000 kcal floor', () => {
    // Given a maintenance of 2099 kcal a day

    // When a goal at 1 kg a week (1100 kcal a day, leaving 999) is set
    const setting = () =>
      newGoal(
        { targetKg: 75, rateKgPerWeek: 1 },
        { trendKg: 82.4, maintenanceKcal: 2099 },
        '2026-11-28',
      );

    // Then it is refused
    expect(setting).toThrow('A rate whose deficit would take the budget under 1000 kcal a day');
  });
});

describe('isReduced', () => {
  it('reduces a running Goal whose deficit would pass the 1000 kcal floor, and nothing without a Goal', () => {
    // Given a Goal of 1.4 kg a week, a deficit of 1540 kcal a day
    const goal = { setOn: '2026-11-20', startKg: 50, targetKg: 45, rateKgPerWeek: 1.4 };

    // When it is judged at maintenances either side of its deficit above the floor, and with no Goal
    const judged = [2539, 2540, 2541].map((maintenance) => isReduced(goal, maintenance));
    const without = isReduced(undefined, 1000);

    // Then it is reduced below its deficit above the floor, not at or past it; never without a Goal
    expect(judged).toEqual([true, false, false]);
    expect(without).toBe(false);
  });
});

describe('leavesFood', () => {
  it('refuses a rate whose deficit would take the budget under the 1000 kcal floor, not one to it', () => {
    // Given a maintenance of 1550 kcal a day

    // When rates leaving 1055, exactly 1000 and 945 kcal (0.45, 0.5 and 0.55 kg a week) are judged
    const judged = [0.45, 0.5, 0.55].map((rate) => leavesFood(rate, 1550));

    // Then the two that keep the budget at or above the floor leave food, the third does not
    expect(judged).toEqual([true, true, false]);
  });
});

describe('fastestRate', () => {
  it('is the fastest rate that keeps the 1000 kcal floor, rounded down to two places', () => {
    // Given maintenances of 1980 kcal (room for 0.8909 kg a week) and 1550 kcal (exactly 0.5)

    // When the fastest rate for each is asked
    const fastest = [1980, 1550].map(fastestRate);

    // Then it is rounded down, so the rate named is one that is accepted
    expect(fastest).toEqual([0.89, 0.5]);
  });
});

describe('fastestRate, at a maintenance float noise would slow', () => {
  it('names the fastest rate accepted, not one a hundredth slower', () => {
    // Given a maintenance of 1319 kcal, at which 0.29 kg a week leaves exactly 1000

    // When the fastest rate is asked
    const fastest = fastestRate(1319);

    // Then it is 0.29, which is accepted
    expect(fastest).toBe(0.29);
    expect(leavesFood(fastest, 1319)).toBe(true);
  });
});

describe('goalRoom', () => {
  it('says whether a maintenance gives no budget, no room for a Goal, or room', () => {
    // Given maintenances of 0, of 1054 (under the slowest rate's 55 above the floor) and of 1055

    // When each is judged
    const judged = [0, 1054, 1055].map(goalRoom);

    // Then the first gives no budget, the second no room, the third room
    expect(judged).toEqual(['no budget', 'no room', 'room']);
  });
});

describe('roomForGoal', () => {
  it('has room where the slowest rate keeps the 1000 kcal floor, exactly at it included', () => {
    // Given the slowest rate, 0.05 kg a week, asks 55 kcal a day

    // When maintenances either side of 1055 kcal are judged
    const judged = [1054, 1055, 1056].map(roomForGoal);

    // Then only those of 1055 and more have room
    expect(judged).toEqual([false, true, true]);
  });
});

describe('isTargetWeight', () => {
  it('takes a target weight above 0 and below the trend weight, neither end included', () => {
    // Given a trend weight of 82.4 kg, and target weights either side of 0 and of it

    // When each is judged
    const judged = [0, 0.1, 82.3, 82.4].map((targetKg) => isTargetWeight(targetKg, 82.4));

    // Then only those strictly between are target weights
    expect(judged).toEqual([false, true, true, false]);
  });
});

describe('isRate', () => {
  it('takes a rate from 0.05 to 1.5 kg a week, both ends included', () => {
    // Given rates either side of each end

    // When each is judged
    const judged = [0.04, 0.05, 1.5, 1.51].map(isRate);

    // Then only the ends and what lies between are rates
    expect(judged).toEqual([false, true, true, false]);
  });
});

describe('ratePast', () => {
  it('says which end a rate is past, and nothing of a rate at an end or between', () => {
    // Given rates either side of each end

    // When each is judged
    const judged = [0.04, 0.05, 1.5, 1.51].map(ratePast);

    // Then the slow one is past the least, the fast one past the most
    expect(judged).toEqual(['least', undefined, undefined, 'most']);
  });
});

describe('dailyDeficit', () => {
  it('spreads a week’s loss over its days, at 7700 kcal a kilo', () => {
    // Given a rate of 0.5 kg a week

    // When its daily deficit is asked
    const deficit = dailyDeficit(0.5);

    // Then it is 550 kcal
    expect(deficit).toBe(550);
  });
});

describe('maintenanceSince', () => {
  it('is Maintenance Mode with no Goal running and one ended, since the day that one was reached', () => {
    // Given a Goal reached on the 20th and ended, one ended unreached, and one running
    const reached = { setOn: '2026-10-01', startKg: 86, targetKg: 82, rateKgPerWeek: 0.5 };
    const ended = { ...reached, reachedOn: '2026-11-20' };

    // When each state is judged
    const judged = [
      maintenanceSince(undefined, [ended]),
      maintenanceSince(undefined, [reached]),
      maintenanceSince(reached, [ended]),
      maintenanceSince(undefined, []),
    ];

    // Then since the 20th; maintaining with no day; not while a Goal runs; not with none ever set
    expect(judged).toEqual([{ since: '2026-11-20' }, {}, undefined, undefined]);
  });
});

describe('reachedChange', () => {
  it('clears a Reached set that day once the day’s weigh-in is replaced above the target', () => {
    // Given a Goal for 80 kg reached on the 21st, and the 21st's weigh-in replaced by 81 kg
    const goal = {
      setOn: '2026-11-01',
      startKg: 85,
      targetKg: 80,
      rateKgPerWeek: 0.5,
      reachedOn: '2026-11-21',
    };

    // When the change is asked for on the 21st
    const change = reachedChange(goal, [{ day: '2026-11-21', kg: 81 }], '2026-11-21');

    // Then it is reached on no day
    expect(change).toEqual({ reachedOn: undefined });
  });

  it('marks a Goal not yet reached on the day the trend comes to its target', () => {
    // Given a Goal for 80 kg not reached, and the trend at 79.5 kg on the 21st
    const goal = { setOn: '2026-11-01', startKg: 85, targetKg: 80, rateKgPerWeek: 0.5 };

    // When the change is asked for on the 21st
    const change = reachedChange(goal, [{ day: '2026-11-21', kg: 79.5 }], '2026-11-21');

    // Then it is reached on the 21st
    expect(change).toEqual({ reachedOn: '2026-11-21' });
  });

  it('gives nothing with no Goal running', () => {
    // Given no Goal, and a trend of 79.5 kg on the 21st

    // When the change is asked for on the 21st
    const change = reachedChange(undefined, [{ day: '2026-11-21', kg: 79.5 }], '2026-11-21');

    // Then there is none
    expect(change).toBeUndefined();
  });

  it('gives nothing where a weigh-in leaves Reached as it was', () => {
    // Given a Goal for 80 kg not reached, the same reached on the 19th, and on the 21st
    const goal = { setOn: '2026-11-01', startKg: 85, targetKg: 80, rateKgPerWeek: 0.5 };
    const above = [{ day: '2026-11-21', kg: 81 }];
    const at = [{ day: '2026-11-21', kg: 79 }];

    // When each is judged on the 21st, with the trend above the target, back above, and still at it
    const judged = [
      reachedChange(goal, above, '2026-11-21'),
      reachedChange({ ...goal, reachedOn: '2026-11-19' }, above, '2026-11-21'),
      reachedChange({ ...goal, reachedOn: '2026-11-21' }, at, '2026-11-21'),
    ];

    // Then none changes: not reached, latched from an earlier day, and still reached that day
    expect(judged).toEqual([undefined, undefined, undefined]);
  });
});

describe('reachedOn', () => {
  it('reaches a Goal on the day the trend comes to its target, and keeps that day once reached', () => {
    // Given a Goal for 80 kg, and trends of 80.01 kg, then 80 kg, then back up at 81 kg
    const goal = { setOn: '2026-11-01', startKg: 85, targetKg: 80, rateKgPerWeek: 0.5 };
    const above = [{ day: '2026-11-20', kg: 80.01 }];
    const at = [{ day: '2026-11-21', kg: 80 }];
    const back = [{ day: '2026-11-28', kg: 81 }];

    // When each weigh-in is judged on its day, the reached day kept from the one before
    const first = reachedOn(goal, above, '2026-11-20');
    const second = reachedOn({ ...goal, reachedOn: first }, at, '2026-11-21');
    const third = reachedOn({ ...goal, reachedOn: second }, back, '2026-11-28');

    // Then not above the target, reached at it, and still reached on that day after the rise
    expect([first, second, third]).toEqual([undefined, '2026-11-21', '2026-11-21']);
  });

  it('judges again a Goal reached that same day, the day’s weigh-in replaced', () => {
    // Given a Goal for 80 kg reached on the 21st from 71 kg, a typo for 81
    const goal = {
      setOn: '2026-11-01',
      startKg: 85,
      targetKg: 80,
      rateKgPerWeek: 0.5,
      reachedOn: '2026-11-21',
    };
    const fixed = [{ day: '2026-11-21', kg: 81 }];
    const stillAt = [{ day: '2026-11-21', kg: 79 }];

    // When the 21st's weigh-in is replaced by 81 kg, and by 79 kg, and judged that day
    const judged = [reachedOn(goal, fixed, '2026-11-21'), reachedOn(goal, stillAt, '2026-11-21')];

    // Then it is no longer reached above the target, and still reached at or below it
    expect(judged).toEqual([undefined, '2026-11-21']);
  });
});
