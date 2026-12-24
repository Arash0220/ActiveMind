import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const output = resolve('android', 'app', 'src', 'main', 'res', 'raw', 'activemind_alarm.wav');
const sampleRate = 22050;
const seconds = 1.05;
const sampleCount = Math.floor(sampleRate * seconds);
const data = Buffer.alloc(sampleCount * 2);

for (let i = 0; i < sampleCount; i++) {
  const time = i / sampleRate;
  const active = time < 0.18 || (time >= 0.29 && time < 0.47) || (time >= 0.58 && time < 0.92);
  if (!active) continue;
  const localTime = time < 0.18 ? time : time < 0.47 ? time - 0.29 : time - 0.58;
  const fade = Math.min(1, localTime / 0.015, (0.34 - localTime) / 0.03);
  const value = Math.sin(2 * Math.PI * 880 * time) * Math.max(0, fade) * 0.42;
  data.writeInt16LE(Math.round(value * 32767), i * 2);
}

const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVE', 8);
header.write('fmt ', 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(sampleRate, 24);
header.writeUInt32LE(sampleRate * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(data.length, 40);

await mkdir(dirname(output), { recursive: true });
await writeFile(output, Buffer.concat([header, data]));
