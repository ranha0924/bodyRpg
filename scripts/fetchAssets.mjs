/**
 * AI 프리렌더 에셋 다운로드 → public/assets/
 * 사용: npm run assets   (로컬 네트워크 필요)
 * cutout:true 항목은 균일한 밝은 배경을 로컬 flood-fill로 제거해 투명 PNG로 저장.
 * 게임은 에셋이 없으면 절차 생성 텍스처로 자동 폴백하므로 선택 사항.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const OUT = new URL('../public/assets/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const CDN = 'https://d8j0ntlcm91z4.cloudfront.net/user_3Ft7J99VZpqixI61Z0zxEss998y/';
const ASSETS = {
  // 3D 렌더 아레나 배경 (1376x768) — 맵
  'arena_bg.png': { url: CDN + 'hf_20260705_024420_76cc2823-1295-418f-a9d6-fcb334f529dc.png' },
  // 보스: 성문지기 골렘 idle (서버 배경 제거본)
  'boss1.png': { url: CDN + 'hf_20260705_024522_95572e28-87d1-4fa7-9b42-461ceee7bc3f.png' },
  // 보스 텔레그래프: 내려찍기 예고 (양팔 들어올림, BLOCK 정답) — 로컬 컷아웃
  'boss1_tel_overhead.png': { url: CDN + 'hf_20260706_013540_d6be1fa3-89fb-4c2a-a98e-5e011693b9af.png', cutout: true },
  // 보스 텔레그래프: 휩쓸기 예고 (팔 와인드업, DODGE 정답) — 로컬 컷아웃
  'boss1_tel_sweep.png': { url: CDN + 'hf_20260706_013543_e5454880-6744-4a82-8776-79d6a3201970.png', cutout: true },
  // 1인칭 검+건틀릿 오버레이 (서버 배경 제거본)
  'sword_arm.png': { url: CDN + 'hf_20260705_024534_6099efbe-c341-480f-9d11-f622c5922b04.png' },
  // 방패 (서버 배경 제거본)
  'shield.png': { url: CDN + 'hf_20260705_024536_32498e94-04ce-47ac-b1dd-4cc2da22cb96.png' },
  // 보스 3D 원본 모델 (게임에서 직접 로드하지 않음 — 다각도 프리렌더용 소스)
  'boss1.glb': { url: 'https://d3u0tzju9qaucj.cloudfront.net/7d051b5a-7bfe-49fe-a484-24e7b3a9458a/a809a7ca-4b7a-4a45-b9df-ab80e187b7d8.glb' },
  // TODO(크레딧 충전 후): boss1_attack.png, boss1_stagger.png, sword_swing.png, potion_hand.png
};

/** 테두리에서 시작하는 flood-fill로 균일 배경을 투명 처리 (닫힌 밝은 영역은 보존) */
export function keyOutBackground(buf, tolerance = 30) {
  const png = PNG.sync.read(buf);
  const { width: w, height: h, data } = png;
  const idx = (x, y) => (y * w + x) * 4;
  // 기준색 = 네 모서리 평균
  const corners = [idx(0, 0), idx(w - 1, 0), idx(0, h - 1), idx(w - 1, h - 1)];
  const bg = [0, 1, 2].map((c) => corners.reduce((s, i) => s + data[i + c], 0) / 4);
  const match = (i) =>
    Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) < tolerance * 3;
  const visited = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) stack.push([x, 0], [x, h - 1]);
  for (let y = 0; y < h; y++) stack.push([0, y], [w - 1, y]);
  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const p = y * w + x;
    if (visited[p]) continue;
    visited[p] = 1;
    const i = p * 4;
    if (!match(i)) continue;
    data[i + 3] = 0;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return PNG.sync.write(png);
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (isMain) {
  for (const [name, { url, cutout }] of Object.entries(ASSETS)) {
    const res = await fetch(url);
    if (!res.ok) {
      console.error(`실패: ${name} (${res.status})`);
      continue;
    }
    let buf = Buffer.from(await res.arrayBuffer());
    if (cutout) buf = keyOutBackground(buf);
    writeFileSync(new URL(name, OUT), buf);
    console.log(`저장: public/assets/${name}${cutout ? ' (배경 제거)' : ''}`);
  }
  console.log('완료. npm run dev 후 새로고침하면 적용됩니다.');
}
