import { useLocalSearchParams } from 'expo-router';

import { WorkspaceScreen } from '@/features/demo/WorkspaceScreen';

export default function FieldRoute() {
  const { section } = useLocalSearchParams<{ section: string }>();
  return <WorkspaceScreen role="field" sectionSlug={section ?? ''} />;
}
