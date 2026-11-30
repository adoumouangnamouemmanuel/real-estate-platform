import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { expect, it } from "vitest";
import en from "@/public/locales/en/ui.json";
import fr from "@/public/locales/fr/ui.json";

it("provides both catalogues for literal interface translation calls", () => {
  const missing: string[] = [];
  function check(node: ts.Node, file: string) {
    if (ts.isStringLiteralLike(node)) {
      const key = node.text.trim();
      if (key && (!Object.hasOwn(en, key) || !Object.hasOwn(fr, key)))
        missing.push(`${file}: ${key}`);
    } else if (ts.isConditionalExpression(node)) {
      check(node.whenTrue, file);
      check(node.whenFalse, file);
    }
  }
  function directory(path: string) {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const file = join(path, entry.name);
      if (entry.isDirectory()) directory(file);
      else if (/\.tsx?$/.test(file) && !file.includes(".test.")) {
        const ast = ts.createSourceFile(
          file,
          readFileSync(file, "utf8"),
          ts.ScriptTarget.Latest,
          true,
          ts.ScriptKind.TSX,
        );
        function visit(node: ts.Node) {
          if (
            ts.isCallExpression(node) &&
            ts.isIdentifier(node.expression) &&
            ["ui", "translateUi"].includes(node.expression.text) &&
            node.arguments[0]
          )
            check(node.arguments[0], file);
          if (
            ts.isJsxSelfClosingElement(node) &&
            node.tagName.getText(ast) === "UiText"
          ) {
            for (const attr of node.attributes.properties) {
              if (
                ts.isJsxAttribute(attr) &&
                attr.name.getText(ast) === "text" &&
                attr.initializer
              ) {
                if (
                  ts.isJsxExpression(attr.initializer) &&
                  attr.initializer.expression
                )
                  check(attr.initializer.expression, file);
                else check(attr.initializer, file);
              }
            }
          }
          ts.forEachChild(node, visit);
        }
        visit(ast);
      }
    }
  }
  for (const root of ["../components/", "../app/", "../hooks/", "./"])
    directory(fileURLToPath(new URL(root, import.meta.url)));
  const seedPath = "../../database/full-database-design/seeds/features.seed.ts";
  const featureFile = fileURLToPath(new URL(seedPath, import.meta.url));
  const features = ts.createSourceFile(
    featureFile,
    readFileSync(featureFile, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  function visitFeatures(node: ts.Node) {
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText(features) === "featureName"
    )
      check(node.initializer, featureFile);
    ts.forEachChild(node, visitFeatures);
  }
  visitFeatures(features);
  expect(missing).toEqual([]);
});
