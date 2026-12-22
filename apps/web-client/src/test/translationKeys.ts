import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

export interface TranslationUse {
  key: string;
  /** Text written next to the key, shown when the catalogs lack it. */
  defaultText?: string;
  file: string;
}

const SKIPPED_FOLDERS = new Set(['__tests__', 'stories', 'mocks', 'test', 'locales']);

function listSources(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) return SKIPPED_FOLDERS.has(entry.name) ? [] : listSources(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const textOf = (node: ts.Node | undefined): string | undefined =>
  node && ts.isStringLiteralLike(node) ? node.text : undefined;

/** `t(...)` and `i18n.t(...)`. */
function isTranslateCall(node: ts.CallExpression): boolean {
  const callee = node.expression;
  if (ts.isIdentifier(callee)) return callee.text === 't';
  return ts.isPropertyAccessExpression(callee) && callee.name.text === 't';
}

/** Text constants of the file, for calls such as `t(CLOSE_KEY)`. */
function collectConstants(source: ts.SourceFile): Map<string, string> {
  const constants = new Map<string, string>();
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const { name, initializer } of statement.declarationList.declarations) {
      const text = textOf(initializer);
      if (ts.isIdentifier(name) && text !== undefined) constants.set(name.text, text);
    }
  }
  return constants;
}

/** Every key the argument can be: a text, a constant, either side of a condition, or a list. */
function resolveKeys(node: ts.Node | undefined, constants: Map<string, string>): string[] {
  if (!node) return [];
  const text = textOf(node) ?? (ts.isIdentifier(node) ? constants.get(node.text) : undefined);
  if (text !== undefined) return [text];
  if (ts.isParenthesizedExpression(node)) return resolveKeys(node.expression, constants);
  if (ts.isConditionalExpression(node)) {
    return [node.whenTrue, node.whenFalse].flatMap((side) => resolveKeys(side, constants));
  }
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.flatMap((element) => resolveKeys(element, constants));
  }
  return [];
}

function resolveDefault(
  node: ts.Node | undefined,
  constants: Map<string, string>,
): string | undefined {
  if (node && ts.isObjectLiteralExpression(node)) {
    const property = node.properties.find(
      (item) => ts.isPropertyAssignment(item) && item.name.getText() === 'defaultValue',
    );
    return property && ts.isPropertyAssignment(property)
      ? textOf(property.initializer)
      : undefined;
  }
  return node && ts.isIdentifier(node) ? constants.get(node.text) : textOf(node);
}

function findUses(file: string, root: string): TranslationUse[] {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const constants = collectConstants(source);
  const uses: TranslationUse[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && isTranslateCall(node)) {
      const [keyNode, defaultNode] = node.arguments;
      const defaultText = resolveDefault(defaultNode, constants);
      for (const key of resolveKeys(keyNode, constants)) {
        uses.push({ key, defaultText, file: path.relative(root, file) });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return uses;
}

/** Every translation key written in the source. Keys built at runtime cannot be found. */
export const findTranslationKeys = (root: string): TranslationUse[] =>
  listSources(root).flatMap((file) => findUses(file, root));
