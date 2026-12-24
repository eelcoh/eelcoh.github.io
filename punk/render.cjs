// This adapter is bundled after the punk loader (punkText), the module's
// bytes (punkWasm) and the shared styles, by punk/bundle.cjs. It has the
// same interface as cli/render.cjs, so run.cjs and the VS Code extension
// work with either.
let punkSequence;

function renderSequence(flags) {
    punkSequence ??= punkText.instantiate(new WebAssembly.Module(punkWasm));
    const request = {
        format: 'svg',
        theme: 'classic',
        themeJson: null,
        showReturns: true,
        plantUmlMonochrome: false,
        ...flags,
        stylesheet: diagramStyles,
    };
    return Promise.resolve().then(() => JSON.parse(punkSequence.run(JSON.stringify(request))));
}

module.exports = { renderSequence };
