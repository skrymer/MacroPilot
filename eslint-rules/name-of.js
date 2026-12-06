/**
 * What a member expression reads, written `a.name` or `a['name']`; otherwise an identifier's name.
 * Shared by the rules that look for a call by its name.
 */
const nameOf = (node) => {
  if (node.type === 'Identifier') return node.name;
  if (node.type !== 'MemberExpression') return null;
  return node.computed ? node.property.value : node.property.name;
};

module.exports = { nameOf };
