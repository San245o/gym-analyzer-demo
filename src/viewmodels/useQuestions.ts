import { useState } from 'react';
import { useSession } from '@core/store/session';
import { isSelected, questions, tap } from './questions';

export function useQuestions(onDone: () => void) {
  const answers = useSession(s => s.answers);
  const answer = useSession(s => s.answer);
  const [step, setStep] = useState(0);
  /** Heart or blood pressure: see a doctor first, no workout. */
  const [stopped, setStopped] = useState(false);
  const question = questions[step];
  const options = question.multiple
    ? [{ value: question.multiple.none, label: question.multiple.none }, ...question.options]
    : question.options;

  return {
    question,
    step: step + 1,
    of: questions.length,
    stopped,
    options: options.map(option => ({ ...option, selected: isSelected(question, answers, option.value) })),
    ready: answers[question.key] !== null,
    last: step === questions.length - 1,
    text: answers.note,
    write: (note: string) => answer({ note }),
    choose: (value: string) => answer(tap(question, answers, value)),
    next: () => {
      if (question.key === 'injuries' && answers.injuries.includes('heart')) setStopped(true);
      else if (step === questions.length - 1) onDone();
      else setStep(step + 1);
    },
    /** False when there is no earlier question, so the screen itself should close. */
    back: () => {
      if (stopped) setStopped(false);
      else if (step > 0) setStep(step - 1);
      else return false;
      return true;
    },
  };
}
