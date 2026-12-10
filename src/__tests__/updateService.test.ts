import { describe, expect, it } from 'vitest';
import { compareVersions } from '../services/updateService';

describe('版本比较工具', () => {
  it('正确比较语义化版本号大小', () => {
    expect(compareVersions('1.0.1', '1.0.0')).toBe(1);
    expect(compareVersions('v1.1.0', '1.0.9')).toBe(1);
    expect(compareVersions('v1.0.0', '1.0.0')).toBe(0);
    expect(compareVersions('0.9.9', '1.0.0')).toBe(-1);
  });
});
