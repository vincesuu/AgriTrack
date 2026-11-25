const fs = require('fs');
const path = require('path');
const ts = require('typescript') as typeof import('typescript');

function sourceFiles(directory: string): string[] {
  return fs.readdirSync(directory).flatMap((name: string) => {
    const file = path.join(directory, name);
    return fs.statSync(file).isDirectory()
      ? sourceFiles(file)
      : /\.tsx?$/.test(file)
      ? [file]
      : [];
  });
}

test('runtime icon imports use supported single-icon exports with the same icon as the library barrel', () => {
  const barrel = ts.createSourceFile(
    'icons.mjs',
    fs.readFileSync(
      'node_modules/lucide-react-native/dist/esm/lucide-react-native.mjs',
      'utf8',
    ),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS,
  );
  const canonical = new Map<string, string>();
  for (const node of barrel.statements) {
    if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      node.exportClause &&
      ts.isNamedExports(node.exportClause) &&
      node.moduleSpecifier.text.startsWith('./icons/')
    ) {
      for (const name of node.exportClause.elements) {
        canonical.set(name.name.text, node.moduleSpecifier.text.slice(8, -4));
      }
    }
  }
  let selected = 0;
  for (const file of ['App.tsx', ...sourceFiles('src')]) {
    const ast = ts.createSourceFile(
      file,
      fs.readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    for (const node of ast.statements) {
      if (
        !ts.isImportDeclaration(node) ||
        !ts.isStringLiteral(node.moduleSpecifier)
      ) {
        continue;
      }
      const source = node.moduleSpecifier.text;
      if (source === 'lucide-react-native') {
        const clause = node.importClause;
        expect(
          clause?.isTypeOnly ||
            (clause?.namedBindings &&
              ts.isNamedImports(clause.namedBindings) &&
              clause.namedBindings.elements.every(name => name.isTypeOnly)),
        ).toBe(true);
      }
      if (source.startsWith('lucide-react-native/icons/')) {
        const icon = source.slice('lucide-react-native/icons/'.length);
        expect(canonical.get(node.importClause!.name!.text)).toBe(icon);
        expect(
          fs.existsSync(
            `node_modules/lucide-react-native/dist/esm/icons/${icon}.mjs`,
          ),
        ).toBe(true);
        selected += 1;
      }
    }
  }
  expect(selected).toBeGreaterThan(40);
});
