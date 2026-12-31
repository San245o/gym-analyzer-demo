import axios from 'axios';
import type { ZodType, ZodTypeDef } from 'zod';
import type { Machine } from '@core/machines';
import type { Answers, Photo } from '@core/store/session';
import { useSettings } from '@core/store/settings';
import { ApiError, toErrorKind } from './errors';
import { detectionSchema, firstGuessSchema, machinesSchema, statusSchema, workoutSchema } from './schemas';

interface Call {
  path: string;
  body?: unknown;
  timeout: number;
  signal?: AbortSignal;
  /** Settings that are not saved yet, for the connection test. */
  server?: string;
  code?: string;
}

async function call<T>(schema: ZodType<T, ZodTypeDef, unknown>, { path, body, timeout, signal, ...draft }: Call): Promise<T> {
  const saved = useSettings.getState();
  const server = draft.server ?? saved.server;
  if (!server) throw new ApiError('no_address');
  try {
    const { data } = await axios.request<unknown>({
      baseURL: server,
      url: path,
      method: body === undefined ? 'GET' : 'POST',
      data: body,
      timeout,
      signal,
      headers: {
        'x-access-code': draft.code ?? saved.code,
        ...(saved.demo ? { 'x-demo': '1' } : {}),
        ...(body instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {}),
      },
    });
    const parsed = schema.safeParse(data);
    // Some other program may be answering at this address.
    if (!parsed.success) throw new ApiError('server');
    return parsed.data;
  } catch (error) {
    throw new ApiError(toErrorKind(error));
  }
}

export interface Order {
  machines: Machine[];
  answers: Omit<Answers, 'body'>;
}

export const api = {
  status: (server: string, code: string) => call(statusSchema, { path: '/api/status', timeout: 6000, server, code }),

  machines: () => call(machinesSchema, { path: '/api/machines', timeout: 6000 }),

  detect: (photo: Photo) => {
    const body = new FormData();
    body.append('photo', { uri: photo.uri, type: photo.type, name: 'photo' } as unknown as Blob);
    return call(detectionSchema, { path: '/api/detect', body, timeout: 120_000 });
  },

  workout: (order: Order, signal?: AbortSignal) =>
    call(workoutSchema, { path: '/api/workout', body: order, timeout: 110_000, signal }),

  firstGuess: (order: Order, signal?: AbortSignal) =>
    call(firstGuessSchema, { path: '/api/first-guess', body: order, timeout: 10_000, signal }),
};
