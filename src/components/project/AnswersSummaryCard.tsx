'use client';

import { motion } from 'motion/react';
import type { StepperAnswer } from '@/types/database';

export function AnswersSummaryCard({
  answers,
}: {
  answers: StepperAnswer[];
}) {
  if (!answers || answers.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, x: 14, y: 6 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
      className="ml-auto max-w-lg rounded-2xl bg-[#111933] border border-white/10 p-4 sm:p-5 shadow-lg"
    >
      <div className="text-xs font-medium text-[#94A3B8] mb-3">
        Jawaban kamu
      </div>
      <div className="space-y-3">
        {answers.map((item, idx) => (
          <motion.div
            key={item.step}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: idx * 0.04 }}
            className="text-xs sm:text-sm"
          >
            <div className="flex items-start gap-1.5 text-[#94A3B8]">
              <span className="font-semibold text-[#F95E1B] shrink-0">
                {item.step}.
              </span>
              <span>{item.question}</span>
            </div>
            <div className="mt-0.5 pl-4 font-semibold text-white">
              {item.answer}
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
