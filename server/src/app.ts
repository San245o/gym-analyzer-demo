import 'reflect-metadata';
import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DetectionService } from './detection/detection.service.js';
import type { Also, Exercise, Station } from './exercises.js';
import { ACCESS_CODE } from './http/access.guard.js';
import { ApiController, GEMINIS, LABELS, NAMES, STATIONS, type Geminis } from './http/api.controller.js';
import { FailFilter } from './http/fail.js';
import { KEY_SETUP, KeyController, type KeySetup } from './http/key.controller.js';
import { WorkoutService } from './workout/workout.service.js';

export interface Setup {
  code: string;
  geminis: Geminis;
  /** Turns on the page to type the Gemini key from a phone. */
  keyPage?: KeySetup;
  labels: string[];
  /** Label and name of each machine, for the app. */
  names: Record<string, string>;
  exercises: Exercise[];
  /** The stations a multi-gym can have. */
  stations: Station[];
  /** What is often in the same photo as another machine. */
  also?: Also[];
  /** Folders for the 3D page and its files. */
  player: string | null;
  threeD: string | null;
}

@Module({})
class AppModule {}

export async function createApp(setup: Setup) {
  const app = await NestFactory.create<NestExpressApplication>(
    {
      module: AppModule,
      controllers: setup.keyPage ? [ApiController, KeyController] : [ApiController],
      providers: [
        { provide: ACCESS_CODE, useValue: setup.code },
        { provide: GEMINIS, useValue: setup.geminis },
        { provide: KEY_SETUP, useValue: setup.keyPage ?? null },
        { provide: LABELS, useValue: setup.labels },
        { provide: NAMES, useValue: setup.names },
        { provide: STATIONS, useValue: setup.stations },
        { provide: DetectionService, useValue: new DetectionService(setup.labels, setup.stations, setup.also) },
        { provide: WorkoutService, useValue: new WorkoutService(setup.exercises, setup.stations, setup.names) },
      ],
    },
    { logger: ['error', 'warn'] },
  );
  app.disable('x-powered-by');
  app.useGlobalFilters(new FailFilter());
  if (setup.threeD) {
    // The phone keeps these files for a day. After that it only asks whether they changed.
    for (const folder of ['clips', 'rigs', 'skins', 'equipment']) {
      app.useStaticAssets(join(setup.threeD, folder), { prefix: `/3d/${folder}`, maxAge: '1d', index: false });
    }
  }
  if (setup.player) {
    app.useStaticAssets(setup.player, {
      prefix: '/player',
      setHeaders: (response: { setHeader(name: string, value: string): void }, path: string) =>
        response.setHeader('cache-control', path.endsWith('.html') ? 'no-cache' : 'public, max-age=31536000, immutable'),
    });
  }
  return app;
}
