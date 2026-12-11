import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {openProof, startChromium} from './chromium.mjs';

test('Chromium 审改、键盘切组、实测、下载与复开', async () => {
  const runtime = await startChromium();
  try {
    const {page} = await openProof(runtime.browser, runtime.url, {acceptDownloads: true});
    const pageErrors = [];
    page.on('pageerror', err => pageErrors.push(err.message));
    await page.getByRole('textbox', {name: 'S01 拟改值'}).fill('32.18');
    await page.getByRole('textbox', {name: 'S01 拟改值'}).press('Tab');
    await page.getByLabel('S01 拟改单元', {exact: true}).press('Alt+ArrowDown');
    await page.getByRole('heading', {name: '流速校样'}).waitFor();
    const browser = await page.context().newCDPSession(page);
    const nodes = (await browser.send('Accessibility.getFullAXTree')).nodes;
    assert.ok(nodes.some(node => node.name?.value === 'T01 拟改值' && !node.ignored));
    await page.getByRole('button', {name: '打开浏览器实验台'}).click();
    await page.getByRole('button', {name: '录下一组'}).click();
    const samples = page.locator('[data-lab-report="runs"] tbody tr');
    await samples.first().waitFor();
    assert.match(await samples.first().innerText(), /沉积/);
    assert.match(await samples.first().innerText(), /\d\.\d ms/);
    assert.match(await page.locator('[data-lab-report="layout"]').innerText(), /DOM 控件/);
    await page.getByRole('button', {name: '核定切组预算'}).click();
    await page.getByRole('button', {name: '盐度', exact: true}).click();
    await page.getByRole('button', {name: '交接预览'}).click();
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', {name: '下载交接'}).click();
    const downloaded = await downloading;
    const bytes = await readFile(await downloaded.path());
    const pack = JSON.parse(bytes.toString('utf8'));
    assert.equal(pack.records.length, 36);
    assert.equal(pack.records[0].fields.find(field => field.name === 'value').proposed, '32.18');
    const receiver = await openProof(runtime.browser, runtime.url);
    await receiver.page.getByLabel('交接文件').setInputFiles({
      name: downloaded.suggestedFilename(), mimeType: 'application/json', buffer: bytes
    });
    await receiver.page.getByText('已打开 盐度 交接校样', {exact: true}).waitFor();
    assert.equal(await receiver.page.getByRole('textbox', {name: 'S01 拟改值'}).inputValue(), '32.18');
    assert.deepEqual(pageErrors, []);
    console.log('Chromium', runtime.browser.version(), 'AX 节点', nodes.length,
      '切组', (await samples.first().innerText()).replace(/\s+/g, ' '));
  } finally {
    await runtime.close();
  }
});
