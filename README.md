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
3. **Add your footage.** Tap **Add videos** to fill the slots in order. **Replace clip** changes just the selected shot. Each slot applies its own timing and effects, even when you move a clip. Use **Effects → Auto match** to restore detected effects after a manual override. A short clip holds its last frame. Review the timeline for leftover sample shots.
4. **Edit the text and sound.** Correct any captions in **Text**. In **Audio**, choose **Add audio** or **Extract from video** to use a soundtrack you have rights to. Adjust its start, volume and fades. The camera audio from your replacement clips stays muted.
5. **Export.** Select **Export**, pick a quality, then choose **Export MP4**. Use **Save MP4** or **Share video** where available.

> **Export before reloading or closing the app.** The bookmark button saves the template's timing, text, layout and effects in this browser. It leaves out your video and audio files. Reopen the template and add media again to make another edit.

### On iPhone

Open [Reelcut in Safari](https://reelcut-studio-7m4k.vercel.app/), tap **Share → Add to Home Screen**, enable **Open as Web App** if shown, then tap **Add**. Launch it from the new icon before saving templates. Safari and the Home Screen app can have separate storage.

### How it works and where it can miss

- **Timing.** Reelcut reads frames in order where WebCodecs decoding is supported, with a browser playback fallback. Frame differences and color distributions help identify cuts, flashes, fades and a black title interval.
- **Effects.** Auto match tracks motion across textured areas to estimate zoom, pan and rotation. It also recognizes monochrome shots and samples brightness changes for flashes and fades. A rendered video does not include the original editing controls. Camera movement, subject movement and applied effects can look alike. Custom filters, masks, speed ramps and complex transitions may be missed.
- **Text.** Optional English optical character recognition (OCR) reads visible words. Disable it for a faster scan. It cannot transcribe speech.
- **Formats.** Start with a local MP4, MOV or WebM file. Instagram links and Instagram Edits project files are unsupported. The reference supplies timing and optional text. Its video and sound are never inserted into the output.
- **Export.** The editor uses WebCodecs for H.264 MP4 at 30 fps, with stereo AAC at 48 kHz when a soundtrack is added. Try 720p first on phones. Higher resolutions (1080p and 4K) depend on browser support and available memory.
- **Privacy.** The app processes media on your device without uploading it. Templates are local to the site and browser where you saved them. Clearing site data removes them. There is no cloud backup or sync.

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
| Reference analysis, motion and text recognition | [analyze.js](public/analyze.js), [match.js](public/match.js), [scan-source.js](scan-source.js) |
| Home and preset gallery | [home.js](public/home.js), [home.css](public/home.css) |
| Template storage and controls | [studio.js](public/studio.js), [editor.js](public/editor.js) |
| Frame timing and canvas drawing | [timeline.js](public/timeline.js), [render.js](public/render.js) |
| MP4 export and audio | [encode.js](public/encode.js), [audio-source.js](audio-source.js) |
| Automated tests | [editor.test.cjs](test/editor.test.cjs) |

<details>
<summary>Rebuild the audio and video analysis bundles</summary>

Only needed when changing these modules or their dependencies. Run from the repository root with Node.js and npm installed.

```sh
npm install --no-save --package-lock=false esbuild@0.28.2 mediabunny@1.66.8 @mediabunny/aac-encoder@1.66.8
npx esbuild audio-source.js --bundle --minify --format=esm --outfile=public/lib/audio.mjs
npx esbuild scan-source.js --bundle --minify --format=esm --outfile=public/lib/scan.mjs
```

Include the rebuilt file with source changes and keep the bundled license notices up to date.

</details>

## License

Reelcut Studio's original code and documentation are available under the [MIT License](LICENSE). The [third-party notices](THIRD_PARTY.md) cover the sample photography, fonts, libraries and language data.
