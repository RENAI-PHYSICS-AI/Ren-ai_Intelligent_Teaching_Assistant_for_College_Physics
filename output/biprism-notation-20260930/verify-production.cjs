const {chromium} = require('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const idle = page => page.locator('[data-testid="stApp"][data-test-script-state="notRunning"]').waitFor();

(async () => {
  const browser = await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  try {
    // Public endpoint TLS is independently verified with the project's campus CA.
    const context = await browser.newContext({ignoreHTTPSErrors:true,acceptDownloads:true,viewport:{width:1440,height:2200}});
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    await page.goto('https://192.168.222.147:1234/agent/?mode=dark',{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'无需注册，匿名进入',exact:true}).click();
    await page.getByTestId('stSidebar').getByText(/物理实验数据处理/).click();
    await page.getByTestId('stSidebar').getByText('双棱镜干涉测波长',{exact:true}).click();
    await page.getByRole('heading',{name:'双棱镜干涉测波长',exact:true}).waitFor();
    await idle(page);
    const fringe = page.getByRole('textbox',{name:'连续同类条纹的位置读数（mm）',exact:true});
    await fringe.fill('5.521 5.242 5.015 4.732 4.517 4.295 4.018 3.815 3.590 3.310');
    await fringe.press('Tab');
    await idle(page);
    for(const [label,value] of [
      ['狭缝位置 l₁（mm）','114.0'],['测微目镜位置 l₂（mm）','650.5'],
      ['第一次成像：左像位置 d₁′（mm）','2.187'],['第一次成像：右像位置 d₂′（mm）','4.711'],
      ['第二次成像：左像位置 d₁″（mm）','2.281'],['第二次成像：右像位置 d₂″（mm）','1.600']
    ]) {
      const input = page.getByRole('spinbutton',{name:label,exact:true});
      await input.fill(value);
      await input.press('Tab');
      await idle(page);
    }
    await page.getByRole('button',{name:'计算波长',exact:true}).click();
    await page.getByRole('button',{name:'下载完整处理记录（CSV）',exact:true}).waitFor();
    await idle(page);
    assert((await page.getByTestId('stMetricValue').innerText()).includes('586.391'));
    assert.equal(await page.getByTestId('stException').count(),0);
    assert.equal(await page.getByRole('button',{name:/载入.*示例/}).count(),0);
    for(const [name,file] of [['下载完整处理记录（CSV）','production-record.csv'],['下载完整处理记录（Markdown）','production-record.md']]) {
      const pending = page.waitForEvent('download');
      await page.getByRole('button',{name,exact:true}).click();
      await (await pending).saveAs(path.join(__dirname,file));
      assert(fs.readFileSync(path.join(__dirname,file),'utf8').includes('586.391083883'));
    }
    await page.getByText('计算公式与说明',{exact:true}).click();
    const formulas = await page.locator('.katex-mathml annotation').allTextContents();
    assert(formulas.some(value => value.includes('l_1-l_2') && value.includes('d_1^{\\prime}-d_2^{\\prime}') && value.includes('d_1^{\\prime\\prime}-d_2^{\\prime\\prime}')));
    const visibleText = await page.getByTestId('stMain').innerText();
    for(const forbidden of ['计算依据', 'Notebook', 'FdP', '不确定度']) assert(!visibleText.includes(forbidden));
    for(const file of ['production-record.csv','production-record.md']) {
      const report = fs.readFileSync(path.join(__dirname,file),'utf8');
      for(const forbidden of ['计算依据', 'Notebook', 'FdP', '不确定度']) assert(!report.includes(forbidden));
      assert(report.includes('l_1-l_2') && report.includes('d₁′') && report.includes('d₁″'));
    }
    await page.getByTestId('stMain').evaluate(el=>el.scrollTop=0);
    await page.screenshot({path:path.join(__dirname,'biprism-desktop.png')});
    await page.getByTestId('stSidebar').getByText('转动惯量测定',{exact:true}).click();
    await page.getByRole('button',{name:'计算转动惯量',exact:true}).waitFor();
    await page.getByTestId('stSidebar').getByText('双棱镜干涉测波长',{exact:true}).click();
    await page.getByRole('button',{name:'下载完整处理记录（CSV）',exact:true}).waitFor();
    await idle(page);
    console.log('Restored browser values:', JSON.stringify({
      fringe:await page.getByRole('textbox',{name:'连续同类条纹的位置读数（mm）',exact:true}).inputValue(),
      slit:await page.getByRole('spinbutton',{name:'狭缝位置 l₁（mm）',exact:true}).inputValue()
    }));
    assert.equal(await page.getByRole('spinbutton',{name:'狭缝位置 l₁（mm）',exact:true}).inputValue(),'114.000');
    assert((await page.getByRole('textbox',{name:'连续同类条纹的位置读数（mm）',exact:true}).inputValue()).includes('5.521'));
    await page.setViewportSize({width:390,height:3200});
    await page.waitForFunction(() => document.querySelector('[data-testid="stSidebar"]').getBoundingClientRect().right <= 1);
    await page.getByTestId('stMain').evaluate(el=>el.scrollTop=0);
    await page.screenshot({path:path.join(__dirname,'biprism-mobile.png')});
    assert(await page.getByTestId('stMain').evaluate(el=>el.scrollWidth-el.clientWidth) <= 2);
    console.log('Production passed: updated symbols/formulas, source text removed from page and both exports, 586.391 nm calculation, switching and mobile layout.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
