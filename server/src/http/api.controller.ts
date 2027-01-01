import { Body, Controller, Get, Headers, HttpCode, Inject, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import { DetectionService } from '../detection/detection.service.js';
import { BadPhoto, MAX_BYTES } from '../detection/photo.js';
import type { Station } from '../exercises.js';
import { GeminiError, type Gemini } from '../gemini/gemini.js';
import { FOCUS, GOALS, INJURIES, MINUTES } from '../workout/types.js';
import { NOTE_LENGTH } from '../workout/note.js';
import { WorkoutService } from '../workout/workout.service.js';
import { AccessGuard } from './access.guard.js';
import { Fail } from './fail.js';

export const GEMINIS = 'GEMINIS';
export const LABELS = 'LABELS';
export const NAMES = 'NAMES';
export const STATIONS = 'STATIONS';

export interface Geminis {
  /** Null when no key is set. */
  real: Gemini | null;
  fake: Gemini;
}

@Controller('api')
@UseGuards(AccessGuard)
export class ApiController {
  private readonly order: z.ZodType<{ machines: string[]; stations?: string[] | undefined; answers: z.infer<typeof answers> }>;

  constructor(
    @Inject(GEMINIS) private readonly geminis: Geminis,
    @Inject(LABELS) labels: string[],
    @Inject(NAMES) private readonly names: Record<string, string>,
    @Inject(STATIONS) private readonly stationList: Station[],
    @Inject(DetectionService) private readonly detection: DetectionService,
    @Inject(WorkoutService) private readonly workouts: WorkoutService,
  ) {
    this.order = z.object({
      machines: z
        .array(z.enum(labels as [string, ...string[]]))
        .min(1)
        .max(labels.length),
      // Only counts for a multi-gym.
      stations: z.array(z.enum(stationList.map(({ id }) => id) as [string, ...string[]])).optional(),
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
    return {
      machines: this.names,
      stations: this.stationList.map(({ id, name, usual }) => ({ id, name, usual: Boolean(usual) })),
    };
  }

  @Post('detect')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  detect(@UploadedFile() photo: Express.Multer.File | undefined, @Headers('x-demo') demo?: string) {
    return this.look(photo, demo, (bytes, gemini) => this.detection.identify(bytes, gemini));
  }

  /** For a photo of a multi-gym: which stations it has. */
  @Post('stations')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  stations(@UploadedFile() photo: Express.Multer.File | undefined, @Headers('x-demo') demo?: string) {
    return this.look(photo, demo, (bytes, gemini) => this.detection.stations(bytes, gemini));
  }

  @Post('workout')
  @HttpCode(200)
  workout(@Body() body: unknown, @Headers('x-demo') demo?: string) {
    const { machines, answers: given, stations } = this.read(body);
    const { note, ...rest } = given;
    return this.workouts.create(machines, rest, note, demo === '1' ? this.geminis.fake : this.geminis.real, stations);
  }

  /** Answers at once, so the app can load 3D files while Gemini reads the note. */
  @Post('first-guess')
  @HttpCode(200)
  firstGuess(@Body() body: unknown) {
    const { machines, answers: given, stations } = this.read(body);
    return { id: this.workouts.firstGuess(machines, given, stations) };
  }

  private async look<T>(
    photo: Express.Multer.File | undefined,
    demo: string | undefined,
    job: (bytes: Buffer, gemini: Gemini) => Promise<T>,
  ) {
    if (!photo) throw new Fail('bad_photo');
    const gemini = this.gemini(demo);
    try {
      return await job(photo.buffer, gemini);
    } catch (error) {
      if (error instanceof BadPhoto) throw new Fail('bad_photo');
      if (error instanceof GeminiError) {
        console.error(`Detection failed: ${error.message}`);
        throw new Fail('gemini');
      }
      throw error;
    }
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
  /** Free text. Never log it. */
  note: z.string().trim().max(NOTE_LENGTH).optional(),
});
