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

Playback uses one reusable AudioContext, verifies that the context is running after a user gesture, and reports blocked/interrupted output instead of silently advancing. Playback uses the previous real-time Web Audio scheduler with a 700ms look-ahead window. Full-passage OfflineAudioContext preparation and native-buffer looping have been reverted at the user’s request. Volume, an output-level meter and a test-tone button are provided. The sound is synthesized. Invalid note times are reported explicitly.

Imported scores render as A4 pages with previous/next and a page selector. Only the selected page is displayed. Automatic page following uses the audio clock and the actual engraved measure-to-page layout, mapped back to the playback timeline. Cursor updates move forward incrementally and align underfull measures to avoid timing drift. Manual page navigation during playback disables following until it is re-enabled. Original reference images also show one page at a time and follow source-page markers during playback. Image export still saves all pages.

Checks: node tests/piano-player.test.cjs and node tests/page-follow.test.cjs. The PCM render test verifies a finite, non-zero audible waveform and a silent release tail; it does not assert the user device or browser tab is unmuted.

## 연습 도구

재생 영역에서 양손/오른손/왼손, 원래 템포의 25~150% 속도, 시작 전 한 마디 카운트, 메트로놈을 선택할 수 있습니다. 구간 반복을 켜고 시작·끝 마디를 정하면 해당 구간을 정지할 때까지 반복합니다. 반복 위치에 맞춰 악보 페이지도 되돌아갑니다. 시작 카운트와 메트로놈은 마디의 박자표를 따르며, 설정은 재생을 정지한 뒤 바꿀 수 있습니다. 실제 재생 속도는 원래 BPM × 속도 비율입니다.

## 악보 보관함 · 운지/메모 · 건반

- 악보 보관함은 IndexedDB에 곡별 악보와 원본 이미지/PDF Blob을 저장합니다. 새 곡 저장, 명시적인 덮어쓰기, 제목 검색, 열기와 삭제를 지원합니다. 같은 기기/브라우저에서 유지되며 계정 간 동기화는 제공하지 않습니다. 브라우저 데이터 삭제 전에 JSON/MusicXML 파일도 보관하세요. 전체 초기화는 현재 작업만 비우며 보관한 곡은 유지합니다.
- ‘손가락 번호 · 메모’에서 마디를 선택하고 음표별 1~5번 운지 및 마디 메모(최대 200자)를 입력합니다. 직접 작성한 악보는 JSON에, 가져온 악보는 MusicXML 기술 기호와 방향 텍스트에 반영하며 이미지 내보내기에도 포함됩니다.
- 재생 건반은 88건반(A0~C8)에서 오른손(녹색), 왼손(파란색), 같은 음의 양손(보라색)을 표시합니다. 화음·임시표·붙임줄·손 선택을 반영하고 시작 카운트 및 정지 중에는 강조하지 않습니다.
- 추가 검증: node tests/library-annotations.test.cjs 및 node tests/studio-library.test.cjs. 테스트는 임시 IndexedDB 및 DOM에서 실행하며 실제 브라우저의 저장된 곡을 변경하지 않습니다.

## 연습 위치 기억과 악보 편집 확장

- 곡 ID별로 마지막 박자/마디, 악보 페이지, BPM, 속도 비율, 손 선택, 반복 범위, 메트로놈과 카운트 설정을 기억합니다. 2초 주기와 정지/페이지 종료 시 작은 위치 정보만 저장합니다. 같은 브라우저에서 다시 열면 복원되며 ‘이어 재생’으로 마지막 위치부터 재생합니다. 반복 모드에서 이어 재생하면 저장된 반복 구간의 시작부터 재생합니다.
- ‘음표 · 쉼표 · 화음’에서 음높이/임시표, 32분음표~겹온음표 및 점음표 길이, 음표/쉼표 전환, 화음 추가/개별 음 삭제를 지원합니다. 화음 전체의 길이를 함께 바꾸며 짧아진 자리는 쉼표로 채웁니다. 늘릴 때는 뒤의 쉼표를 사용하고 소리 나는 음과의 겹침이나 마디 초과를 거부합니다. 편집 시 관련 붙임줄을 정리하고, 다른 손/성부의 시작 시각, 박자표, 원본 지시문을 보존합니다. 수정은 실행 취소할 수 있습니다.
- 재생 엔진은 사용자 요청으로 음원 전체 사전 준비 방식을 취소하고 이전의 실시간 예약 방식으로 복원했습니다. 연습 위치 기억, 악보 편집과 화면 갱신 캐시는 유지합니다.
- 음원 전체를 미리 만들지 않으므로 사전 렌더링에 따른 20분 제한도 제거했습니다. 실제 출력은 브라우저 AudioContext의 샘플레이트를 사용합니다.
- 검증: node tests/score-edit.test.cjs (성부/양손/쉼표/화음/길이/분해능/붙임줄/위치 저장), node tests/piano-player.test.cjs (실제 PCM, 실시간 예약, 반복과 음색 선택), node tests/studio-library.test.cjs (실제 React 컨트롤, 새로고침 후 속도·위치 복원, 음표 편집과 실행 취소).

## 선택 가능한 피아노 음색

‘피아노 음색’에서 클래식(기존 음색), 소프트 펠트(따뜻한 저배음), 브라이트(밝고 빠른 고배음), 드림 피아노(은은한 코러스와 긴 잔향) 중 선택할 수 있습니다. 모두 직접 합성한 피아노 계열 음색이며 별도의 샘플/모델 다운로드는 없습니다. 선택은 이 브라우저에 기억됩니다. 정지한 상태에서 음색을 바꾸고 ‘음색 미리 듣기’를 누르면 짧은 아르페지오와 화음으로 비교할 수 있습니다. 미리 듣기와 곡 재생은 같은 음색 설정을 사용하며 메트로놈 소리는 일정하게 유지합니다.

### 추가 감성 음색

기존 4종에 문라이트(부드러운 발라드), 벨벳 그랜드(풍성한 배음), 별빛 셀레스타(영롱한 오르골), 오로라(느린 어택과 은은한 코러스)를 더해 총 8종입니다. 모두 직접 합성한 음색입니다. 음색 미리 듣기는 같은 짧은 창작 멜로디와 왼손 반주를 사용합니다. 기존 실시간 재생 엔진은 그대로 유지합니다.

## 악보 하단 여백

A4 기준 페이지 구분과 마디 배치는 유지하면서 SVG의 실제 그려진 영역 아래에 28px 여유만 남깁니다. 낮은 음표·페달·가사 등을 포함한 전체 경계를 사용하며, 화면과 PNG 내보내기에 동일하게 적용합니다. 폭이나 악보 좌표는 바꾸지 않아 재생 커서와 페이지 따라가기는 그대로 동작합니다. 경계를 읽을 수 없는 경우 원래 크기를 유지합니다. 검증: node tests/compact-score-page.test.cjs.

## GitHub source backup

This is the current authored source snapshot from Sites commit 0b7d868b50b55fbbcacc32ea2af2e3fe9065a68f. Model binaries, private test images, generated builds and credentials are excluded. The model preparation script restores the exact checkpoint assets required for browser recognition. The existing Sites project ID in .openai/hosting.json is retained for deployment continuity.
