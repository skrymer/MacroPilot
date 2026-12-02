/**
 * A size computed from the phone's text scale is arithmetic, and arithmetic a drawing is computed from
 * is not pixels (rn-dev, *Test strategy*): it goes into a pure `.ts` helper with its own test
 * (`scaledBy`, `systemScaledBy`, `barHeader`, `tileWidth`), and a component only hands `fontScale` to
 * it. Written inline in a component, it was let through on a pixel measurement and then left
 * Stryker's `Math.min → Math.max` and `* → /` alive, twice (#222's GoalRing, #284's tile).
 *
 * @type {import('eslint').Rule.RuleModule}
 */
const ARITHMETIC = new Set(['*', '/', '+', '-', '%', '**']);

const isFontScale = (node) =>
  (node.type === 'Identifier' && node.name === 'fontScale') ||
  (node.type === 'MemberExpression' &&
    !node.computed &&
    node.property.type === 'Identifier' &&
    node.property.name === 'fontScale');

const isMathCall = (node) =>
  node.type === 'CallExpression' &&
  node.callee.type === 'MemberExpression' &&
  node.callee.object.type === 'Identifier' &&
  node.callee.object.name === 'Math';

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'A size from the text scale is computed in a pure helper' },
    schema: [],
    messages: {
      inline:
        'Compute a size from `fontScale` in a pure .ts helper with its own test (as `scaledBy` or `tileWidth`), and pass `fontScale` to it here.',
    },
  },

  create(context) {
    if (!context.filename.endsWith('.tsx')) return {};
    const check = (node) => {
      if (!isFontScale(node)) return;
      const { parent } = node;
      if (parent.type === 'MemberExpression' && parent.object === node) return;
      if (
        (parent.type === 'BinaryExpression' && ARITHMETIC.has(parent.operator)) ||
        isMathCall(parent)
      ) {
        context.report({ node, messageId: 'inline' });
      }
    };
    return { Identifier: check, MemberExpression: check };
  },
};
