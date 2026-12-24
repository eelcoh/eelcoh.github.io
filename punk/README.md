# The sequence diagram renderer in punk

`punk/sequence` is the sequence diagram renderer written in
[punk-lang](https://github.com/eelcoh/punk) instead of Elm: the same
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

## Build

Needs punk with the `text` platform (set `PUNK` to its path if it isn't on
the `PATH`); no Elm and no plantuml-generator checkout.

```sh
./build.sh --punk-cli        # dist/seqdiagram
./build.sh --punk-cli-js     # dist/seqdiagram.cjs
./build.sh --punk-vscode     # dist/seqdiagram-<version>.vsix
```

## Test against Elm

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

## Size

The module is 295 KB (100 KB gzipped); the Elm worker bundle is 140 KB
(30 KB gzipped). The VSIX is 153 KB.
