/**
 * The 3D view of the app. It only draws: all buttons are native.
 *
 * Address: /player/?mode=view&bg=000000&accent=2eaeea   shows one exercise
 *          /player/?mode=prefetch&id=...&sex=...        only fills the cache, draws nothing
 *
 * The app sends commands with `window.gym(...)` and gets events through `ReactNativeWebView.postMessage`.
 */
import femaleSkin from './female.jpg';
import topFile from './female-top.bin?url';
import { ExercisePlayer, Library, type Sex } from './talktofit';

type Command =
  | { do: 'load'; id: string; sex: Sex; shares: number[] }
  | { do: 'play' | 'pause' }
  | { do: 'speed'; value: number }
  | { do: 'muscle'; index: number }
  | { do: 'compare'; mistake: { id: string; region: string } | null; wrong: boolean }
  | { do: 'colors'; background: string; accent: string };

type Event =
  | { on: 'ready' }
  | { on: 'loaded'; id: string; ms: number }
  | { on: 'failed'; reason: 'files' | 'webgl' | 'lost' }
  | { on: 'muscle'; index: number }
  | { on: 'fps'; value: number }
  | { on: 'prefetched'; ok: boolean };

declare global {
  interface Window {
    gym: (command: Command) => void;
    ReactNativeWebView?: { postMessage(text: string): void };
  }
}

const DATA = '/3d';
const query = new URLSearchParams(location.search);

/** The female body wears a plain sports top here. See tools/make-top.mjs. */
function dressed(library: Library) {
  library.skin = sex => (sex === 'female' ? femaleSkin : `${DATA}/skins/${sex}.jpg`);
  const original = library.rig.bind(library);
  const done = new Map<string, ReturnType<typeof original>>();
  library.rig = name => {
    if (!name.endsWith('-female')) return original(name);
    let rig = done.get(name);
    if (!rig) {
      rig = Promise.all([original(name), topMoves()]).then(([asset, moves]) => {
        smooth(asset, moves);
        return asset;
      });
      rig.catch(() => done.delete(name));
      done.set(name, rig);
    }
    return rig;
  };
  return library;
}

const topMoves = async () => {
  const response = await fetch(topFile);
  if (!response.ok) throw new Error(String(response.status));
  return new Float32Array(await response.arrayBuffer());
};

/** Moves the points below the top. `bind` holds each point in the axes of its joints, times its weight. */
function smooth(rig: Awaited<ReturnType<Library['rig']>>, moves: Float32Array) {
  const spans = rig.array('spans', Uint8Array);
  const bones = rig.array('bones', Uint8Array);
  const bind = rig.floats('bind');
  const { joints } = rig.header;
  for (let v = 0, c = 0; v < spans.length; v++) {
    for (let j = 0; j < spans[v]; j++, c++) {
      // Hands have their own axes, and no cloth.
      if (joints[bones[c]].startsWith('grip')) continue;
      for (let k = 0; k < 3; k++) bind[4 * c + k] += moves[3 * v + k] * bind[4 * c + 3];
    }
  }
}

function tell(event: Event) {
  window.ReactNativeWebView?.postMessage(JSON.stringify(event));
  if (!window.ReactNativeWebView) window.dispatchEvent(new CustomEvent('gym', { detail: event }));
}

if (query.get('mode') === 'prefetch') prefetch(query.get('id'), query.get('sex') === 'female' ? 'female' : 'male');
else view();

/** Loads every file of one exercise, so the browser keeps them for the 3D view. */
async function prefetch(id: string | null, sex: Sex) {
  const library = dressed(new Library(DATA));
  const skin = fetch(library.skin(sex)).then(response => response.blob());
  try {
    if (id) {
      const { header } = await library.clip(id, sex);
      const equipment = [header.prop, header.stationary, ...(header.pieces ?? []).map(([name]) => name), ...(header.rigid ?? [])];
      await Promise.all([
        library.rig(header.rig),
        ...equipment.filter((name): name is string => Boolean(name)).map(name => library.equipment(name)),
      ]);
    }
    await skin;
    tell({ on: 'prefetched', ok: true });
  } catch {
    tell({ on: 'prefetched', ok: false });
  }
}

function view() {
  const canvas = document.getElementById('stage') as HTMLCanvasElement;
  let background = `#${query.get('bg') ?? 'ffffff'}`;
  let accent = `#${query.get('accent') ?? '2eaeea'}`;
  document.body.style.background = background;

  let player: ExercisePlayer;
  try {
    player = new ExercisePlayer(canvas, {
      data: DATA,
      background,
      accent,
      onMuscle: index => tell({ on: 'muscle', index }),
    });
  } catch {
    tell({ on: 'failed', reason: 'webgl' });
    return;
  }
  dressed(player.library);
  canvas.addEventListener('webglcontextlost', () => tell({ on: 'failed', reason: 'lost' }));

  let ready = false;
  const run = (command: Command) => {
    switch (command.do) {
      case 'load': {
        const start = performance.now();
        ready = false;
        player
          .load(command.id, command.sex, command.shares)
          .then(done => {
            if (!done) return;
            ready = true;
            // Count until the first picture is really on the screen.
            requestAnimationFrame(() =>
              requestAnimationFrame(() => tell({ on: 'loaded', id: command.id, ms: Math.round(performance.now() - start) })),
            );
          })
          .catch((error: unknown) => {
            if (!(error instanceof DOMException && error.name === 'AbortError')) tell({ on: 'failed', reason: 'files' });
          });
        break;
      }
      case 'play':
        player.play();
        break;
      case 'pause':
        player.pause();
        break;
      case 'speed':
        player.speed = command.value;
        break;
      case 'muscle':
        player.select(command.index);
        break;
      case 'compare':
        player.compare(command.mistake, command.wrong);
        break;
      case 'colors':
        ({ background, accent } = command);
        document.body.style.background = background;
        player.setColors(accent, background);
        break;
    }
  };
  window.gym = run;

  // Frames per second. The player draws in the same loop, so slow drawing slows this down too.
  let frames = 0;
  let since = performance.now();
  const count = (now: number) => {
    frames++;
    if (now - since >= 1000) {
      if (ready && player.playing) tell({ on: 'fps', value: Math.round((1000 * frames) / (now - since)) });
      frames = 0;
      since = now;
    }
    requestAnimationFrame(count);
  };
  requestAnimationFrame(count);

  addEventListener('pagehide', () => player.dispose());
  tell({ on: 'ready' });
}
