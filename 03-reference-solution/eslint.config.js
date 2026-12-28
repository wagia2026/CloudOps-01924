import ts from "typescript-eslint";
export default [
  ...ts.configs.recommended,
  { files: ["src/**/*.ts", "src/**/*.tsx"], rules: { "no-debugger": "error" } },
];
