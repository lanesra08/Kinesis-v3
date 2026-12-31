# Kinesis

Load a video of someone moving. See the movement in 3D, read the joint angles, and compare it with another clip.
It runs in your browser: the video never leaves your device.

**[Try it now](https://elitegradesocial.github.io/Kinesis-v2/)** – nothing to install.

![A football kick in Kinesis: the athlete in 3D beside a table of joint angles](docs/kick.png)

Kinesis is for coaches, students and anyone curious about how people move, without a motion lab.

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/lanesra08/Kinesis-v3.git
cd Kinesis-v3
npm install
npm run setup:tracking   # once: fetches Google's pose model (about 9 MB)
npm run dev              # then open http://localhost:5188
```

You can explore the 12 built-in examples (7 real motion-capture clips and 5 example movements) before loading a video.

## What it does

- **3D from one video.** Tracks the body with an ordinary phone video and shows it beside the footage.
- **Joint angles.** Knee, hip, ankle, elbow, shoulder and trunk, at every moment and as a graph.
- **Compare.** Puts a second clip over the first, lined up from start to finish.
- **Spreadsheet.** Downloads every measurement as a CSV file.

![Two kicks compared as skeletons](docs/compare.png)

For the best result, read the [filming guide](docs/FILMING-GUIDE.md).

## How accurate is it?

These are estimates from a single camera, not lab measurements.

`npm run accuracy` films 12 known movements with a simulated camera, adds typical tracking errors, and measures how
far off Kinesis is:

| Camera | Joint angles | Knee in / out | Foot on or off the ground |
|---|---|---|---|
| From the side | ±6° | not measured | right in 75% of frames |
| From the front | ±11°; knee, hip and ankle left blank | ±2° | 83% |
| At an angle | ±11° | ±2° | 76% |
| From behind | ±10°; knee, hip and ankle left blank | ±2° | 80% |

Real footage can be worse. In one check with the real pose model and a computer-made squat of 112° knee bend, the
side view read 95–106° and the front view only 72–75°. That is why Kinesis leaves knee, hip and ankle bend, and balance
point height, blank on videos filmed from the front or back. Film from the side to measure them.
From the side, the 3D figure can also lean towards or away from the camera when the athlete doesn't, because one camera
can't see depth. For the same reason, one foot can look several centimetres higher than the other from the front.

Kinesis is not a medical device. It doesn't diagnose anything or predict injury.

## Use it in your own app

The engine behind Kinesis is a small library. Give it MediaPipe pose results and it returns steady 3D joints, joint angles
and foot contacts, with `null` where one camera can't measure something. See [`lib`](lib/README.md).

```js
const run = analysePose(results, { fps: 30, personHeight: 1.75, videoWidth: 1280, videoHeight: 720 });
run.measurements.kneeBend.left; // degrees, one value per frame
```

## Tried it?

[Tell me what worked and what didn't](https://github.com/lanesra08/Kinesis-v3/issues/new/choose). Reports from real training sessions decide what gets fixed next.

## Privacy

Everything is worked out on your device. Nothing is saved: closing the page forgets the video and its results. The
page is also blocked from contacting any other site. Get permission before filming someone, and a parent's or
guardian's permission for anyone under 18.

## How the code fits together

| File | Job |
|---|---|
| `src/tracking.js` | Video to 3D joints: MediaPipe, then smoothing, steady bone lengths, floor level and foot contacts |
| `src/analysis.js` | Joints to angles, speeds and key moments |
| `src/library.js`, `src/clips.js` | The built-in examples, comparing and the CSV file |
| `src/viewer.js`, `src/body3d.js` | The 3D view |
| `src/main.js` | The page |
| `lib/` | The engine as a library |

`npm test` runs the tests. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to help.

## Licence

**The app** is [GNU AGPL v3](LICENSE) or later: if you run a changed version for other people, you must share its source.
**The library** in `lib/`, and the source files it is built from, are also available under [MIT](lib/LICENSE), so you can use
it in any app. The [library's page](lib/README.md#licence) lists those files. Other
people's work used here is listed in [NOTICE.md](NOTICE.md).

This repository contains the open-source Kinesis application.
