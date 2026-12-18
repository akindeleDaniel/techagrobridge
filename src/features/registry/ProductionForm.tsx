import { useState } from 'react';
import { View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import type { Product, ProductionUnit } from '@/domain/registryModels';
import type { RegistryCommand } from '@/domain/registryRules';
import {
  CheckOption,
  Choice,
  Field,
  Heading,
  Notice,
  Panel,
} from './RegistryControls';

type Mode = 'farm' | 'unit' | 'cycle';
const products: { value: Product; label: string }[] = [
  { value: 'Maize', label: 'Maize' },
  { value: 'Cassava', label: 'Cassava' },
  { value: 'Eggs', label: 'Poultry · Eggs' },
];
const today = () => new Date().toISOString().slice(0, 10);

export function ProductionForm({
  mode,
  parentId,
  unit,
  context,
  busy,
  onSubmit,
  onCancel,
}: {
  mode: Mode;
  parentId: string;
  unit?: ProductionUnit;
  context: string;
  busy: boolean;
  onSubmit: (command: RegistryCommand) => Promise<void>;
  onCancel: () => void;
}) {
  const [values, setValues] = useState({
    name: '',
    location: '',
    area: '',
    housing: '',
    startDate: today(),
    expectedHarvest: '',
    origin: '',
    count: '',
  });
  const [product, setProduct] = useState<Product>('Maize');
  const [demoGps, setDemoGps] = useState(false);
  const [cancel, setCancel] = useState(false);
  const field = (
    key: keyof typeof values,
    label: string,
    placeholder?: string,
    keyboardType?: 'default' | 'decimal-pad' | 'number-pad',
  ) => (
    <Field
      label={label}
      value={values[key]}
      onChange={(value) => setValues((old) => ({ ...old, [key]: value }))}
      placeholder={placeholder}
      keyboardType={keyboardType}
    />
  );

  function submit() {
    const {
      name,
      location,
      area,
      housing,
      startDate,
      expectedHarvest,
      origin,
      count,
    } = values;
    if (mode === 'farm')
      void onSubmit({
        type: 'farm',
        farmerId: parentId,
        name,
        location,
        area,
        demoGps,
      });
    else if (mode === 'unit')
      void onSubmit({
        type: 'unit',
        farmId: parentId,
        name,
        product,
        area,
        housing,
      });
    else
      void onSubmit({
        type: 'cycle',
        unitId: parentId,
        name,
        startDate,
        expectedHarvest,
        origin,
        count,
      });
  }
  return (
    <Panel>
      <Heading
        title={
          mode === 'farm'
            ? 'Register farm'
            : mode === 'unit'
              ? 'Add production unit'
              : 'Start production cycle'
        }
        description={context}
      />
      {field(
        'name',
        mode === 'farm'
          ? 'Farm name'
          : mode === 'unit'
            ? 'Unit name'
            : 'Cycle / season name',
      )}
      {mode === 'farm' && (
        <>
          {field('location', 'Location / community')}
          {field('area', 'Farm area (ha, optional)', '2.5', 'decimal-pad')}
          <CheckOption
            label="Use fictional GPS coordinates for demonstration"
            checked={demoGps}
            onChange={setDemoGps}
          />
          <Notice
            message={
              demoGps
                ? 'Sample GPS: 9.2500, 7.4500 · 12 m illustrative accuracy. Not device-captured.'
                : 'Location coordinates will be marked not recorded.'
            }
          />
        </>
      )}
      {mode === 'unit' && (
        <>
          <Choice<Product>
            label="Production type / product"
            value={product}
            options={products}
            onChange={setProduct}
          />
          {product === 'Eggs' ? (
            <>
              {field(
                'housing',
                'Housing / production system',
                'Deep litter or cage system',
              )}
            </>
          ) : (
            field('area', 'Plot area (ha)', '1.25', 'decimal-pad')
          )}
        </>
      )}
      {mode === 'cycle' && (
        <>
          {field('startDate', 'Start date (YYYY-MM-DD)')}
          {unit?.kind === 'poultry' ? (
            <>
              {field('origin', 'Flock origin')}
              {field('count', 'Starting headcount', '200', 'number-pad')}
            </>
          ) : (
            field('expectedHarvest', 'Expected harvest (YYYY-MM-DD, optional)')
          )}
        </>
      )}
      <AppButton
        label={busy ? 'Saving…' : 'Save locally'}
        disabled={busy}
        onPress={submit}
      />
      {cancel ? (
        <View className="gap-2">
          <Notice message="Discard unsaved entries?" />
          <AppButton label="Discard" variant="outline" onPress={onCancel} />
          <AppButton
            label="Keep editing"
            variant="quiet"
            onPress={() => setCancel(false)}
          />
        </View>
      ) : (
        <AppButton
          label="Cancel"
          variant="quiet"
          disabled={busy}
          onPress={() => setCancel(true)}
        />
      )}
    </Panel>
  );
}
