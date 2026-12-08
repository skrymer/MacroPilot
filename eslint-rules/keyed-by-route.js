/**
 * A page that reads its record from the route draws that record's form keyed by it: a link can put
 * another record on the open page, and an unkeyed form keeps the fields typed for the first (#389:
 * Rename tag kept one tag's typed name over another's). Edit food keys its form by the food's id.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'A form for a record read from the route is keyed by that record' },
    schema: [],
    messages: {
      key: 'This page reads its record from the route: draw {{name}} with key={record.id}, so a link to another record starts its form afresh (#389). Its red is a screen test: a link to a second record on the open form shows that record, nothing typed.',
    },
  },

  create(context) {
    let fromRoute = false;
    const forms = [];
    return {
      'CallExpression[callee.name="useLocalSearchParams"]'() {
        fromRoute = true;
      },
      JSXOpeningElement(node) {
        if (node.name.type !== 'JSXIdentifier' || !/Form$/.test(node.name.name)) return;
        if (node.attributes.some((attribute) => attribute.name?.name === 'key')) return;
        forms.push(node);
      },
      'Program:exit'() {
        if (!fromRoute) return;
        for (const node of forms) {
          context.report({ node, messageId: 'key', data: { name: node.name.name } });
        }
      },
    };
  },
};
