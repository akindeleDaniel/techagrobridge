import { useLocalSearchParams } from 'expo-router';

import { WorkspaceScreen } from '@/features/demo/WorkspaceScreen';

export default function SupervisorRoute() {
  const { section } = useLocalSearchParams<{ section: string }>();
  return <WorkspaceScreen role="supervisor" sectionSlug={section ?? ''} />;
}
