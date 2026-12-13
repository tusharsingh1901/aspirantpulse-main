import { useState, useContext, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Loader2, RotateCcw, Save, ChevronDown, Lightbulb } from 'lucide-react';
import { Button, Input } from '../../ui';
import { UserContext } from '../../../context/UserContext';
import { updateUserProfile } from '../../../services/users/user';
import { getPersonalizedRecommendations } from '../../../services/recommendations/recommendationService';
import {
  buildAssistantProfilePayload,
  storeAssistantResults,
  getAssistantUserId,
  readAssistantProgress,
  writeAssistantProgress,
  clearAssistantProgress,
} from '../../../utils/assistantProfile';
import { STEP_TIPS } from '../../../utils/assistantCopilotContent';
import {
  buildSteps,
  pruneFormFields,
  getVisibleFields,
  getSelectOptions,
  FIELD_TYPES,
  REVIEW_FIELD_ORDER,
} from '../../../utils/assistantSteps';
import { toast } from 'react-hot-toast';

const migrateSavedStep = (savedStep) => {
  if (typeof savedStep !== 'number' || savedStep < 0) return 0;
  // Old 5-step drafts map: 0→0, 1–3→1, 4+→2
  if (savedStep <= 0) return 0;
  if (savedStep >= 4) return 2;
  return Math.min(savedStep, 2);
};

const optionLabel = (t, value) => {
  if (value === undefined || value === null || value === '') return value;
  const options = t('assistant.options', { returnObjects: true });
  if (options && typeof options === 'object' && options[value]) return options[value];
  return String(value);
};

const AssistantField = ({ field, value, onChange, t, formData }) => {
  const type = FIELD_TYPES[field];
  const options = getSelectOptions(field, formData);

  const handleValueChange = (rawValue) => {
    if (field === 'age') {
      const digitsOnly = rawValue.replace(/\D/g, '');
      if (!digitsOnly) {
        onChange(field, '');
        return;
      }
      onChange(field, String(Math.min(Number(digitsOnly), 120)));
      return;
    }
    onChange(field, rawValue);
  };

  if (type === 'multiselect') {
    return (
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium text-ink mb-2">{t(`assistant.field_${field}`)}</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((opt) => {
            const selected = Array.isArray(value) && value.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  const current = Array.isArray(value) ? value : [];
                  onChange(
                    field,
                    selected ? current.filter((item) => item !== opt) : [...current, opt]
                  );
                }}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-pill border text-sm transition-colors duration-micro ${
                  selected ? 'bg-ink text-cotton border-ink' : 'bg-cotton text-ink-2 border-muted hover:bg-paper-2'
                }`}
              >
                {selected && <Check className="w-3.5 h-3.5" aria-hidden />}
                {optionLabel(t, opt)}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  }

  if (type === 'select') {
    return (
      <div>
        <label htmlFor={`field-${field}`} className="block text-sm font-medium text-ink mb-1.5">
          {t(`assistant.field_${field}`)}
        </label>
        <div className="relative">
          <select
            id={`field-${field}`}
            value={value || ''}
            onChange={(e) => onChange(field, e.target.value)}
            className="field w-full appearance-none pr-10"
          >
            <option value="">{t('assistant.select_option')}</option>
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {optionLabel(t, opt)}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted"
            aria-hidden
          />
        </div>
      </div>
    );
  }

  return (
    <Input
      label={t(`assistant.field_${field}`)}
      type={field === 'age' ? 'text' : type}
      inputMode={field === 'age' ? 'numeric' : undefined}
      pattern={field === 'age' ? '[0-9]*' : undefined}
      id={`field-${field}`}
      value={value || ''}
      onChange={(e) => handleValueChange(e.target.value)}
      placeholder={field === 'age' ? t('assistant.enter_age') : ''}
      maxLength={field === 'age' ? 3 : undefined}
    />
  );
};

const isReviewStep = (step) => step.id === 'review';

const StepRail = ({ steps, currentStep, t }) => (
  <nav aria-label="Eligibility steps">
    <h2 className="text-sm text-muted mb-3">{t('assistant.journey')}</h2>
    <ol className="space-y-1">
      {steps.map((s, i) => {
        const done = i < currentStep;
        const active = i === currentStep;
        return (
          <li
            key={`${s.id}-${s.labelKey}`}
            aria-current={active ? 'step' : undefined}
            className={`flex items-start gap-3 px-3 py-2.5 rounded-button ${active ? 'bg-cotton shadow-[var(--edge-stock)]' : ''}`}
          >
            <span
              className={`mt-0.5 w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-xs fig ${
                done ? 'bg-ink text-cotton' : active ? 'border-2 border-ink text-ink' : 'border border-muted text-muted'
              }`}
              aria-hidden
            >
              {done ? <Check className="w-3.5 h-3.5" strokeWidth={2.5} /> : i + 1}
            </span>
            <span className="min-w-0">
              <span className={`block text-sm ${active || done ? 'text-ink font-medium' : 'text-muted'}`}>
                {t(`assistant.${s.labelKey}`)}
              </span>
              <span className="block text-sm text-muted">{t(`assistant.${s.subtitleKey}`)}</span>
              {done && <span className="sr-only">Completed</span>}
            </span>
          </li>
        );
      })}
    </ol>
  </nav>
);

const EligibilityAssistant = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isUserLoggedIn } = useContext(UserContext);
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [userId, setUserId] = useState(() => (isUserLoggedIn ? getAssistantUserId() : "guest"));

  useEffect(() => {
    setUserId(isUserLoggedIn ? getAssistantUserId() : "guest");
  }, [isUserLoggedIn]);

  // Load only this logged-in user's draft; empty for new / other accounts
  useEffect(() => {
    if (!userId) {
      setFormData({});
      setCurrentStep(0);
      return;
    }
    const saved = readAssistantProgress(userId);
    if (saved?.formData) {
      setFormData(saved.formData);
      setCurrentStep(migrateSavedStep(saved.currentStep));
    } else {
      setFormData({});
      setCurrentStep(0);
    }
  }, [userId]);

  const steps = useMemo(() => buildSteps(), []);
  const progress = Math.round((currentStep / (steps.length - 1)) * 100);
  const step = steps[currentStep] || steps[0];
  const isReview = isReviewStep(step);
  const isLastStep = currentStep === steps.length - 1;
  const visibleFields = useMemo(() => getVisibleFields(step, formData), [step, formData]);
  const fieldFilled = (field) => {
    const value = formData[field];
    return Array.isArray(value) ? value.length > 0 : Boolean(value);
  };
  const canProceed = isReview || visibleFields.every(fieldFilled);

  const stepTip = useMemo(() => {
    const tipFn = STEP_TIPS[step.id];
    if (!tipFn || !canProceed) return null;
    return tipFn(formData);
  }, [step.id, formData, canProceed]);

  const handleChange = (field, value) => {
    setFormData((prev) => pruneFormFields({ ...prev, [field]: value }));
  };

  const persistLocal = useCallback((stepIndex = currentStep, data = formData) => {
    const activeUserId = (isUserLoggedIn && getAssistantUserId()) || "guest";
    writeAssistantProgress(stepIndex, data, activeUserId);
  }, [currentStep, formData, isUserLoggedIn]);

  const saveProfile = async () => {
    if (!isUserLoggedIn) return;
    try {
      await updateUserProfile(buildAssistantProfilePayload(formData));
    } catch {
      // Non-blocking
    }
  };

  const handleSaveProgress = async () => {
    persistLocal();
    await saveProfile();
    toast.success(t('assistant.progress_saved'));
  };

  const handleReset = () => {
    setFormData({});
    setCurrentStep(0);
    clearAssistantProgress();
    toast.success(t('assistant.fields_reset'));
  };

  const finish = async () => {
    if (!isUserLoggedIn) {
      persistLocal(currentStep, formData);
      const streams = Array.isArray(formData.examStreams) ? formData.examStreams : [];
      if (streams.length) {
        try {
          localStorage.setItem("ap_home_stream", streams[0]);
        } catch {
          // ignore storage errors
        }
      }
      toast.success("Preferences saved. Showing matching exams.");
      const params = new URLSearchParams();
      if (streams[0]) params.set("category", streams[0]);
      if (formData.education) params.set("education", formData.education);
      const qs = params.toString();
      navigate(qs ? `/exams?${qs}` : "/exams");
      return;
    }

    setIsSubmitting(true);

    try {
      await updateUserProfile(buildAssistantProfilePayload(formData));
      clearAssistantProgress();
      const data = await getPersonalizedRecommendations(1, 16);
      storeAssistantResults(data);
      navigate('/recommendations', { state: { fromAssistant: true } });
    } catch {
      toast.error(t('assistant.error_match'));
      setIsSubmitting(false);
    }
  };

  const handleNext = async () => {
    if (!canProceed) return;
    if (isLastStep) {
      await finish();
    } else {
      const next = currentStep + 1;
      setCurrentStep(next);
      persistLocal(next, formData);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      const prev = currentStep - 1;
      setCurrentStep(prev);
      persistLocal(prev, formData);
    }
  };

  const reviewRows = REVIEW_FIELD_ORDER
    .filter((key) => fieldFilled(key))
    .map((key) => [
      t(`assistant.label_${key}`),
      Array.isArray(formData[key])
        ? formData[key].map((item) => optionLabel(t, item)).join(", ")
        : key === "age"
          ? formData[key]
          : optionLabel(t, formData[key]),
    ]);

  const trustItems = [
    { title: t('assistant.trust_free'), subtitle: t('assistant.trust_free_sub') },
    { title: t('assistant.trust_secure'), subtitle: t('assistant.trust_secure_sub') },
  ];

  return (
    <div className="dash-page space-y-6">
      <header className="pb-6 border-b border-rule flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold text-ink">{t('assistant.title')}</h1>
          <p className="text-base text-ink-2 mt-2">
            {t('assistant.step_of', {
              current: currentStep + 1,
              total: steps.length,
              label: t(`assistant.${step.labelKey}`),
            })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" type="button" onClick={handleReset}>
            <RotateCcw className="w-4 h-4" aria-hidden />
            {t('assistant.reset')}
          </Button>
          <Button variant="outline" size="sm" type="button" onClick={handleSaveProgress}>
            <Save className="w-4 h-4" aria-hidden />
            {t('assistant.save_progress')}
          </Button>
        </div>
      </header>

      <div
        className="lg:hidden h-1.5 rounded-pill bg-paper-3 overflow-hidden"
        role="progressbar"
        aria-label="Progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <div
          className="h-full w-full bg-ink origin-left transition-transform duration-short"
          style={{ transform: `scaleX(${Math.max(progress, 4) / 100})` }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
        <aside className="hidden lg:block lg:sticky lg:top-[calc(var(--topbar-height)+var(--space-lg))]">
          <StepRail steps={steps} currentStep={currentStep} t={t} />
          <dl className="mt-6 pt-5 border-t border-rule space-y-3">
            {trustItems.map(({ title, subtitle }) => (
              <div key={title}>
                <dt className="text-sm font-medium text-ink">{title}</dt>
                <dd className="text-sm text-muted">{subtitle}</dd>
              </div>
            ))}
          </dl>
        </aside>

        <section className="card p-5 sm:p-6 max-w-[760px]" aria-labelledby="assistant-step-heading">
          <h2 id="assistant-step-heading" className="text-xl font-semibold text-ink">
            {t(`assistant.${step.promptKey}`)}
          </h2>
          {!isReview && (
            <p className="text-sm text-ink-2 mt-2 max-w-[60ch]">
              <span className="font-medium text-ink">{t('assistant.why_prefix')} </span>
              {t(`assistant.${step.whyKey}`)}
            </p>
          )}

          <div className="mt-6">
            {isReview ? (
              <dl className="border border-rule rounded-input overflow-hidden">
                {reviewRows.map(([label, value]) => (
                  <div
                    key={label}
                    className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] gap-x-4 gap-y-1 px-4 py-3 border-t border-rule first:border-t-0"
                  >
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="text-base text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className={visibleFields.length > 1 ? 'grid grid-cols-1 sm:grid-cols-2 gap-5' : 'space-y-5'}>
                {visibleFields.map((field) => (
                  <AssistantField
                    key={field}
                    field={field}
                    value={formData[field]}
                    onChange={handleChange}
                    t={t}
                    formData={formData}
                  />
                ))}
              </div>
            )}
          </div>

          {stepTip && canProceed && (
            <div className="mt-6 flex items-start gap-2.5 p-3 rounded-input bg-paper-2 border border-rule" role="status">
              <Lightbulb className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden />
              <p className="text-sm text-ink-2">{stepTip}</p>
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-rule flex flex-wrap items-center justify-end gap-3">
            {currentStep > 0 && (
              <Button variant="outline" type="button" onClick={handleBack}>
                {t('assistant.back')}
              </Button>
            )}
            <Button type="button" onClick={handleNext} disabled={!canProceed || isSubmitting} aria-busy={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
                  {t('assistant.finding')}
                </>
              ) : isLastStep ? t('assistant.find_schemes') : t('assistant.continue')}
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default EligibilityAssistant;
