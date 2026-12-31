# kinesis-pose

Turn [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) pose landmarks into steady 3D
joints and joint angles. It runs in the browser or Node, and sends nothing anywhere.

Raw landmarks jitter, swap left and right, change limb length from frame to frame and float above the floor. This library
fixes those first, then measures. Where one camera can't measure something, it gives `null` instead of a wrong number.

```js
import { analysePose } from 'kinesis-pose';

// results: one PoseLandmarker result per frame, in order, null where nobody was found
const run = analysePose(results, { fps: 30, personHeight: 1.75, videoWidth: 1280, videoHeight: 720 });

Math.max(...run.measurements.kneeBend.left); // deepest left knee bend, in degrees
run.camera;                                  // 'side', 'angled' or 'front-or-back'
run.warnings;                                // what to fix when filming again
```

It works on a finished clip, not frame by frame, because it uses what happens before and after each moment.

## What you get

| Field | Meaning |
|---|---|
| `times` | Seconds, one per output frame |
| `measurements` | `kneeBend`, `hipBend`, `ankleBend`, `kneeInOut`, `armRaise`, `elbowBend`, `footSpeed` (each `{ left, right }`), and `trunkLeanForward`, `trunkLeanSideways`, `balancePointHeight`, `bodySpeed` |
| `joints` | 3D positions in metres, with the floor at `y = 0` |
| `onGround` | Whether each foot is on the floor |
| `camera`, `warnings` | Which side it was filmed from, and problems with the clip |

`MEASUREMENTS` has a label, unit and plain explanation for each measurement.

## Accuracy

These are estimates from one camera. In simulated tests, joint angles are about ±6° from the side and ±11° from other
views, and real footage can be worse. See the [full table](https://github.com/lanesra08/Kinesis-v3#how-accurate-is-it).
Not for diagnosis or predicting injury.

## Licence

[MIT](LICENSE): use it in any app, including paid and closed ones. This covers `lib/` and the source files it is built
from: `src/tracking.js`, `src/tracking-config.js`, `src/analysis.js`, `src/body.js`, `src/quality.js` and `src/learn.js`.
The Kinesis app around it is GNU AGPL v3 or later.
