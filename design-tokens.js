/**
 * Every colour in the app, once per appearance. `tailwind.config.js` turns each token into a CSS
 * variable that the system's appearance switches, so a class such as `bg-ground` is right in both
 * and no component writes `dark:`. `tests/tokenContrast.test.ts` holds both appearances to WCAG.
 *
 * Trim (DESIGN.md): the pine-tinted neutrals carry everything, food included. `within`,
 * `slightly-over` and `over` say only where a day stands against its targets: `within` is what is
 * drawn (the rings' arcs) and `within-words` what is said. `valid` and `fault` say only how a field
 * or an action fared, and share their values with the standing for now, kept apart so that a field
 * and a day can part later. `accent`, `on-accent` and `accent-edge` are the app's own colour, on a
 * button and a heading's icon: another accent is these three changed, and nothing else.
 */
module.exports = {
  light: {
    ground: '#F8FAF9',
    surface: '#FFFFFF',
    'surface-lift': '#F1F5F3',
    line: '#E2E8E5',
    edge: '#7E8F88',
    'ink-dim': '#5F6E68',
    'ink-mid': '#48564F',
    ink: '#16211D',
    within: '#00C16A',
    'within-words': '#2E7D5B',
    'slightly-over': '#8F5400',
    over: '#B3261E',
    valid: '#2E7D5B',
    fault: '#B3261E',
    accent: '#C5E063',
    'on-accent': '#1A2405',
    'accent-edge': '#5A7300',
    // THROWAWAY: the button colour prototype's candidates (app/prototype/NOTES.md).
    'try-green': '#00C16A',
    'on-try-green': '#0B1F16',
    'try-orange': '#F7931E',
    'on-try-orange': '#1F1405',
    'try-navy': '#0B3150',
    'on-try-navy': '#FFFFFF',
    'try-green-edge': '#007A45',
    'try-orange-edge': '#A85600',
    'try-navy-edge': '#0B3150',
    'try-within-bright': '#00A862',
    'try-indigo': '#4F46E5',
    'on-try-indigo': '#FFFFFF',
    'try-indigo-edge': '#4F46E5',
    'try-lime': '#C5E063',
    'on-try-lime': '#1A2405',
    'try-lime-edge': '#5A7300',
    'try-within-icon': '#00C16A',
  },
  dark: {
    ground: '#111614',
    surface: '#1A221F',
    'surface-lift': '#222C28',
    line: '#28342F',
    edge: '#647770',
    'ink-dim': '#8D9E97',
    'ink-mid': '#AEBDB6',
    ink: '#F0F5F2',
    within: '#4ADE99',
    'within-words': '#4ADE99',
    'slightly-over': '#E5A84B',
    over: '#FF5A4F',
    valid: '#4ADE99',
    fault: '#FF5A4F',
    accent: '#C5E063',
    'on-accent': '#1A2405',
    'accent-edge': '#C5E063',
    // THROWAWAY: the button colour prototype's candidates (app/prototype/NOTES.md).
    'try-green': '#00C16A',
    'on-try-green': '#0B1F16',
    'try-orange': '#F7931E',
    'on-try-orange': '#1F1405',
    'try-navy': '#8DB8E8',
    'on-try-navy': '#0B1F33',
    'try-green-edge': '#00C16A',
    'try-orange-edge': '#F7931E',
    'try-navy-edge': '#8DB8E8',
    'try-within-bright': '#4ADE99',
    'try-indigo': '#A5B4FC',
    'on-try-indigo': '#14183A',
    'try-indigo-edge': '#A5B4FC',
    'try-lime': '#C5E063',
    'on-try-lime': '#1A2405',
    'try-lime-edge': '#C5E063',
    'try-within-icon': '#4ADE99',
  },
};
