const RENDERS = ['render', 'renderRouter'];

/**
 * RNTL 14's `render`, and expo-router's `renderRouter`, are async (component-testing-best-practices).
 * Unawaited, the next query throws *`render` function has not been called*, which reads as a missing
 * render: on #286 that red was taken for the test's and did not count. A call standing alone as a
 * statement is the one left unawaited; one awaited, returned or assigned is the caller's.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'render and renderRouter are awaited' },
    schema: [],
    messages: {
      unawaited:
        '{{name}} is async: await it, or the next query throws "`render` function has not been called" (component-testing-best-practices).',
    },
  },

  create(context) {
    return {
      'ExpressionStatement > CallExpression'(node) {
        const { callee } = node;
        if (callee.type !== 'Identifier' || !RENDERS.includes(callee.name)) return;
        context.report({ node, messageId: 'unawaited', data: { name: callee.name } });
      },
    };
  },
};
