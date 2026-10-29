# Piano Sketch

Next.js App Router / React source, deployed on Sites through its Vinext compatibility runtime.

## Run

Node >=22.13, pnpm 11.25.0:

    pnpm install
    powershell -ExecutionPolicy Bypass -File scripts/fetch-omr-models.ps1
    pnpm dev

Local URL: http://localhost:5173. Production build: pnpm build.

## Editing and playback

The blank-score editor supports 3/4 and 4/4, click entry on two staves, chords, rests, accidentals, undo, reset, JSON download/import and local browser autosave. Playback uses a synthesized Web Audio sound, not sampled acoustic piano. Blank-score engraving is a basic SVG editor.

## Full score image recognition

The former geometry-only notehead detector has been REMOVED. It discarded rhythm, hands and bar structure and must not be used as a conversion fallback.

Image import now runs HOMR's segmentation, encoder and decoder models in a dedicated browser Worker, using Pyodide and ONNX Runtime Web (adapted from Partsong). It returns MusicXML. The app retains this original MusicXML, renders it through OpenSheetMusicDisplay, and extracts timed events for playback. Backup/forward, chords, staves, dotted/short durations, clef changes, accidentals, rests and variable meter are preserved when present in the engine result. Ties are merged for playback. Grace notes remain engraved but are omitted from playback. Repeat signs and tempo changes are engraved but playback currently plays the written timeline once at the selected fixed tempo.

On file selection, a confirmation is shown. Confirmation replaces the current score only after successful recognition and parsing, with undo available. Failure/cancellation leaves it unchanged. Imported scores show a MusicXML download button and a repair panel for individual pitches, accidentals and per-measure time signatures. Full note-duration editing of imported XML is not implemented. PDF currently remains reference-only; plain .musicxml/.xml can be imported directly.

Recognition is not guaranteed exact. Complex scores, clef changes and meter changes can be misread; compare with the original reference image. The application never substitutes a guessed sequence of quarter notes on failure.

Modern Chrome/Edge with WebAssembly JSPI (Chrome 137+) is required. Images stay in the browser. The first use downloads approximately 157.5 MB of model weights plus the Pyodide environment. Model pieces are cached for reuse. Inference may use WebGPU and falls back to single-thread WASM when cross-origin isolation is unavailable. No external inference server/API key is required.

## Models and licensing

See public/omr/NOTICE.txt and public/omr/LICENSE. Model weights come from the pinned official HOMR ONNX checkpoint release and are split into 4 MiB assets to comply with hosting file limits. The browser reconstructs each model without changing its bytes. Third-party engine sources are in public/omr/vendor/homr.zip, omr/runner.py and omr/onnxruntime.py. A corresponding-source archive is offered at /source.zip. Model download/extraction details are in scripts/fetch-omr-models.ps1.

## Validation

    node node_modules/typescript/bin/tsc --noEmit -p tsconfig.app.json
    node tests/musicxml.test.cjs
    pnpm build

The user's supplied screenshot was additionally processed locally with the same HOMR source/weights and Pyodide bridge, using ONNX Runtime's native CPU backend for verification: 15 measures, both hands, 16ths and dotted notes, chords, rests and accidentals. That result was rendered offline through the same OSMD renderer for visual inspection. This is not a claim of perfect transcription or a browser UI/audio test. User images and the generated score are excluded from the source repository.

## GitHub source backup

This is the current authored source snapshot from Sites commit f1dfc85d26a650bee261d8a1a683f6a01eaa86ee. Model binaries, private test images, generated builds and credentials are excluded. The model preparation script restores the exact checkpoint assets required for browser recognition. The existing Sites project ID in .openai/hosting.json is retained for deployment continuity.
