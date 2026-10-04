import { copyFile, mkdir, chmod, writeFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '..');
const BIN_DIR = join(ROOT, 'resources', 'bin');
const FFMPEG_STATIC_DIR = join(ROOT, 'node_modules', 'ffmpeg-ffprobe-static');

const IS_WIN = process.platform === 'win32';
const EXE = IS_WIN ? '.exe' : '';

const BINARIES = {
  ffmpeg: { src: join(FFMPEG_STATIC_DIR, `ffmpeg${EXE}`), dest: join(BIN_DIR, `ffmpeg${EXE}`) },
  ffprobe: { src: join(FFMPEG_STATIC_DIR, `ffprobe${EXE}`), dest: join(BIN_DIR, `ffprobe${EXE}`) },
  ytdlp: {
    dest: join(BIN_DIR, `yt-dlp${EXE}`),
    url: IS_WIN
      ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
      : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux',
  },
};

async function run() {
  try {
    await mkdir(BIN_DIR, { recursive: true });

    for (const [name, { src, dest }] of Object.entries(BINARIES).filter(([k]) => k !== 'ytdlp')) {
      await copyFile(src, dest);
      if (!IS_WIN) await chmod(dest, 0o755);
      console.log(`✓ Copied ${name}`);
    }

    const { dest, url } = BINARIES.ytdlp;
    console.log(`Downloading yt-dlp...`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`yt-dlp download failed: ${res.status}`);
    await writeFile(dest, Buffer.from(await res.arrayBuffer()));
    if (!IS_WIN) await chmod(dest, 0o755);
    console.log(`✓ Downloaded yt-dlp`);

    for (const [name, { dest }] of Object.entries(BINARIES)) {
      await verify(name, dest);
    }
    console.log('\n✓ All binaries ready in resources/bin/');
  } catch (err) {
    console.error('✗', err.message);
    process.exit(1);
  }
}

function verify(name, path) {
  return new Promise((resolve, reject) => {
    const args = name === 'ytdlp' ? ['--version'] : ['-version'];
    const proc = spawn(path, args, { stdio: 'pipe' });
    let out = '';
    proc.stdout.on('data', d => out += d);
    proc.on('close', code => code === 0
      ? (console.log(`✓ ${name}: ${out.trim().split('\n')[0]}`), resolve())
      : reject(new Error(`${name} exited ${code}`)));
    proc.on('error', reject);
  });
}

run().catch(e => { console.error('✗', e.message); process.exit(1); });