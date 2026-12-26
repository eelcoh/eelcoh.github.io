// Differential test of the punk JSON Schema module against the Elm CLI.
//
//     node punk/compare-schema.cjs [count] [seed]
//
// Build both renderers first: ./build.sh --schema-renderer (Elm, needs the
// jsonschema-viewer checkout) and ./build.sh --punk-schema-renderer. The requests
// are the example schemas and random schemas, in every mode, with random
// folded paths, themes and theme files. Invalid JSON is counted apart: Elm
// passes on V8's JSON.parse message, which punk can't reproduce.
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const elm = require(path.join(root, 'dist/jsonschema-elm.cjs'));
const punk = require(path.join(root, 'dist/jsonschema-punk.cjs'));

const count = Number(args[0] ?? 1000);
let seed = Number(args[1] ?? 1);
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = xs => xs[Math.floor(random() * xs.length)];
const chance = p => random() < p;

const examplesDir = process.env.SCHEMA_EXAMPLES ?? path.join(root, '../eelcoh/jsonschema-viewer/examples');
const examples = fs.existsSync(examplesDir)
    ? fs.readdirSync(examplesDir).filter(f => f.endsWith('.json')).map(f => fs.readFileSync(path.join(examplesDir, f), 'utf8'))
    : [];

const names = ['id', 'name', 'Ünïcødé', 'emoji 🎉', '0', '10', '2', 'a.b', '$ref', 'type', 'x'.repeat(60), '', 'Ω'];
const numbers = [0, -0, 1, 1.5, -2.25, 1e21, 1e-7, 0.000001, 123456789012, 3.14159, 100, 1e300];

function randomSchema(depth) {
    const kinds = depth > 4 ? ['string', 'integer', 'number', 'boolean', 'null', 'ref'] :
        ['object', 'object', 'array', 'string', 'integer', 'number', 'boolean', 'null', 'ref', 'oneOf', 'anyOf', 'allOf', 'bare', 'enum'];
    const kind = pick(kinds);
    const s = {};
    if (chance(0.3)) s.title = pick(names);
    if (chance(0.3)) s.description = pick(['A thing', 'Line 1\nLine 2', '<b>&amp;</b>', '"quoted"', '']);
    switch (kind) {
        case 'object': {
            s.type = 'object';
            s.properties = {};
            const n = Math.floor(random() * 5);
            for (let i = 0; i < n; i++) s.properties[pick(names)] = randomSchema(depth + 1);
            if (chance(0.5)) s.required = Object.keys(s.properties).filter(() => chance(0.5));
            // Elm's Decode.int takes any whole double (1e300 too); punk's Int is
            // 64 bits, so integer keywords stay within that range here.
            if (chance(0.2)) s.minProperties = pick([0, 1, 2.0, 9007199254740991]);
            break;
        }
        case 'array':
            s.type = 'array';
            if (chance(0.8)) s.items = randomSchema(depth + 1);
            if (chance(0.3)) s.minItems = 1;
            break;
        case 'string':
            s.type = 'string';
            if (chance(0.3)) s.format = pick(['date-time', 'email', 'uri', 'hostname', 'ipv4', 'ipv6', 'custom-x']);
            if (chance(0.2)) s.pattern = '^[a-z]+$';
            if (chance(0.2)) s.maxLength = 10;
            break;
        case 'integer':
            s.type = 'integer';
            if (chance(0.4)) s.minimum = pick([0, -5, 10]);
            if (chance(0.4)) s.maximum = pick([100, 1.0, 7]);
            break;
        case 'number':
            s.type = 'number';
            if (chance(0.5)) s.minimum = pick(numbers);
            if (chance(0.5)) s.maximum = pick(numbers);
            if (chance(0.3)) s.enum = [pick(numbers), pick(numbers)];
            break;
        case 'boolean': s.type = 'boolean'; break;
        case 'null': s.type = 'null'; break;
        case 'ref': s.$ref = pick(['#/definitions/a', '#/definitions/b', '#/$defs/c', '#/definitions/missing', 'other.json#/x']); break;
        case 'enum': s.type = 'string'; s.enum = ['a', 'b', pick(names)]; break;
        case 'bare': break;
        default: s[kind] = [randomSchema(depth + 1), randomSchema(depth + 1)];
    }
    if (chance(0.15)) s.examples = [pick(numbers), pick(names), { k: pick(numbers) }, [1, 2]];
    if (chance(0.1) && kind !== 'oneOf') s.oneOf = [randomSchema(depth + 2)];
    return s;
}

function randomDocument() {
    const s = randomSchema(0);
    if (chance(0.5)) s.definitions = { a: randomSchema(2), b: { $ref: '#/definitions/a' } };
    if (chance(0.3)) s.$defs = { c: randomSchema(2) };
    let text = JSON.stringify(s, null, pick([0, 2]));
    if (chance(0.05)) text = '\uFEFF' + text;
    if (chance(0.05)) text = text.replace('{', '{"type":"object","type":"array",');
    if (chance(0.03)) text = text.slice(0, Math.floor(text.length / 2));
    if (chance(0.03)) text = pick(['', 'null', '42', '[]', '"x"', 'true']);
    return text;
}

function pathsOf(svg) {
    return [...svg.matchAll(/schema node ([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"'));
}

const themes = ['classic', 'classic', 'monochrome', 'dark', 'dark', 'neon'];
const themeFiles = [
    null, null, null, null, null, null, null, null, null, null, null, null,
    '{"base":"dark"}', '{"font":"serif","colors":{"connector":"#ff0000"}}', '{"base":"nope"}', 'not json', '{}',
];

(async () => {
    const stats = { svg: 0, error: 0, differ: 0, invalidJsonWording: 0 };
    const sources = [];
    for (let i = 0; i < count; i++) {
        const source = i < examples.length * 2 ? examples[i % examples.length] : randomDocument();
        const base = {
            source,
            theme: pick(themes),
            themeJson: pick(themeFiles),
            mode: pick(['initial', 'overview', 'expanded']),
            fixed: chance(0.3),
            paths: [],
            interactive: chance(0.3),
        };
        const first = await elm.renderSchema({ ...base, paths: [] });
        const known = first.ok ? pathsOf(first.text) : [];
        const request = { ...base, paths: known.filter(() => chance(0.3)).concat(chance(0.1) ? ['root.nope'] : []) };
        const expected = await elm.renderSchema(request);
        let actual;
        try {
            actual = await punk.renderSchema(request);
        } catch (error) {
            actual = { ok: false, text: `punk threw: ${error.message}` };
        }
        if (JSON.stringify(expected) === JSON.stringify(actual)) {
            stats[expected.ok ? 'svg' : 'error']++;
        } else if (!expected.ok && !actual.ok && expected.text.includes('This is not valid JSON!') && actual.text.includes('This is not valid JSON!')) {
            // The rest of that message comes from V8's JSON.parse.
            stats.invalidJsonWording++;
        } else {
            stats.differ++;
            if (stats.differ <= 5) {
                const a = expected.text, b = actual.text;
                let at = 0;
                while (at < a.length && a[at] === b[at]) at++;
                console.log(`request ${i} differs at ${at} (ok ${expected.ok}/${actual.ok})`);
                console.log('  elm: ', JSON.stringify(a.slice(Math.max(0, at - 100), at + 150)));
                console.log('  punk:', JSON.stringify(b.slice(Math.max(0, at - 100), at + 150)));
                fs.writeFileSync(`/tmp/schema-differ-${i}.json`, JSON.stringify(request));
            }
        }
    }
    console.log(stats);
    process.exitCode = stats.differ === 0 ? 0 : 1;
})();
