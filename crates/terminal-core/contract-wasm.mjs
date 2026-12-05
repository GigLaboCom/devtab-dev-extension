// Runs the seam's contract suite built as wasm (examples/contract_wasm.rs) under Node: each case in a fresh instance,
// a trap is a failure with the panic's message. Prints a line per case and the counts; exits 1 if a case failed.
//
//   node crates/terminal-core/contract-wasm.mjs <contract_wasm.wasm>
import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('usage: node contract-wasm.mjs <contract_wasm.wasm>');
  process.exit(2);
}
const module = new WebAssembly.Module(readFileSync(file));
// The only imports a debug build of Ghostty's core has are its log functions: dropped.
const imports = {};
for (const { module: from, name, kind } of WebAssembly.Module.imports(module)) {
  if (kind !== 'function') throw new Error(`unexpected import ${from}.${name} (${kind})`);
  (imports[from] ??= {})[name] = () => 0;
}
const instantiate = () => new WebAssembly.Instance(module, imports).exports;
const text = (exports, pointer, length) =>
  new TextDecoder().decode(new Uint8Array(exports.memory.buffer, pointer, length));

const first = instantiate();
const names = text(first, first.contract_names(), first.contract_names_len()).split('\n');
let failed = 0;
for (const [index, name] of names.entries()) {
  const exports = instantiate();
  try {
    exports.contract_run(index);
    console.log(`test contract::${name} ... ok`);
  } catch (error) {
    failed++;
    const length = exports.contract_message_len();
    const message = length > 0 ? text(exports, exports.contract_message(), length) : String(error);
    console.log(`test contract::${name} ... FAILED\n    ${message.replaceAll('\n', '\n    ')}`);
  }
}
console.log(`\ncontract suite in wasm: ${names.length - failed} passed; ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
