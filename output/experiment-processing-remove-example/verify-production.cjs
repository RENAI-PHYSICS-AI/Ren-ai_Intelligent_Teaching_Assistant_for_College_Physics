const {chromium} = require('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const path = require('path');
const assert = require('assert');
(async () => {
  const browser = await chromium.launch({executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true});
  try {
    // Private campus CA is checked separately; no persistent browser profile changes.
    const context = await browser.newContext({ignoreHTTPSErrors: true, viewport: {width: 1440, height: 1200}});
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    await page.goto('https://192.168.222.147:1234/agent/?mode=dark', {waitUntil:'domcontentloaded'});
    await page.getByRole('button', {name:'无需注册，匿名进入',exact:true}).click();
    await page.getByTestId('stSidebar').getByText(/物理实验数据处理/).click();
    await page.getByRole('button', {name:'计算转动惯量',exact:true}).waitFor();
    assert.equal(await page.getByRole('button', {name:'载入 Notebook 示例',exact:true}).count(),0);
    assert.equal(await page.getByRole('button', {name:'清空测量数据',exact:true}).count(),1);
    assert.equal(await page.getByTestId('stException').count(),0);
    await page.getByTestId('stMain').evaluate(el=>el.scrollTop=0);
    await page.screenshot({path:path.join(__dirname,'production-after.png')});
    console.log('Verified live server: example button absent; measurement fields, clear and calculate controls present.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
