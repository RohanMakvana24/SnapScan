import { LoadingState } from '@/components/shared/loading-state';

export default function GlobalLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <LoadingState variant="skeleton" label="Loading SnapScan view" />
    </div>
  );
}
