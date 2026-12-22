import { useMemo, useState } from 'react';
import { useNavigationMotion } from '@/components/NavigationTransition';
import { Text, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import {
  DashboardIntro,
  DashboardSection,
  DashboardStatistics,
} from '@/components/Dashboard';
import {
  emptyReportFilters,
  getReportPreview,
  intelligenceData,
  intelligenceDate,
  reportCatalogue,
  reportFilterError,
  type RecordTarget,
  type ReportId,
} from '@/domain/intelligenceRules';
import type { StaffAccount } from '@/features/demo/accounts';
import {
  BackLink,
  Detail,
  Heading,
  Notice,
  RecordRow,
  Status,
} from '@/features/registry/RegistryControls';
import {
  useMobileHeader,
  useMobileListing,
} from '@/features/registry/MobileListingContext';
import { useAgricultureStore } from '@/stores/agricultureStore';
import { IntelligenceFilters } from './IntelligenceFilters';
import { IntelligenceRecord } from './IntelligenceRecord';

export function ReportsWorkspace({
  account,
  mobile,
  onNavigate,
}: {
  account: StaffAccount;
  mobile: boolean;
  onNavigate: () => void;
}) {
  const data = useAgricultureStore((state) => state.data);
  const [reportId, setReportId] = useState<ReportId | null>(null);
  const [filters, setFilters] = useState(emptyReportFilters);
  const [applied, setApplied] = useState(emptyReportFilters);
  const [focus, setFocus] = useState<string | null>(null);
  const [target, setTarget] = useState<RecordTarget | null>(null);
  useNavigationMotion(
    `report:${reportId ?? ''}:${target ? `${target.kind}:${target.id}` : ''}`,
    target ? 2 : reportId ? 1 : 0,
  );
  const [error, setError] = useState('');
  const allowed = account.role === 'manager';
  const scoped = useMemo(
    () => (allowed ? intelligenceData(data, account) : null),
    [allowed, data, account],
  );
  const preview = useMemo(
    () =>
      allowed && reportId
        ? getReportPreview(data, account, reportId, applied)
        : null,
    [allowed, data, account, reportId, applied],
  );
  useMobileListing(mobile);
  useMobileHeader(
    mobile && reportId && !target ? 'Report preview' : null,
    () => {
      setReportId(null);
      onNavigate();
    },
  );
  if (!allowed || !scoped)
    return (
      <Notice
        error
        message="Only the Programme Manager may open report previews."
      />
    );
  const report = reportCatalogue.find((item) => item.id === reportId);
  const activeFigure = preview?.figures.find(
    (figure) => figure.label === focus,
  );
  const rows =
    preview?.rows.filter(
      (row) => !activeFigure || activeFigure.recordIds.includes(row.id),
    ) ?? [];
  const statuses = (
    reportId === 'RPT-01'
      ? ['active', 'closed']
      : reportId === 'RPT-07'
        ? ['open', 'reconciled', 'closed']
        : reportId === 'RPT-03'
          ? [
              'pending',
              'queried',
              'accepted',
              'rejected',
              'discrepancy',
              'distinct',
              'clarification',
            ]
          : ['pending', 'queried', 'accepted', 'rejected']
  ).map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
  if (target)
    return (
      <View className="gap-5 pb-8">
        <BackLink
          label="Report preview"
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
  return (
    <View className="gap-5 pb-8">
      {!report && (
        <>
          {mobile ? (
            <DashboardIntro
              title="Programme reports"
              name={account.name}
              assignment={account.assignment}
            />
          ) : (
            <Heading
              primary
              title="Programme reports"
              description="Interactive previews from shared local records"
            />
          )}
          <DashboardSection title="Report catalogue">
            {reportCatalogue.map((item) => (
              <RecordRow
                key={item.id}
                title={`${item.id} · ${item.title}`}
                subtitle={item.description}
                onPress={() => {
                  setReportId(item.id);
                  setFilters(emptyReportFilters);
                  setApplied(emptyReportFilters);
                  setFocus(null);
                  setError('');
                  onNavigate();
                }}
              />
            ))}
          </DashboardSection>
        </>
      )}
      {report && preview && (
        <>
          {!mobile && (
            <BackLink
              label="Report catalogue"
              inverse={false}
              onPress={() => setReportId(null)}
            />
          )}
          <Heading
            primary
            title={report.title}
            description={`${report.id} · Interactive local preview`}
          />
          <DashboardSection title="Filters">
            <View className="gap-4 pt-4">
              <IntelligenceFilters
                data={scoped}
                filters={filters}
                onChange={setFilters}
                dates={reportId !== 'RPT-01'}
                statuses={statuses}
                products={
                  reportId === 'RPT-04'
                    ? ['Maize', 'Cassava']
                    : reportId === 'RPT-05'
                      ? ['Eggs']
                      : undefined
                }
              />
              {error && <Notice error message={error} />}
              <AppButton
                label="Update preview"
                variant="accent"
                onPress={() => {
                  const message = reportFilterError(filters);
                  setError(message ?? '');
                  if (!message) {
                    setApplied({ ...filters });
                    setFocus(null);
                  }
                }}
              />
              <AppButton
                label="Clear filters"
                variant="quiet"
                onPress={() => {
                  setFilters(emptyReportFilters);
                  setApplied(emptyReportFilters);
                  setFocus(null);
                  setError('');
                }}
              />
            </View>
          </DashboardSection>
          <Text className="font-jakarta-regular text-label text-muted-foreground">
            {preview.note}
          </Text>
          <Detail
            label="Preview period"
            value={
              reportId === 'RPT-01'
                ? 'Current coverage snapshot'
                : `${applied.from || 'All dates'} – ${applied.to || 'All dates'}`
            }
          />
          <Text className="font-jakarta-regular text-caption text-muted-foreground">
            Live local preview · shared records on this device.{' '}
            {reportId !== 'RPT-01' && preview.missingDates > 0
              ? `${preview.missingDates} supporting records have no event date.`
              : ''}
          </Text>
          <Detail
            label="Latest shared record timestamp"
            value={preview.latestSharedAt ?? 'Not recorded'}
          />
          <DashboardStatistics
            title="Report summary"
            items={preview.figures.map((figure) => ({
              ...figure,
              onPress: () => setFocus(figure.label),
            }))}
          />
          <DashboardSection title={focus ?? 'Supporting records'}>
            {focus && (
              <AppButton
                label="Show all supporting records"
                variant="quiet"
                onPress={() => setFocus(null)}
              />
            )}
            {rows.map((row) => (
              <RecordRow
                key={row.id}
                title={row.title}
                subtitle={`${row.note} · ${intelligenceDate(row.date) || 'Date unavailable'}`}
                trailing={
                  <Status
                    compact
                    value={
                      row.status === 'closed' && row.target.kind === 'batch'
                        ? 'batch-closed'
                        : row.status
                    }
                  />
                }
                onPress={() => {
                  setTarget(row.target);
                  onNavigate();
                }}
              />
            ))}
            {!rows.length && (
              <Text className="py-4 font-jakarta-regular text-body text-muted-foreground">
                No shared records match this preview.
              </Text>
            )}
          </DashboardSection>
        </>
      )}
    </View>
  );
}
