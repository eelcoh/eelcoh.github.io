# The diagram renderers in punk

Both diagram tools have a renderer written in
[punk-lang](https://github.com/eelcoh/punk) next to the Elm one: the
sequence diagram in `punk/sequence` and the JSON Schema diagram in
`punk/schema`.

## Sequence diagrams

`punk/sequence` is the sequence diagram renderer: the same
parser, layout, themes and SVG, and the PlantUML output. It is a punk *text
module*: one pure function, `run : Str -> Str`, built as WebAssembly, with
the request and the answer as JSON. The CLI and the VS Code extension call it
in place of the Elm worker; their JavaScript is unchanged.

- `sequence/src/Main.punk`: the request (`source`, `format`, `theme`,
  `themeJson`, `stylesheet`, `showReturns`, `plantUmlMonochrome`, as the Elm
  worker's flags in `src/Cli.elm`) and the answer, `{"ok": ..., "text": ...}`.
- `Flow.punk` parses the indented text, `Diagram.punk` lays out and draws the
  SVG, `Theme.punk` has the presets and reads theme files, `PlantUml.punk`
  writes PlantUML as plantuml-generator does, `Chars.punk` measures text.
- `render.cjs` is the adapter: the same `renderSequence` as
  `cli/render.cjs`. `bundle.cjs` puts the punk loader, the module (as
  base64) and the adapter into one file.

### Build

Needs punk v0.1.12 or later, the first release with the `text` platform (set
`PUNK` to its path if it isn't on the `PATH`); no Elm and no plantuml-generator
checkout.

```sh
./build.sh --punk-cli        # dist/seqdiagram
./build.sh --punk-cli-js     # dist/seqdiagram.cjs
./build.sh --punk-vscode     # dist/seqdiagram-<version>.vsix
```

### Test against Elm

```sh
./build.sh --renderer        # dist/seqdiagram-elm.cjs (needs Elm)
./build.sh --punk-renderer   # dist/seqdiagram-punk.cjs
node punk/compare.cjs 4000
```

`compare.cjs` sends the same random requests to both: valid and broken
sequences (non-ASCII, tabs, CRLF, deep nesting), both formats, every
preset, and theme files with keys in another order, numbers such as `1e21`
and `0.000001`, and deep nesting. Every SVG, PlantUML text and parser error
must be byte for byte the same. One thing may differ: the wording of the
error for a theme file that doesn't decode, which comes from each side's
JSON library.

### Size

The module is 295 KB (100 KB gzipped); the Elm worker bundle is 140 KB
(30 KB gzipped). The VSIX is 153 KB.

## JSON Schema diagrams

`punk/schema` is the jsonschema-viewer renderer as the JSON Schema CLI and
extension use it: the decoder for JSON Schema and OpenAPI, the folding, the
layout and the SVG. It is a text module too, with the request of the Elm
worker in `schema/src/SchemaCli.elm` (`source`, `theme`, `themeJson`, `mode`,
`fixed`, `paths`, `interactive`) and the same answer.

- `Schema.punk`, `SchemaDecode.punk`, `SchemaSource.punk`, `Render.punk`,
  `SchemaMarks.punk` and `SchemaSvg.punk` follow the Elm modules of the same
  names (`Json.Schema`, `Json.Schema.Decode`, `Render.Svg` in
  jsonschema-viewer; the others in `schema/src`). `SchemaDiagram.punk` and
  `Theme.punk` follow `schema/src/SchemaDiagram.elm` and `src/DiagramTheme.elm`.
- `Elm.punk` does what the output depends on and punk does differently:
  `Dict` and `Set` in key order (punk keeps insertion order), string length
  and truncation in UTF-16 units, numbers written as JavaScript writes them
  (`1e+21`, `0.000001`), JSON object keys in the order of `JSON.parse`, and
  the wording of Elm's decode errors.
- `render-schema.cjs` is the adapter, with the same `renderSchema` as
  `schema/render.cjs`.

```sh
./build.sh --punk-schema-cli        # dist/jsonschema
./build.sh --punk-schema-cli-js     # dist/jsonschema.cjs
./build.sh --punk-schema-vscode     # dist/jsonschema-<version>.vsix

./build.sh --schema-renderer        # dist/jsonschema-elm.cjs (needs Elm and jsonschema-viewer)
./build.sh --punk-schema-renderer   # dist/jsonschema-punk.cjs
node punk/compare-schema.cjs 4000
```

`compare-schema.cjs` renders the example schemas of jsonschema-viewer
(`SCHEMA_EXAMPLES` to point elsewhere) and random schemas: every kind,
`$ref` to existing, missing and cyclic definitions, combinators, enums and
examples with numbers such as `1e21` and `1e-7`, non-ASCII and emoji names,
duplicate keys, a byte order mark, broken JSON. Each runs in a random mode
with random folded paths taken from the Elm output, a random preset or theme
file, with and without `fixed` and `interactive`. All output must be byte
for byte the same, errors included. The exception is invalid JSON: Elm
passes on the message of JavaScript's `JSON.parse`, which punk can't
reproduce.

One known difference is left out of the random schemas: an integer keyword
(`minProperties`, `maxLength`, ...) beyond 64 bits, such as `1e300`. Elm's
`Decode.int` takes any whole double; punk's `Int` is 64 bits, so punk falls
back to the next decoder.

The module is 5.0 MB (1.3 MB gzipped), against 243 KB for the Elm worker
bundle: a few functions take most of it (the largest is 450 KB of code).
