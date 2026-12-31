import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { Fail } from './fail.js';

export const ACCESS_CODE = 'ACCESS_CODE';
// Without 0, O, 1, I and L, which look alike.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const newAccessCode = () => Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join('');

const digest = (text: string) => createHash('sha256').update(text).digest();

/** Keeps other people on the Wi-Fi from using the Gemini key. */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(@Inject(ACCESS_CODE) private readonly code: string) {}

  canActivate(context: ExecutionContext) {
    const sent = context.switchToHttp().getRequest<Request>().header('x-access-code') ?? '';
    if (!timingSafeEqual(digest(sent.trim().toUpperCase()), digest(this.code))) throw new Fail('wrong_code');
    return true;
  }
}
