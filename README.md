# Body Knight

웹캠 포즈 인식(MediaPipe Tasks Vision)으로 조작하는 1인칭 보스 러시. Phaser 3 + TypeScript + Vite.

## 실행

```bash
npm install
npm run assets   # (선택) AI 프리렌더 에셋 다운로드 → public/assets/ — 없으면 절차 생성 폴백
npm run dev      # http://localhost:5173  (웹캠은 localhost에서 HTTPS 없이 동작)
npm run test     # Vitest — 제스처 판정기 + 전투 상태머신 단위 테스트
npm run build    # 정적 빌드 (dist/)
```

- `/index.html` — 게임 (Boot → Battle → Result)
- `/m0.html` — M0 제스처 프로토타입 (스켈레톤 + 판정 로그 + 임계값)

## 조작

| 동작 | 제스처 (웹캠) | 키보드 디버그 |
|---|---|---|
| SWING (공격) | 손을 빠르게 휘두르기 | `1` |
| BLOCK (막기) | 양팔 X자 교차, 얼굴~가슴 높이 유지 | `2` (누르는 동안) |
| POTION (회복) | 손을 입가에 0.8초 | `3` |
| DODGE (회피) | 몸을 좌/우로 이동 | `4` (Shift+4 = 왼쪽) |

`F1` = 디버그 패널 토글. 키보드 디버그는 항상 활성 — 웹캠 없이 전체 플레이 가능.

타이틀 화면에서 `W`로 웹캠 연결(선택), `SPACE`로 전투 시작.

## 구조

`CLAUDE.md`(아키텍처 규칙)와 `GAME_DESIGN.md`(기획) 참조. 핵심: `vision/`(인식)과 `game/`(Phaser)은 `gestureBus` 이벤트로만 통신하고, 보스 패턴은 `src/game/combat/bosses.ts` 데이터로만 밸런싱한다.

## 테스트

`tests/fixtures/*.json`은 합성 랜드마크 시퀀스(30fps). `npm run fixtures`로 재생성. 실제 녹화 시퀀스로 교체 시 같은 포맷(`{fps, frames: [33개 랜드마크][]}`) 유지.

## 현황

M0(제스처 프로토타입) + M1(보스1 전투 코어) 완료. M2(캘리브레이션/3보스/체크포인트), M3(사운드/스코어/배포)는 TODO — `GAME_DESIGN.md` §9.
