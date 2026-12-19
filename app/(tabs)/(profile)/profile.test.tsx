import { act, screen, userEvent } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { TestProviders } from '@/components/TestProviders';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryGoalStore } from '@/storage/InMemoryGoalStore';
import { InMemoryProfileStore } from '@/storage/InMemoryProfileStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';

import TabsLayout from '../_layout';
import ProfileStack from './_layout';
import Profile from './profile';

/** Noon on 28 November 2026, on a phone in UTC. */
const onTheDay = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 28, 12));
  return clock;
};

/** A review of the 28th: 82 kg, 2529 kcal of maintenance and budget, a floor of 164 g. */
const REVIEW = {
  day: '2026-11-28',
  trendKg: 82,
  maintenanceKcal: 2528.75,
  budgetKcal: 2528.75,
  proteinFloorG: 164,
  basis: 'seed' as const,
};

/** Opens the app on Profile, over `profile`, and the weigh-ins, reviews and Goal given. */
const openProfile = (
  profile: InMemoryProfileStore,
  weighIns?: InMemoryWeighInStore,
  reviews?: InMemoryReviewStore,
  goals?: InMemoryGoalStore,
) =>
  renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/(today)/index': () => null,
      log: () => null,
      '(tabs)/(foods)/foods': () => null,
      '(tabs)/(profile)/_layout': ProfileStack,
      '(tabs)/(profile)/profile': Profile,
      '(tabs)/(profile)/about': () => null,
      '(tabs)/developer': () => null,
    },
    {
      initialUrl: '/profile',
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders
          profile={profile}
          weighIns={weighIns}
          reviews={reviews}
          goals={goals}
          clock={onTheDay()}
        >
          {children}
        </TestProviders>
      ),
    },
  );

describe('Profile’s goal card', () => {
  it('says what to do before Setup, and offers no way to set a goal', async () => {
    // Given details saved and no weight logged
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181 });

    // When the user opens Profile
    await openProfile(profile, new InMemoryWeighInStore());

    // Then the goal card says what Setup needs, with no button
    await screen.findByLabelText('Sex, Male');
    expect(
      screen.queryByText('Save your details and log your weight on Today to set a goal.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Set a goal' })).not.toBeOnTheScreen();
  });

  it('says since when the user is maintaining, once a reached Goal ended, and offers to cut again', async () => {
    // Given details, today's weight and review, and a Goal reached on the 20th and since ended
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const goals = new InMemoryGoalStore();
    await goals.save({
      setOn: '2026-10-01',
      startKg: 86,
      targetKg: 82.2,
      rateKgPerWeek: 0.5,
      reachedOn: '2026-11-20',
    });
    await goals.end();

    // When the user opens Profile
    await openProfile(profile, weighIns, reviews, goals);

    // Then the card says since when, in the reference's words, with Set a goal
    expect(await screen.findByText('You’re maintaining since 20 Nov 2026.')).toBeOnTheScreen();
    expect(
      screen.getByText('No active goal — your budget holds at maintenance. Ready to cut again?'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Set a goal' })).toBeOnTheScreen();
  });

  it('lists the past Goals newest first, opening to each one’s figures, while one runs', async () => {
    // Given a Goal of 1 October (90 → 86 kg), one of 1 November (85.5 → 83 kg), and one running
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const goals = new InMemoryGoalStore();
    await goals.save({ setOn: '2026-10-01', startKg: 90, targetKg: 86, rateKgPerWeek: 0.75 });
    await goals.save({ setOn: '2026-11-01', startKg: 85.5, targetKg: 83, rateKgPerWeek: 0.5 });
    await goals.save({ setOn: '2026-11-28', startKg: 82, targetKg: 78, rateKgPerWeek: 0.5 });
    await openProfile(profile, weighIns, reviews, goals);
    const user = userEvent.setup();

    // When the user opens Past goals
    await user.press(await screen.findByRole('button', { name: 'Past goals (2)' }));

    // Then each ended Goal's start date, the newer first, with its start and target weights on its
    // line and its rate under
    const started = screen.getAllByText(/^1 (Nov|Oct) 2026$/).map((d) => d.children.join(''));
    expect(started).toEqual(['1 Nov 2026', '1 Oct 2026']);
    const nbsp = String.fromCharCode(0xa0);
    for (const figure of [
      `90.0 → 86.0${nbsp}kg`,
      `0.75${nbsp}kg a week`,
      `85.5 → 83.0${nbsp}kg`,
      `0.5${nbsp}kg a week`,
    ]) {
      expect(screen.getByText(figure)).toBeOnTheScreen();
    }
  });

  it('holds back past Goals beyond the fifth until the user asks for all of them', async () => {
    // Given six ended Goals, set on the 1st of June to November, and one running
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const goals = new InMemoryGoalStore();
    for (const month of ['06', '07', '08', '09', '10', '11']) {
      await goals.save({
        setOn: `2026-${month}-01`,
        startKg: 90,
        targetKg: 86,
        rateKgPerWeek: 0.5,
      });
    }
    await goals.save({ setOn: '2026-11-28', startKg: 82, targetKg: 78, rateKgPerWeek: 0.5 });
    await openProfile(profile, weighIns, reviews, goals);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Past goals (6)' }));
    const before = screen.queryByText('1 Jun 2026');
    const fifth = screen.queryByText('1 Jul 2026');

    // When the user asks for all of them
    await user.press(screen.getByRole('button', { name: 'Show all 6' }));

    // Then the oldest, held back until then, is listed, the fifth having been shown already, and
    // the card offers less
    expect(before).not.toBeOnTheScreen();
    expect(fifth).toBeOnTheScreen();
    expect(screen.getByText('1 Jun 2026')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Show less' })).toBeOnTheScreen();
  });

  it('keeps the past Goals out of the row’s name once it is open, heard as open', async () => {
    // Given two ended Goals and one running
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const goals = new InMemoryGoalStore();
    await goals.save({ setOn: '2026-10-01', startKg: 90, targetKg: 86, rateKgPerWeek: 0.75 });
    await goals.save({ setOn: '2026-11-01', startKg: 85.5, targetKg: 83, rateKgPerWeek: 0.5 });
    await goals.save({ setOn: '2026-11-28', startKg: 82, targetKg: 78, rateKgPerWeek: 0.5 });
    await openProfile(profile, weighIns, reviews, goals);

    // When the user opens Past goals
    await userEvent.press(await screen.findByRole('button', { name: 'Past goals (2)' }));

    // Then the row is still named Past goals (2) alone, and heard as open
    expect(screen.getByRole('button', { name: 'Past goals (2)' })).toBeExpanded();
  });

  it('reads each past Goal to a screen reader as one line, in words', async () => {
    // Given a Goal of 1 October, 90 → 86 kg at 0.75 kg a week, ended, and one running
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const goals = new InMemoryGoalStore();
    await goals.save({ setOn: '2026-10-01', startKg: 90, targetKg: 86, rateKgPerWeek: 0.75 });
    await goals.save({ setOn: '2026-11-28', startKg: 82, targetKg: 78, rateKgPerWeek: 0.5 });
    await openProfile(profile, weighIns, reviews, goals);

    // When the user opens Past goals
    await userEvent.press(await screen.findByRole('button', { name: 'Past goals (1)' }));

    // Then the goal is heard as one line: its start, its weights and its rate, in words
    expect(
      screen.getByLabelText('Set 1 Oct 2026, 90.0 to 86.0 kilograms, 0.75 kilograms a week'),
    ).toBeOnTheScreen();
  });

  it('lists five past Goals whole, with no Show all', async () => {
    // Given five ended Goals, set on the 1st of July to November, and one running
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const goals = new InMemoryGoalStore();
    for (const month of ['07', '08', '09', '10', '11']) {
      await goals.save({
        setOn: `2026-${month}-01`,
        startKg: 90,
        targetKg: 86,
        rateKgPerWeek: 0.5,
      });
    }
    await goals.save({ setOn: '2026-11-28', startKg: 82, targetKg: 78, rateKgPerWeek: 0.5 });
    await openProfile(profile, weighIns, reviews, goals);

    // When the user opens Past goals
    await userEvent.press(await screen.findByRole('button', { name: 'Past goals (5)' }));

    // Then all five are listed, the oldest too, and nothing offers more
    expect(screen.getByText('1 Jul 2026')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Show all/ })).not.toBeOnTheScreen();
  });

  it('lists no past Goals while the first Goal runs', async () => {
    // Given details, today's weight and review, and the one Goal ever set, running
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const goals = new InMemoryGoalStore();
    await goals.save({ setOn: '2026-11-28', startKg: 82, targetKg: 78, rateKgPerWeek: 0.5 });

    // When the user opens Profile
    await openProfile(profile, weighIns, reviews, goals);

    // Then the card shows the Goal, and no Past goals
    expect(await screen.findByRole('button', { name: 'Change goal' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Past goals/ })).not.toBeOnTheScreen();
  });

  it('says the budget is maintenance with no goal, and offers to set one', async () => {
    // Given details, today's weight and today's review of 2529 kcal, and no Goal
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);

    // When the user opens Profile
    await openProfile(profile, weighIns, reviews);

    // Then the card says the budget is maintenance, and offers a goal
    await screen.findByLabelText('Sex, Male');
    expect(
      screen.queryByText(
        /^You’re maintaining: your budget is your maintenance, 2529\skcal a day\.$/,
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Set a goal' })).toBeOnTheScreen();
  });

  it('shows the goal set: start to target, and its rate and deficit', async () => {
    // Given Setup complete, and a goal of 75 kg at 0.5 kg a week set from 82 kg
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const goals = new InMemoryGoalStore();
    await goals.save({ setOn: '2026-11-28', startKg: 82, targetKg: 75, rateKgPerWeek: 0.5 });

    // When the user opens Profile
    await openProfile(profile, weighIns, reviews, goals);

    // Then the card shows it, with a way to change it
    expect(await screen.findByText(/^82\.0 → 75\.0\skg$/)).toBeOnTheScreen();
    expect(
      screen.getByText(/^0\.5\skg a week, 550\skcal a day under maintenance$/),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Change goal' })).toBeOnTheScreen();
  });

  it('shows a rate typed with many decimals to two places, as the reference app does', async () => {
    // Given Setup complete, and a goal at 0.123456789 kg a week (136 kcal a day)
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const goals = new InMemoryGoalStore();
    await goals.save({
      setOn: '2026-11-28',
      startKg: 82,
      targetKg: 75,
      rateKgPerWeek: 0.123456789,
    });

    // When the user opens Profile
    await openProfile(profile, weighIns, reviews, goals);

    // Then the rate reads 0.12 kg a week
    expect(
      await screen.findByText(/^0\.12\skg a week, 136\skcal a day under maintenance$/),
    ).toBeOnTheScreen();
  });

  it('says nothing of a reduced deficit: the goal’s rate and deficit as ever', async () => {
    // Given today's review of a maintenance of 1535 kcal, and a goal of 1.4 kg a week (1540 a day)
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'female', born: '1996-11-28', heightCm: 150 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 47 });
    const reviews = new InMemoryReviewStore();
    await reviews.save({ ...REVIEW, trendKg: 47, maintenanceKcal: 1535, budgetKcal: 1000 });
    const goals = new InMemoryGoalStore();
    await goals.save({ setOn: '2026-11-20', startKg: 50, targetKg: 45, rateKgPerWeek: 1.4 });

    // When the user opens Profile
    await openProfile(profile, weighIns, reviews, goals);

    // Then the card says the goal's rate and deficit, as for any goal
    expect(
      await screen.findByText(/^1\.4\skg a week, 1540\skcal a day under maintenance$/),
    ).toBeOnTheScreen();
  });

  it('says there is no room for a goal where today’s maintenance leaves none above the floor', async () => {
    // Given a woman of 80 at 150 cm weighed at 36 kg, whose maintenance today is 1031.1 kcal, a
    // review held from before at 1120, and no goal
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'female', born: '1946-11-28', heightCm: 150 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 36 });
    const reviews = new InMemoryReviewStore();
    await reviews.save({ ...REVIEW, trendKg: 38, maintenanceKcal: 1120, budgetKcal: 1120 });

    // When the user opens Profile
    await openProfile(profile, weighIns, reviews, new InMemoryGoalStore());

    // Then the card says why no goal can be set, on today's maintenance, as the form judges it
    expect(
      await screen.findByText(
        /^At your maintenance of 1031\skcal a day there’s no room for a deficit above the 1000\skcal floor\.$/,
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Set a goal' })).not.toBeOnTheScreen();
  });

  it('judges the room for a goal on the maintenance the review would hold, not the seed', async () => {
    // Given a review of the 21st at 1040 kcal, held from it today with no weigh-in a fortnight back:
    // under the 1055 kcal the slowest rate, 0.05 kg a week, needs above the floor
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save({ ...REVIEW, day: '2026-11-21', maintenanceKcal: 1040, budgetKcal: 1040 });

    // When the user opens Profile
    await openProfile(profile, weighIns, reviews, new InMemoryGoalStore());

    // Then there is no room at the held 1040 kcal, where the seed's 2445 would leave some
    expect(
      await screen.findByText(/^At your maintenance of 1040\skcal a day there’s no room/),
    ).toBeOnTheScreen();
  });

  it('says the details give no budget where today’s maintenance is not above 0, stating no figure', async () => {
    // Given a review held from before, details changed since to 1 cm and a weigh-in of 20 kg, and no
    // goal: a maintenance today not above 0
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'female', born: '1996-11-28', heightCm: 1 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 20 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);

    // When the user opens Profile
    await openProfile(profile, weighIns, reviews, new InMemoryGoalStore());

    // Then the card says so, as Today would, and offers no goal
    expect(
      await screen.findByText(
        'Your details don’t give a calorie budget. Check your height and weight.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/^At your maintenance of/)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Set a goal' })).not.toBeOnTheScreen();
  });

  it('shows the goal card once the reviews are read, the goal read before them', async () => {
    // Given Setup complete and a goal, and reviews slow to be read
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const release = reviews.holdReads();
    const goals = new InMemoryGoalStore();
    await goals.save({ setOn: '2026-11-28', startKg: 82, targetKg: 75, rateKgPerWeek: 0.5 });

    // When the user opens Profile, and then the reviews come in
    await openProfile(profile, weighIns, reviews, goals);
    await screen.findByLabelText('Sex, Male');
    await act(async () => release());

    // Then the card shows the goal, nothing having broken before it
    expect(await screen.findByText(/^82\.0 → 75\.0\skg$/)).toBeOnTheScreen();
  });

  it('offers no goal before the weigh-ins are read, where they leave no room for one', async () => {
    // Given a woman whose maintenance today leaves no room, and weigh-ins slow to be read
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'female', born: '1946-11-28', heightCm: 150 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 36 });
    const release = weighIns.holdReads();
    const reviews = new InMemoryReviewStore();
    await reviews.save({ ...REVIEW, trendKg: 38, maintenanceKcal: 1120, budgetKcal: 1120 });

    // When the user opens Profile, the weigh-ins not yet read
    await openProfile(profile, weighIns, reviews, new InMemoryGoalStore());
    await screen.findByLabelText('Sex, Female');

    // Then no goal is offered on the way to the card saying there is no room
    expect(screen.queryByRole('button', { name: 'Set a goal' })).not.toBeOnTheScreen();
    await act(async () => release());
    expect(await screen.findByText(/there’s no room for a deficit/)).toBeOnTheScreen();
  });

  it('still offers a goal when the weigh-ins cannot be read, today’s maintenance unknown', async () => {
    // Given details, today's review of 2529 kcal, no Goal, and weigh-ins that cannot be read
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    weighIns.unreadable = true;
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);

    // When the user opens Profile
    await openProfile(profile, weighIns, reviews);

    // Then the card says the budget is maintenance, and offers a goal, whose form judges the rate
    expect(await screen.findByRole('button', { name: 'Set a goal' })).toBeOnTheScreen();
    expect(
      screen.getByText(/^You’re maintaining: your budget is your maintenance, 2529\skcal a day\.$/),
    ).toBeOnTheScreen();
  });

  it('reads the goal again on Retry, and shows the card once it can be read', async () => {
    // Given Profile opened over a goal store that could not be read, and since can be
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const goals = new InMemoryGoalStore();
    goals.unreadable = true;
    await openProfile(profile, weighIns, reviews, goals);
    const user = userEvent.setup();
    const retry = await screen.findByRole('button', { name: 'Retry' });
    goals.unreadable = false;

    // When the user retries
    await user.press(retry);

    // Then the card offers to set a goal
    expect(await screen.findByRole('button', { name: 'Set a goal' })).toBeOnTheScreen();
  });

  it('says the goal could not be read, with a way to try again, and still shows the details', async () => {
    // Given Setup complete over a goal store that cannot be read
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1996-11-28', heightCm: 181 });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-28', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save(REVIEW);
    const goals = new InMemoryGoalStore();
    goals.unreadable = true;

    // When the user opens Profile
    await openProfile(profile, weighIns, reviews, goals);

    // Then the goal card says so and offers to retry, above the details
    await screen.findByLabelText('Sex, Male');
    expect(screen.queryByText('Couldn’t load your goal')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen();
  });
});

describe('Profile', () => {
  it('says what to add before there are any details, and never shows an empty form', async () => {
    // Given no profile saved
    const profile = new InMemoryProfileStore();

    // When the user opens Profile
    await openProfile(profile);

    // Then it says what the details are for, and the way to add them
    expect(await screen.findByText('No details yet')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Your sex, birth date and height set your first calorie budget and protein floor.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add your details' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Height (cm)')).not.toBeOnTheScreen();
  });

  it('says nothing before the profile is read, not even that there is none', async () => {
    // Given a profile saved, whose read has not come back
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181 });
    const release = profile.holdNextRead();

    // When the user opens Profile
    await openProfile(profile);

    // Then it says nothing until the read comes back with the details
    expect(await screen.findByRole('header', { name: 'Profile' })).toBeOnTheScreen();
    expect(screen.queryByText('No details yet')).not.toBeOnTheScreen();
    expect(screen.queryByText('Where the food figures come from')).not.toBeOnTheScreen();
    await act(async () => release());
    expect(await screen.findByLabelText('Sex, Male')).toBeOnTheScreen();
  });

  it('says a profile that cannot be read could not be, and reads it again when asked', async () => {
    // Given a profile saved in a store that cannot be read, and Profile open on it
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181 });
    profile.unreadable = true;
    await openProfile(profile);
    expect(await screen.findByText('Couldn’t load your profile')).toBeOnTheScreen();
    expect(screen.queryByText('No details yet')).not.toBeOnTheScreen();
    profile.unreadable = false;

    // When the user asks to try again
    await userEvent.press(screen.getByRole('button', { name: 'Retry' }));

    // Then the details are shown
    expect(await screen.findByLabelText('Sex, Male')).toBeOnTheScreen();
  });

  it('writes the birth date with its month short, as dates are written across the app', async () => {
    // Given a profile born in September
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1990-09-03', heightCm: 181 });

    // When the user opens Profile
    await openProfile(profile);

    // Then the date reads 3 Sept 1990
    expect(await screen.findByText('3 Sept 1990')).toBeOnTheScreen();
  });

  it('shows a saved profile as its three rows under its heading, each read out as one', async () => {
    // Given a profile saved
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181 });

    // When the user opens Profile
    await openProfile(profile);

    // Then sex, birth date and height are rows, with no Calorie tracking row, since every user
    // counts calories (CONTEXT.md, *Profile*), and the way to change them is under them
    expect(await screen.findByRole('header', { name: 'Your details' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Sex, Male')).toBeOnTheScreen();
    expect(screen.getByLabelText('Birth date, 14 Mar 1984')).toBeOnTheScreen();
    expect(screen.getByLabelText('Height, 181 centimetres')).toBeOnTheScreen();
    expect(screen.queryByText('Calorie tracking')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Change details' })).toBeOnTheScreen();
    expect(screen.queryByText('No details yet')).not.toBeOnTheScreen();
  });
});

describe('Profile’s About row', () => {
  it('shows a row saying where the food figures come from', async () => {
    // Given a profile saved
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181 });

    // When the user opens Profile
    await openProfile(profile);

    // Then a row says About, over where the food figures come from
    expect(await screen.findByText('Where the food figures come from')).toBeOnTheScreen();
  });

  it('opens the About page when its row is pressed', async () => {
    // Given Profile open
    const profile = new InMemoryProfileStore();
    await openProfile(profile);

    // When the user presses the About row
    await userEvent.press(
      await screen.findByRole('button', { name: 'About, Where the food figures come from' }),
    );

    // Then the About page opens
    expect(screen).toHavePathname('/about');
  });

  it('shows the About row before any details are saved', async () => {
    // Given no profile saved
    const profile = new InMemoryProfileStore();

    // When the user opens Profile
    await openProfile(profile);

    // Then the way to add details stands, and the About row under it
    expect(await screen.findByText('No details yet')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'About, Where the food figures come from' }),
    ).toBeOnTheScreen();
  });

  it('shows the About row when the profile cannot be read', async () => {
    // Given a profile in a store that cannot be read
    const profile = new InMemoryProfileStore();
    profile.unreadable = true;

    // When the user opens Profile
    await openProfile(profile);

    // Then the failure stands, and the About row under it, since the credits rest on no read
    expect(await screen.findByText('Couldn’t load your profile')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'About, Where the food figures come from' }),
    ).toBeOnTheScreen();
  });
});
