import { describe, expect, it } from 'vitest';
import { findActiveLrcIndex, formatDuration, parseLrc } from '../utils/lrcParser';

describe('LRC 歌词解析与时间定位', () => {
  it('正确解析标准与多时间戳歌词行并排序', () => {
    const raw = `[ti:高山流水]
[ar:传统古筝]
[00:05.50]第一句旋律
[00:25.120][01:10.00]重复副歌段落
[00:14.2]第二句衔接`;

    const lines = parseLrc(raw);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toEqual({ time: 5.5, text: '第一句旋律' });
    expect(lines[1]).toEqual({ time: 14.2, text: '第二句衔接' });
    expect(lines[2]).toEqual({ time: 25.12, text: '重复副歌段落' });
    expect(lines[3]).toEqual({ time: 70, text: '重复副歌段落' });

    expect(findActiveLrcIndex(lines, 3)).toBe(-1);
    expect(findActiveLrcIndex(lines, 15)).toBe(1);
    expect(findActiveLrcIndex(lines, 75)).toBe(3);
  });

  it('正确格式化播放时长', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(215.9)).toBe('03:35');
    expect(formatDuration(Number.NaN)).toBe('00:00');
  });
});
