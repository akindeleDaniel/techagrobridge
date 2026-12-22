import type { VisitVersion } from './registryModels';

type SubmissionState = Pick<VisitVersion, 'syncStatus' | 'reviewStatus'>;

export function selectEffectiveVersion<T extends SubmissionState>(
  versions: readonly T[],
  perspective: 'reported' | 'accepted',
): T | undefined {
  const accepted = [...versions]
    .reverse()
    .find(
      (version) =>
        version.syncStatus === 'synced' && version.reviewStatus === 'accepted',
    );
  if (perspective === 'accepted') return accepted;
  const latest = versions[versions.length - 1];
  if (latest.syncStatus === 'synced' && latest.reviewStatus === 'rejected')
    return accepted;
  return (
    [...versions]
      .reverse()
      .find(
        (version) =>
          version.syncStatus === 'synced' &&
          version.reviewStatus !== 'rejected',
      ) ?? accepted
  );
}

export function submissionStatus(version: SubmissionState) {
  return version.syncStatus === 'draft'
    ? 'draft'
    : version.syncStatus === 'queued'
      ? 'queued'
      : version.reviewStatus;
}
