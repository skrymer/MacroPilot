/**
 * A form is React Hook Form joined to a Zod schema by its resolver, which translates what is typed
 * before the domain judges it (ADR 0009). On #392 Finish recipe's form had none, and only check-adrs,
 * the fourth gate, found it.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
module.exports = {
  meta: {
    type: 'problem',
    docs: { description: "A form's useForm is joined to its schema by a resolver" },
    schema: [],
    messages: {
      resolver:
        'A form takes what is typed through its Zod schema: give useForm a resolver, zodResolver(<its schema>) (ADR 0009).',
    },
  },

  create(context) {
    return {
      'CallExpression[callee.name="useForm"]'(node) {
        const resolver = node.arguments[0]?.properties?.find(
          (property) => property.key?.name === 'resolver',
        );
        if (resolver) return;
        context.report({ node, messageId: 'resolver' });
      },
    };
  },
};
