# yt-dlp-ui

A cross-platform desktop GUI for [yt-dlp](https://github.com/yt-dlp/yt-dlp), built with Electron, React and TypeScript.

Paste a link, inspect the available formats, subtitles and playlist entries, then queue the download and watch it progress in real time. The app does not reimplement any downloading logic — it drives the `yt-dlp` and `ffmpeg` command line tools and parses their output.

![Electron](https://img.shields.io/badge/electron-39-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/react-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/typescript-5.9-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)

## Features

- **URL analysis** — metadata, thumbnails and duration fetched with `yt-dlp -J`
- **Format picker** — video/audio resolution, fps, codec, size, bitrate and HDR detection, with a search filter
- **Subtitles** — pick any combination of manual and automatic caption tracks, embed and/or write them as SRT
- **Playlist support** — per-entry checkboxes with select-all / invert, queued as individual jobs
- **Time range** — download only a section (`--download-sections`) using `90`, `1:30` or `1:02:03` notation
- **Download queue** — parallel downloads (configurable), pause, resume, retry, cancel, per-job log viewer
- **Live progress** — percent, speed, ETA, byte counts and fragment index, parsed from yt-dlp's progress template
- **Audio extraction** — convert to mp3/m4a/opus/… with a quality setting
- **SponsorBlock** — strip sponsor, intro, outro, self-promo and other categories
- **Metadata** — embed thumbnail, metadata and chapters; write thumbnails and `info.json` alongside the media
- **Cookies from browser** — for age-restricted or members-only content
- **Download archive** — skip files already downloaded
- **Rate limiting, custom filename template, extra raw arguments**
- **History** — finished downloads are recorded (max 500) and can be reopened or revealed in the file manager
- **Dark / light theme**, frameless window with a custom title bar

## Requirements

| Dependency  | Required    | Notes                                             |
| ----------- | ----------- | ------------------------------------------------- |
| Node.js 20+ | yes         | for development                                   |
| `yt-dlp`    | yes         | must be on `PATH`, see below                      |
| `ffmpeg`    | recommended | required for merging, audio extraction, embedding |

`ffprobe` is looked up next to `ffmpeg` and used for probing when available.

### Installing the dependencies

```bash
npm run setup
```

`setup.js` identifies the OS (and the distribution, on Linux), installs `yt-dlp` and `ffmpeg` with the native package manager — `winget`/`choco` on Windows, `brew` on macOS, `apt`/`dnf`/`pacman`/`zypper`/`apk` on Linux — then verifies all three binaries and persists the resolved paths in `YTDLP_PATH` and `FFMPEG_PATH`.

| Flag                            | Effect                                            |
| ------------------------------- | ------------------------------------------------- |
| `node setup.js --check`         | detect and report only, change nothing            |
| `node setup.js --force-install` | reinstall even when the tool is already present   |
| `node setup.js --no-configure`  | install but leave the environment variables alone |
| `node setup.js --help`          | usage                                             |

A tool that already resolves is left alone. On Windows the WinGet `Packages` directory is scanned as well, so binaries installed by an earlier run are still found before the PATH is refreshed. `yt-dlp` is probed with `--version`, `ffmpeg` and `ffprobe` with `-version`, matching what each binary actually accepts.

Environment variables only reach processes started afterwards: reopen the terminal before `npm run dev`, and sign out and back in once if you launch the packaged app from the Start Menu.

### Locating the binaries

`src/main/binaries.ts` resolves them in this order:

1. an explicit override (if the app ever gets one from settings)
2. the `YTDLP_PATH` / `FFMPEG_PATH` environment variables
3. `process.resourcesPath/bin` — only in a packaged build, i.e. `resources/bin`
4. the bare executable name, resolved through `PATH` (validated with `--version`)

Resolution is cached; it is invalidated whenever settings change or the info is re-requested.

For a packaged build, `resources/bin` is also searched. Nothing is copied there today: `electron-builder.yml` declares `asarUnpack: resources/**` but has no `extraResources` entry, so shipping the binaries needs both the mapping and the files.

## Getting started

```bash
npm install
npm run dev
```

`npm install` also runs `electron-builder install-app-deps` via `postinstall`.

## Scripts

| Script                                            | Description                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`                                     | Start the app with hot reload (electron-vite dev server + Electron)      |
| `npm run setup`                                   | Install and configure the `yt-dlp` and `ffmpeg` binaries                 |
| `npm run build`                                   | Typecheck and build `main`, `preload` and `renderer` into `out/`         |
| `npm run start`                                   | Preview a production build (`electron-vite preview`)                     |
| `npm run typecheck`                               | Run both TypeScript projects (`tsconfig.node.json`, `tsconfig.web.json`) |
| `npm run lint`                                    | ESLint with cache                                                        |
| `npm run format`                                  | Prettier write                                                           |
| `npm run build:unpack`                            | Build without packaging into `dist/`                                     |
| `npm run build:win` / `build:mac` / `build:linux` | Package installers with electron-builder                                 |

## Architecture

Three processes, wired together by a typed IPC surface.

```
src/
├── main/          Electron main process — owns yt-dlp, the queue and persistence
│   ├── index.ts       window creation, app lifecycle
│   ├── ipc.ts         every ipcMain.handle channel
│   ├── binaries.ts    yt-dlp / ffmpeg discovery + version probing
│   ├── probe.ts       runs `yt-dlp -J` and normalises the JSON into VideoInfo
│   ├── args.ts        translates DownloadOptions into yt-dlp CLI arguments
│   ├── queue.ts       job lifecycle, child processes, concurrency, events
│   ├── progress.ts    parses yt-dlp stdout/stderr lines
│   └── store.ts       settings.json + history.json in the userData folder
├── preload/       contextBridge -> window.ytdlp (YtDlpApi) and window.electron
├── shared/types.ts   all types crossing the process boundary
└── renderer/      React 19 UI
    └── src/
        ├── App.tsx   title bar, url bar, two-column layout
        ├── components/  feature panels + shadcn-style ui primitives
        ├── store/       zustand: settings, queue, fetch
        └── lib/utils.ts formatting helpers
```

### Flow

1. The user pastes a URL; `useFetch.analyze` calls `window.ytdlp.probeUrl`.
2. The main process runs `yt-dlp -J --flat-playlist --no-warnings` and maps the raw JSON to `VideoInfo` (or a list of `PlaylistEntry` for playlists).
3. The user picks a format, subtitles, entries and a time range, then clicks **Add to queue**.
4. `queue:add` merges the saved settings with the per-job overrides and creates `DownloadJob`s with a `queued` status. `pump()` starts jobs until `maxConcurrent` is reached.
5. Each running job spawns `yt-dlp` with args from `buildDownloadArgs`. stdout/stderr are streamed line by line into `parseLine`:
   - `@@PGL@@{...}` — a JSON blob from `--progress-template`, throttled to one IPC emit every 180 ms
   - `@@PPL@@<status>` — post-processing (merging)
   - `[download] Destination:`, `[Merger]`, "has already been downloaded" — the final output path
   - `ERROR:` — the failure message
6. Progress, status and raw log lines are broadcast to all windows over `job:*` channels; the renderer updates its zustand stores.
7. The final path is recovered from a temp file written by yt-dlp's `--print-to-file after_move:%(filepath)s`, then the job is marked done and appended to history.

Killing a job uses `taskkill /T /F` on Windows and a process-group `SIGTERM` elsewhere. Pausing and cancelling share that path but differ in cleanup: a cancel deletes `.part`/`.ytdl`/`.temp` leftovers, a pause leaves them for `--continue`. On `before-quit`, all running jobs are stopped this way.

### Persistence

`app.getPath('userData')` holds two JSON files, both written with a try/catch so a failed write never breaks a download:

- `settings.json` — output directory, `maxConcurrent` and all `DownloadOptions` (merged over defaults on load, so new options get sensible values after an upgrade)
- `history.json` — up to 500 finished downloads

Defaults: output goes to `~/Downloads/yt-dlp`, format `bv*+ba/b`, 3 parallel downloads, 4 concurrent fragments, embedded subtitles, thumbnail, metadata and chapters, and the download archive enabled.

## Options reference

| Option              | CLI equivalent                                                         |
| ------------------- | ---------------------------------------------------------------------- |
| Audio only          | `-x --audio-format <fmt> --audio-quality <q>`                          |
| Format              | `-f <selector>`                                                        |
| Output template     | `-o <dir>/<template>`                                                  |
| Time range          | `--download-sections <*start-end> --force-keyframes-at-cuts`           |
| Subtitles           | `--sub-langs`, `--write-subs`, `--embed-subs`, `--sub-format srt/best` |
| Automatic subtitles | `--write-auto-subs --sub-langs *`                                      |
| Thumbnails          | `--write-thumbnail --convert-thumbnails jpg`, `--embed-thumbnail`      |
| Metadata / chapters | `--embed-metadata`, `--embed-chapters`                                 |
| Info JSON           | `--write-info-json`                                                    |
| Download archive    | `--download-archive <dir>/archive.txt`                                 |
| SponsorBlock        | `--sponsorblock-remove <categories>`                                   |
| Cookies             | `--cookies-from-browser <browser>`                                     |
| Rate limit          | `-r <rate>`                                                            |
| Fragments           | `--concurrent-fragments <n>`                                           |

`extraArgs` is split with a small quote-aware tokenizer and appended last, so anything not covered by the UI is still reachable.

## Development notes

- The renderer only talks to the main process through `window.ytdlp`; it has no Node access. `preload/index.d.ts` declares the API surface, and `YtDlpApi` in `preload/index.ts` is the single source of truth.
- `src/shared/types.ts` is imported by all three processes — keep it free of Node and DOM specifics.
- `contextIsolation` is on, but `sandbox` is disabled (`src/main/index.ts`) so the preload can be used directly.
- Debugging is preconfigured in `.vscode/launch.json`: **Debug All** starts main and attaches Chrome DevTools to the renderer on port 9222.
- There is no test suite yet. `src/main/args.ts`, `src/main/progress.ts` and `src/renderer/src/lib/utils.ts` are pure functions and the easiest places to start.

## License

MIT
