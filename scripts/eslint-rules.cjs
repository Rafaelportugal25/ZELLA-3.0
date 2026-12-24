// Project rules from APP.md: no dead buttons (14.4) and no hardcoded colors (5.2).
const TOUCHABLES = new Set([
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
  'PressableScale',
  'Button',
  'IconButton',
  'IconAction',
  'Chip',
]);
const COLOR = /^(#[0-9a-f]{3,8}|rgba?\(.*\)|hsla?\(.*\))$/i;

module.exports = {
  rules: {
    'no-dead-button': {
      meta: { type: 'problem', schema: [] },
      create: (context) => ({
        JSXOpeningElement(node) {
          if (node.name.type !== 'JSXIdentifier' || !TOUCHABLES.has(node.name.name)) return;
          const names = node.attributes.map((a) =>
            a.type === 'JSXSpreadAttribute' ? '...' : a.name.name,
          );
          if (names.some((n) => n === 'onPress' || n === 'href' || n === '...')) return;
          context.report({ node, message: `<${node.name.name}> needs onPress or href.` });
        },
      }),
    },
    'no-hardcoded-color': {
      meta: { type: 'problem', schema: [] },
      create: (context) => ({
        Literal(node) {
          if (typeof node.value === 'string' && COLOR.test(node.value)) {
            context.report({ node, message: `Use a theme token instead of ${node.value}.` });
          }
        },
      }),
    },
  },
};
