# Gym Analyzer Demo

Take photos of the machines in a gym, answer a few questions, and get a workout with every exercise in 3D.
A proof of concept: an Android app (React Native) and a small server on a PC (NestJS). Demo only, not medical advice.

| Folder | What is in it |
| --- | --- |
| `src` | The app: `core` (theme, API, stores), `shared/components`, `screens`, `viewmodels`, `navigation` |
| `server` | Photo detection and workouts. Also serves the 3D page and the 3D files |
| `player` | The 3D page that the app shows in a web view |
| `data` | Builds and checks `exercises.json` |
| `licenses` | Licence texts of the parts we use |

## First time

Needs Node 22 or newer and Yarn 1.22. Android Studio is not needed, because GitHub Actions builds the APKs.

```powershell
yarn install; yarn --cwd server install; yarn --cwd player install; yarn player:build
```

The 3D files (about 300 MB) are not in this repo. The server looks in `TALKTOFIT_DIR`, then in
`Desktop\urbanfitt-exercises-3d`, then in `.talktofit`. To get them:

```powershell
git clone --depth 1 https://github.com/cihataykas/talktofit-3d-exercises .talktofit
```

## Start the server

Set the Gemini key in the same terminal. This way it is in no file and not in the command history. Skip it for demo mode.

```powershell
$env:GEMINI_API_KEY = Read-Host "Gemini key"
```

```powershell
yarn server
```

To type the key from a phone instead, start with `$env:KEY_PAGE = "1"` and open `/key` on the https address of a tunnel.
It needs the access code, and the key stays in memory until the server stops.

It prints an address and an access code. Type both into Settings in the app and tap "Test connection".
The code is new at every start. If Windows asks about network access, allow private networks only.
Demo mode (Settings) gives made-up results and needs no key. Switch it off to use Gemini.

## The two APKs

| APK | App name | JavaScript |
| --- | --- | --- |
| `app-release.apk` | Gym Analyzer Demo | Inside the APK. Use this one to judge 3D speed |
| `app-debug.apk` | Gym Analyzer Demo (debug) | From this PC over Wi-Fi, so changes show at once |

The workflow "APK" builds both when native code or dependencies change, or by hand. Get them with:

```powershell
gh run download --dir apk
```

Copy an APK to the phone, open it and allow the install. Both can be installed side by side.
They are signed with React Native's public debug key, so they are for testing only.

For the debug app, start Metro in a second terminal:

```powershell
yarn start --host 0.0.0.0
```

Then open the debug app, shake the phone, choose "Change Bundle Location", and enter the PC's address with port 8081,
for example `192.168.1.20:8081`.

## Checks

```powershell
yarn typecheck; yarn lint; yarn test; yarn data:check; yarn data:test; yarn --cwd server typecheck; yarn --cwd server test
```

`yarn data:build` makes `data/exercises.json` again. Corrections by a trainer go into `data/source/reviewed.json`.
What an exercise trains and how to do it is in `data/source/descriptions.json`.

## Privacy

The app sends smaller copies of the photos. The server makes a clean JPEG without location data, passes it to Gemini, and
stores and logs nothing. Our own rules make the workout, without Gemini. Only the
text a person writes under "Anything else?" goes to Gemini, with the names of the machines. It is not stored or logged either.

## Credits

- [TalkToFit 3D Exercises](https://github.com/cihataykas/talktofit-3d-exercises), MIT. We added a sports top to the female body.
- [gym3d](https://github.com/devteamdrew/gym3d), MIT.
- [MoveKit](https://github.com/movekit-dev/exercise-database) difficulty levels, CC BY 4.0. Data only.
- [Space Grotesk](https://github.com/floriankarsten/space-grotesk), SIL OFL 1.1.
