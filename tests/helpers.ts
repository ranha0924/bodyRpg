import { normalizeLandmarks } from '../src/vision/normalize';
import type { NormFrame, RawLandmark } from '../src/vision/types';
import { GestureEngine } from '../src/vision/gestures/engine';
import type { GestureEvent } from '../src/vision/gestureBus';
import { defaultThresholds } from '../src/config/gestureThresholds';

export interface Fixture {
  fps: number;
  frames: RawLandmark[][];
}

export function toNormFrames(fx: Fixture): NormFrame[] {
  const out: NormFrame[] = [];
  fx.frames.forEach((lm, i) => {
    const f = normalizeLandmarks(lm, i / fx.fps);
    if (f) out.push(f);
  });
  return out;
}

/** fixture 전체를 GestureEngine에 흘려보내고 발생 이벤트를 수집 */
export function runEngine(fx: Fixture): GestureEvent[] {
  const engine = new GestureEngine({ ...defaultThresholds });
  const events: GestureEvent[] = [];
  for (const f of toNormFrames(fx)) events.push(...engine.push(f));
  return events;
}
