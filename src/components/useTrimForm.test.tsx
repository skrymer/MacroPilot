import { screen, userEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ComponentType } from 'react';
import { z } from 'zod';

import { FormField } from './FormField';
import { Text } from './Text';
import { useTrimForm } from './useTrimForm';

/** Two fields that each ask for something, and a Save that does nothing but submit. */
const twoFields = z.object({
  label: z.string().min(1, 'Enter a label'),
  brand: z.string().min(1, 'Enter a brand'),
});

/** A form of two fields made by the hook, as a screen makes one. */
function TwoFields() {
  const { control, handleSubmit, fault } = useTrimForm(twoFields, { label: '', brand: '' });
  return (
    <>
      <FormField control={control} name="label" label="Label" />
      <FormField control={control} name="brand" label="Brand" />
      {fault ? <Text>{fault}</Text> : null}
      <Text onPress={() => void handleSubmit(() => {})()}>Save</Text>
    </>
  );
}

/** A form of one field made by the hook, as Log weight is, whose save always fails. */
function OneField() {
  const { control, handleSubmit, setError, fault } = useTrimForm(twoFields.pick({ label: true }), {
    label: '',
  });
  const failToSave = () => setError('root', { message: 'Could not save label.' });
  return (
    <>
      <FormField control={control} name="label" label="Label" />
      {fault ? <Text>{fault}</Text> : null}
      <Text onPress={() => void handleSubmit(failToSave)()}>Save</Text>
    </>
  );
}

/** Opens a form as a screen under the system's header, as every form stands. */
const open = (Form: ComponentType) =>
  renderRouter({ _layout: () => <Stack />, index: () => <Form /> }, { initialUrl: '/' });

describe('useTrimForm', () => {
  it('judges a form by its schema', async () => {
    // Given a form of two fields left blank
    await open(TwoFields);

    // When it is submitted
    await userEvent.press(screen.getByText('Save'));

    // Then the schema's words for the first are shown
    expect(await screen.findByText('Enter a label')).toBeOnTheScreen();
  });

  it('judges a field once it is left, before anything is saved', async () => {
    // Given a form of two fields
    await open(TwoFields);

    // When the first is gone into and left blank
    await userEvent.clear(screen.getByLabelText('Label'));

    // Then its fault is shown beside it, though nothing was saved
    expect(await screen.findByText('Enter a label')).toBeOnTheScreen();
  });

  it('says by its button that a field above needs changing, once a save of several fields is refused', async () => {
    // Given a form of two fields left blank
    await open(TwoFields);

    // When it is submitted
    await userEvent.press(screen.getByText('Save'));

    // Then it says so, since the field at fault can be out of view (DESIGN.md, *Forms*)
    expect(await screen.findByText('Not saved. A field above needs changing.')).toBeOnTheScreen();
  });

  it('says nothing by its button when a form of one field is refused, its fault beside the field', async () => {
    // Given a form of one field left blank
    await open(OneField);

    // When it is submitted
    await userEvent.press(screen.getByText('Save'));

    // Then the fault is said beside the field, and not again by the button
    expect(await screen.findByText('Enter a label')).toBeOnTheScreen();
    expect(screen.queryByText('Not saved. A field above needs changing.')).not.toBeOnTheScreen();
  });

  it('says by the button of a form of one field why its save failed', async () => {
    // Given a form of one field filled in, whose save fails
    await open(OneField);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Label'), 'Oats');

    // When it is submitted
    await user.press(screen.getByText('Save'));

    // Then why is said by the button
    expect(await screen.findByText('Could not save label.')).toBeOnTheScreen();
  });
});
