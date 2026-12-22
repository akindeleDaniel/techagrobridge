import { useMemo, useState } from 'react';
import { useNavigationMotion } from '@/components/NavigationTransition';
import { Text, View } from 'react-native';
import { DashboardIntro, DashboardSection } from '@/components/Dashboard';
import {
  emptyReportFilters,
  intelligenceData,
  operationalExceptions,
  type RecordTarget,
} from '@/domain/intelligenceRules';
import type { StaffAccount } from '@/features/demo/accounts';
import {
  BackLink,
  Notice,
  RecordRow,
  Heading,
} from '@/features/registry/RegistryControls';
import { RegisterTools } from '@/features/registry/RegisterTools';
import { useMobileListing } from '@/features/registry/MobileListingContext';
import { useAgricultureStore } from '@/stores/agricultureStore';
import { IntelligenceFilters } from './IntelligenceFilters';
import { IntelligenceRecord } from './IntelligenceRecord';

export function ExceptionsWorkspace({
  account,
  mobile,
  onNavigate,
}: {
  account: StaffAccount;
  mobile: boolean;
  onNavigate: () => void;
}) {
  const data = useAgricultureStore((state) => state.data);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [filters, setFilters] = useState(emptyReportFilters);
  const [target, setTarget] = useState<RecordTarget | null>(null);
  useNavigationMotion(
    `exception:${target ? `${target.kind}:${target.id}` : ''}`,
    target ? 1 : 0,
  );
  const allowed = account.role === 'supervisor';
  const scoped = useMemo(
    () => (allowed ? intelligenceData(data, account) : null),
    [allowed, data, account],
  );
  const exceptions = useMemo(
    () => (allowed ? operationalExceptions(data, account) : []),
    [allowed, data, account],
  );
  useMobileListing(mobile);
  if (!allowed || !scoped)
    return (
      <Notice
        error
        message="This exception workspace is restricted to the Supervisor."
      />
    );
  if (target)
    return (
      <View className="gap-5 pb-8">
        <BackLink
          label="Exceptions"
          inverse={false}
          onPress={() => {
            setTarget(null);
            onNavigate();
          }}
        />
        <IntelligenceRecord
          key={`${target.kind}:${target.id}`}
          account={account}
          mobile={mobile}
          target={target}
        />
      </View>
    );
  const shown = exceptions.filter(
    (row) =>
      (category === 'all' || row.target.kind === category) &&
      `${row.title} ${row.note} ${row.location}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (filters.product === 'all' || row.product === filters.product) &&
      (!filters.location ||
        row.location.split(' · ').includes(filters.location)) &&
      (filters.status === 'all' || row.status === filters.status),
  );
  return (
    <View className="gap-5 pb-8">
      {mobile ? (
        <DashboardIntro
          title="Operational exceptions"
          name={account.name}
          assignment={account.assignment}
        />
      ) : (
        <Heading primary title="Operational exceptions" />
      )}
      <DashboardSection title="Review and discrepancy records">
        <View className="gap-4 pt-4">
          <IntelligenceFilters
            data={scoped}
            filters={filters}
            onChange={setFilters}
            dates={false}
            statuses={[...new Set(exceptions.map((row) => row.status))].map(
              (value) => ({
                value,
                label: value[0].toUpperCase() + value.slice(1),
              }),
            )}
          />
          <RegisterTools
            title="Exceptions"
            search={search}
            onSearch={setSearch}
            searchLabel="Search exceptions"
            placeholder="Reference, issue or community"
            value={category}
            onChange={setCategory}
            filterLabel="Record type"
            allLabel="All records"
            options={[
              { value: 'all', label: 'All' },
              { value: 'visit', label: 'Field visits' },
              { value: 'output', label: 'Source outputs' },
              { value: 'receipt', label: 'Receipts' },
              { value: 'batch', label: 'Batches' },
              { value: 'case', label: 'Duplicate investigations' },
            ]}
          />
          <Text className="font-jakarta-regular text-label text-muted-foreground">
            {shown.length} affected records · derived from shared local records;
            recorded discrepancies include their explanations.
          </Text>
          {shown.map((row) => (
            <RecordRow
              key={row.id}
              title={row.title}
              subtitle={row.note}
              onPress={() => {
                setTarget(row.target);
                onNavigate();
              }}
            />
          ))}
          {!shown.length && (
            <Text className="py-4 font-jakarta-regular text-body text-muted-foreground">
              No shared exceptions match these filters.
            </Text>
          )}
        </View>
      </DashboardSection>
    </View>
  );
}
