import { ArgumentsHost, Catch, HttpException, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';

/** The app shows its own text for each of these. */
export type FailCode = 'wrong_code' | 'no_key' | 'bad_photo' | 'bad_request' | 'gemini' | 'server';

const STATUS: Record<FailCode, number> = {
  wrong_code: 401,
  no_key: 409,
  bad_photo: 422,
  bad_request: 400,
  gemini: 502,
  server: 500,
};

export class Fail extends HttpException {
  constructor(readonly code: FailCode) {
    super(code, STATUS[code]);
  }
}

/** Answers with a code only, and logs no photo, answer or key. */
@Catch()
export class FailFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (error instanceof Fail) {
      response.status(STATUS[error.code]).json({ error: error.code });
      return;
    }
    const known = error as { status?: unknown; getStatus?: () => number };
    const status = known.getStatus?.() ?? (typeof known.status === 'number' ? known.status : 500);
    if (status >= 500) console.error(`Unexpected error: ${(error as Error)?.name ?? 'unknown'}`);
    response.status(status).json({ error: status >= 500 ? 'server' : 'bad_request' });
  }
}
