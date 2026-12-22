import { ArrowUpRight, ChevronRight } from 'lucide-react-native';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { BrandLogo } from '@/components/BrandLogo';
import { DashboardIntro, DashboardStatistics } from '@/components/Dashboard';
import { HeroSurface } from '@/components/HeroSurface';
import type { StaffAccount } from '@/features/demo/accounts';
import type { RegistryEntry } from '@/features/registry/RegistryScreen';
import { getProgrammeMetrics } from '@/domain/programmeMetrics';
import { sharedProgramme } from '@/domain/registryRules';
import { useAgricultureStore } from '@/stores/agricultureStore';
import tokens from '@/theme/tokens.json';

const number = (value: number) => new Intl.NumberFormat('en-NG').format(value);

export function ProgrammeOverview({
  openBatches,
  account,
  openRegistry,
}: {
  openBatches: () => void;
  account: StaffAccount;
  openRegistry: (view: RegistryEntry) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 1280;
  const mobile = width < 900;
  const data = useAgricultureStore((state) => state.data);
  const metrics = getProgrammeMetrics(sharedProgramme(data));
  const quantityColumns = (width - 72) / fontScale >= 288;

  return (
    <View className={mobile ? 'gap-5 pb-4' : 'gap-8 pb-10'}>
      {mobile ? (
        <>
          <DashboardIntro
            photo="programme"
            brand={<BrandLogo variant="symbol" color="reversed" size={48} />}
            title="Programme performance"
            name={account.name}
            assignment={account.assignment}
          />
          <DashboardStatistics
            title="Programme at a glance"
            items={[
              {
                label: 'Registered farmers',
                note: 'Unique people',
                value: metrics.farmers,
                onPress: () => openRegistry('directory'),
              },
              {
                label: 'Established farms',
                note: 'Linked farm records',
                value: metrics.farms,
                onPress: () => openRegistry('farms'),
              },
              {
                label: 'Active cycles',
                note: 'Crop and poultry',
                value: metrics.activeCycles,
                onPress: () => openRegistry('cycles'),
              },
            ]}
          />
          <AppButton
            label="Review batches"
            variant="accent"
            onPress={openBatches}
          />
        </>
      ) : (
        <>
          <HeroSurface
            photo="programme"
            className={`overflow-hidden rounded-2xl bg-primary ${mobile ? 'p-5' : 'px-6 py-8 md:px-10 md:py-10'}`}
          >
            <BrandLogo variant="symbol" color="reversed" size={64} />
            <Text className="mt-4 max-w-2xl font-jakarta-bold text-h1 text-primary-foreground">
              A clear view of the programme.
            </Text>
            <Text className="mt-3 max-w-2xl font-jakarta-regular text-body text-primary-foreground">
              Coverage, collection and batch readiness across the fictional
              Greenfield pilot.
            </Text>
            <View className="mt-8 h-px bg-border-interactive" />
            <View className="mt-5 flex-row flex-wrap gap-x-8 gap-y-3">
              <Text className="font-jakarta-medium text-label text-primary-foreground">
                {metrics.products.length} product lines
              </Text>
              <Text className="font-jakarta-medium text-label text-primary-foreground">
                Greenfield Collection Centre
              </Text>
              <Text className="font-jakarta-medium text-label text-primary-foreground">
                Local demonstration snapshot
              </Text>
            </View>
          </HeroSurface>

          <View
            className={
              mobile ? 'rounded-xl border border-border bg-surface p-5' : ''
            }
          >
            <Text className="font-jakarta-semibold text-overline uppercase text-muted-foreground">
              PROGRAMME AT A GLANCE
            </Text>
            <View
              className={
                mobile
                  ? 'mt-3 border-t border-border'
                  : 'mt-4 border-y border-border'
              }
              style={{ flexDirection: mobile ? 'column' : 'row' }}
            >
              {[
                {
                  label: 'Registered farmers',
                  destination: 'directory' as const,
                  value: metrics.farmers,
                  note: 'Unique people',
                },
                {
                  label: 'Established farms',
                  destination: 'farms' as const,
                  value: metrics.farms,
                  note: 'Linked farm records',
                },
                {
                  label: 'Active cycles',
                  destination: 'cycles' as const,
                  value: metrics.activeCycles,
                  note: 'Crop and poultry',
                },
              ].map((metric, index) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${metric.label}, ${metric.value}`}
                  onPress={() => openRegistry(metric.destination)}
                  key={metric.label}
                  className={
                    mobile
                      ? `flex-row items-center justify-between gap-3 py-3 ${index > 0 ? 'border-t border-border' : ''}`
                      : `min-w-0 flex-1 py-5 active:bg-muted focus:border-2 focus:border-border-interactive ${index > 0 ? 'border-l border-border pl-5' : ''}`
                  }
                >
                  <View className={mobile ? 'flex-1' : ''}>
                    <Text className="font-jakarta-medium text-label text-muted-foreground">
                      {metric.label}
                    </Text>
                    {mobile && (
                      <Text className="mt-1 font-jakarta-regular text-caption text-muted-foreground">
                        {metric.note}
                      </Text>
                    )}
                  </View>
                  <Text
                    className={`${mobile ? '' : 'mt-2'} font-jakarta-bold text-kpi text-primary`}
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {number(metric.value)}
                  </Text>
                  {!mobile && (
                    <Text className="mt-1 font-jakarta-regular text-caption text-muted-foreground">
                      {metric.note}
                    </Text>
                  )}
                  <ChevronRight
                    size={16}
                    color={tokens.colors.muted.foreground}
                  />
                </Pressable>
              ))}
            </View>
          </View>
        </>
      )}

      <View
        style={{
          flexDirection: wide ? 'row' : 'column',
          gap: mobile ? 20 : 32,
        }}
      >
        <View
          className={
            mobile ? 'rounded-xl border border-border bg-surface p-5' : ''
          }
          style={{ flex: wide ? 1.6 : undefined }}
        >
          <View
            className={
              mobile ? 'gap-2' : 'flex-row items-end justify-between gap-4'
            }
          >
            <View>
              <Text className="font-jakarta-semibold text-overline uppercase text-muted-foreground">
                PRODUCTION TO COLLECTION
              </Text>
              <Text className="mt-1 font-jakarta-semibold text-h3 text-primary">
                Product movement
              </Text>
            </View>
            <Text className="font-jakarta-regular text-caption text-muted-foreground">
              Shared local records
            </Text>
          </View>
          <Text
            className={`mt-3 font-jakarta-regular ${mobile ? 'text-body' : 'text-label'} text-muted-foreground`}
          >
            Declared output, received and accepted quantities. Products retain
            their own units.
          </Text>
          <View className="mt-5 border-t border-border">
            {metrics.products.map((item) => (
              <View key={item.product} className="border-b border-border py-5">
                <View
                  className={
                    mobile ? 'gap-2' : 'flex-row items-center justify-between'
                  }
                >
                  <Text
                    className={`font-jakarta-semibold ${mobile ? 'text-h3' : 'text-body'} text-foreground`}
                  >
                    {item.product}
                  </Text>
                  <Text
                    className={`font-jakarta-medium ${mobile ? 'text-h3' : 'text-label'} text-primary`}
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {number(item.accepted)} {item.unit} accepted
                  </Text>
                </View>
                {mobile ? (
                  <View
                    className={`mt-4 gap-3 ${quantityColumns ? 'flex-row flex-wrap' : 'flex-col'}`}
                  >
                    {[
                      { label: 'Reported output', value: item.declared },
                      {
                        label: 'Accepted output',
                        value: item.acceptedDeclared,
                      },
                      { label: 'Received', value: item.received },
                      { label: 'Allocated', value: item.allocated },
                    ].map((quantity) => (
                      <View
                        key={quantity.label}
                        className="min-w-[100px] flex-1 gap-1"
                      >
                        <Text className="font-jakarta-regular text-label text-muted-foreground">
                          {quantity.label}
                        </Text>
                        <Text
                          className="font-jakarta-medium text-body text-foreground"
                          style={{ fontVariant: ['tabular-nums'] }}
                        >
                          {number(quantity.value)} {item.unit}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <View className="mt-3 flex-row flex-wrap gap-x-6 gap-y-2">
                    <Text className="font-jakarta-regular text-label text-muted-foreground">
                      Reported output{' '}
                      <Text className="font-jakarta-semibold text-foreground">
                        {number(item.declared)} {item.unit}
                      </Text>
                    </Text>
                    <Text className="font-jakarta-regular text-label text-muted-foreground">
                      Accepted output{' '}
                      <Text className="font-jakarta-semibold text-foreground">
                        {number(item.acceptedDeclared)} {item.unit}
                      </Text>
                    </Text>
                    <Text className="font-jakarta-regular text-label text-muted-foreground">
                      Received{' '}
                      <Text className="font-jakarta-semibold text-foreground">
                        {number(item.received)} {item.unit}
                      </Text>
                    </Text>
                    <Text className="font-jakarta-regular text-label text-muted-foreground">
                      Allocated{' '}
                      <Text className="font-jakarta-semibold text-foreground">
                        {number(item.allocated)} {item.unit}
                      </Text>
                    </Text>
                  </View>
                )}
                <View className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
                  <View
                    className="h-full rounded-full bg-primary"
                    style={{
                      width: `${item.received > 0 ? (item.accepted / item.received) * 100 : 0}%`,
                    }}
                  />
                </View>
                <Text className="mt-1 font-jakarta-regular text-caption text-muted-foreground">
                  Accepted share of received quantity:{' '}
                  {item.received > 0
                    ? Math.round((item.accepted / item.received) * 100)
                    : 0}
                  %
                </Text>
              </View>
            ))}
          </View>
        </View>
        <View
          className="rounded-xl border border-border bg-surface p-5 md:p-6"
          style={{
            flex: wide ? 1 : undefined,
            alignSelf: mobile ? 'stretch' : 'flex-start',
          }}
        >
          <Text className="font-jakarta-semibold text-overline uppercase text-muted-foreground">
            BATCH ASSURANCE
          </Text>
          <Text className="mt-2 font-jakarta-semibold text-h3 text-primary">
            Attention required
          </Text>
          <Text
            className={`mt-2 font-jakarta-regular ${mobile ? 'text-body' : 'text-label'} text-muted-foreground`}
          >
            {metrics.openIssues.length} batches with unresolved conditions ·{' '}
            {metrics.readyBatches} ready for closure review
          </Text>
          <Text className="mt-3 font-jakarta-regular text-label text-muted-foreground">
            {metrics.batchCounts.open} open · {metrics.batchCounts.reconciled}{' '}
            reconciled · {metrics.batchCounts.closed} closed
          </Text>
          <View className="mt-5 border-t border-border">
            {metrics.openIssues.map((batch) => (
              <View key={batch.id} className="border-b border-border py-4">
                <Text className="font-jakarta-semibold text-label text-foreground">
                  {batch.reference} · {batch.product}
                </Text>
                <Text className="mt-1 font-jakarta-regular text-label text-warning">
                  {metrics.batchConditions[batch.id].join(' · ')}
                </Text>
              </View>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View batches"
            onPress={openBatches}
            className="mt-4 min-h-12 flex-row items-center gap-2 self-start focus:border-2 focus:border-border-interactive"
          >
            <Text className="font-jakarta-semibold text-label text-primary">
              View batch register
            </Text>
            <ArrowUpRight size={17} color={tokens.colors.primary.DEFAULT} />
          </Pressable>
        </View>
      </View>
      <Text
        className={`font-jakarta-regular ${mobile ? 'text-label' : 'text-caption'} text-muted-foreground`}
      >
        Figures reflect shared fictional records stored on this device. No
        remote synchronisation or live period trends.
      </Text>
    </View>
  );
}
