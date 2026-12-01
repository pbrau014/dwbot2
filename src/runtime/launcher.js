import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const BROWSER_STARTUP_CONFIRMATION_MS = 500;

function hasDefaultHttpHandler() {
  return Boolean(readRegistryValue(
    'HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\http\\UserChoice',
    'ProgId',
  ));
}

function readRegistryValue(key, valueName) {
  if (process.platform !== 'win32') return null;
  try {
    const result = execFileSync('reg.exe', ['query', key, ...(valueName ? ['/v', valueName] : ['/ve'])], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true,
    });
    const label = valueName ? valueName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '(?:\\(Default\\)|<NO NAME>)';
    return result.match(new RegExp(`^\\s*${label}\\s+REG_(?:EXPAND_)?SZ\\s+(.+?)\\s*$`, 'im'))?.[1]?.trim() ?? null;
  } catch {
    return null;
  }
}

function expandWindowsEnvironment(value, env = process.env) {
  return value.replace(/%([^%]+)%/g, (match, name) => {
    const key = Object.keys(env).find((candidate) => candidate.toLowerCase() === name.toLowerCase());
    return key ? env[key] : match;
  });
}

export function defaultHttpBrowserExecutable({
  platform = process.platform,
  readRegistryValueImpl = readRegistryValue,
  env = process.env,
  existsSyncImpl = existsSync,
} = {}) {
  if (platform !== 'win32') return null;
  const userChoiceKey = 'HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\http\\UserChoice';
  const progId = readRegistryValueImpl(userChoiceKey, 'ProgId');
  if (!progId || !/^[\w.-]+$/.test(progId)) return null;
  const command = readRegistryValueImpl(`HKCR\\${progId}\\shell\\open\\command`, null);
  if (!command) return null;

  const expanded = expandWindowsEnvironment(command, env);
  const executable = expanded.trim().startsWith('"')
    ? expanded.trim().match(/^"([^\"]+\.exe)"/i)?.[1]
    : expanded.trim().match(/^(.+?\.exe)(?:\s|$)/i)?.[1];
  if (!executable || !['msedge.exe', 'chrome.exe', 'firefox.exe'].includes(path.win32.basename(executable).toLowerCase())) return null;
  return existsSyncImpl(executable) ? executable : null;
}

export function installedBrowserCandidates(env = process.env) {
  const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean);
  const candidates = [
    ...roots.map((root) => path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe')),
    ...roots.map((root) => path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe')),
    ...roots.map((root) => path.join(root, 'Mozilla Firefox', 'firefox.exe')),
  ];
  return [...new Set(candidates)];
}

function browserLaunchArguments(executable, url) {
  const name = path.basename(executable).toLowerCase();
  if (name === 'msedge.exe' || name === 'chrome.exe') return ['--no-first-run', '--new-window', url];
  if (name === 'firefox.exe') return ['-new-window', url];
  return [url];
}

function validateLaunchUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('DWBOT browser launch URL is invalid.'); }
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || !url.port || url.username || url.password || url.search ||
      !/^#launch=[a-f0-9]{64}$/.test(url.hash)) {
    throw new Error('DWBOT may open only its per-launch 127.0.0.1 URL.');
  }
  return url.href;
}

export function openDefaultBrowser(value, {
  platform = process.platform,
  spawnImpl = spawn,
  hasDefaultHttpHandlerImpl = hasDefaultHttpHandler,
  defaultBrowserExecutableImpl = defaultHttpBrowserExecutable,
  browserCandidates = installedBrowserCandidates(),
  existsSyncImpl = existsSync,
} = {}) {
  if (platform !== 'win32') throw new Error('The first-release browser launcher supports Windows only.');
  const url = validateLaunchUrl(value);
  const hasHandler = hasDefaultHttpHandlerImpl();
  const installedBrowsers = browserCandidates.filter((candidate) => existsSyncImpl(candidate));
  const registeredDefault = hasHandler ? defaultBrowserExecutableImpl({ platform, existsSyncImpl }) : null;
  if (registeredDefault && !installedBrowsers.includes(registeredDefault)) installedBrowsers.unshift(registeredDefault);
  const orderedBrowsers = registeredDefault
    ? [registeredDefault, ...installedBrowsers.filter((candidate) => candidate !== registeredDefault)]
    : installedBrowsers;
  if (!hasHandler && !installedBrowsers.length) {
    throw new Error('No default browser handler or supported browser is available.');
  }
  const attempts = [
    ...orderedBrowsers.map((executable) => ({ executable, args: browserLaunchArguments(executable, url), windowsHide: false })),
    ...(hasHandler ? [{ executable: 'rundll32.exe', args: ['url.dll,FileProtocolHandler', url], windowsHide: false }] : []),
  ];
  return new Promise((resolve, reject) => {
    let settled = false;
    let index = 0;
    let lastError;
    const attemptNext = () => {
      if (settled) return;
      if (index >= attempts.length) {
        settled = true;
        reject(lastError ?? new Error('No default browser handler or supported browser is available.'));
        return;
      }
      const attempt = attempts[index++];
      let child;
      let attemptSettled = false;
      let confirmationTimer;
      const finishAttempt = (error) => {
        if (settled || attemptSettled) return;
        attemptSettled = true;
        if (confirmationTimer) clearTimeout(confirmationTimer);
        if (error) {
          lastError = error;
          attemptNext();
          return;
        }
        settled = true;
        resolve();
      };
      try {
        child = spawnImpl(attempt.executable, attempt.args, {
          detached: true,
          stdio: 'ignore',
          // Keep browser startup visible to the interactive desktop session.
          windowsHide: attempt.windowsHide,
        });
      } catch (error) {
        lastError = error;
        attemptNext();
        return;
      }
      child.once('error', (error) => finishAttempt(error));
      child.once('exit', (code, signal) => {
        if (code === 0) finishAttempt();
        else finishAttempt(new Error(`Browser process exited unsuccessfully (code ${code ?? 'unknown'}, signal ${signal ?? 'none'}).`));
      });
      child.once('spawn', () => {
        if (settled || attemptSettled) return;
        child.unref?.();
        // A successful spawn event alone does not catch a browser that exits
        // immediately with an application error. Give that exit a short window
        // to trigger the next installed browser before reporting success.
        confirmationTimer = setTimeout(() => finishAttempt(), BROWSER_STARTUP_CONFIRMATION_MS);
      });
    };
    attemptNext();
  });
}

export async function startDWBOTWithBrowser({
  startServer,
  openBrowser,
  log = console.log,
  warn = console.warn,
} = {}) {
  if (typeof startServer !== 'function' || typeof openBrowser !== 'function') {
    throw new TypeError('Local server and browser launcher functions are required.');
  }
  const app = await startServer();
  // The fragment contains the launch-session token; never write it to logs.
  log('DWBOT local server started on loopback; opening the owner interface.');
  try {
    await openBrowser(app.launchUrl);
    log('Sent the local DWBOT interface launch request to a browser.');
  } catch {
    warn('The local DWBOT server is running, but no browser could be opened automatically. Set a default browser or install Chrome, Edge, or Firefox, then open DWBOT again.');
  }
  return app;
}
