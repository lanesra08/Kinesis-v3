/**
 * Input validation and media-event helpers for Kinesis video tracking.
 * This module has no browser imports, so its validation and event handling
 * can be tested with Node's built-in test runner.
 */

const ALLOWED_MODELS = new Set(['full']);

function requireNumber(value, name, min, max) {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${name} must be a number between ${min} and ${max}.`);
  }
}

/** Validate user-supplied video and tracking options before allocating browser resources. */
export function validateTrackingOptions(file, options = {}) {
  const {
    fps = 30,
    model = 'full',
    height = 1.78,
    start = 0,
    end = null,
    hfov = 60,
  } = options ?? {};

  if (!file || typeof file !== 'object' || !Number.isFinite(file.size) || file.size <= 0) {
    throw new TypeError('Choose a non-empty video file.');
  }
  if (typeof file.type === 'string' && file.type && !file.type.startsWith('video/')) {
    throw new TypeError('The selected file is not a video. Choose an MP4, MOV or WebM file.');
  }

  requireNumber(fps, 'Frame rate', 10, 120);
  if (!ALLOWED_MODELS.has(model)) {
    throw new RangeError('Pose model must be full.');
  }
  requireNumber(height, 'Athlete height (metres)', 0.5, 2.6);
  requireNumber(start, 'Start time', 0, Number.MAX_SAFE_INTEGER);
  requireNumber(hfov, 'Camera field of view', 10, 150);

  if (end !== null) {
    requireNumber(end, 'End time', 0, Number.MAX_SAFE_INTEGER);
    if (end - start < 0.5) {
      throw new RangeError('Choose at least half a second of video.');
    }
  }

  return { fps, model, height, start, end, hfov };
}

export function createTrackingAbortError() {
  const error = new Error('Tracking cancelled.');
  error.name = 'AbortError';
  return error;
}

/** Wait for the first decoded frame, removing every listener on success, error or cancellation. */
export function waitForVideoData(video, { signal } = {}) {
  if (signal?.aborted) return Promise.reject(createTrackingAbortError());
  if (video.readyState >= 2) return Promise.resolve();

  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      video.removeEventListener('loadeddata', onLoaded);
      video.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
    };
    const finish = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      error ? reject(error) : resolve();
    };
    const onLoaded = () => finish();
    const onError = () => finish(new Error('This video format could not be decoded by the browser. Try an MP4 (H.264) or WebM file.'));
    const onAbort = () => finish(createTrackingAbortError());

    video.addEventListener('loadeddata', onLoaded);
    video.addEventListener('error', onError);
    signal?.addEventListener('abort', onAbort, { once: true });

    // Recheck after listeners are attached to avoid missing a fast loadeddata event.
    if (video.readyState >= 2) finish();
  });
}

/** Seek a video element without leaking one error listener per frame or hanging on an unchanged timestamp. */
export function seekVideo(video, time, { signal } = {}) {
  if (!Number.isFinite(time) || time < 0) {
    return Promise.reject(new RangeError('Video seek time must be a non-negative number.'));
  }
  if (signal?.aborted) return Promise.reject(createTrackingAbortError());
  if (!video.seeking && Number.isFinite(video.currentTime) && Math.abs(video.currentTime - time) < 1e-6) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
    };
    const finish = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      error ? reject(error) : resolve();
    };
    const onSeeked = () => finish();
    const onError = () => finish(new Error('The browser could not seek to the requested video frame.'));
    const onAbort = () => finish(createTrackingAbortError());

    video.addEventListener('seeked', onSeeked);
    video.addEventListener('error', onError);
    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      video.currentTime = time;
      // A browser may complete a no-op seek without dispatching a seeked event.
      if (!video.seeking && Number.isFinite(video.currentTime) && Math.abs(video.currentTime - time) < 1e-6) {
        queueMicrotask(onSeeked);
      }
    } catch (error) {
      finish(error);
    }
  });
}
