import { fireEvent, render, screen } from '@testing-library/react-native';
import { createProgrammeData } from '@/data/seed/programme';
import { visibleRegistry } from '@/domain/registryRules';
import { accountById } from '@/features/demo/accounts';
import { WorkspaceScreen } from '@/features/demo/WorkspaceScreen';
import { useAgricultureStore } from '@/stores/agricultureStore';
import { useSessionStore } from '@/stores/sessionStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);
const mockSetParams = jest.fn();
jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({ setParams: mockSetParams, push: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));
const field = accountById('staff-daniel')!;
const receiver = accountById('staff-samuel')!;
const supervisor = accountById('staff-ibrahim')!;
const manager = accountById('staff-grace')!;
const press = async (name: string | RegExp) => {
  await fireEvent.press(screen.getByRole('button', { name }));
};
beforeEach(() => {
  mockSetParams.mockClear();
  useAgricultureStore.setState({
    data: createProgrammeData(),
    ready: true,
    busy: false,
    storageError: null,
  });
  useSessionStore.setState({ accountId: field.id, ready: true });
});

test('field summary uses assigned records and opens farmers, farms and active cycles', async () => {
  const view = visibleRegistry(useAgricultureStore.getState().data, field);
  for (const [label, count, destination] of [
    ['Assigned farmers', view.farmers.length, 'Search farmers'],
    ['Established farms', view.farms.length, view.farms[0].name],
    [
      'Active cycles',
      view.cycles.filter((cycle) => cycle.status === 'active').length,
      view.cycles.find((cycle) => cycle.status === 'active')!.name,
    ],
  ] as const) {
    const ui = await render(
      <WorkspaceScreen role="field" sectionSlug="home" />,
    );
    expect(screen.getByText('Your field operations')).toBeTruthy();
    expect(screen.getAllByText(field.name).length).toBeGreaterThan(0);
    await press(`${label}, ${count}`);
    if (destination === 'Search farmers')
      expect(screen.getByLabelText(destination)).toBeTruthy();
    else expect(screen.getByRole('button', { name: destination })).toBeTruthy();
    expect(screen.queryByText('Mary Adeyemi')).toBeNull();
    await ui.unmount();
  }
});

test('collection statistics open the queued and exception filters and capture action opens the form', async () => {
  const data = createProgrammeData();
  data.receipts[5].syncStatus = 'queued';
  useAgricultureStore.setState({ data });
  useSessionStore.setState({ accountId: receiver.id });
  const ui = await render(
    <WorkspaceScreen role="collection" sectionSlug="home" />,
  );
  expect(screen.getByText('Collection operations')).toBeTruthy();
  await press('Queued receipts, 1');
  expect(mockSetParams).toHaveBeenLastCalledWith({ section: 'collections' });
  await ui.rerender(
    <WorkspaceScreen role="collection" sectionSlug="collections" />,
  );
  expect(
    screen.getByRole('button', { name: 'Status filter: Queued' }),
  ).toBeTruthy();
  expect(screen.getByRole('button', { name: /RCP-0006/ })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /RCP-0001/ })).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
  await ui.rerender(<WorkspaceScreen role="collection" sectionSlug="home" />);
  await press(/^Exceptions, /);
  await ui.rerender(
    <WorkspaceScreen role="collection" sectionSlug="collections" />,
  );
  expect(
    screen.getByRole('button', { name: 'Status filter: Exceptions' }),
  ).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
  await ui.rerender(<WorkspaceScreen role="collection" sectionSlug="home" />);
  await press('Record collection');
  await ui.rerender(
    <WorkspaceScreen role="collection" sectionSlug="collections" />,
  );
  expect(screen.getByText('Source output')).toBeTruthy();
  expect(screen.queryByLabelText('Search receipts')).toBeNull();
});

test('supervisor summary opens corresponding pending queues and existing investigations', async () => {
  useSessionStore.setState({ accountId: supervisor.id });
  const ui = await render(
    <WorkspaceScreen role="supervisor" sectionSlug="reviews" />,
  );
  expect(screen.getByText('Submission oversight')).toBeTruthy();
  await press(/^Pending agricultural outputs, /);
  expect(screen.getByLabelText('Search outputs')).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'Status filter: Pending' }),
  ).toBeTruthy();
  await press(/^Pending field visits, /);
  expect(screen.getByLabelText('Search visits')).toBeTruthy();
  await press(/^Duplicate investigations, /);
  await ui.rerender(
    <WorkspaceScreen role="supervisor" sectionSlug="registry" />,
  );
  expect(screen.getByText('Duplicate investigations')).toBeTruthy();
});

test('manager summary opens the shared farm register and preserves movement, batches and output access', async () => {
  useSessionStore.setState({ accountId: manager.id });
  const ui = await render(
    <WorkspaceScreen role="manager" sectionSlug="overview" />,
  );
  expect(screen.getByText('Programme performance')).toBeTruthy();
  expect(screen.getByText('Product movement')).toBeTruthy();
  expect(screen.getByText('BATCH ASSURANCE')).toBeTruthy();
  expect(screen.getByLabelText('Search outputs')).toBeTruthy();
  const shared = visibleRegistry(useAgricultureStore.getState().data, manager);
  await press(`Established farms, ${shared.farms.length}`);
  await ui.rerender(<WorkspaceScreen role="manager" sectionSlug="registry" />);
  for (const farm of shared.farms)
    expect(screen.getByRole('button', { name: farm.name })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Add farm' })).toBeNull();
});
