import { TimelineClip } from '../types/editor';

function toSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

function fromSrtTimestamp(str: string): number {
  const match = str.trim().match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
  if (!match) return 0;
  const [, h, m, s, ms] = match;
  return Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
}

export interface ParsedSrtItem {
  startTime: number;
  duration: number;
  text: string;
}

export function parseSrt(raw: string): ParsedSrtItem[] {
  const blocks = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim()
    .split(/\n{2,}/);

  const items: ParsedSrtItem[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const timingLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timingLineIdx === -1) continue;
    const [startStr, endStr] = lines[timingLineIdx].split('-->');
    const startTime = fromSrtTimestamp(startStr);
    const endTime = fromSrtTimestamp(endStr);
    const text = lines.slice(timingLineIdx + 1).join('\n');
    if (text && endTime > startTime) {
      items.push({ startTime, duration: Math.max(0.2, endTime - startTime), text });
    }
  }
  return items;
}

export function exportClipsToSrt(clips: TimelineClip[]): string {
  const textClips = clips
    .filter((c) => c.kind === 'text' && c.text?.content.trim())
    .sort((a, b) => a.startTime - b.startTime);

  return textClips
    .map((clip, i) => {
      const start = toSrtTimestamp(clip.startTime);
      const end = toSrtTimestamp(clip.startTime + clip.duration);
      return `${i + 1}\n${start} --> ${end}\n${clip.text?.content ?? ''}`;
    })
    .join('\n\n');
}
