import { useLocalSearchParams } from 'expo-router';

import { WorkspaceScreen } from '@/features/demo/WorkspaceScreen';

export default function ManagerRoute() {
  const { section } = useLocalSearchParams<{ section: string }>();
  return <WorkspaceScreen role="manager" sectionSlug={section ?? ''} />;
}
