/**
 * A row a `DeletableRow` draws takes its press from the `DeletableRow`, never one of its own. A swipe
 * that deletes the row starts as a touch on it, and a press of the row's own fired as the touch lifted,
 * opening the row's page under the question the swipe asked. `DeletableRow` holds the press back once
 * the touch has swiped, so the press goes on it as `onPress`, and the row is handed the guarded one.
 * Any handler on the row counts, whatever it is called (`onPress`, `onOpen`), but `onDelete`: a screen
 * reader's action in place of the swipe, which no touch fires.
 *
 * @type {import('eslint').Rule.RuleModule}
 */
module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'A row a DeletableRow draws takes its press from it' },
    schema: [],
    messages: {
      own: 'A row a DeletableRow draws takes no press of its own, which a swipe of the row fires. Put it on the DeletableRow as `onPress`, and give the row the press its function is handed.',
    },
  },

  create(context) {
    return {
      JSXAttribute(node) {
        // A screen reader's Delete, in place of the swipe, is fired by no touch.
        if (!/^on[A-Z]/.test(node.name.name) || node.name.name === 'onDelete') return;
        const opening = node.parent;
        let drawing;
        for (let at = opening.parent?.parent; at; at = at.parent) {
          if (at.type === 'ArrowFunctionExpression') drawing = at;
          if (at.type === 'JSXElement' && at.openingElement.name.name === 'DeletableRow') {
            const handed = drawing?.params[0]?.name;
            if (handed === undefined || node.value?.expression?.name !== handed) {
              context.report({ node, messageId: 'own' });
            }
            return;
          }
        }
      },
    };
  },
};
