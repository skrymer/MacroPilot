import { act, fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { ScriptedAsk } from '@/components/ScriptedAsk';
import { TestProviders } from '@/components/TestProviders';
import { ScriptedClock } from '@/lifecycle/ScriptedClock';
import { InMemoryProfileStore } from '@/storage/InMemoryProfileStore';
import { InMemoryReviewStore } from '@/storage/InMemoryReviewStore';
import { InMemoryWeighInStore } from '@/storage/InMemoryWeighInStore';

import Profile from './(tabs)/(profile)/profile';
import Details from './details';

/** A clock on 27 November 2026, at noon in UTC. */
const onTheDay = () => {
  const clock = new ScriptedClock();
  clock.advance(Date.UTC(2026, 10, 27, 12));
  return clock;
};

/** Opens the app at `initialUrl`, over `profile`. */
const openApp = (
  initialUrl: string,
  profile: InMemoryProfileStore,
  ask?: ScriptedAsk,
  weighIns?: InMemoryWeighInStore,
  reviews?: InMemoryReviewStore,
) =>
  renderRouter(
    { _layout: () => <Stack />, '(tabs)/(profile)/profile': Profile, details: Details },
    {
      initialUrl,
      wrapper: ({ children }: { children: ReactNode }) => (
        <TestProviders
          profile={profile}
          clock={onTheDay()}
          ask={ask}
          weighIns={weighIns}
          reviews={reviews}
        >
          {children}
        </TestProviders>
      ),
    },
  );

/**
 * Turns the system's date picker to `date`, as the user's finger would: it is drawn by the system, and
 * says what was chosen through its change event.
 */
const pickDate = async (user: ReturnType<typeof userEvent.setup>, date: string) => {
  await user.press(screen.getByRole('button', { name: /^Birth date, / }));
  fireEvent(screen.getByLabelText('Birth date'), 'change', {
    nativeEvent: { timestamp: Date.parse(`${date}T00:00:00Z`) },
  });
};

describe('Your details', () => {
  it('saves a profile from the way in an empty Profile offers, and shows it there', async () => {
    // Given Profile open with no details, and the form filled from there
    const profile = new InMemoryProfileStore();
    await openApp('/profile', profile);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your details' }));
    await user.press(screen.getByRole('radio', { name: 'Female' }));
    await pickDate(user, '1984-03-14');
    await user.type(screen.getByLabelText('Height (cm)'), '168,5');

    // When the user saves it
    await user.press(screen.getByRole('button', { name: 'Save profile' }));

    // Then Profile shows it, calorie tracking on, and the form is gone
    expect(await screen.findByLabelText('Sex, Female')).toBeOnTheScreen();
    expect(screen.getByLabelText('Birth date, 14 Mar 1984')).toBeOnTheScreen();
    expect(screen.getByLabelText('Height, 168.5 centimetres')).toBeOnTheScreen();
    // Its figure joined to its unit by a no-break space, which `\s` matches.
    expect(screen.getByText(/^168\.5\scm$/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Calorie tracking, Calories and weight')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save profile' })).not.toBeOnTheScreen();
  });

  it('opens filled with the saved details when they are to be changed', async () => {
    // Given a profile saved, and Profile open on it
    const profile = new InMemoryProfileStore();
    await profile.save({
      sex: 'female',
      born: '1984-03-14',
      heightCm: 168.5,
      countsCalories: false,
    });
    await openApp('/profile', profile);
    const user = userEvent.setup();

    // When the user asks to change them
    await user.press(await screen.findByRole('button', { name: 'Change details' }));

    // Then the form says so, and holds each detail as it was saved
    expect(await screen.findByRole('header', { name: 'Change details' })).toBeOnTheScreen();
    expect(await screen.findByDisplayValue('168.5')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Female' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Weight only' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Birth date, 14 Mar 1984' })).toBeOnTheScreen();
  });

  it('asks before changed details are left, and leaves them as they were once told to', async () => {
    // Given the saved details opened to be changed, a height changed, and the form left
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181, countsCalories: true });
    const ask = new ScriptedAsk();
    await openApp('/profile', profile, ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Change details' }));
    await user.clear(await screen.findByLabelText('Height (cm)'));
    await user.type(screen.getByLabelText('Height (cm)'), '182');
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(ask.question).toEqual({ title: 'Discard these changes?', loses: 'Discard' });

    // When the user says to discard them
    await act(async () => ask.answer(true));

    // Then Profile shows the details as they were
    expect(await screen.findByLabelText('Height, 181 centimetres')).toBeOnTheScreen();
    expect((await profile.read())?.heightCm).toBe(181);
  });

  it('keeps what was given when the save fails, and says so above the button', async () => {
    // Given the form filled over a store that cannot be written
    const profile = new InMemoryProfileStore();
    profile.unwritable = true;
    await openApp('/details', profile);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('radio', { name: 'Male' }));
    await pickDate(user, '1990-01-02');
    await user.type(screen.getByLabelText('Height (cm)'), '181');

    // When the user saves it
    await user.press(screen.getByRole('button', { name: 'Save profile' }));

    // Then the form stays, filled, and says it was not saved
    expect(
      await screen.findByText('Could not save profile. What you gave is still here.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Height (cm)')).toHaveDisplayValue('181');
    expect(screen.getByRole('radio', { name: 'Male' })).toBeChecked();
  });

  it('shows the details on Profile though the user left before they landed', async () => {
    // Given the form over Profile, filled, over a profile store slow to write
    const profile = new InMemoryProfileStore();
    const release = profile.holdWrites();
    await openApp('/profile', profile);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Add your details' }));
    await user.press(await screen.findByRole('radio', { name: 'Male' }));
    await pickDate(user, '1990-01-02');
    await user.type(screen.getByLabelText('Height (cm)'), '181');
    await user.press(screen.getByRole('button', { name: 'Save profile' }));

    // When the user goes back to Profile at once, and then the details land
    await act(() => router.back());
    await screen.findByText('No details yet');
    await act(async () => release());

    // Then Profile shows them
    expect(await screen.findByLabelText('Sex, Male')).toBeOnTheScreen();
  });

  it('keeps no details when the first review they complete cannot be written', async () => {
    // Given a weigh-in and no details, and a reviews store that cannot be written
    const profile = new InMemoryProfileStore();
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 82 });
    const reviews = new InMemoryReviewStore();
    reviews.unwritable = true;
    await openApp('/details', profile, undefined, weighIns, reviews);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('radio', { name: 'Male' }));
    await pickDate(user, '1990-01-02');
    await user.type(screen.getByLabelText('Height (cm)'), '181');

    // When the user saves them, which would complete Setup
    await user.press(screen.getByRole('button', { name: 'Save profile' }));

    // Then the form says they were not saved, and indeed none are kept
    expect(
      await screen.findByText('Could not save profile. What you gave is still here.'),
    ).toBeOnTheScreen();
    expect(await profile.read()).toBeUndefined();
  });

  it.each([
    ['300', 'Height must be less than 300'],
    ['0', 'Height must be greater than 0'],
    ['1.5.0', 'Enter a number'],
  ])('refuses a height of %s beside its field', async (typed, why) => {
    // Given the form open
    const profile = new InMemoryProfileStore();
    await openApp('/details', profile);
    const user = userEvent.setup();

    // When the height is typed and left
    await user.type(await screen.findByLabelText('Height (cm)'), typed);
    await user.press(screen.getByRole('radio', { name: 'Male' }));

    // Then the field says why
    expect(await screen.findByText(why)).toBeOnTheScreen();
  });

  it('refuses a birth date from today, should the picker give one', async () => {
    // Given the form open
    const profile = new InMemoryProfileStore();
    await openApp('/details', profile);
    const user = userEvent.setup();
    await screen.findByRole('button', { name: 'Save profile' });

    // When today is chosen and the form saved
    await pickDate(user, '2026-11-27');
    await user.press(screen.getByRole('button', { name: 'Save profile' }));

    // Then the field says why
    expect(await screen.findByText('Birth date must be in the past')).toBeOnTheScreen();
  });

  it('runs the first review when the details complete Setup', async () => {
    // Given a weigh-in, and the form filled
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-27', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await openApp('/details', new InMemoryProfileStore(), undefined, weighIns, reviews);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('radio', { name: 'Male' }));
    await pickDate(user, '1984-03-14');
    await user.type(screen.getByLabelText('Height (cm)'), '181');

    // When the user saves it
    await user.press(screen.getByRole('button', { name: 'Save profile' }));

    // Then today's first review is set
    await waitFor(async () =>
      expect((await reviews.list()).map(({ day }) => day)).toEqual(['2026-11-27']),
    );
  });

  it('runs no review when a height is changed, the week’s review still standing', async () => {
    // Given details, yesterday's weigh-in and its review, and the details opened to be changed
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181, countsCalories: true });
    const weighIns = new InMemoryWeighInStore();
    await weighIns.save({ day: '2026-11-26', kg: 82 });
    const reviews = new InMemoryReviewStore();
    await reviews.save({
      day: '2026-11-26',
      basis: 'seed',
      trendKg: 82,
      maintenanceKcal: 2500,
      budgetKcal: 2500,
      proteinFloorG: 164,
    });
    await openApp('/profile', profile, undefined, weighIns, reviews);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Change details' }));
    await user.clear(await screen.findByDisplayValue('181'));
    await user.type(screen.getByLabelText('Height (cm)'), '190');

    // When the user saves it and the form has gone
    await user.press(screen.getByRole('button', { name: 'Save profile' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Save profile' })).not.toBeOnTheScreen(),
    );

    // Then yesterday's review is the only one
    expect((await reviews.list()).map(({ day }) => day)).toEqual(['2026-11-26']);
  });

  it('keeps calorie tracking off when the user chooses weight only', async () => {
    // Given the form filled, and weight only chosen
    const profile = new InMemoryProfileStore();
    await openApp('/details', profile);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('radio', { name: 'Male' }));
    await pickDate(user, '1990-01-02');
    await user.type(screen.getByLabelText('Height (cm)'), '181');
    await user.press(screen.getByRole('radio', { name: 'Weight only' }));

    // When the user saves it
    await user.press(screen.getByRole('button', { name: 'Save profile' }));

    // Then it is kept so
    expect(await screen.findByLabelText('Calorie tracking, Weight only')).toBeOnTheScreen();
    expect(await profile.read()).toEqual({
      sex: 'male',
      born: '1990-01-02',
      heightCm: 181,
      countsCalories: false,
    });
  });

  it('opens with nothing chosen, the wheels shut, and says it adds the details', async () => {
    // Given no profile saved
    const profile = new InMemoryProfileStore();

    // When the form opens
    await openApp('/details', profile);

    // Then it says what it does, and that no birth date is chosen, without the picker open
    expect(await screen.findByRole('header', { name: 'Add your details' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Birth date, Choose a date' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Birth date')).not.toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Male' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Female' })).not.toBeChecked();
  });

  it('opens the wheels on the saved birth date, and leaves a form untouched without asking', async () => {
    // Given the saved details opened to be changed, and the birth date's wheels opened and shut
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181, countsCalories: true });
    const ask = new ScriptedAsk();
    await openApp('/profile', profile, ask);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Change details' }));
    const field = await screen.findByRole('button', { name: 'Birth date, 14 Mar 1984' });
    expect(screen.queryByLabelText('Birth date')).not.toBeOnTheScreen();
    await user.press(field);
    expect(screen.getByLabelText('Birth date')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Birth date, 14 Mar 1984' }));
    expect(screen.queryByLabelText('Birth date')).not.toBeOnTheScreen();

    // When the user leaves it
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then nothing is asked, and Profile shows the details as they were
    expect(await screen.findByLabelText('Birth date, 14 Mar 1984')).toBeOnTheScreen();
    expect(ask.question).toBeUndefined();
  });

  it('says the saved details could not be read, with the way out and a retry', async () => {
    // Given a profile saved in a store that cannot be read
    const profile = new InMemoryProfileStore();
    await profile.save({ sex: 'male', born: '1984-03-14', heightCm: 181, countsCalories: true });
    profile.unreadable = true;

    // When the form opens
    await openApp('/details', profile);

    // Then it says so, offers to leave, and to try again, which opens the form filled
    expect(await screen.findByText('Couldn’t load your profile')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
    profile.unreadable = false;
    await userEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('header', { name: 'Change details' })).toBeOnTheScreen();
  });

  it('leaves by its X when the saved details could not be read', async () => {
    // Given Profile, and over it the form, whose read of the details failed
    const profile = new InMemoryProfileStore();
    profile.unreadable = true;
    await openApp('/profile', profile);
    await act(() => router.navigate('/details'));
    await screen.findByRole('button', { name: 'Retry' });

    // When the user leaves by the X
    await userEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    // Then the form is gone, its X with it, and Profile says what it could not read
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeOnTheScreen(),
    );
    expect(screen.getByText('Couldn’t load your profile')).toBeOnTheScreen();
  });

  it('chooses no birth date when the wheels are only opened and shut', async () => {
    // Given the empty form, its birth date's wheels opened
    const profile = new InMemoryProfileStore();
    await openApp('/details', profile);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('button', { name: 'Birth date, Choose a date' }));

    // When they are shut without being turned
    await user.press(screen.getByRole('button', { name: /^Birth date, / }));

    // Then no date is chosen
    expect(screen.queryByRole('button', { name: 'Birth date, Choose a date' })).toBeOnTheScreen();
  });

  it('says what each way of tracking means, under the choice', async () => {
    // Given the empty form, which says what counting calories means
    const profile = new InMemoryProfileStore();
    await openApp('/details', profile);
    const user = userEvent.setup();
    expect(
      await screen.findByText('Log what you eat against a calorie budget and a protein floor.'),
    ).toBeOnTheScreen();

    // When weight only is chosen
    await user.press(screen.getByRole('radio', { name: 'Weight only' }));

    // Then it says what that means instead
    expect(
      screen.queryByText('Weigh in and track your goal. MacroPilot never asks what you ate.'),
    ).toBeOnTheScreen();
    expect(
      screen.queryByText('Log what you eat against a calorie budget and a protein floor.'),
    ).not.toBeOnTheScreen();
  });

  it('asks for a date in the empty birth date field', async () => {
    // Given no profile saved
    const profile = new InMemoryProfileStore();

    // When the form opens
    await openApp('/details', profile);

    // Then the field says to choose one
    expect(await screen.findByText('Choose a date')).toBeOnTheScreen();
  });

  it('refuses a form with nothing given, and says what each field needs', async () => {
    // Given the form open with nothing in it
    const profile = new InMemoryProfileStore();
    await openApp('/details', profile);
    const user = userEvent.setup();

    // When the user saves it
    await user.press(await screen.findByRole('button', { name: 'Save profile' }));

    // Then nothing is kept, and each field and the button say why
    expect(await screen.findByText('Choose your sex')).toBeOnTheScreen();
    expect(screen.getByText('Enter your birth date')).toBeOnTheScreen();
    expect(screen.getByText('Enter your height in cm')).toBeOnTheScreen();
    expect(screen.getByText('Not saved. A field above needs changing.')).toBeOnTheScreen();
    expect(await profile.read()).toBeUndefined();
  });
});
