const fs = require('node:fs');

/** Name of each icon → its file, read from the entry of the package. */
function iconFiles() {
  const entry = require
    .resolve('lucide-react-native')
    .replace(/dist.*$/, 'dist/esm/lucide-react-native.mjs');
  const files = {};
  for (const [, names, file] of fs
    .readFileSync(entry, 'utf8')
    .matchAll(/export \{([^}]+)\} from '\.\/icons\/([\w-]+)\.mjs'/g)) {
    for (const [, name] of names.matchAll(/default as (\w+)/g)) files[name] = file;
  }
  return files;
}

/**
 * Metro does not drop unused exports, so `import { Heart } from 'lucide-react-native'` would
 * bring every icon. This points each name to its own file; the same for date-fns.
 */
function directImports({ types: t }) {
  const icons = iconFiles();
  const paths = {
    'lucide-react-native': (name) =>
      icons[name] && { path: `lucide-react-native/icons/${icons[name]}`, isDefault: true },
    'date-fns': (name) => ({ path: `date-fns/${name}`, isDefault: false }),
    'date-fns/locale': (name) => ({
      path: `date-fns/locale/${name.replace(/([A-Z]{2})$/, '-$1')}`,
      isDefault: false,
    }),
  };
  return {
    visitor: {
      ImportDeclaration(path) {
        const find = paths[path.node.source.value];
        if (!find || path.node.importKind === 'type') return;
        const all = path.node.specifiers;
        if (!all.every((s) => t.isImportSpecifier(s))) return;
        const targets = all
          .filter((s) => s.importKind !== 'type')
          .map((s) => ({ s, to: find(s.imported.name) }));
        const rest = targets.filter(({ to }) => !to).map(({ s }) => s);
        const direct = targets
          .filter(({ to }) => to)
          .map(({ s, to }) =>
            t.importDeclaration(
              [
                to.isDefault
                  ? t.importDefaultSpecifier(s.local)
                  : t.importSpecifier(s.local, s.imported),
              ],
              t.stringLiteral(to.path),
            ),
          );
        if (direct.length === 0) return;
        path.replaceWithMultiple(
          rest.length > 0 ? [...direct, t.importDeclaration(rest, path.node.source)] : direct,
        );
      },
    },
  };
}

module.exports = (api) => {
  const isTest = api.env('test');
  return { presets: ['babel-preset-expo'], plugins: isTest ? [] : [directImports] };
};
