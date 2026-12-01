'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { StepperAnswer, StepperQuestion } from '@/types/database';

interface QuestionStepperCardProps {
  questions: StepperQuestion[];
  completed?: boolean;
  loading?: boolean;
  onComplete: (answers: StepperAnswer[]) => void;
}

export function QuestionStepperCard({
  questions,
  completed = false,
  loading = false,
  onComplete,
}: QuestionStepperCardProps) {
  const [stepIndex, setStepIndex] = React.useState(0);
  const [selectedOptions, setSelectedOptions] = React.useState<
    Record<number, string>
  >({});
  const [customInputs, setCustomInputs] = React.useState<Record<number, string>>(
    {}
  );
  const [submitted, setSubmitted] = React.useState(completed);

  const total = questions.length;
  const currentQ = questions[stepIndex];

  if (!currentQ) return null;

  const currentCustom = customInputs[stepIndex] ?? '';
  const currentSelected = selectedOptions[stepIndex] ?? '';
  const effectiveAnswer = currentCustom.trim() || currentSelected;

  function buildAnswersArray(overrideStepAnswer?: string): StepperAnswer[] {
    return questions.map((q, idx) => {
      const custom = (customInputs[idx] ?? '').trim();
      const picked = selectedOptions[idx] ?? '';
      const rec =
        q.options.find((o) => o.recommended)?.label ||
        q.options[0]?.label ||
        'Sesuai rekomendasi';
      const ans =
        idx === stepIndex && overrideStepAnswer !== undefined
          ? overrideStepAnswer
          : custom || picked || rec;
      return {
        step: q.step,
        question: q.question,
        answer: ans,
      };
    });
  }

  function handleNext(skip = false) {
    if (submitted || loading) return;
    const recFallback =
      currentQ.options.find((o) => o.recommended)?.label ||
      currentQ.options[0]?.label ||
      'Dilewati (ikuti rekomendasi)';

    const chosenForCurrent = skip
      ? recFallback
      : effectiveAnswer || recFallback;

    if (!skip && !effectiveAnswer) {
      setSelectedOptions((prev) => ({ ...prev, [stepIndex]: recFallback }));
    } else if (skip) {
      setSelectedOptions((prev) => ({ ...prev, [stepIndex]: recFallback }));
    }

    if (stepIndex < total - 1) {
      setStepIndex((i) => i + 1);
      return;
    }

    setSubmitted(true);
    onComplete(buildAnswersArray(chosenForCurrent));
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
      className="rounded-2xl bg-[#111933] border border-white/10 p-4 sm:p-6 shadow-xl"
    >
      {/* Header Stepper + 3 Indikator Titik */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <span className="text-xs font-medium text-[#94A3B8]">
          Pertanyaan {stepIndex + 1} dari {total}
        </span>

        <div className="flex items-center gap-1.5">
          {questions.map((q, idx) => (
            <span
              key={q.step}
              className={cn(
                'h-1.5 rounded-full transition-all duration-200',
                idx === stepIndex
                  ? 'w-5 bg-[#F95E1B]'
                  : idx < stepIndex || submitted
                  ? 'w-1.5 bg-[#F95E1B]/60'
                  : 'w-1.5 bg-white/20'
              )}
            />
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={stepIndex}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
        >
          {/* Pertanyaan Tebal */}
          <h3 className="text-sm sm:text-base font-bold text-white mb-4">
            {currentQ.question}
          </h3>

          {/* 4 Opsi Radio */}
          <div className="space-y-2.5">
            {currentQ.options.map((opt) => {
              const isChecked =
                !currentCustom.trim() && currentSelected === opt.label;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={submitted || loading}
                  onClick={() => {
                    setCustomInputs((prev) => ({ ...prev, [stepIndex]: '' }));
                    setSelectedOptions((prev) => ({
                      ...prev,
                      [stepIndex]: opt.label,
                    }));
                  }}
                  className={cn(
                    'w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer disabled:cursor-default',
                    isChecked
                      ? 'bg-[#F95E1B]/12 border-[#F95E1B] text-white'
                      : 'bg-[#0D142B]/80 border-white/8 text-[#E2E8F0] hover:border-white/20'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                        isChecked ? 'border-[#F95E1B]' : 'border-white/30'
                      )}
                    >
                      {isChecked && (
                        <motion.span
                          initial={{ scale: 0.5 }}
                          animate={{ scale: 1 }}
                          transition={{ duration: 0.15 }}
                          className="h-2 w-2 rounded-full bg-[#F95E1B]"
                        />
                      )}
                    </span>
                    <span className="text-xs sm:text-sm leading-snug">
                      {opt.label}
                    </span>
                  </div>

                  {opt.recommended && (
                    <span className="shrink-0 text-[11px] font-medium text-[#94A3B8]">
                      Rekomendasi
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Input Jawaban Sendiri */}
          <div className="mt-3">
            <input
              type="text"
              disabled={submitted || loading}
              value={currentCustom}
              onChange={(e) =>
                setCustomInputs((prev) => ({
                  ...prev,
                  [stepIndex]: e.target.value,
                }))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleNext(false);
                }
              }}
              placeholder="Atau tulis jawabanmu sendiri..."
              className="w-full rounded-xl bg-[#0A1128] border border-white/10 px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none disabled:opacity-60"
            />
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Tombol Lewati & Lanjut */}
      {!submitted ? (
        <div className="mt-4 flex items-center justify-end gap-3">
          {stepIndex > 0 && (
            <button
              type="button"
              disabled={loading}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="mr-auto text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              Sebelumnya
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => handleNext(true)}
            className="text-xs font-medium text-[#94A3B8] hover:text-white px-2 py-1.5 cursor-pointer"
          >
            Lewati
          </button>
          <Button
            size="sm"
            disabled={loading}
            className="rounded-full px-5"
            onClick={() => handleNext(false)}
          >
            {stepIndex === total - 1 ? 'Selesai & Ringkas' : 'Lanjut'}
          </Button>
        </div>
      ) : (
        <div className="mt-3 text-right text-[11px] text-emerald-300 font-medium">
          Klarifikasi selesai dikirim
        </div>
      )}
    </motion.div>
  );
}
