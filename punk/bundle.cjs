// Bundles a punk text module into one CommonJS file: the loader that
// `punk build` writes next to the module, the module's bytes, the shared
// styles, an adapter and, for the CLI, its entry point.
const { readFileSync, writeFileSync } = require('node:fs');
const [wasm, loader, css, renderer, output, entry] = process.argv.slice(2);
writeFileSync(output, [
    'const punkText = (function () {',
    'const module = { exports: {} };',
    readFileSync(loader, 'utf8'),
    'return module.exports;',
    '})();',
    `const punkWasm = Buffer.from(${JSON.stringify(readFileSync(wasm).toString('base64'))}, 'base64');`,
    `const diagramStyles = ${JSON.stringify(readFileSync(css, 'utf8'))};`,
    readFileSync(renderer, 'utf8'),
    entry ? readFileSync(entry, 'utf8') : '',
].join('\n'));
