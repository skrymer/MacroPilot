import { render, screen, userEvent } from '@testing-library/react-native';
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

describe('useTrimForm', () => {
  it('judges a form by its schema', async () => {
    // Given a form of two fields left blank
    await render(<TwoFields />);

    // When it is submitted
    await userEvent.press(screen.getByText('Save'));

    // Then the schema's words for the first are shown
    expect(await screen.findByText('Enter a label')).toBeOnTheScreen();
  });

  it('judges a field once it is left, before anything is saved', async () => {
    // Given a form of two fields
    await render(<TwoFields />);

    // When the first is gone into and left blank
    await userEvent.clear(screen.getByLabelText('Label'));

    // Then its fault is shown beside it, though nothing was saved
    expect(await screen.findByText('Enter a label')).toBeOnTheScreen();
  });

  it('says by its button that a field above needs changing, once a save of several fields is refused', async () => {
    // Given a form of two fields left blank
    await render(<TwoFields />);

    // When it is submitted
    await userEvent.press(screen.getByText('Save'));

    // Then it says so, since the field at fault can be out of view (DESIGN.md, *Forms*)
    expect(await screen.findByText('Not saved. A field above needs changing.')).toBeOnTheScreen();
  });
});
