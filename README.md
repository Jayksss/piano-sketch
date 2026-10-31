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

## Multi-image import and image export

Select up to 20 PNG/JPG/WebP images (20 MB each). The UI lists natural filename order (1, 2, 10). One worker/model session handles all images sequentially. Only after every page succeeds are their MusicXML measures merged and applied. Cancellation or failure leaves the previous score intact. Page boundaries, divisions, meter and simultaneous staves are retained; incompatible staff layouts are rejected. Original references are shown in the same order.

The imported score offers an image-save button. It engraves A4 pages independently of viewport width, then exports 1600 px wide PNGs on a white background. A single page downloads as PNG; multiple pages download in one ZIP with sequential filenames. SVG image URLs and temporary export nodes are released.

Additional checks:

    node tests/score-pages.test.cjs
    node tests/image-export.test.cjs

## Audio playback and page following

Playback uses one reusable AudioContext, verifies that the context is running after a user gesture, and reports blocked/interrupted output instead of silently advancing. Notes are scheduled in a 700ms look-ahead window; volume, an output-level meter and a test-tone button are provided. The sound is synthesized. Invalid note times are reported explicitly.

Imported scores render as A4 pages with previous/next and a page selector. Only the selected page is displayed. Automatic page following uses the audio clock and the actual engraved measure-to-page layout, mapped back to the playback timeline. Cursor updates move forward incrementally and align underfull measures to avoid timing drift. Manual page navigation during playback disables following until it is re-enabled. Original reference images also show one page at a time and follow source-page markers during playback. Image export still saves all pages.

Checks: node tests/piano-player.test.cjs and node tests/page-follow.test.cjs. The PCM render test verifies a finite, non-zero audible waveform and a silent release tail; it does not assert the user device or browser tab is unmuted.

## 연습 도구

재생 영역에서 양손/오른손/왼손, 원래 템포의 25~150% 속도, 시작 전 한 마디 카운트, 메트로놈을 선택할 수 있습니다. 구간 반복을 켜고 시작·끝 마디를 정하면 해당 구간을 정지할 때까지 반복합니다. 반복 위치에 맞춰 악보 페이지도 되돌아갑니다. 시작 카운트와 메트로놈은 마디의 박자표를 따르며, 설정은 재생을 정지한 뒤 바꿀 수 있습니다. 실제 재생 속도는 원래 BPM × 속도 비율입니다.

## GitHub source backup

This is the current authored source snapshot from Sites commit fa9e5ada7caaec99c2e1f864e3d7613c639ca98b. Model binaries, private test images, generated builds and credentials are excluded. The model preparation script restores the exact checkpoint assets required for browser recognition. The existing Sites project ID in .openai/hosting.json is retained for deployment continuity.
