import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {openProof, startChromium} from './chromium.mjs';

async function focusedLabel(page) {
  return page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? null);
}

test('过滤视图移除条目后焦点连续，整组核对按全组结果判定', async () => {
  const runtime = await startChromium();
  try {
    const {page} = await openProof(runtime.browser, runtime.url);
    const pageErrors = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    // 全部视图：状态变更就地更新，焦点留在原控件
    const s04 = page.getByLabel('S04 处理状态', {exact: true});
    await s04.focus();
    await s04.selectOption('pending');
    assert.equal(await focusedLabel(page), 'S04 处理状态');
    await s04.selectOption('verified');
    assert.equal(await focusedLabel(page), 'S04 处理状态');

    // 疑点视图下整组核对仍按全组处理结果判定：有待定则不可确认
    await page.getByLabel('视图状态', {exact: true}).selectOption('question');
    const approve = page.getByRole('button', {name: '确认整组'});
    assert.ok(await approve.isDisabled());
    await page.getByText('10 / 36 条已处理', {exact: true}).waitFor();

    // 待定视图：移除首条，焦点落到下一条
    await page.getByLabel('视图状态', {exact: true}).selectOption('pending');
    const s01 = page.getByLabel('S01 处理状态', {exact: true});
    await s01.focus();
    await s01.selectOption('verified');
    assert.equal(await focusedLabel(page), 'S02 处理状态');

    // 再移除一条（标为疑点），焦点继续顺移
    await page.getByLabel('S02 处理状态', {exact: true}).selectOption('question');
    assert.equal(await focusedLabel(page), 'S03 处理状态');

    // 移除末条，焦点回到前一条
    const s36 = page.getByLabel('S36 处理状态', {exact: true});
    await s36.focus();
    await s36.selectOption('verified');
    assert.equal(await focusedLabel(page), 'S35 处理状态');

    // 清空待定视图，焦点落到可继续操作的筛选控件
    for (let i = 0; i < 30; i++) {
      const cards = page.locator('[data-proof-card]');
      if (!(await cards.count())) break;
      await cards.first().locator('[data-editor-field="disposition"]').selectOption('verified');
    }
    await page.getByText('当前视图没有校样条目。', {exact: true}).waitFor();
    assert.equal(await focusedLabel(page), '视图状态');

    // 全组无待定后确认整组可用
    assert.ok(await approve.isEnabled());
    await approve.click();
    await page.locator('#workspace-status').getByText('盐度已完成整组核对', {exact: true}).waitFor();
    assert.deepEqual(pageErrors, []);
  } finally {
    await runtime.close();
  }
});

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
