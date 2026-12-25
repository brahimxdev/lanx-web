import path from "node:path";
import { boundaryProblem } from "./import-boundaries.js";

const SRC = path.resolve(import.meta.dirname, "../../src");

const importBoundaries = {
  create: (context) => {
    const file = path.relative(SRC, context.filename).split(path.sep).join("/");
    if (file.startsWith("..")) return {};

    const check = ({ source }) => {
      if (typeof source?.value !== "string") return;
      const message = boundaryProblem(file, source.value);
      if (message) context.report({ node: source, message });
    };
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    };
  },
};

const plugin = { meta: { name: "lanx" }, rules: { "import-boundaries": importBoundaries } };

export default plugin;
