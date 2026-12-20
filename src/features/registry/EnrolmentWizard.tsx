import { useContext, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Text, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import type {
  EnrolmentDraft,
  EnrolmentInput,
  FarmerKind,
} from '@/domain/registryModels';
import { emptyEnrolment, enquiryError } from '@/domain/registryRules';
import { MobileFormValidation } from './MobileForm';
import {
  CheckOption,
  Choice,
  Field,
  Heading,
  Notice,
  Panel,
} from './RegistryControls';

const options: { value: FarmerKind | ''; label: string }[] = [
  { value: 'crop', label: 'Crop' },
  { value: 'livestock', label: 'Livestock' },
  { value: 'mixed', label: 'Mixed' },
];
const sections = [
  'Eligibility and authorisation',
  'Farmer details',
  'Farming classification',
];

export function EnrolmentWizard({
  draft,
  busy,
  onSave,
  onSubmit,
  onDiscard,
  mobile = false,
}: {
  draft?: EnrolmentDraft;
  busy: boolean;
  onSave: (draft: EnrolmentDraft) => Promise<void>;
  onSubmit: (input: EnrolmentInput) => Promise<void>;
  onDiscard: () => Promise<void>;
  mobile?: boolean;
}) {
  const { watch, setValue, getValues } = useForm<EnrolmentInput>({
    defaultValues: draft?.input ?? emptyEnrolment,
  });
  const values = watch();
  const [step, setStep] = useState(draft?.step ?? 0);
  const [error, setError] = useState('');
  const [discard, setDiscard] = useState(false);
  const parentError = useContext(MobileFormValidation);

  function advance() {
    const message = enquiryError(getValues(), step);
    if (message) {
      setError(message);
      return;
    }
    setError('');
    if (step < 2) setStep(step + 1);
    else void onSubmit(getValues());
  }

  return (
    <MobileFormValidation.Provider value={error || parentError}>
      <Panel>
        <Heading
          title="Enrol a farmer"
          description="Register a fictional participant. Authorisation is recorded explicitly; this is not a real identity or programme eligibility check."
        />
        <View className="flex-row gap-2">
          {sections.map((label, index) => (
            <View
              key={label}
              className={`h-1.5 flex-1 rounded-sm ${index <= step ? 'bg-primary' : 'bg-muted'}`}
            />
          ))}
        </View>
        <Text className="font-jakarta-medium text-label text-muted-foreground">
          Step {step + 1} of 3 · {sections[step]}
        </Text>
        {step === 0 && (
          <>
            <CheckOption
              label="I have checked the participant against the demonstration eligibility criteria."
              checked={values.eligible}
              onChange={(v) => setValue('eligible', v)}
            />
            <CheckOption
              label="The fictional participant has authorised recording their information for programme participation."
              checked={values.authorised}
              onChange={(v) => setValue('authorised', v)}
            />
            {mobile && error && <Notice message={error} error />}
          </>
        )}
        {step === 1 && (
          <>
            <Field
              label="Full name"
              value={values.name}
              onChange={(v) => setValue('name', v)}
              placeholder="e.g. Tola Adamu"
            />
            <Field
              label="Community / location"
              value={values.location}
              onChange={(v) => setValue('location', v)}
              placeholder="e.g. North pilot zone"
            />
            <Field
              label="Demo phone (optional)"
              value={values.phone}
              onChange={(v) => setValue('phone', v)}
              keyboardType="phone-pad"
              placeholder="Fictional number only"
            />
          </>
        )}
        {step === 2 && (
          <>
            <Choice<FarmerKind | ''>
              label="Type of agricultural activity"
              value={values.kind}
              options={options}
              onChange={(v) => setValue('kind', v)}
            />
            <Notice message="One farmer profile supports both crop and livestock activities. A matching profile is flagged for supervisor review rather than merged." />
            <View className="rounded-lg bg-muted p-4">
              <Text className="font-jakarta-semibold text-body text-foreground">
                {values.name}
              </Text>
              <Text className="font-jakarta-regular text-label text-muted-foreground">
                {values.location}
              </Text>
            </View>
          </>
        )}
        {error !== '' && !mobile && <Notice message={error} error />}
        <AppButton
          label={
            busy ? 'Saving…' : step < 2 ? 'Continue' : 'Register farmer locally'
          }
          disabled={busy}
          onPress={advance}
        />
        {step > 0 && (
          <AppButton
            label="Previous step"
            variant="outline"
            disabled={busy}
            onPress={() => {
              setError('');
              setStep(step - 1);
            }}
          />
        )}
        <AppButton
          label="Save private draft"
          variant="outline"
          disabled={busy}
          onPress={() => void onSave({ input: { ...getValues() }, step })}
        />
        {discard ? (
          <View className="gap-2">
            <Notice message="Discard this enrolment and any saved draft?" />
            <AppButton
              label="Confirm discard"
              variant="outline"
              disabled={busy}
              onPress={() => void onDiscard()}
            />
            <AppButton
              label="Keep working"
              variant="quiet"
              onPress={() => setDiscard(false)}
            />
          </View>
        ) : (
          <AppButton
            label="Discard enrolment"
            variant="quiet"
            disabled={busy}
            onPress={() => setDiscard(true)}
          />
        )}
      </Panel>
    </MobileFormValidation.Provider>
  );
}
