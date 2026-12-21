import { Text, View, useWindowDimensions } from 'react-native';
import { AppButton } from '@/components/AppButton';
import {
  parseReceiptQuantity,
  receiptQuantity,
  receiptReference,
  receiptSource,
  type ReceiptEntry,
} from '@/domain/collectionRules';
import { latestOutputVersion } from '@/domain/outputRules';
import type { Output, ProgrammeData, Receipt } from '@/domain/registryModels';
import type { StaffAccount } from '@/features/demo/accounts';
import { CycleSelector } from '@/features/registry/CycleSelector';
import { OptionDropdown } from '@/features/registry/FormOptions';
import { Notice, Status } from '@/features/registry/RegistryControls';
import {
  FormSection as Section,
  FormSummary as Summary,
  FormInput as Input,
  FormTotal as Accepted,
} from '@/features/registry/MobileForm';

type ErrorKey = keyof ReceiptEntry | 'correctionReason';
export type ReceiptErrors = Partial<Record<ErrorKey, string>>;

// Locate existing domain validation messages without changing the validation rules.
export function receiptInputErrors(
  message: string,
  entry: ReceiptEntry,
  output?: Output,
): ReceiptErrors {
  if (/correction/i.test(message) && !/source|allocated/i.test(message))
    return { correctionReason: message };
  if (/source|output/i.test(message) && !/date/i.test(message))
    return { outputId: message };
  if (/date|time/i.test(message)) return { date: message, time: message };
  if (/difference/i.test(message)) return { discrepancyReason: message };
  if (/Explain the rejected/i.test(message))
    return { rejectionReason: message };
  if (output) {
    for (const name of ['received', 'rejected'] as const) {
      try {
        parseReceiptQuantity(
          entry,
          entry[name],
          entry[name === 'received' ? 'receivedLoose' : 'rejectedLoose'],
          output.unit,
        );
      } catch {
        return {
          [name]: message,
          ...(entry.entry === 'trays'
            ? {
                [name === 'received' ? 'receivedLoose' : 'rejectedLoose']:
                  message,
              }
            : {}),
        };
      }
    }
  }
  if (/Rejected quantity/i.test(message)) return { rejected: message };
  if (/Received quantity|positive/i.test(message)) return { received: message };
  return {};
}

export function MobileReceiptForm({
  data,
  account,
  sources,
  selected,
  entry,
  update,
  correctionReason,
  onCorrectionReason,
  errors,
  busy,
  onSave,
}: {
  data: ProgrammeData;
  account: StaffAccount;
  sources: Output[];
  selected?: Receipt;
  entry: ReceiptEntry;
  update: (change: Partial<ReceiptEntry>) => void;
  correctionReason: string;
  onCorrectionReason: (value: string) => void;
  errors: ReceiptErrors;
  busy: boolean;
  onSave: () => void;
}) {
  const { width } = useWindowDimensions();
  const source = sources.find((output) => output.id === entry.outputId);
  const details =
    source &&
    receiptSource(data, {
      id: '',
      outputId: source.id,
      received: 0,
      accepted: 0,
    });
  const version = source && latestOutputVersion(data, source);
  const previous = data.receipts.filter(
    (receipt) =>
      receipt.outputId === entry.outputId && receipt.id !== selected?.id,
  );
  const previousReceived = previous.reduce(
    (sum, receipt) => sum + receipt.received,
    0,
  );
  const pair = width >= 360 ? 'flex-row' : 'flex-col';
  let accepted = 'Enter delivery quantities';
  let cumulative: number | undefined;
  if (source) {
    try {
      const received = parseReceiptQuantity(
        entry,
        entry.received,
        entry.receivedLoose,
        source.unit,
      );
      const rejected = parseReceiptQuantity(
        entry,
        entry.rejected,
        entry.rejectedLoose,
        source.unit,
      );
      if (received > 0 && rejected <= received) {
        accepted = receiptQuantity(received - rejected, source.unit);
        cumulative = previousReceived + received;
      }
    } catch {
      /* Keep incomplete input available for editing. */
    }
  }
  const label = (output: Output) => {
    const sourceDetails = receiptSource(data, {
      id: '',
      outputId: output.id,
      received: 0,
      accepted: 0,
    });
    return `${sourceDetails.farmer?.name ?? ''} · ${sourceDetails.unit?.product ?? ''} · ${receiptQuantity(latestOutputVersion(data, output).quantity, output.unit)} declared · ${output.id}`;
  };
  const quantityUnit =
    entry.entry === 'trays'
      ? 'full trays'
      : source?.unit === 'eggs'
        ? 'eggs'
        : 'kg';
  return (
    <View className="gap-6 pb-6">
      <View className="gap-4">
        {selected ? (
          <Text className="font-jakarta-semibold text-h4 text-primary">
            Source output
          </Text>
        ) : (
          <CycleSelector
            compact
            label="Source output"
            value={entry.outputId}
            options={sources.map((output) => ({
              value: output.id,
              label: label(output),
            }))}
            onChange={(outputId) =>
              update({
                outputId,
                entry:
                  sources.find((output) => output.id === outputId)?.unit ===
                  'eggs'
                    ? 'eggs'
                    : 'kg',
                received: '',
                rejected: '0',
              })
            }
          />
        )}
        {errors.outputId && (
          <Text
            accessibilityRole="alert"
            className="font-jakarta-medium text-caption text-error"
          >
            {errors.outputId}
          </Text>
        )}
        {source && details && version && (
          <View className="gap-2 rounded-lg bg-brand-cloud p-3">
            <Text className="font-jakarta-semibold text-body text-primary">
              {details.farmer?.name} · {details.unit?.product}
            </Text>
            <Summary
              inline
              label="Declared source quantity"
              value={receiptQuantity(version.quantity, source.unit)}
            />
            <Summary
              inline
              label="Source output / version"
              value={`${source.id} · version ${selected?.sourceVersion ?? version.number}`}
            />
            <View className="flex-row items-center gap-2">
              <Text className="font-jakarta-medium text-caption text-muted-foreground">
                Source review
              </Text>
              <Status value={version.reviewStatus} compact />
            </View>
            <Summary
              inline
              label="Previous deliveries"
              value={`${previous.length} · ${receiptQuantity(previousReceived, source.unit)} received`}
            />
            {previous.map((receipt) => (
              <Summary
                inline
                key={receipt.id}
                label={receiptReference(receipt)}
                value={`${receiptQuantity(receipt.received, source.unit)} received · ${receiptQuantity(receipt.accepted, source.unit)} accepted`}
              />
            ))}
          </View>
        )}
        {version && version.reviewStatus !== 'accepted' && (
          <Notice message="Source review remains unresolved. Recording a receipt does not approve it." />
        )}
      </View>
      <Section title="Delivery quantities">
        {source?.unit === 'eggs' && (
          <OptionDropdown
            compact
            label="Quantity entry"
            value={entry.entry}
            options={[
              { value: 'eggs', label: 'Individual eggs' },
              { value: 'trays', label: 'Trays + loose eggs' },
            ]}
            onChange={(value) =>
              update({
                entry: value,
                received: '',
                rejected: '0',
                receivedLoose: '0',
                rejectedLoose: '0',
              })
            }
          />
        )}
        <View className={`gap-3 ${pair}`}>
          <Input
            label={`Received (${quantityUnit})`}
            value={entry.received}
            onChange={(received) => update({ received })}
            error={errors.received}
            numeric
          />
          <Input
            label={`Rejected (${quantityUnit})`}
            value={entry.rejected}
            onChange={(rejected) => update({ rejected })}
            error={errors.rejected}
            numeric
          />
        </View>
        {entry.entry === 'trays' && (
          <View className={`gap-3 ${pair}`}>
            <Input
              label="Received loose eggs · 0–29"
              value={entry.receivedLoose}
              onChange={(receivedLoose) => update({ receivedLoose })}
              error={errors.receivedLoose}
              numeric
            />
            <Input
              label="Rejected loose eggs · 0–29"
              value={entry.rejectedLoose}
              onChange={(rejectedLoose) => update({ rejectedLoose })}
              error={errors.rejectedLoose}
              numeric
            />
          </View>
        )}
        <Accepted value={accepted} />
        {source && cumulative !== undefined && (
          <Summary
            label="Cumulative received"
            value={receiptQuantity(cumulative, source.unit)}
          />
        )}
        <Input
          label="Rejection reason · required when rejecting"
          value={entry.rejectionReason}
          onChange={(rejectionReason) => update({ rejectionReason })}
          error={errors.rejectionReason}
          multiline
        />
        <Input
          label="Discrepancy explanation · required for over-delivery or final difference"
          value={entry.discrepancyReason}
          onChange={(discrepancyReason) => update({ discrepancyReason })}
          error={errors.discrepancyReason}
          multiline
        />
      </Section>
      <Section title="Delivery details">
        <OptionDropdown
          compact
          label="Delivery context"
          value={entry.context}
          options={[
            { value: 'partial', label: 'Partial' },
            { value: 'final', label: 'Final' },
            { value: 'unknown', label: 'Unknown' },
          ]}
          onChange={(context) => update({ context })}
        />
        <View className={`gap-3 ${pair}`}>
          <Input
            label="Date · YYYY-MM-DD"
            value={entry.date}
            onChange={(date) => update({ date })}
            error={errors.date}
          />
          <Input
            label="Time · HH:mm WAT"
            value={entry.time}
            onChange={(time) => update({ time })}
            error={errors.time}
          />
        </View>
        {source && <Summary label="Receiving officer" value={account.name} />}
        {selected && (
          <Input
            label="Correction reason · required"
            value={correctionReason}
            onChange={onCorrectionReason}
            error={errors.correctionReason}
            multiline
          />
        )}
      </Section>
      <AppButton
        label={selected ? 'Save correction' : 'Record receipt'}
        variant="accent"
        onPress={onSave}
        disabled={busy || !entry.outputId}
      />
    </View>
  );
}

export function MobileReceiptDetails({
  data,
  account,
  receipt,
  onCorrect,
}: {
  data: ProgrammeData;
  account: StaffAccount;
  receipt: Receipt;
  onCorrect: () => void;
}) {
  const { output, farmer, unit } = receiptSource(data, receipt);
  if (!output) return <Notice error message="Source output is unavailable." />;
  const version = latestOutputVersion(data, output);
  const allocation = data.allocations.find(
    (item) => item.receiptId === receipt.id,
  );
  const batch = data.batches.find((item) => item.id === allocation?.batchId);
  const quantity = (value: number) => receiptQuantity(value, output.unit);
  return (
    <View className="gap-6 pb-6">
      <View className="gap-3 rounded-lg bg-brand-cloud p-4">
        <Text className="font-jakarta-semibold text-body text-primary">
          {receiptReference(receipt)}
        </Text>
        <Text className="font-jakarta-regular text-label text-foreground">
          {farmer?.name} · {unit?.product}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Status value={receipt.syncStatus ?? 'synced'} compact />
          <Status value={version.reviewStatus} compact />
        </View>
        <Summary
          label="Source output / version"
          value={`${receipt.outputId} · version ${receipt.sourceVersion ?? 1}`}
        />
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="font-jakarta-medium text-caption text-muted-foreground">
            Current source review
          </Text>
          <Status value={version.reviewStatus} compact />
        </View>
        <Summary
          label="Declared at receipt"
          value={quantity(receipt.declared ?? version.quantity)}
        />
      </View>
      <Section title="Delivery quantities">
        <View className="flex-row flex-wrap gap-6">
          <Summary label="Received" value={quantity(receipt.received)} />
          <Summary
            label="Rejected"
            value={quantity(
              receipt.rejected ?? receipt.received - receipt.accepted,
            )}
          />
        </View>
        <Accepted value={quantity(receipt.accepted)} />
        {receipt.rejectionReason && (
          <Summary label="Rejection reason" value={receipt.rejectionReason} />
        )}
        {receipt.discrepancyReason && (
          <Summary
            label="Discrepancy explanation"
            value={receipt.discrepancyReason}
          />
        )}
      </Section>
      <Section title="Delivery details">
        <Summary
          label="Delivery context"
          value={receipt.context ?? 'Unknown'}
        />
        <Summary
          label="Date and time · WAT"
          value={
            receipt.receivedAt?.slice(0, 16).replace('T', ' ') ??
            'Existing record'
          }
        />
        <Summary
          label="Receiving officer"
          value={
            receipt.receiverId === account.id
              ? account.name
              : (receipt.receiverId ?? 'Existing record')
          }
        />
        <Summary
          label="Batch allocation"
          value={batch?.reference ?? 'Unallocated'}
        />
        {receipt.correctionReason && (
          <Summary label="Latest correction" value={receipt.correctionReason} />
        )}
        {receipt.revisions?.map((revision, index) => (
          <Summary
            key={index}
            label={`Previous revision ${index + 1}`}
            value={`${quantity(revision.received)} received · ${revision.reason}`}
          />
        ))}
      </Section>
      {!allocation && account.role === 'collection' && (
        <AppButton
          label="Correct receipt"
          variant="accent"
          onPress={onCorrect}
        />
      )}
    </View>
  );
}
