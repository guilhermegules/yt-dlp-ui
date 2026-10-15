import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const EXE = process.platform === 'win32' ? '.exe' : ''
const YTDLP = { label: 'yt-dlp', env: 'YTDLP_PATH', file: `yt-dlp${EXE}` }
const FFMPEG = { label: 'ffmpeg', env: 'FFMPEG_PATH', file: `ffmpeg${EXE}` }
const FFPROBE = { label: 'ffprobe', file: `ffprobe${EXE}` }

const LINUX_MANAGERS = {
  apt: { command: 'apt-get', args: (pkg) => ['install', '-y', pkg] },
  dnf: { command: 'dnf', args: (pkg) => ['install', '-y', pkg] },
  yum: { command: 'yum', args: (pkg) => ['install', '-y', pkg] },
  pacman: { command: 'pacman', args: (pkg) => ['-S', '--noconfirm', pkg] },
  zypper: { command: 'zypper', args: (pkg) => ['install', '-y', pkg] },
  apk: { command: 'apk', args: (pkg) => ['add', pkg] }
}

const WINGET_BASE = [
  'install',
  '-e',
  '--source',
  'winget',
  '--accept-package-agreements',
  '--accept-source-agreements',
  '--disable-interactivity'
]

const useColor = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR
const paint = (code) => (text) => (useColor ? `\u001b[${code}m${text}\u001b[0m` : text)
const bold = paint('1')
const dim = paint('2')
const green = paint('32')
const yellow = paint('33')
const red = paint('31')
const cyan = paint('36')

const step = (msg) => console.log(`\n${bold('==>')} ${msg}`)
const ok = (msg) => console.log(`  ${green('ok')}    ${msg}`)
const note = (msg) => console.log(`  ${cyan('note')}  ${msg}`)
const warn = (msg) => console.log(`  ${yellow('warn')}  ${msg}`)
const bad = (msg) => console.log(`  ${red('fail')}  ${msg}`)
const detail = (msg) => console.log(`        ${dim(msg)}`)

function run(command, args, options = {}) {
  const res = spawnSync(command, args, {
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
    stdio: options.quiet ? 'pipe' : 'inherit',
    timeout: options.timeout ?? 20 * 60 * 1000
  })
  if (res.error) return { ok: false, status: -1, stdout: '', stderr: res.error.message }
  return {
    ok: res.status === 0,
    status: res.status ?? -1,
    stdout: (res.stdout ?? '').trim(),
    stderr: (res.stderr ?? '').trim()
  }
}

function capture(command, args) {
  return run(command, args, { quiet: true })
}

function which(command) {
  if (command.includes('/') || (path.sep !== '/' && command.includes(path.sep))) {
    return fs.existsSync(command) ? path.resolve(command) : null
  }
  const res =
    process.platform === 'win32' ? capture('where', [command]) : capture('which', [command])
  if (!res.ok) return null
  const hit = res.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line && !/^INFO:/i.test(line) && !line.startsWith('.'))
  return hit ?? null
}

function versionOf(executable, tool) {
  const flags = tool.label === 'yt-dlp' ? ['--version'] : ['-version', '--version']
  for (const flag of flags) {
    const res = capture(executable, [flag])
    if (!res.ok) continue
    const first = `${res.stdout}\n${res.stderr}`.split(/\r?\n/)[0]?.trim()
    if (first) return first
  }
  return null
}

function readOsRelease() {
  for (const file of ['/etc/os-release', '/usr/lib/os-release']) {
    try {
      if (!fs.existsSync(file)) continue
      const map = {}
      for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
        const match = /^\s*([A-Z_]+)\s*=\s*(.*)$/.exec(line)
        if (match) map[match[1]] = match[2].trim().replace(/^"(.*)"$/, '$1')
      }
      return map
    } catch {
      return null
    }
  }
  return null
}

function linuxFamily() {
  const release = readOsRelease()
  if (!release) return null
  const ids = [release.ID ?? '', ...(release.ID_LIKE ?? '').split(/\s+/)]
  const table = [
    ['pacman', ['arch', 'manjaro', 'endeavouros', 'cachyos']],
    ['dnf', ['fedora', 'rhel', 'centos', 'rocky', 'alma']],
    ['apk', ['alpine']],
    ['zypper', ['suse', 'opensuse', 'sles']],
    ['yum', ['amzn', 'ol', 'oracle']],
    ['apt', ['debian', 'ubuntu', 'linuxmint', 'pop', 'raspbian', 'kali', 'elementary']]
  ]
  for (const [family, members] of table) {
    if (ids.some((id) => members.includes(id))) return family
  }
  return null
}

function detectPlatform() {
  const arch = process.arch
  if (process.platform === 'win32') {
    return { os: 'win32', arch, family: 'winget', label: `Windows (${os.release()}, ${arch})` }
  }
  if (process.platform === 'darwin') {
    return { os: 'darwin', arch, family: 'brew', label: `macOS ${os.release()} (${arch})` }
  }
  if (process.platform === 'linux') {
    const release = readOsRelease()
    const family = linuxFamily()
    const pretty = release?.PRETTY_NAME ?? release?.NAME ?? 'Linux'
    return {
      os: 'linux',
      arch,
      family,
      label: `${pretty} (${arch})`
    }
  }
  return { os: process.platform, arch, family: null, label: `${process.platform} (${arch})` }
}

function knownSearchDirs() {
  const home = os.homedir()
  if (process.platform === 'win32') {
    const winget = path.join(home, 'AppData', 'Local', 'Microsoft', 'WinGet')
    return [
      path.join(process.cwd(), 'resources', 'bin'),
      path.join(winget, 'Links'),
      path.join(winget, 'Packages')
    ]
  }
  return [
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    '/snap/bin',
    path.join(home, '.local', 'bin'),
    path.join(home, 'bin')
  ]
}

function scanForFile(dir, file, depth = 4) {
  if (depth < 0) return null
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return null
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isFile() && entry.name.toLowerCase() === file.toLowerCase()) return full
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const hit = scanForFile(path.join(dir, entry.name), file, depth - 1)
    if (hit) return hit
  }
  return null
}

function findInKnownDirs(file) {
  for (const dir of knownSearchDirs()) {
    const direct = path.join(dir, file)
    if (fs.existsSync(direct)) return direct
  }
  for (const dir of knownSearchDirs()) {
    const hit = scanForFile(dir, file)
    if (hit) return hit
  }
  return null
}

function siblingPath(executable, file) {
  const dir = path.dirname(executable)
  const candidate = path.join(dir, file)
  return fs.existsSync(candidate) ? candidate : null
}

function locateTool(tool) {
  const fromEnv = process.env[tool.env]
  if (fromEnv && fs.existsSync(fromEnv)) {
    return { path: fromEnv, source: tool.env, version: versionOf(fromEnv, tool) }
  }
  const onPath = which(tool.file) ?? which(tool.label)
  if (onPath) {
    return { path: onPath, source: 'PATH', version: versionOf(onPath, tool) }
  }
  const known = findInKnownDirs(tool.file)
  if (known) {
    return { path: known, source: 'known install dir', version: versionOf(known, tool) }
  }
  return null
}

function findBrew() {
  return which('brew') ?? which('brew.exe') ?? null
}

function managerCommand(manager) {
  if (manager === 'winget') return which('winget')
  if (manager === 'choco') return which('choco')
  if (manager === 'brew') return findBrew()
  const spec = LINUX_MANAGERS[manager]
  if (!spec) return null
  return which(spec.command)
}

function isRoot() {
  return typeof os.getuid === 'function' && os.getuid() === 0
}

function installPlan(platform) {
  if (platform.os === 'win32') {
    return {
      [YTDLP.label]: [
        { label: 'winget install yt-dlp.yt-dlp', manager: 'winget', pkg: 'yt-dlp.yt-dlp' },
        { label: 'choco install yt-dlp', manager: 'choco', pkg: 'yt-dlp' }
      ],
      [FFMPEG.label]: [
        { label: 'winget install Gyan.FFmpeg', manager: 'winget', pkg: 'Gyan.FFmpeg' },
        { label: 'winget install yt-dlp.FFmpeg', manager: 'winget', pkg: 'yt-dlp.FFmpeg' },
        { label: 'choco install ffmpeg', manager: 'choco', pkg: 'ffmpeg' }
      ]
    }
  }
  if (platform.os === 'darwin') {
    return {
      [YTDLP.label]: [{ label: 'brew install yt-dlp', manager: 'brew', pkg: 'yt-dlp' }],
      [FFMPEG.label]: [{ label: 'brew install ffmpeg', manager: 'brew', pkg: 'ffmpeg' }]
    }
  }
  const manager = platform.family
  if (!manager || !LINUX_MANAGERS[manager]) return null
  return {
    [YTDLP.label]: [{ label: `${manager} install yt-dlp`, manager, pkg: 'yt-dlp' }],
    [FFMPEG.label]: [{ label: `${manager} install ffmpeg`, manager, pkg: 'ffmpeg' }]
  }
}

function executeInstall(candidate) {
  if (candidate.manager === 'winget') {
    const scoped = capture('winget', [...WINGET_BASE, '--id', candidate.pkg, '--scope', 'user'])
    if (scoped.ok) return { ok: true, used: `${candidate.label} --scope user` }
    const plain = run('winget', [...WINGET_BASE, '--id', candidate.pkg])
    if (plain.ok) return { ok: true, used: candidate.label }
    return { ok: false, error: plain.stderr || scoped.stderr || 'winget reported no success' }
  }
  if (candidate.manager === 'choco') {
    const res = run('choco', ['install', '-y', candidate.pkg])
    return res.ok
      ? { ok: true, used: candidate.label }
      : { ok: false, error: res.stderr || 'choco reported no success' }
  }
  if (candidate.manager === 'brew') {
    const res = run(findBrew(), ['install', candidate.pkg])
    return res.ok
      ? { ok: true, used: candidate.label }
      : { ok: false, error: res.stderr || 'brew reported no success' }
  }
  const spec = LINUX_MANAGERS[candidate.manager]
  if (!spec) return { ok: false, error: `unsupported package manager: ${candidate.manager}` }
  if (os.getuid && os.getuid() !== 0) {
    if (!which('sudo')) return { ok: false, error: 'this package needs root and sudo is missing' }
    const res = run('sudo', [spec.command, ...spec.args(candidate.pkg)])
    return res.ok
      ? { ok: true, used: `sudo ${candidate.label}` }
      : { ok: false, error: res.stderr || `${spec.command} reported no success` }
  }
  const res = run(spec.command, spec.args(candidate.pkg))
  return res.ok
    ? { ok: true, used: candidate.label }
    : { ok: false, error: res.stderr || `${spec.command} reported no success` }
}

function ensureTool(tool, platform, plan, flags) {
  step(tool.label)
  const existing = locateTool(tool)
  if (existing && !flags.forceInstall) {
    ok(`${tool.label} ${existing.version ?? 'found (version unknown)'}`)
    detail(existing.path)
    detail(`source: ${existing.source}`)
    return { tool, found: existing, action: 'already installed' }
  }
  if (existing && flags.forceInstall) {
    warn(`--force-install: reinstalling over ${existing.path}`)
  }
  if (flags.check) {
    bad(`${tool.label} was not found (check mode: nothing installed)`)
    return { tool, found: null, action: 'missing' }
  }
  const candidates = plan?.[tool.label] ?? []
  if (candidates.length === 0) {
    bad(`no install method known for ${tool.label} on ${platform.label}`)
    return { tool, found: null, action: 'no installer' }
  }
  for (const candidate of candidates) {
    if (!managerCommand(candidate.manager)) {
      detail(`skipping "${candidate.label}": ${candidate.manager} not on PATH`)
      continue
    }
    note(`running: ${candidate.label}`)
    const res = executeInstall(candidate)
    if (!res.ok) {
      warn(`${candidate.label} failed: ${res.error}`)
      continue
    }
    ok(`installed with: ${res.used}`)
    const found = locateTool(tool)
    if (found) {
      detail(found.path)
      return { tool, found, action: res.used }
    }
    warn('installed but the executable is not visible yet, scanning known locations')
    const scanned = findInKnownDirs(tool.file)
    if (scanned) {
      ok(`found at ${scanned}`)
      return {
        tool,
        found: { path: scanned, source: 'known install dir', version: versionOf(scanned, tool) },
        action: res.used
      }
    }
    return { tool, found: null, action: res.used }
  }
  bad(`could not install ${tool.label} on ${platform.label}`)
  return { tool, found: null, action: 'install failed' }
}

function readUserEnv(name) {
  if (process.platform !== 'win32') return process.env[name] ?? null
  const res = capture('reg', ['query', 'HKCU\\Environment', '/v', name])
  if (!res.ok) return null
  const match = new RegExp(`${name}\\s+REG_(?:EXPAND_)?SZ\\s+(.*)`).exec(res.stdout)
  return match ? match[1].trim() : null
}

function shellProfile() {
  const home = os.homedir()
  const ordered = []
  if ((process.env.SHELL ?? '').includes('zsh')) ordered.push('.zshrc')
  ordered.push('.zshrc', '.bashrc', '.bash_profile', '.profile')
  for (const file of ordered) {
    const full = path.join(home, file)
    if (fs.existsSync(full)) return full
  }
  return path.join(home, '.profile')
}

function setEnvVar(name, value, platform) {
  const current = readUserEnv(name)
  if (current === value) {
    return { ok: true, changed: false, message: `${name} already points to the right path` }
  }
  if (platform.os === 'win32') {
    const res = capture('setx', [name, value])
    process.env[name] = value
    if (!res.ok) return { ok: false, changed: false, message: res.stderr || 'setx failed' }
    return { ok: true, changed: true, message: `set ${name} for the current user (setx)` }
  }
  const file = shellProfile()
  const line = `export ${name}="${value}"`
  let content = ''
  try {
    content = fs.readFileSync(file, 'utf8')
  } catch {
    content = ''
  }
  if (content.split('\n').some((existing) => existing.trim() === line)) {
    return { ok: true, changed: false, message: `${name} already exported in ${file}` }
  }
  const prefix = content.length === 0 || content.endsWith('\n') ? '' : '\n'
  fs.appendFileSync(
    file,
    `${prefix}\n# yt-dlp-ui binary location\nexport ${name}="${value}"\n`,
    'utf8'
  )
  return { ok: true, changed: true, message: `exported ${name} in ${file}` }
}

function printHelp() {
  console.log(`
${bold('yt-dlp-ui setup')} — identify the OS, install yt-dlp and ffmpeg, point the app at them

${bold('Usage')}
  npm run setup
  node setup.js [options]

${bold('Options')}
  --check            detect and report only, change nothing
  --force-install    reinstall even if the tool is already available
  --no-configure     install but do not write YTDLP_PATH / FFMPEG_PATH
  -h, --help         show this message

${bold('What it does')}
  1. detects the OS, CPU architecture and package manager
  2. installs yt-dlp and ffmpeg with it (winget, choco, brew, apt, dnf, pacman, ...)
  3. verifies yt-dlp, ffmpeg and ffprobe by running --version
  4. persists YTDLP_PATH and FFMPEG_PATH, which src/main/binaries.ts reads
`)
}

function parseArgs(argv) {
  const flags = { check: false, forceInstall: false, configure: true, help: false }
  for (const arg of argv) {
    if (arg === '--check' || arg === '--dry-run') flags.check = true
    else if (arg === '--force-install' || arg === '-f') flags.forceInstall = true
    else if (arg === '--no-configure') flags.configure = false
    else if (arg === '--help' || arg === '-h') flags.help = true
    else {
      bad(`unknown option: ${arg}`)
      printHelp()
      process.exit(2)
    }
  }
  if (flags.check) flags.configure = false
  return flags
}

function main() {
  const flags = parseArgs(process.argv.slice(2))
  if (flags.help) {
    printHelp()
    return 0
  }
  console.log(bold('yt-dlp-ui setup'))

  const platform = detectPlatform()
  step('operating system')
  ok(platform.label)
  detail(`process.platform: ${process.platform}`)
  if (platform.os === 'linux') {
    const manager = platform.family ? LINUX_MANAGERS[platform.family] : null
    detail(
      manager
        ? `package manager: ${platform.family} (${manager.command})`
        : 'package manager: unknown distro'
    )
    if (platform.family && !isRoot() && !which('sudo')) {
      warn('installing will need root, but sudo was not found on PATH')
    }
  } else if (platform.os === 'win32') {
    detail(
      `package manager: ${which('winget') ? 'winget' : which('choco') ? 'choco' : 'none found'}`
    )
  } else {
    detail(`package manager: ${findBrew() ? 'homebrew' : 'none found'}`)
  }

  const plan = installPlan(platform)
  const results = [
    ensureTool(YTDLP, platform, plan, flags),
    ensureTool(FFMPEG, platform, plan, flags)
  ]

  const ffmpegFound = results[1].found
  step('ffprobe')
  let ffprobe = null
  if (ffmpegFound) {
    ffprobe = siblingPath(ffmpegFound.path, FFPROBE.file)
    if (ffprobe) {
      ok(`ffprobe at ${ffprobe}`)
    } else {
      warn('ffprobe was not found next to ffmpeg, the app will not be able to probe media')
      detail('expected: ' + path.join(path.dirname(ffmpegFound.path), FFPROBE.file))
    }
  } else {
    bad('skipped, ffmpeg is not available')
  }

  if (flags.configure) {
    step('configuration')
    let changed = false
    for (const result of results) {
      if (!result.found) {
        bad(`skipping ${result.tool.env}, ${result.tool.label} is not available`)
        continue
      }
      const res = setEnvVar(result.tool.env, result.found.path, platform)
      if (!res.ok) {
        bad(`could not set ${result.tool.env}: ${res.message}`)
        continue
      }
      ok(res.message)
      if (res.changed) {
        changed = true
        detail(result.found.path)
      }
    }
    if (changed) {
      console.log('')
      if (platform.os === 'win32') {
        warn('environment variables only reach newly started processes')
        detail('close and reopen the terminal, then run npm run dev')
        detail('for the packaged app started from the Start Menu, sign out and back in once')
      } else {
        warn('the shell profile only applies to new shells')
        detail('run: source ' + shellProfile())
      }
    }
  } else {
    step('configuration')
    note(flags.check ? 'skipped (--check changes nothing)' : 'skipped (--no-configure)')
  }

  const missing = results.filter((result) => !result.found)
  step('summary')
  for (const result of results) {
    const mark = result.found ? green('ready') : red('missing')
    console.log(
      `  ${bold(result.tool.label.padEnd(7))} ${mark}  ${result.found ? result.found.path : result.action}`
    )
  }
  if (ffprobe) console.log(`  ${bold('ffprobe'.padEnd(7))} ${green('ready')}  ${ffprobe}`)

  if (platform.os === 'linux' && (platform.family === 'apt' || platform.family === 'dnf')) {
    console.log('')
    note('distribution packages of yt-dlp are often outdated')
    detail('if downloads break, prefer: pipx install yt-dlp (or uv tool install yt-dlp)')
  }

  return missing.length === 0 ? 0 : 1
}

process.exit(main())
