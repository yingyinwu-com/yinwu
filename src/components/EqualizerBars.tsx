import React from 'react';

interface EqualizerProps {
  paused?: boolean;
  className?: string;
}

export const EqualizerBars: React.FC<EqualizerProps> = ({ paused = false, className = '' }) => {
  return (
    <span
      className={`inline-flex items-end gap-[2px] h-3.5 w-3.5 ${className}`}
      aria-label="正在播放"
    >
      <span
        className={`w-[3px] h-full rounded-full bg-emerald-500 ${
          paused ? 'scale-y-[0.35]' : 'yinwu-eq-bar'
        }`}
      />
      <span
        className={`w-[3px] h-full rounded-full bg-emerald-400 ${
          paused ? 'scale-y-[0.65]' : 'yinwu-eq-bar yinwu-eq-bar-delay-1'
        }`}
      />
      <span
        className={`w-[3px] h-full rounded-full bg-emerald-500 ${
          paused ? 'scale-y-[0.45]' : 'yinwu-eq-bar yinwu-eq-bar-delay-2'
        }`}
      />
    </span>
  );
};
