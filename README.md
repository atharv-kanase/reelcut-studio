# Reelcut Studio

Turn the timing of a reference video into a reusable template. Drop in your own clips, adjust the cuts and text, add a soundtrack, and export an MP4. Everything runs in your browser.

**[Open Reelcut Studio](https://reelcut-studio-7m4k.vercel.app/)** · [Run locally](#run-locally) · [Contribute](#contributing)

No account or installation required. Start with **Upload reel**, or pick **Living.**, **Quick cuts** or **Slow drift** under **Templates** to try an edit without a reference.

<details>
<summary>Watch the 18-second Living. sample edit (silent GIF, 5 MB)</summary>

![Living. sample edit showing timed captions and cuts between travel shots](docs/living.gif)

</details>

## Make your first edit

1. **Choose a reference.** Tap **Upload reel** and select a video or screen recording you have permission to use. Trim away app menus and extra footage first. Use a file your browser can play, between 0.35 seconds and 3 minutes long. The sliders next to Upload reel control cut sensitivity and English text detection.
2. **Check the timing.** Play the template with the sample shots. Move the playhead to a missed cut and tap **Split**. Select a shot and use **Merge next** to remove an extra cut.
3. **Add your footage.** Tap **Add videos** and choose one video long enough to cover all open shots, or select separate clips in order. Reelcut automatically divides a long video across the slots. **Replace clip** changes just the selected shot. Each slot keeps its own timing and effects. Use **Effects → Auto match** to undo an effect override. A short clip holds its last frame. Review the timeline for leftover sample shots.
4. **Edit the text and sound.** Correct any captions in **Text**. In **Audio**, choose **Add audio** or **Extract from video** to use a soundtrack you have rights to. Adjust its start, volume and fades. The camera audio from your replacement clips stays muted.
5. **Export.** Select **Export**, pick a quality, then choose **Export MP4**. Use **Save MP4** or **Share video** where available.

> **Save before reloading or closing the app.** The bookmark saves a reusable template without media. To reopen the same edit later, choose **Save editable draft** after export. This saves one project in this browser, including your original files, audio source, trims, effects, text, canvas, quality and playhead. Replacing a draft requires confirmation. Open or delete it on the home screen. Clearing site data or losing local storage removes the draft, so keep your originals.

### Continue in Instagram Edits

After export, **Continue in Edits** gives you two ways to transfer your work.

| Option | What you can edit in Edits |
| --- | --- |
| **One video** | Import the finished MP4 as one clip and add more edits. This keeps the soundtrack continuous. |
| **Separate clips** | Trim and reorder numbered MP4s, including the title card where present. They reuse the already encoded frames. Audio is divided at AAC packet boundaries, so you may hear small gaps at joins. |

On iPhone, tap **Share video** or **Share clips** and choose Edits if iOS offers it. Otherwise select **Save Video** or **Save Videos**, then open Edits and choose **Projects → + → Gallery**. Select the saved video or the numbered clips in order. If your browser cannot share multiple files, use **Save individual clips**.

iOS controls the available apps. Reelcut cannot automatically choose Edits or create a native Edits project. Text and effects appear in the transferred picture. Use the Reelcut draft to edit those layers or reopen the original timeline.

### On iPhone

Open [Reelcut in Safari](https://reelcut-studio-7m4k.vercel.app/), tap **Share → Add to Home Screen**, enable **Open as Web App** if shown, then tap **Add**. Launch it from the new icon before saving templates. Safari and the Home Screen app can have separate storage.

### Matching a reference

**Original** keeps the source aspect ratio, including a centered picture inside detected dark borders. To fill a different canvas, choose an aspect ratio in **Canvas**.

Reelcut also includes a measured timing profile for the 18-second **Living.** edit. Matching requires a specific pattern of cuts, picture shape and a black title interval. When recognized, it uses 13 shots, stepped motion in the city sequence, a title card and the final fade. With text detection enabled, it builds nine timed layers from the lettering in your file. The built-in sample remains a separate demonstration.

Where letters can be isolated, Reelcut saves their shapes as transparency masks. This preserves the look of unchanged words without installing a font. Rewriting text uses an approximate font. Compression, low contrast and moving backgrounds can leave imperfect edges. Upload the reference again to analyze it with the updated editor. Older saved templates have no lettering masks.

### How it works and where it can miss

- **Timing.** Reelcut reads frames in order where WebCodecs decoding is supported, with a browser playback fallback. Frame differences and color distributions help identify cuts, flashes, fades and a black title interval.
- **Effects.** Auto match tracks motion across textured areas to estimate zoom, pan and rotation. It also recognizes monochrome shots and samples brightness changes for flashes and fades. A rendered video does not include the original editing controls. Camera movement, subject movement and applied effects can look alike. Custom filters, masks, speed ramps and complex transitions may be missed.
- **Text.** Optional English optical character recognition (OCR) reads visible words. Disable it for a faster scan. It cannot transcribe speech.
- **Formats.** Start with a local MP4, MOV or WebM file. Instagram links and Instagram Edits project files are unsupported. The reference supplies timing, framing, effects and optional text layers. It does not become a video or sound track.
- **Export.** The editor uses WebCodecs for H.264 MP4 at 30 fps, with stereo AAC at 48 kHz when a soundtrack is added. Try 720p first on phones. Higher resolutions (1080p and 4K) depend on browser support and available memory.
- **Privacy and cost.** The browser loads the app, fonts, OCR models and codecs from its host. Analysis, mixing and export use your device. There is no external AI API, token balance or API key required to make edits. The editor does not upload your media. Saved templates include local text masks and settings. Clearing site data removes them. There is no cloud backup or sync.

## Run locally

With Git and Python 3 installed, run the following in a terminal.

```sh
git clone https://github.com/atharv-kanase/reelcut-studio.git
cd reelcut-studio
python -m http.server 8844 --bind 127.0.0.1 --directory public
```

Open [http://127.0.0.1:8844](http://127.0.0.1:8844/). If needed, replace `python` with `python3` or the Windows `py` launcher. The `public/` directory includes the runtime dependencies. No API keys or build step are required.

### Deploy your own copy

Fork the repository and import the fork into Vercel. Choose **Other** as the framework, keep the repository root, and leave the build command empty. [vercel.json](vercel.json) sets the output directory to `public`. For other static hosts, serve the contents of `public/` at the site root over HTTPS.

## Contributing

[Open an issue](https://github.com/atharv-kanase/reelcut-studio/issues) with your browser, device, steps to reproduce and expected result. For export issues, include the selected quality and input format. Avoid sharing private recordings.

For a pull request, work on a branch in your fork. Run `node --test` with a recent Node.js release and describe what you tried in a browser. For timeline or export changes, check the sample, replace a shot, add audio, export at 720p and play the saved file.

| Area | Files |
| --- | --- |
| Reference analysis, motion and text recognition | [analyze.js](public/analyze.js), [composition.js](public/composition.js), [match.js](public/match.js), [scan-source.js](scan-source.js) |
| Home and preset gallery | [home.js](public/home.js), [home.css](public/home.css) |
| Template storage and controls | [studio.js](public/studio.js), [editor.js](public/editor.js) |
| Frame timing and canvas drawing | [timeline.js](public/timeline.js), [render.js](public/render.js) |
| MP4 export and audio | [encode.js](public/encode.js), [audio-source.js](audio-source.js) |
| Sharing and local draft recovery | [handoff.js](public/handoff.js), [draft.js](public/draft.js) |
| Automated tests | [editor.test.cjs](test/editor.test.cjs) |

<details>
<summary>Rebuild the audio and video analysis bundles</summary>

Only needed when changing these modules or their dependencies. Run from the repository root with Node.js and npm installed.

```sh
npm install --no-save --package-lock=false esbuild@0.28.2 mediabunny@1.66.8 @mediabunny/aac-encoder@1.66.8
npx esbuild audio=audio-source.js scan=scan-source.js --bundle --minify --format=esm --splitting --outdir=public/lib --out-extension:.js=.mjs --chunk-names=shared/[hash]
```

Build both entry points together so they use the same Mediabunny instance. Commit the two bundles and their referenced chunks in `public/lib/shared` with source changes. Keep the bundled license notices up to date.

</details>

## License

Reelcut Studio's original code and documentation are available under the [MIT License](LICENSE). The [third-party notices](THIRD_PARTY.md) cover the sample photography, fonts, libraries and language data.
