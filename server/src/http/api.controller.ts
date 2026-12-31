import { Body, Controller, Get, Headers, HttpCode, Inject, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import { DetectionService } from '../detection/detection.service.js';
import { BadPhoto, MAX_BYTES } from '../detection/photo.js';
import { GeminiError, type Gemini } from '../gemini/gemini.js';
import { FOCUS, GOALS, INJURIES, MINUTES } from '../workout/types.js';
import { WorkoutService } from '../workout/workout.service.js';
import { AccessGuard } from './access.guard.js';
import { Fail } from './fail.js';

export const GEMINIS = 'GEMINIS';
export const LABELS = 'LABELS';
export const NAMES = 'NAMES';

export interface Geminis {
  /** Null when no key is set. */
  real: Gemini | null;
  fake: Gemini;
}

@Controller('api')
@UseGuards(AccessGuard)
export class ApiController {
  private readonly order: z.ZodType<{ machines: string[]; answers: z.infer<typeof answers> }>;

  constructor(
    @Inject(GEMINIS) private readonly geminis: Geminis,
    @Inject(LABELS) labels: string[],
    @Inject(NAMES) private readonly names: Record<string, string>,
    @Inject(DetectionService) private readonly detection: DetectionService,
    @Inject(WorkoutService) private readonly workouts: WorkoutService,
  ) {
    this.order = z.object({
      machines: z
        .array(z.enum(labels as [string, ...string[]]))
        .min(1)
        .max(labels.length),
      answers,
    });
  }

  @Get('status')
  status() {
    return { ok: true, hasKey: Boolean(this.geminis.real) };
  }

  /** The app takes its list from here, so a new machine needs no new app. */
  @Get('machines')
  machines() {
    return { machines: this.names };
  }

  @Post('detect')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  async detect(@UploadedFile() photo: Express.Multer.File | undefined, @Headers('x-demo') demo?: string) {
    if (!photo) throw new Fail('bad_photo');
    const gemini = this.gemini(demo);
    try {
      return await this.detection.identify(photo.buffer, gemini);
    } catch (error) {
      if (error instanceof BadPhoto) throw new Fail('bad_photo');
      if (error instanceof GeminiError) {
        console.error(`Detection failed: ${error.message}`);
        throw new Fail('gemini');
      }
      throw error;
    }
  }

  @Post('workout')
  @HttpCode(200)
  workout(@Body() body: unknown, @Headers('x-demo') demo?: string) {
    const { machines, answers: given } = this.read(body);
    return this.workouts.create(machines, given, this.gemini(demo));
  }

  /** Answers at once, so the app can load 3D files while the workout is being made. */
  @Post('first-guess')
  @HttpCode(200)
  firstGuess(@Body() body: unknown) {
    const { machines, answers: given } = this.read(body);
    return { id: this.workouts.firstGuess(machines, given) };
  }

  private read(body: unknown) {
    const order = this.order.safeParse(body);
    if (!order.success) throw new Fail('bad_request');
    return order.data;
  }

  private gemini(demo?: string) {
    if (demo === '1') return this.geminis.fake;
    if (!this.geminis.real) throw new Fail('no_key');
    return this.geminis.real;
  }
}

const answers = z.object({
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  goal: z.enum(GOALS),
  focus: z.array(z.enum(FOCUS)),
  minutes: z.number().refine(n => (MINUTES as readonly number[]).includes(n)),
  injuries: z.array(z.enum(INJURIES)),
});
