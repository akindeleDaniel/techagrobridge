import { createProgrammeData } from '@/data/seed/programme';
import { effectiveVersion } from '@/domain/fieldRules';
import {
  effectiveOutputVersion,
  latestOutputVersion,
} from '@/domain/outputRules';
import type { OutputVersion, VisitVersion } from '@/domain/registryModels';
import { submissionStatus } from '@/domain/submissionRules';

const states = {
  draft: { syncStatus: 'draft', reviewStatus: 'pending' },
  queued: { syncStatus: 'queued', reviewStatus: 'pending' },
  pending: { syncStatus: 'synced', reviewStatus: 'pending' },
  queried: { syncStatus: 'synced', reviewStatus: 'queried' },
  accepted: { syncStatus: 'synced', reviewStatus: 'accepted' },
  rejected: { syncStatus: 'synced', reviewStatus: 'rejected' },
} as const;
type State = keyof typeof states;

test.each<{
  history: State[];
  reported: number | undefined;
  accepted: number | undefined;
}>([
  { history: ['draft'], reported: undefined, accepted: undefined },
  { history: ['queued'], reported: undefined, accepted: undefined },
  { history: ['pending'], reported: 1, accepted: undefined },
  { history: ['queried'], reported: 1, accepted: undefined },
  { history: ['rejected'], reported: undefined, accepted: undefined },
  { history: ['accepted'], reported: 1, accepted: 1 },
  { history: ['accepted', 'draft'], reported: 1, accepted: 1 },
  { history: ['accepted', 'queued'], reported: 1, accepted: 1 },
  { history: ['accepted', 'pending'], reported: 2, accepted: 1 },
  { history: ['accepted', 'queried'], reported: 2, accepted: 1 },
  { history: ['accepted', 'accepted'], reported: 2, accepted: 2 },
  { history: ['accepted', 'queried', 'rejected'], reported: 1, accepted: 1 },
  {
    history: ['queried', 'rejected'],
    reported: undefined,
    accepted: undefined,
  },
  { history: ['queried', 'queued'], reported: 1, accepted: undefined },
])(
  'effective versions preserve $history',
  ({ history, reported, accepted }) => {
    const data = createProgrammeData();
    const visit = data.visits[0];
    const output = data.outputs[0];
    const visitVersions: VisitVersion[] = history.map((state, index) => ({
      ...visit.versions[0],
      ...states[state],
      number: index + 1,
    }));
    const outputVersions: OutputVersion[] = history.map((state, index) => ({
      ...latestOutputVersion(data, output),
      ...states[state],
      number: index + 1,
    }));
    for (const perspective of ['reported', 'accepted'] as const) {
      const expected = perspective === 'reported' ? reported : accepted;
      expect(
        effectiveVersion({ ...visit, versions: visitVersions }, perspective),
      ).toBe(expected === undefined ? undefined : visitVersions[expected - 1]);
      expect(
        effectiveOutputVersion(
          data,
          { ...output, versions: outputVersions },
          perspective,
        ),
      ).toBe(expected === undefined ? undefined : outputVersions[expected - 1]);
    }
    expect(visitVersions.map((version) => version.number)).toEqual(
      history.map((_, index) => index + 1),
    );
    expect(outputVersions.map((version) => version.number)).toEqual(
      history.map((_, index) => index + 1),
    );
  },
);

test('legacy outputs remain accepted without rewriting their stored data', () => {
  const data = createProgrammeData();
  const output = { ...data.outputs[0], versions: undefined };
  for (const perspective of ['reported', 'accepted'] as const) {
    expect(effectiveOutputVersion(data, output, perspective)).toEqual(
      latestOutputVersion(data, output),
    );
  }
  expect(output.versions).toBeUndefined();
});

test.each(Object.entries(states))(
  'submission status preserves %s',
  (status, state) => {
    expect(submissionStatus(state)).toBe(status);
  },
);
