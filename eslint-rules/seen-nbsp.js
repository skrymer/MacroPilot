/**
 * A no-break space is seen by a text query only with `normalizer: (text) => text`: the default
 * normalizer folds it into a space, so a test of a figure joined to its unit passes either way
 * (component-testing-best-practices). On #486 a readout's test was written so, and pinned nothing.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'a no-break space is queried with normalizer: (text) => text' },
    schema: [],
    messages: {
      folded:
        'The default normalizer folds this no-break space into a space, so the query passes either way: pass { normalizer: (text) => text } (component-testing-best-practices).',
    },
  },

  create(context) {
    /** Names bound to `String.fromCharCode(0xa0)`. */
    const spaces = new Set();
    return {
      VariableDeclarator(node) {
        const init = node.init;
        if (
          node.id.type === 'Identifier' &&
          init?.type === 'CallExpression' &&
          init.callee.type === 'MemberExpression' &&
          init.callee.property.name === 'fromCharCode' &&
          init.arguments[0]?.value === 0xa0
        ) {
          spaces.add(node.id.name);
        }
      },
      CallExpression(node) {
        const { callee } = node;
        const name = callee.type === 'MemberExpression' ? callee.property.name : callee.name;
        if (!/By(Text|LabelText)$/.test(name ?? '')) return;
        const [query, options] = node.arguments;
        const normalised =
          options?.type === 'ObjectExpression' &&
          options.properties.some((property) => property.key?.name === 'normalizer');
        // Bound to a name and put in a template, or written into the string as an escape.
        const space =
          (query?.type === 'TemplateLiteral' &&
            query.expressions.some(
              (part) => part.type === 'Identifier' && spaces.has(part.name),
            )) ||
          (query?.type === 'Literal' && String(query.value).includes(String.fromCharCode(0xa0)));
        if (!normalised && space) {
          context.report({ node, messageId: 'folded' });
        }
      },
    };
  },
};
