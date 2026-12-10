import { lint } from './lint';

const SCREEN = 'app/add-food.tsx';

describe('forms/no-watch', () => {
  it.each([
    ['a form’s watch called', `const form = useForm(); const name = form.watch('name');`],
    ['watch taken from a form', `const { control, watch } = useForm();`],
    ['watch taken from a form made above', `const form = useForm(); const { watch } = form;`],
    ['watch renamed as it is taken', `const { watch: live } = useForm();`],
    ['watch taken from the context’s form', `const { watch } = useFormContext();`],
  ])('reports %s', (_, code) => {
    // Given a screen reading a live value the React Compiler would keep from before
    const source = code;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the rule reports it
    expect(reported).toContain('forms/no-watch');
  });

  it.each([
    ['useWatch', `const name = useWatch({ control, name: 'name' });`],
    ['the rest of a form', `const { control, handleSubmit } = useForm();`],
    ['a key of that name in something else', `const { watch } = settings;`],
  ])('accepts %s', (_, code) => {
    // Given a screen that reads no value through watch
    const source = code;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the rule is silent
    expect(reported).not.toContain('forms/no-watch');
  });
});

describe('forms/keyed-by-route', () => {
  it('reports a form for a record read from the route, drawn with no key (#389)', () => {
    // Given a page that reads its record's id from the route and draws its form unkeyed, as Rename tag did
    const source = `const { id } = useLocalSearchParams();\nconst tag = tags.find((t) => String(t.id) === id);\nconst page = <RenameForm tag={tag} tags={tags} />;`;

    // When it is linted
    const reported = lint(source, 'app/rename-tag.tsx');

    // Then the rule reports it: a link putting another record on the page would keep what was typed
    expect(reported).toContain('forms/keyed-by-route');
  });

  it.each([
    [
      'a form keyed by its record',
      `const { id } = useLocalSearchParams();\nconst page = <EditForm key={food.id} food={food} />;`,
    ],
    ['a form on a page that reads no route', `const page = <RenameForm tag={tag} tags={tags} />;`],
  ])('accepts %s', (_, source) => {
    // Given a page whose form cannot keep another record's typing

    // When it is linted
    const reported = lint(source, 'app/x.tsx');

    // Then the rule is silent
    expect(reported).not.toContain('forms/keyed-by-route');
  });
});

describe('forms/no-coerced-number', () => {
  it.each([
    ['z.coerce.number()', `const s = z.coerce.number();`],
    ['it with limits on it', `const s = z.coerce.number().min(0).optional();`],
    ['coerce imported by name', `import { coerce } from 'zod'; const s = coerce.number();`],
    ['it by a computed name', `const s = z['coerce']['number']();`],
  ])('reports %s', (_, code) => {
    // Given a schema that runs a field's text through Number(), so that a blank is 0
    const source = code;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the rule reports it
    expect(reported).toContain('forms/no-coerced-number');
  });

  it.each([
    ['a plain number', `const s = z.number();`],
    ['another coercion', `const s = z.coerce.date();`],
  ])('accepts %s', (_, code) => {
    // Given a schema that makes no figure of a blank
    const source = code;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the rule is silent
    expect(reported).not.toContain('forms/no-coerced-number');
  });
});

describe('forms/form-page', () => {
  it('reports a form whose fields stand outside FormPage', () => {
    // Given a screen with a field and no FormPage, which keeps the keyboard off its button
    const source = `const c = <ScrollView><FormField name="grams" /></ScrollView>;`;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the rule reports it
    expect(reported).toContain('forms/form-page');
  });

  it('accepts a form whose fields stand in FormPage', () => {
    // Given a screen with its field in FormPage
    const source = `const c = <FormPage title="Log entry"><FormField name="grams" /></FormPage>;`;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the rule is silent
    expect(reported).not.toContain('forms/form-page');
  });

  it('reports a screen that keeps the keyboard off its own button, as FormPage does', () => {
    // Given a screen with its own keyboard avoidance, which misses where the page starts in its sheet
    const source = `const c = <KeyboardAvoidingView behavior="padding"><Text>Hi</Text></KeyboardAvoidingView>;`;

    // When it is linted
    const reported = lint(source, SCREEN);

    // Then the rule reports it
    expect(reported).toContain('forms/form-page');
  });

  it('accepts FormPage keeping the keyboard off its button', () => {
    // Given FormPage's own keyboard avoidance
    const source = `const c = <KeyboardAvoidingView behavior="padding"><Text>Hi</Text></KeyboardAvoidingView>;`;

    // When it is linted
    const reported = lint(source, 'src/components/FormPage.tsx');

    // Then the rule is silent
    expect(reported).not.toContain('forms/form-page');
  });

  it('accepts a test of the field itself, which is not a form', () => {
    // Given the field rendered alone in its own test
    const source = `const c = <FormField name="name" />;`;

    // When it is linted
    const reported = lint(source, 'src/components/FormField.test.tsx');

    // Then the rule is silent
    expect(reported).not.toContain('forms/form-page');
  });
});

describe('forms/useTrimForm only', () => {
  const IMPORT = `import { useForm } from 'react-hook-form';`;

  it.each([
    ['a screen', 'app/add-food.tsx'],
    ['a shared component', 'src/components/gramsForm.ts'],
    ['the domain', 'src/domain/goal.ts'],
  ])('reports useForm imported by %s', (_, filePath) => {
    // Given a form made by react-hook-form's useForm, not by useTrimForm
    const source = IMPORT;

    // When it is linted
    const reported = lint(source, filePath);

    // Then the import is refused
    expect(reported).toContain('no-restricted-imports');
  });

  it.each([
    ['the hook itself', IMPORT, 'src/components/useTrimForm.ts'],
    ['a field’s own test, which hosts it in a form', IMPORT, 'src/components/FormField.test.tsx'],
    [
      'the rest of react-hook-form',
      `import { useWatch } from 'react-hook-form';`,
      'app/add-food.tsx',
    ],
  ])('accepts %s', (_, source, filePath) => {
    // Given useForm where the forms are made, or another part of react-hook-form

    // When it is linted
    const reported = lint(source, filePath);

    // Then nothing is refused
    expect(reported).not.toContain('no-restricted-imports');
  });
});
