// This adapter is bundled after the punk loader (punkText) and the module's
// bytes (punkWasm) by punk/bundle.cjs. It has the same interface as
// schema/render.cjs, so schema/run.cjs and the VS Code extension work with
// either.
let punkSchema;

function renderSchema(flags) {
    // Compiled asynchronously: a browser main thread refuses a synchronous
    // compile of a module this size.
    // A failed compile isn't kept: the next call tries again.
    punkSchema ??= punkText.load(punkWasm).catch(error => {
        punkSchema = undefined;
        throw error;
    });
    const request = {
        theme: 'classic',
        themeJson: null,
        mode: 'initial',
        fixed: false,
        paths: [],
        interactive: false,
        ...flags,
    };
    return punkSchema.then(module => JSON.parse(module.run(JSON.stringify(request))));
}

module.exports = { renderSchema };
