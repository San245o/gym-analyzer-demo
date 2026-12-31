import { isAxiosError } from 'axios';

export type ErrorKind = 'no_address' | 'offline' | 'wrong_code' | 'no_key' | 'bad_photo' | 'gemini' | 'server';

export class ApiError extends Error {
  constructor(readonly kind: ErrorKind) {
    super(kind);
  }
}

const TEXTS: Record<ErrorKind, { title: string; text: string }> = {
  no_address: { title: 'No server yet', text: 'Type the address and access code of your PC into Settings.' },
  offline: { title: 'PC not found', text: 'Check that the server is running and that the phone is on the same Wi-Fi.' },
  wrong_code: {
    title: 'Wrong access code',
    text: 'The code changes each time the server starts. Copy the new one into Settings.',
  },
  no_key: { title: 'No Gemini key', text: 'The server has no key. Set it on the PC, or switch on demo mode in Settings.' },
  bad_photo: { title: 'Photo not usable', text: 'This file could not be read. Try another photo.' },
  gemini: { title: 'Gemini did not answer', text: 'Wait a moment and try again.' },
  server: { title: 'Something went wrong', text: 'The server could not finish this. Try again.' },
};

export const errorText = (kind: ErrorKind) => TEXTS[kind];
export const needsSettings = (kind: ErrorKind) => ['no_address', 'wrong_code', 'no_key', 'offline'].includes(kind);

export function toErrorKind(error: unknown): ErrorKind {
  if (error instanceof ApiError) return error.kind;
  if (!isAxiosError(error)) return 'server';
  if (!error.response) return 'offline';
  const code = (error.response.data as { error?: string } | undefined)?.error;
  if (error.response.status === 413) return 'bad_photo';
  return code && Object.keys(TEXTS).includes(code) ? (code as ErrorKind) : 'server';
}
