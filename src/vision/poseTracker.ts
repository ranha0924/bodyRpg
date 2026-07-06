import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { gestureBus } from './gestureBus';
import { GestureEngine } from './gestures/engine';
import { normalizeLandmarks } from './normalize';
import type { NormFrame, RawLandmark } from './types';

/**
 * 웹캠 + PoseLandmarker 루프. Phaser를 모른다 (CLAUDE.md 규칙 1) —
 * 판정 결과는 gestureBus로만 내보낸다.
 * 인식 루프는 requestVideoFrameCallback 기반으로 게임 루프와 완전 분리 (규칙 2).
 */

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
// full 모델: lite보다 손목 추적 정확도가 눈에 띄게 좋다 (GPU delegate면 실시간 충분)
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';

export interface PoseTrackerHandle {
  video: HTMLVideoElement;
  stop(): void;
}

export interface PoseTrackerOptions {
  /** 스켈레톤 렌더 등 디버그용 콜백 (M0 페이지) */
  onFrame?: (landmarks: RawLandmark[] | null, frame: NormFrame | null) => void;
}

let singleton: PoseTrackerHandle | null = null;

export function isPoseTrackerRunning(): boolean {
  return singleton !== null;
}

export async function startPoseTracker(opts: PoseTrackerOptions = {}): Promise<PoseTrackerHandle> {
  if (singleton) return singleton;

  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 640, height: 480, facingMode: 'user' },
    audio: false,
  });
  const video = document.createElement('video');
  video.playsInline = true;
  video.muted = true;
  video.srcObject = stream;
  await video.play();

  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  let landmarker: PoseLandmarker;
  try {
    landmarker = await PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numPoses: 1,
    });
  } catch {
    // GPU delegate 실패 시 CPU 폴백
    landmarker = await PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numPoses: 1,
    });
  }

  const engine = new GestureEngine();
  let stopped = false;
  let lastTs = -1;
  const t0 = performance.now();

  const process = (nowMs: number) => {
    if (stopped) return;
    // detectForVideo 타임스탬프는 단조 증가 필수
    const ts = Math.max(nowMs, lastTs + 1);
    lastTs = ts;
    try {
      const res = landmarker.detectForVideo(video, ts);
      const lm = (res.landmarks?.[0] as RawLandmark[] | undefined) ?? null;
      let frame: NormFrame | null = null;
      if (lm) {
        frame = normalizeLandmarks(lm, (nowMs - t0) / 1000);
        if (frame) for (const e of engine.push(frame)) gestureBus.emit(e);
      }
      opts.onFrame?.(lm, frame);
    } catch (err) {
      console.warn('[poseTracker] detect 실패:', err);
    }
    schedule();
  };

  const schedule = () => {
    if (stopped) return;
    const v = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number) => void) => void;
    };
    if (typeof v.requestVideoFrameCallback === 'function') {
      v.requestVideoFrameCallback((now) => process(now));
    } else {
      requestAnimationFrame((now) => process(now));
    }
  };
  schedule();

  singleton = {
    video,
    stop() {
      stopped = true;
      stream.getTracks().forEach((tr) => tr.stop());
      landmarker.close();
      singleton = null;
    },
  };
  return singleton;
}
