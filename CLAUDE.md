# CLAUDE.md — Body Knight (웹캠 모션 1인칭 보스 러시)

웹캠 포즈 인식으로 조작하는 1인칭 보스 러시 게임. 브라우저에서 실행되는 비상업 포트폴리오 프로젝트. 상세 기획은 `GAME_DESIGN.md` 참조 — 구현 전 반드시 읽을 것.

## 기술 스택 (고정)

* TypeScript + Vite — 정적 빌드, Vercel 배포
* Phaser 3 — 게임 렌더링/씬/오디오 (1인칭 뷰는 2.5D 레이어 합성: 3D 렌더 맵 배경 → 프리렌더 보스 스프라이트 → 1인칭 손/무기 오버레이 → UI. 에셋은 AI 3D 프리렌더, 없으면 절차 생성 폴백 — GAME_DESIGN.md §6.5)
* MediaPipe Tasks Vision `PoseLandmarker` (`@mediapipe/tasks-vision`) — 웹캠 포즈 인식, GPU delegate 우선
* 외부 상태관리 라이브러리 금지 — 게임 상태는 Phaser 씬 + 경량 이벤트 버스로 충분

## 아키텍처 (핵심 규칙)

```
src/
  vision/          # MediaPipe 래퍼 — Phaser를 모름
    poseTracker.ts     # 웹캠 + PoseLandmarker 루프 (requestVideoFrameCallback)
    gestures/          # 제스처 판정기 (순수 함수 위주, 단위 테스트 대상)
      swing.ts, block.ts, potion.ts, dodge.ts
    gestureBus.ts      # 판정 결과를 이벤트로 발행: emit('SWING', {confidence, t})
  game/            # Phaser — vision을 모름, gestureBus만 구독
    scenes/            # Boot, Calibration, Battle, Rest, Result
    combat/            # 텔레그래프 상태머신, 보스 패턴 정의(데이터 주도)
    fx/                # 판정 피드백 (플래시/슬로모/셰이크)
  debug/
    keyboardInput.ts   # F1 토글 — 키보드로 제스처 이벤트 주입 (1=SWING, 2=BLOCK, 3=POTION, 4=DODGE)
```

절대 규칙:

1. `vision/`과 `game/`은 `gestureBus` 이벤트로만 통신한다. 직접 import 금지.
2. 인식 루프와 게임 루프는 분리 — 인식이 느려져도 게임은 60fps 유지.
3. 제스처 판정은 어깨 폭으로 정규화한 좌표로만 계산 (카메라 거리 불변성).
4. 키보드 디버그 모드는 항상 동작해야 한다. 웹캠 없이도 게임 전체를 플레이/테스트할 수 있어야 함.
5. 보스 패턴은 코드가 아니라 데이터(JSON/TS 객체)로 정의 — 밸런싱을 코드 수정 없이.

## 제스처 판정 사양 (GAME_DESIGN.md §4와 동기 유지)

* SWING: 손목(15/16) 정규화 속도 > 임계값, swingFrames(기본 2)프레임 연속
* BLOCK: 양 손목 x좌표 교차 + 얼굴~가슴 높이, 유지형. 블록 "자세" 중에는 하위 제스처 억제(오발 방지)
* POTION: 손목이 입(9/10) 반경 내 potionHoldMs(기본 0.6초) 유지
* DODGE: 어깨 중심(11/12)의 x 이동 > 임계값. 발동 시 기준점 리셋(잔여 변위 재발동 방지)
* 공통: 쿨다운 300ms — 발동형(SWING/DODGE/POTION) 공유, 유지형 BLOCK은 제외. 우선순위 BLOCK > DODGE > SWING > POTION
* 임계값은 전부 `config/gestureThresholds.ts` 한 파일에 모을 것 (캘리브레이션이 여기를 덮어씀)

## 구현 순서 (마일스톤 — 순서 변경 금지)

1. M0 제스처 프로토타입: 웹캠 + 스켈레톤 렌더 + 4제스처 판정 로그만 있는 단일 페이지. 게임 코드 작성 전 이것부터. 판정기 단위 테스트(녹화된 랜드마크 시퀀스 fixture 사용) 포함.
2. M1 전투 코어: 보스1 + 텔레그래프 상태머신 + 키보드 디버그 모드.
3. M2 게임 루프: 캘리브레이션 씬, 3보스, 체크포인트.
4. M3 폴리시: 이펙트, 사운드, 스코어, Vercel 배포.

## 개발 명령

```bash
npm run dev        # Vite 개발 서버 (웹캠은 localhost에서 HTTPS 없이 허용됨)
npm run test       # Vitest — 제스처 판정기 단위 테스트
npm run build      # 정적 빌드
```

## 테스트 방침

* `vision/gestures/*`는 순수 함수로 유지하고 Vitest로 커버 — 녹화된 랜드마크 JSON fixture를 `tests/fixtures/`에 저장해 회귀 테스트.
* 전투 상태머신도 헤드리스 테스트 가능하게 (Phaser 의존 없는 순수 로직으로).
* 통합 확인은 키보드 디버그 모드로.

## 하지 말 것

* localStorage 외 브라우저 저장소 사용 금지 (스코어는 localStorage만)
* 객체 인식(컵/베개 감지) 시도 금지 — 포즈 제스처로만 판정 (기획 결정 사항)
* 실시간 히트박스 전투 금지 — 반드시 텔레그래프→응답 윈도우 구조
* MediaPipe 레거시 API(`@mediapipe/pose`) 금지 — Tasks Vision API만 사용
