import { View } from 'react-native';
import type { ProgrammeData } from '@/domain/registryModels';
import type { ReportFilters } from '@/domain/intelligenceRules';
import { Field } from '@/features/registry/RegistryControls';
import { OptionDropdown } from '@/features/registry/FormOptions';

export function IntelligenceFilters({
  data,
  filters,
  onChange,
  statuses,
  dates = true,
  products = ['Maize', 'Cassava', 'Eggs'],
}: {
  data: ProgrammeData;
  filters: ReportFilters;
  onChange: (filters: ReportFilters) => void;
  statuses: { value: string; label: string }[];
  dates?: boolean;
  products?: ('Maize' | 'Cassava' | 'Eggs')[];
}) {
  return (
    <View className="gap-4">
      <OptionDropdown
        compact
        label="Product"
        value={filters.product}
        options={[
          { value: 'all', label: 'All products' },
          ...products.map((product) => ({ value: product, label: product })),
        ]}
        onChange={(product) => onChange({ ...filters, product })}
      />
      <OptionDropdown
        compact
        label="Location / community"
        value={filters.location}
        options={[
          { value: '', label: 'All locations' },
          ...[...new Set(data.farmers.map((farmer) => farmer.location))]
            .sort()
            .map((location) => ({ value: location, label: location })),
        ]}
        onChange={(location) => onChange({ ...filters, location })}
      />
      <OptionDropdown
        compact
        label="Status"
        value={filters.status}
        options={[{ value: 'all', label: 'All statuses' }, ...statuses]}
        onChange={(status) => onChange({ ...filters, status })}
      />
      {dates && (
        <View className="gap-4 md:flex-row">
          <View className="min-w-0 flex-1">
            <Field
              label="From date · YYYY-MM-DD"
              value={filters.from}
              onChange={(from) => onChange({ ...filters, from })}
            />
          </View>
          <View className="min-w-0 flex-1">
            <Field
              label="To date · YYYY-MM-DD"
              value={filters.to}
              onChange={(to) => onChange({ ...filters, to })}
            />
          </View>
        </View>
      )}
    </View>
  );
}
