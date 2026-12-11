import {access, readFile, realpath} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const directory = fileURLToPath(new URL('../dist/', import.meta.url));
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8'
};

async function browserPath() {
  const candidates = [
    process.env.CHROMIUM_PATH,
    process.env.PROGRAMFILES && join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
    process.env['PROGRAMFILES(X86)'] &&
      join(process.env['PROGRAMFILES(X86)'], 'Microsoft/Edge/Application/msedge.exe'),
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
    chromium.executablePath()
  ];
  for (const candidate of candidates.filter(Boolean)) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      continue;
    }
  }
  throw new Error('Chromium 不可用。请设置 CHROMIUM_PATH 指向本机浏览器。');
}

async function serve() {
  const base = await realpath(directory);
  const server = createServer(async (request, response) => {
    try {
      const {pathname} = new URL(request.url, 'http://127.0.0.1');
      const file = resolve(base, '.' + sep + (pathname === '/' ? 'index.html' : pathname.slice(1)));
      const route = relative(base, file);
      if (route === '..' || route.startsWith('..' + sep)) {
        response.writeHead(404).end();
        return;
      }
      const body = await readFile(file);
      response.writeHead(200, {
        'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'public, max-age=3600'
      }).end(body);
    } catch {
      response.writeHead(404).end('未找到');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server;
}

export async function startChromium() {
  const executablePath = await browserPath();
  const browser = await chromium.launch({executablePath, headless: true});
  let server;
  try {
    server = await serve();
  } catch (error) {
    await browser.close();
    throw error;
  }
  const url = 'http://127.0.0.1:' + server.address().port;
  return {
    browser,
    url,
    async close() {
      await browser.close();
      await new Promise(resolve => server.close(resolve));
    }
  };
}

export async function openProof(browser, url, options = {}) {
  const context = await browser.newContext({
    viewport: {width: 1440, height: 940},
    locale: 'zh-CN',
    ...options
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  await context.route('**/*', async route => {
    if (new URL(route.request().url()).origin === url) {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.goto(url);
  await page.getByRole('heading', {name: '青汀河口科学调查'}).waitFor();
  return {context, page};
}
