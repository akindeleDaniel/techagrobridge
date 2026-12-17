import { useLocalSearchParams } from 'expo-router';

import { WorkspaceScreen } from '@/features/demo/WorkspaceScreen';

export default function CollectionRoute() {
  const { section } = useLocalSearchParams<{ section: string }>();
  return <WorkspaceScreen role="collection" sectionSlug={section ?? ''} />;
}
