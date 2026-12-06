/**
 * A figure is rounded and formatted in one place, `src/components/figures.ts`, so that one figure has
 * one rounding wherever it is shown. On #374 a field rounded a product's carbohydrate with
 * `Math.round(x * 10) / 10` and the note beside it with `toFixed(1)`, and 1.45 read 1.5 in one and
 * 1.4 in the other.
 *
 * @type {import('eslint').Rule.RuleModule}
 */

/** What a call's callee names: `a.name` or `a['name']`. */
const nameOf = (callee) => (callee.computed ? callee.property.value : callee.property.name);

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Round and format a figure in figures.ts, not where it is shown' },
    schema: [],
    messages: {
      owned:
        'Round and format a figure in src/components/figures.ts, so that a field and a note agree on one rounding (#374). Add a helper there.',
    },
  },

  create(context) {
    return {
      CallExpression(node) {
        const { callee } = node;
        if (callee.type !== 'MemberExpression') return;
        const name = nameOf(callee);
        const isRound =
          name === 'round' && callee.object.type === 'Identifier' && callee.object.name === 'Math';
        if (name === 'toFixed' || isRound) context.report({ node, messageId: 'owned' });
      },
    };
  },
};
