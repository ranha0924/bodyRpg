/**
 * AI 프리렌더 에셋 다운로드 → public/assets/
 * 사용: npm run assets   (로컬 네트워크 필요)
 * 게임은 에셋이 없으면 절차 생성 텍스처로 자동 폴백하므로 선택 사항.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = new URL('../public/assets/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const CDN = 'https://d8j0ntlcm91z4.cloudfront.net/user_3Ft7J99VZpqixI61Z0zxEss998y/';
const ASSETS = {
  // 3D 렌더 아레나 배경 (1376x768)
  'arena_bg.png': CDN + 'hf_20260705_024420_76cc2823-1295-418f-a9d6-fcb334f529dc.png',
  // 보스: 성문지기 골렘 (배경 제거본)
  'boss1.png': CDN + 'hf_20260705_024522_95572e28-87d1-4fa7-9b42-461ceee7bc3f.png',
  // 1인칭 검+건틀릿 오버레이 (배경 제거본)
  'sword_arm.png': CDN + 'hf_20260705_024534_6099efbe-c341-480f-9d11-f622c5922b04.png',
  // 방패 (배경 제거본)
  'shield.png': CDN + 'hf_20260705_024536_32498e94-04ce-47ac-b1dd-4cc2da22cb96.png',
  // 보스 3D 원본 모델 (게임에서 직접 로드하지 않음 — M2 다각도 프리렌더용 소스)
  'boss1.glb': 'https://d3u0tzju9qaucj.cloudfront.net/7d051b5a-7bfe-49fe-a484-24e7b3a9458a/a809a7ca-4b7a-4a45-b9df-ab80e187b7d8.glb',
};

for (const [name, url] of Object.entries(ASSETS)) {
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`실패: ${name} (${res.status})`);
    continue;
  }
  writeFileSync(new URL(name, OUT), Buffer.from(await res.arrayBuffer()));
  console.log(`저장: public/assets/${name}`);
}
console.log('완료. npm run dev 후 새로고침하면 적용됩니다.');
