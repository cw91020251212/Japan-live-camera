import ts from "typescript";

export function localJsModuleSpecifiers(source: string): string[] {
  const file = ts.createSourceFile("built.js", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const specifiers: string[] = [];
  const add = (value: ts.Expression | undefined) => {
    if (!value || !ts.isStringLiteralLike(value)) return;
    const path = value.text;
    if ((path.startsWith("./") || path.startsWith("../") || (path.startsWith("/") && !path.startsWith("//")))
      && /\.(?:m?js)(?:[?#].*)?$/.test(path)) specifiers.push(path);
  };
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) add(node.moduleSpecifier);
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node.arguments[0]);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return specifiers;
}
