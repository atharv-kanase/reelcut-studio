# Reelcut Studio

Personal, browser-based video editor. Run `python -m http.server 8844 --directory public` and open http://localhost:8844. The public directory is prebuilt. Vercel serves it from main. The production alias redirects to the Vercel-protected branch domain for this project.

Select New Reel to analyze an MP4, MOV or screen recording that your browser can play. Use a trimmed reference under three minutes. The detector uses frame differences, color distributions and an adaptive threshold. It estimates cuts, flashes, fades and one black title interval. English OCR samples representative frames with Tesseract. Quick cuts, transitions and text may need corrections. The reference is never copied into an export.

Clips, sound and generated MP4s remain in browser memory. Save stores text, effects, format and timing in local storage. Closing the tab drops media. The editor does not retrieve Instagram links or create Instagram Edits projects.

The client uses Canvas, Web Audio, WebCodecs, mp4-muxer, Tesseract.js 6 with English language data, and Mediabunny 1.66.8 with an AAC encoder fallback. Audio is encoded as stereo AAC at 48 kHz. To rebuild the bundled audio module use esbuild with audio-source.js, --bundle --format=esm --minify --outfile=public/lib/audio.mjs after installing mediabunny and @mediabunny/aac-encoder at 1.66.8. Library licenses and AAC source information are in public/lib. Sample photos are linked in Help. Tests run with node --test.

On iPhone, use Safari and Add to Home Screen. Vercel sign-in may be required. Choose 720p if the browser runs low on memory. 4K depends on hardware and browser support.
