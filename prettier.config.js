import { utils } from "prettier/doc";
import { printers } from "prettier/plugins/estree";

const jsonPrinter = {
  ...printers.estree,
  print(path, ...args) {
    const doc = printers.estree.print(path, ...args);
    return path.node.type === "JsonRoot" ? utils.stripTrailingHardline(doc) : doc;
  },
};

export default {
  printWidth: 120,
  singleAttributePerLine: true,
  overrides: [
    {
      files: "*.json",
      options: { parser: "json", plugins: [{ printers: { estree: jsonPrinter } }] },
    },
  ],
};
