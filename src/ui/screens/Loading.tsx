import { clamp01, percent } from '../format';
import { useHud } from '../store';

export function Loading() {
  const progress = useHud((s) => clamp01(s.progress));
  return <LoadingBar progress={progress} />;
}

export function LoadingBar({ progress, vi=false }: { progress: number; vi?:boolean }) {
  const label=vi?'Đang tải':'Loading';
  return (
    <div className="loading">
      <h1 className="loading__title display" lang="vi">
        Hồn Kiếm
      </h1>
      <div
        className="loading__line"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-valuetext={percent(progress)}
      >
        <span className="loading__fill" style={{ transform: `scaleX(${progress})` }} />
      </div>
      <p className="loading__note">{progress < 1 ? label : vi?'Sắp sẵn sàng':'Almost ready'}</p>
    </div>
  );
}
