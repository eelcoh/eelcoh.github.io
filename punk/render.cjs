// This adapter is bundled after the punk loader (punkText), the module's
// bytes (punkWasm) and the shared styles, by punk/bundle.cjs. It has the
// same interface as cli/render.cjs, so run.cjs and the VS Code extension
// work with either.
let punkSequence;

function renderSequence(flags) {
    // Compiled asynchronously: a browser main thread refuses a synchronous
    // compile of a module this size.
    // A failed compile isn't kept: the next call tries again.
    punkSequence ??= punkText.load(punkWasm).catch(error => {
        punkSequence = undefined;
        throw error;
    });
    const request = {
        format: 'svg',
        theme: 'classic',
        themeJson: null,
        showReturns: true,
        plantUmlMonochrome: false,
        ...flags,
        stylesheet: diagramStyles,
    };
    return punkSequence.then(module => JSON.parse(module.run(JSON.stringify(request))));
}

module.exports = { renderSequence };
