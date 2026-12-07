// Tạo đoạn nhạc nền demo (tự tổng hợp, không bản quyền): node scripts/tao-nhac-demo.mjs
import { writeFileSync } from 'node:fs';
const SR = 16000, BPM = 76, nhip = 60 / BPM;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
// vòng hợp âm C – G – Am – F (mỗi hợp âm 4 phách, rải 8 nốt)
const hopAm = [[48, 55, 60, 64, 67, 64, 60, 55], [43, 50, 55, 59, 62, 59, 55, 50], [45, 52, 57, 60, 64, 60, 57, 52], [41, 48, 53, 57, 60, 57, 53, 48]];
const giaiDieu = [76, 74, 72, 74, 76, 76, 76, null, 74, 74, 74, null, 76, 79, 79, null, 76, 74, 72, 74, 76, 76, 76, 76, 74, 74, 76, 74, 72, null, null, null];
const vong = 2, tong = Math.ceil(vong * 16 * nhip * SR) + SR;
const buf = new Float32Array(tong);
function not(t0, n, dai, to) {
  const f = hz(n), s0 = Math.floor(t0 * SR), len = Math.floor((dai + 1.2) * SR);
  for (let i = 0; i < len && s0 + i < tong; i++) {
    const t = i / SR, env = Math.min(1, t / 0.01) * Math.exp(-t * 2.6);
    buf[s0 + i] += to * env * (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) + 0.12 * Math.sin(6 * Math.PI * f * t));
  }
}
for (let v = 0; v < vong; v++) {
  hopAm.forEach((ha, k) => ha.forEach((n, j) => not((v * 16 + k * 4 + j * 0.5) * nhip, n, nhip, 0.09)));
  giaiDieu.forEach((n, j) => n && not((v * 16 + j * 0.5) * nhip, n, nhip, 0.13));
}
const pcm = Buffer.alloc(44 + tong * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + tong * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16);
pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28);
pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(tong * 2, 40);
for (let i = 0; i < tong; i++) {
  const fade = Math.min(1, (tong - i) / SR);
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i] * fade)) * 32000), 44 + i * 2);
}
writeFileSync(new URL('../src/assets/demo/nhac-demo.wav', import.meta.url), pcm);
console.log('nhac-demo.wav', (pcm.length / 1024).toFixed(0), 'KB');
