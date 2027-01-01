import type { Answers } from '@core/store/session';

export interface Question {
  key: keyof Answers;
  title: string;
  text?: string;
  /** Several answers. `none` is the option that clears the others. */
  multiple?: { none: string };
  options: { value: string; label: string }[];
  /** A text box instead of options. May stay empty. */
  box?: { label: string; placeholder: string; longest: number };
}

export const questions: Question[] = [
  {
    key: 'level',
    title: 'How much training experience do you have?',
    options: [
      { value: 'beginner', label: 'Beginner' },
      { value: 'intermediate', label: 'Intermediate' },
      { value: 'advanced', label: 'Professional' },
    ],
  },
  {
    key: 'goal',
    title: 'What is your goal?',
    options: [
      { value: 'build_muscle', label: 'Build muscle' },
      { value: 'get_stronger', label: 'Get stronger' },
      { value: 'lose_fat', label: 'Lose fat' },
      { value: 'general_fitness', label: 'General fitness' },
    ],
  },
  {
    key: 'focus',
    title: 'What do you want to train?',
    text: 'Choose one or more, or your full body.',
    multiple: { none: 'Full body' },
    options: [
      { value: 'chest', label: 'Chest' },
      { value: 'back', label: 'Back' },
      { value: 'shoulders', label: 'Shoulders' },
      { value: 'arms', label: 'Arms' },
      { value: 'core', label: 'Core' },
      { value: 'legs', label: 'Legs' },
      { value: 'glutes', label: 'Glutes' },
    ],
  },
  {
    key: 'minutes',
    title: 'How much time do you have?',
    options: [20, 30, 45, 60].map(n => ({ value: String(n), label: `${n} minutes` })),
  },
  {
    key: 'injuries',
    title: 'Any pain or injuries?',
    text: 'Choose all that apply. Exercises that may hurt are left out.',
    multiple: { none: 'None' },
    options: [
      { value: 'knee', label: 'Knee' },
      { value: 'shoulder', label: 'Shoulder' },
      { value: 'lower_back', label: 'Lower back' },
      { value: 'neck', label: 'Neck' },
      { value: 'wrist', label: 'Wrist' },
      { value: 'ankle', label: 'Ankle' },
      { value: 'hip', label: 'Hip' },
      { value: 'elbow', label: 'Elbow' },
      { value: 'heart', label: 'Heart or blood pressure' },
    ],
  },
  {
    key: 'body',
    title: 'Which 3D body should show the exercises?',
    options: [
      { value: 'male', label: 'Male' },
      { value: 'female', label: 'Female' },
    ],
  },
  {
    key: 'note',
    title: 'Anything else?',
    text: 'You can leave this empty. Say what you want more or less of. Gemini reads this, so leave out names and other private details.',
    options: [],
    // The server takes no more than this.
    box: { label: 'More instructions', placeholder: 'No squats today, more back, and I like dumbbells', longest: 300 },
  },
];

/** The new answer after a tap. */
export function tap(question: Question, answers: Answers, value: string): Partial<Answers> {
  if (question.key === 'minutes') return { minutes: Number(value) };
  if (!question.multiple) return { [question.key]: value };
  if (value === question.multiple.none) return { [question.key]: [] };
  const now = answers[question.key] as string[];
  return { [question.key]: now.includes(value) ? now.filter(v => v !== value) : [...now, value] };
}

export function isSelected(question: Question, answers: Answers, value: string) {
  const now = answers[question.key];
  if (Array.isArray(now)) return value === question.multiple?.none ? now.length === 0 : now.includes(value);
  return String(now) === value;
}
