import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTrackingAbortError,
  seekVideo,
  validateTrackingOptions,
  waitForVideoData,
} from '../src/video-input.js';

const validFile = { size: 1024, type: 'video/mp4', name: 'movement.mp4' };

class MockVideo extends EventTarget {
  constructor() {
    super();
    this.readyState = 0;
    this.seeking = false;
    this._currentTime = 0;
    this.listenerCounts = new Map();
  }

  addEventListener(type, listener, options) {
    this.listenerCounts.set(type, (this.listenerCounts.get(type) ?? 0) + 1);
    super.addEventListener(type, listener, options);
  }

  removeEventListener(type, listener, options) {
    this.listenerCounts.set(type, Math.max(0, (this.listenerCounts.get(type) ?? 0) - 1));
    super.removeEventListener(type, listener, options);
  }

  get currentTime() {
    return this._currentTime;
  }

  set currentTime(value) {
    this._currentTime = value;
    this.seeking = true;
    queueMicrotask(() => {
      this.seeking = false;
      this.dispatchEvent(new Event('seeked'));
    });
  }
}

test('accepts a valid video and returns normalised defaults', () => {
  assert.deepEqual(validateTrackingOptions(validFile), {
    fps: 30, model: 'full', height: 1.78, start: 0, end: null, hfov: 60,
  });
});

test('allows an empty MIME type when the browser can identify the video by its contents', () => {
  assert.equal(validateTrackingOptions({ ...validFile, type: '' }).fps, 30);
});

test('rejects an empty file and a non-video MIME type', () => {
  assert.throws(() => validateTrackingOptions({ size: 0, type: 'video/mp4' }), /non-empty video/i);
  assert.throws(() => validateTrackingOptions({ size: 10, type: 'application/pdf' }), /not a video/i);
});

test('rejects invalid frame rates, models, athlete heights and camera fields of view', () => {
  assert.throws(() => validateTrackingOptions(validFile, { fps: 0 }), /Frame rate/i);
  assert.throws(() => validateTrackingOptions(validFile, { fps: 240 }), /Frame rate/i);
  assert.throws(() => validateTrackingOptions(validFile, { model: 'unknown' }), /Pose model/i);
  assert.throws(() => validateTrackingOptions(validFile, { model: 'lite' }), /Pose model/i);
assert.throws(() => validateTrackingOptions(validFile, { model: 'heavy' }), /Pose model/i);
  assert.throws(() => validateTrackingOptions(validFile, { height: 0.2 }), /Athlete height/i);
  assert.throws(() => validateTrackingOptions(validFile, { hfov: 180 }), /field of view/i);
});

test('rejects negative starts and clips shorter than half a second', () => {
  assert.throws(() => validateTrackingOptions(validFile, { start: -1 }), /Start time/i);
  assert.throws(() => validateTrackingOptions(validFile, { start: 2, end: 2.2 }), /half a second/i);
});

test('waitForVideoData resolves when the first frame is ready and removes listeners', async () => {
  const video = new MockVideo();
  const waiting = waitForVideoData(video);
  video.readyState = 2;
  video.dispatchEvent(new Event('loadeddata'));
  await waiting;
  assert.equal(video.listenerCounts.get('loadeddata'), 0);
  assert.equal(video.listenerCounts.get('error'), 0);
});

test('seekVideo resolves immediately when already at the requested time', async () => {
  const video = new MockVideo();
  video._currentTime = 1;
  await seekVideo(video, 1);
  assert.equal(video.listenerCounts.get('seeked') ?? 0, 0);
});

test('seekVideo cleans up listeners after a successful seek', async () => {
  const video = new MockVideo();
  await seekVideo(video, 1.5);
  assert.equal(video.currentTime, 1.5);
  assert.equal(video.listenerCounts.get('seeked'), 0);
  assert.equal(video.listenerCounts.get('error'), 0);
});

test('seekVideo rejects on a media error and removes listeners', async () => {
  const video = new MockVideo();
  const waiting = seekVideo(video, 2);
  video.dispatchEvent(new Event('error'));
  await assert.rejects(waiting, /could not seek/i);
  assert.equal(video.listenerCounts.get('seeked'), 0);
  assert.equal(video.listenerCounts.get('error'), 0);
});

test('seekVideo supports cancellation and removes listeners', async () => {
  const video = new MockVideo();
  const controller = new AbortController();
  const waiting = seekVideo(video, 2, { signal: controller.signal });
  controller.abort();
  await assert.rejects(waiting, { name: 'AbortError', message: 'Tracking cancelled.' });
  assert.equal(video.listenerCounts.get('seeked'), 0);
  assert.equal(video.listenerCounts.get('error'), 0);
});

test('tracking cancellation uses a standard AbortError name', () => {
  assert.equal(createTrackingAbortError().name, 'AbortError');
});
