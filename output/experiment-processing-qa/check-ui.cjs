const { chromium } = require('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

(async () => {
  const browser = await chromium.launch({executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 1100}, acceptDownloads: true});
    await page.goto('http://127.0.0.1:8519', {waitUntil: 'domcontentloaded'});
    await page.getByRole('button', {name: '载入 Notebook 示例', exact: true}).click();
    await page.getByRole('textbox', {name: /空载周期/}).waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('input')].some(el => el.value === '0.5041'));
    await page.getByRole('button', {name: '计算转动惯量', exact: true}).click();
    await page.getByRole('heading', {name: '计算结果', exact: true}).waitFor();
    await page.setViewportSize({width: 1440, height: 2200});
    await page.getByTestId('stMain').evaluate(el => el.scrollTop = 0);
    await page.screenshot({path: path.join(__dirname, 'desktop.png')});
    for (const [name, filename] of [['下载完整处理记录（Markdown）', 'report.md'], ['下载计算结果（CSV）', 'results.csv']]) {
      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('button', {name, exact: true}).click();
      const download = await downloadPromise;
      await download.saveAs(path.join(__dirname, filename));
      assert(fs.statSync(path.join(__dirname, filename)).size > 300);
    }
    await page.getByTestId('stSidebar').getByText('智能助教', {exact: true}).click();
    await page.getByText('此页面仅用于数据处理模式的隔离验证。').waitFor();
    await page.getByTestId('stSidebar').getByText('物理实验数据处理', {exact: true}).click();
    await page.getByRole('heading', {name: '计算结果', exact: true}).waitFor();
    assert.equal(await page.getByRole('textbox', {name: /空载周期/}).inputValue(), '0.5041');
    await page.getByRole('textbox', {name: /圆盘周期/}).fill('0.1');
    await page.getByRole('textbox', {name: /圆盘周期/}).press('Enter');
    await page.getByText('测量数据已修改，请重新计算。', {exact: true}).waitFor();
    assert.equal(await page.getByRole('button', {name: '下载计算结果（CSV）', exact: true}).count(), 0);
    await page.getByRole('button', {name: '计算转动惯量', exact: true}).click();
    await page.getByTestId('stAlert').waitFor();
    assert.equal(await page.getByRole('heading', {name: '计算结果', exact: true}).count(), 0);
    const mobile = await browser.newPage({viewport: {width: 390, height: 844}, isMobile: true});
    await mobile.goto('http://127.0.0.1:8519/?mode=dark');
    await mobile.getByRole('button', {name: '载入 Notebook 示例', exact: true}).click();
    await mobile.waitForFunction(() => [...document.querySelectorAll('input')].some(el => el.value === '0.5041'));
    await mobile.getByRole('button', {name: '计算转动惯量', exact: true}).click();
    await mobile.getByRole('heading', {name: '计算结果', exact: true}).waitFor();
    await mobile.setViewportSize({width: 390, height: 3300});
    await mobile.getByTestId('stMain').evaluate(el => el.scrollTop = 0);
    await mobile.screenshot({path: path.join(__dirname, 'mobile-dark.png')});
    const overflow = await mobile.getByTestId('stMain').evaluate(el => el.scrollWidth - el.clientWidth);
    assert(overflow <= 2, `Mobile horizontal overflow: ${overflow}`);
    assert.equal(await mobile.getByTestId('stException').count(), 0);
    console.log('Browser QA passed: calculation, downloads, mode persistence, invalid input, desktop and mobile dark layout.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
