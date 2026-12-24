# Third-party notices

The [MIT license](LICENSE) covers Reelcut Studio's original work. The following components retain their upstream licenses. The shipped files and notices are in [public/lib](public/lib).

## Video and audio

| Component | License and source |
| --- | --- |
| [mp4-muxer 5.2.2](https://www.npmjs.com/package/mp4-muxer/v/5.2.2) | [MIT](public/lib/mp4-muxer-LICENSE.txt) |
| Mediabunny 1.66.8 | [MPL 2.0](public/lib/mediabunny-LICENSE.txt) · [Source package](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz) |
| @mediabunny/aac-encoder 1.66.8 | [MPL 2.0](public/lib/aac-LICENSE.txt) · [Source package](https://registry.npmjs.org/@mediabunny/aac-encoder/-/aac-encoder-1.66.8.tgz) |
| FFmpeg AAC encoder in the WebAssembly fallback | [LGPL 2.1 or later](public/lib/licenses/ffmpeg/COPYING.LGPLv2.1) · [FFmpeg notices](public/lib/licenses/ffmpeg/LICENSE.md) · [Source revision](https://github.com/FFmpeg/FFmpeg/tree/60a2818f76dcd1fee3155b1791304af104a0fc1b) |

The [AAC package notes](public/lib/aac-readme.md) identify the FFmpeg source, bridge, compiler and rebuild commands. To replace the bundled encoder, rebuild the package following those instructions and use your modified package when [bundling the audio module](README.md#contributing). [esbuild](https://github.com/evanw/esbuild) is a build tool.

## Text recognition and typography

- [Tesseract.js 6.0.1](https://www.npmjs.com/package/tesseract.js/v/6.0.1) and [Tesseract.js Core 6.1.2](https://www.npmjs.com/package/tesseract.js-core/v/6.1.2) use Apache 2.0. See the [library license](public/lib/tesseract.js-LICENSE.txt), [core license](public/lib/tesseract.js-core-LICENSE.txt), [browser bundle notices](public/lib/tesseract.min.js.LICENSE.txt) and [worker notices](public/lib/worker.min.js.LICENSE.txt).
- The [English model](https://github.com/tesseract-ocr/tessdata_fast) uses [Apache 2.0](public/lib/tesseract.js-core-LICENSE.txt). Reelcut ships `4.0.0_best_int/eng.traineddata.gz` from [@tesseract.js-data/eng 1.0.0](https://www.npmjs.com/package/@tesseract.js-data/eng/v/1.0.0).
- [Inter](https://github.com/rsms/inter) by the Inter Project Authors uses the [SIL Open Font License 1.1](public/lib/inter-LICENSE.txt). The font files come from [@fontsource/inter 5.3.2](https://www.npmjs.com/package/@fontsource/inter/v/5.3.2).

## Sample photography

The files in [public/images](public/images) and the photographs in the [Living. preview](docs/living.gif) are used under the [Unsplash License](https://unsplash.com/license). Each link opens the original photo page and photographer credit.

| Sample file | Photo |
| --- | --- |
| [1.jpg](public/images/1.jpg) | [a person looking out of a train window](https://unsplash.com/photos/a-person-looking-out-of-a-train-window-GQYPMTHUjbU) |
| [2.jpg](public/images/2.jpg) | [silhouette of person on mountain under clear blue sky](https://unsplash.com/photos/silhouette-of-person-on-mountain-under-clear-blue-sky-gahPpU_r9-Q) |
| [3.jpg](public/images/3.jpg) | [a person with a backpack looking at the sunset](https://unsplash.com/photos/a-person-with-a-backpack-looking-at-the-sunset-hxR_hAnZLM8) |
| [4.jpg](public/images/4.jpg) | [a man standing on top of a mountain at sunset](https://unsplash.com/photos/a-man-standing-on-top-of-a-mountain-at-sunset-6-Rx70iv6fQ) |
| [5.jpg](public/images/5.jpg) | [a man walking down an alley way at night](https://unsplash.com/photos/a-man-walking-down-an-alley-way-at-night-PqW4IjnuNRU) |
| [6.jpg](public/images/6.jpg) | [people crossing tokyo crosswalk](https://unsplash.com/photos/people-crossing-tokyo-crosswalk-Iu4aaGvNrgs) |
| [7.jpg](public/images/7.jpg) | [brooklyn bridge and nyc skyline at sunset](https://unsplash.com/photos/brooklyn-bridge-and-nyc-skyline-at-sunset-7aGhY8yyHLU) |
| [8.jpg](public/images/8.jpg) | [man standing on green grass in front green trees field near mountains](https://unsplash.com/photos/man-standing-on-green-grass-in-front-green-trees-field-near-mountains-HTs3iPHpPZs) |
| [9.jpg](public/images/9.jpg) | [person walking on rocky forest path](https://unsplash.com/photos/person-walking-on-rocky-forest-path-46gPlblkRSI) |
| [10.jpg](public/images/10.jpg) | [a person standing on a road with trees on either side of it](https://unsplash.com/photos/a-person-standing-on-a-road-with-trees-on-either-side-of-it-LSQgXgbwIm8) |
| [11.jpg](public/images/11.jpg) | [a man walking down a dirt road next to a forest](https://unsplash.com/photos/a-man-walking-down-a-dirt-road-next-to-a-forest-B-qs23wzOYQ) |
| [12.jpg](public/images/12.jpg) | [a person looking out over a city](https://unsplash.com/photos/a-person-looking-out-over-a-city-C9HqBpQzyds) |
| [13.jpg](public/images/13.jpg) | [two people walking in a park at sunset](https://unsplash.com/photos/two-people-walking-in-a-park-at-sunset-L7wytL7aTvA) |
