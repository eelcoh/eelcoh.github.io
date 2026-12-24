// This adapter is bundled after the punk loader (punkText) and the module's
// bytes (punkWasm) by punk/bundle.cjs. It has the same interface as
// schema/render.cjs, so schema/run.cjs and the VS Code extension work with
// either.
let punkSchema;

function renderSchema(flags) {
    punkSchema ??= punkText.instantiate(new WebAssembly.Module(punkWasm));
    const request = {
        theme: 'classic',
        themeJson: null,
        mode: 'initial',
        fixed: false,
        paths: [],
        interactive: false,
        ...flags,
    };
    return Promise.resolve().then(() => JSON.parse(punkSchema.run(JSON.stringify(request))));
}

module.exports = { renderSchema };
