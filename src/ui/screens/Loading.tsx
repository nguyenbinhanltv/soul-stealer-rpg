import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { clamp01, percent } from '../format';
import { useHud } from '../store';

export function Loading() {
  const progress = useHud((s) => clamp01(s.progress));
  return <LoadingBar progress={progress} mode="tower" />;
}

export function LoadingBar({ progress, mode }: { progress: number; mode: ModeId }) {
  const t = useT(mode);
  return (
    <div className="loading">
      <h1 className="loading__title display" lang="vi">
        Hồn Kiếm
      </h1>
      <div
        className="loading__line"
        role="progressbar"
        aria-label={t('carried.loading')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-valuetext={percent(progress)}
      >
        <span className="loading__fill" style={{ transform: `scaleX(${progress})` }} />
      </div>
      <p className="loading__note">{t(progress < 1 ? 'carried.loading' : 'carried.almostReady')}</p>
    </div>
  );
}
