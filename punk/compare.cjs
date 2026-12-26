// Differential test: the punk port against the Elm worker, on random
// sequences, both formats, all presets, theme files and broken input.
//
//   ./build.sh --renderer && ./build.sh --punk-renderer
//   node punk/compare.cjs [count]
//
// Every answer must match byte for byte: the SVG, the PlantUML and the
// error messages. Exits 1 and prints the smallest differing cases if not.
const path = require('node:path');
const dist = path.join(__dirname, '..', 'dist');
const elm = require(path.join(dist, 'seqdiagram-elm.cjs')).renderSequence;
const punk = require(path.join(dist, 'seqdiagram-punk.cjs')).renderSequence;

let seed = 7;
const r = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff, (seed >> 8) % n);
const pick = a => a[r(a.length)];

const names = ['a', 'b', 'api', 'Database', 'user1', 'eenHeelLangeDeelnemersnaam', 'x'];
const captions = ['', ': load', ': a much longer caption that has to wrap over lines', ':é ünï 日本語 tekst', ': 🎉 feest 👍🏽 met emoji die moet afbreken over regels 🎉🎉🎉',
    ': <b> & "q"', ': aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', ': 😀 emoji caption longer than nineteen', ':', ':   '];
const options = ['', ' [async]', ' []', '[ async , async ]'];
const broken = [' é', '日本', ' [foo]', ' [async', ' [async,]', ' [asyncx]', ' !', ' é: x', '-'];

function sequence() {
    if (r(25) === 0) {
        return pick(['', '\n\n', 'sequence', 'sequence ', 'sequences a', 'sequence é', 'sequence a b', 'seq a',
            '  sequence a', 'sequence a\nb', '\tsequence a\n', '\uFEFFsequence a']);
    }
    // Deep nesting, past the JSON and recursion limits of either side.
    if (r(60) === 0) {
        const depth = pick([50, 130, 300]);
        return ['sequence a', ...Array.from({ length: depth }, (_, i) => ' '.repeat(4 * (i + 1)) + 'p' + i)].join('\n');
    }
    const lines = ['sequence ' + pick(names)];
    let depth = 1;
    const count = r(25), errors = r(3) === 0, tabs = r(6) === 0;
    for (let i = 0; i < count; i++) {
        const indent = tabs ? '\t'.repeat(depth) : ' '.repeat(4 * depth + (errors && r(12) === 0 ? 2 : 0));
        lines.push(indent + pick(names) + pick(options) + (errors && r(8) === 0 ? pick(broken) : '') + pick(captions));
        if (r(9) === 0) lines.push(pick(['', '   ', '\t']));
        depth = Math.max(1, depth + pick([1, 0, 0, -1, -2]));
    }
    return lines.join(pick(['\n', '\n', '\r\n', '\r']));
}

const full = {
    background: '#ffffff', text: '#000000', participant: '#123456', participantText: '#ffffff',
    activation: '#aabbcc', font: 'sans', radius: 5,
};
// Key order, numbers Elm and JavaScript write differently, and nesting.
const themes = [null, '{}', 'nope', '[]', JSON.stringify(full), JSON.stringify({ background: 'red' }),
    JSON.stringify(Object.fromEntries(Object.entries(full).reverse())),
    JSON.stringify({ ...full, radius: 1e21 }), JSON.stringify({ ...full, radius: 0.000001 }),
    JSON.stringify({ ...full, radius: -0.5 }), JSON.stringify({ ...full, radius: 2.5e-7 }),
    JSON.stringify({ ...full, extra: { a: { b: [1, 2, { c: null }] } } }),
    '{"background":' + '['.repeat(200) + ']'.repeat(200) + '}',
    '{"radius": 1.0}', '{"radius": 3}', '{"radius": "3"}'];
const presets = ['classic', 'dark', 'monochrome', 'inverse-monochrome', 'high-contrast-black', 'zz'];

(async () => {
    const total = Number(process.argv[2]) || 3000;
    const seen = { svg: 0, plantuml: 0, error: 0 };
    const diffs = [];
    const themeWording = [];
    for (let n = 0; n < total; n++) {
        const format = r(4) === 0 ? pick(['plantuml', 'plantuml', 'png']) : 'svg';
        const request = {
            source: sequence(),
            format,
            theme: pick(presets),
            themeJson: r(5) ? null : pick(themes),
            showReturns: r(3) > 0,
            plantUmlMonochrome: r(2) === 0,
        };
        const [a, b] = await Promise.all([elm(request), punk(request)]);
        seen[a.ok ? format === 'svg' ? 'svg' : 'plantuml' : 'error']++;
        if (a.ok === b.ok && a.text === b.text) continue;
        // A theme file that doesn't decode is an error on both sides, but
        // the wording comes from each side's JSON library: Elm's
        // Decode.errorToString against punk's json package. Only that
        // wording may differ.
        if (!a.ok && !b.ok && request.themeJson !== null && !/^Line \d+/.test(a.text)) themeWording.push({ request, elm: a, punk: b });
        else diffs.push({ request, elm: a, punk: b });
    }
    console.log(`${total} requests: ${seen.svg} SVG, ${seen.plantuml} PlantUML, ${seen.error} errors; ${diffs.length} differ; ${themeWording.length} theme-file errors worded differently`);
    if (diffs.length > 0) {
        diffs.sort((x, y) => x.request.source.length - y.request.source.length);
        for (const d of diffs.slice(0, 5)) {
            console.log(JSON.stringify({ ...d.request, elm: d.elm.text.slice(0, 400), punk: d.punk.text.slice(0, 400) }, null, 1));
        }
        process.exitCode = 1;
    }
})();
