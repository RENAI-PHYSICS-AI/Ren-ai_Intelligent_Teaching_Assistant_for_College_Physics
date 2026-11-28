const {chromium} = require('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs = require('fs');
const path = require('path');
const tls = require('tls');
const crypto = require('crypto');
const assert = require('assert');

// Validate the server certificate against the campus CA, then use that exact
// public key as the trust pin in the disposable browser test profile.
function serverPublicKeyPin() {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({host:'192.168.222.147',port:1234,
      ca:fs.readFileSync(path.join(__dirname,'../../agnet/.streamlit/physics-assistant-ca.crt')),
      rejectUnauthorized:true}, () => {
      try {
        assert(socket.authorized);
        const cert = new crypto.X509Certificate(socket.getPeerCertificate().raw);
        const identityError = tls.checkServerIdentity('192.168.222.147', socket.getPeerCertificate());
        if (identityError) throw identityError;
        const spki = cert.publicKey.export({type:'spki',format:'der'});
        resolve(crypto.createHash('sha256').update(spki).digest('base64'));
      } catch(error) {reject(error);} finally {socket.end();}
    });
    socket.setTimeout(15000,()=>socket.destroy(new Error('TLS verification timed out')));
    socket.on('error',reject);
  });
}
const idle = page => page.locator('[data-testid="stApp"][data-test-script-state="notRunning"]').waitFor();
const appearance = locator => locator.evaluate(el=>{
  const style = getComputedStyle(el);
  return {background:style.backgroundColor,color:style.color,border:style.border,borderRadius:style.borderRadius,minHeight:style.minHeight,width:Math.round(el.getBoundingClientRect().width)};
});

(async()=>{
  const pin = await serverPublicKeyPin();
  const browser = await chromium.launch({
    executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,
    args:[`--ignore-certificate-errors-spki-list=${pin}`]
  });
  try {
    const context = await browser.newContext({viewport:{width:1440,height:1300}});
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    await page.goto('https://192.168.222.147:1234/agent/?mode=dark',{waitUntil:'domcontentloaded'});
    const anonymous = page.getByRole('button',{name:'无需注册，匿名进入',exact:true});
    await anonymous.click();
    const sidebar = page.getByTestId('stSidebar');
    await sidebar.getByText('可视化实验',{exact:false}).click();
    const visual = sidebar.getByRole('button',{name:'↻ 转动惯量',exact:true});
    await visual.waitFor();
    await page.mouse.move(1200,10);
    const visualStyle = await appearance(visual);
    await sidebar.getByText('物理实验数据处理',{exact:false}).click();
    const inertia = sidebar.getByRole('button',{name:'↻ 转动惯量测定',exact:true});
    await inertia.waitFor();
    await idle(page);
    await page.mouse.move(1200,10);
    const processingStyle = await appearance(inertia);
    assert.deepEqual(processingStyle,visualStyle);
    for(const group of ['力学实验','热学实验','光学实验']) assert(await sidebar.getByText(group,{exact:true}).isVisible());
    assert.equal(await sidebar.getByRole('radio',{name:'转动惯量测定',exact:true}).count(),0);
    assert.equal(await sidebar.getByRole('radio',{name:'双棱镜干涉测波长',exact:true}).count(),0);
    await page.locator('.st-key-inertia_input_t0 input').fill('0.501 0.503');
    await page.locator('.st-key-inertia_input_t0 input').press('Tab');
    await sidebar.getByRole('button',{name:'♨ 固体比热容',exact:true}).click();
    await page.getByRole('heading',{name:'固体比热容',exact:true}).waitFor();
    await page.locator('.st-key-specific_heat_input_m_cu input').fill('12.7');
    await page.locator('.st-key-specific_heat_input_m_cu input').press('Tab');
    await page.locator('.st-key-specific_heat_input_dt_cu input').fill('28.35 29.63');
    await page.locator('.st-key-specific_heat_input_dt_cu input').press('Tab');
    await sidebar.getByRole('button',{name:'◇ 双棱镜干涉测波长',exact:true}).click();
    await page.getByRole('heading',{name:'双棱镜干涉测波长',exact:true}).waitFor();
    await inertia.click();
    await page.getByRole('heading',{name:'转动惯量测定',exact:true}).waitFor();
    assert.equal(await page.locator('.st-key-inertia_input_t0 input').inputValue(),'0.501 0.503');
    await sidebar.getByRole('button',{name:'♨ 固体比热容',exact:true}).click();
    await page.getByRole('heading',{name:'固体比热容',exact:true}).waitFor();
    assert.equal(Number(await page.locator('.st-key-specific_heat_input_m_cu input').inputValue()),12.7);
    assert.equal(await page.locator('.st-key-specific_heat_input_dt_cu input').inputValue(),'28.35 29.63');
    await sidebar.getByText('智能助教',{exact:false}).last().click();
    await sidebar.getByText('物理实验数据处理',{exact:false}).click();
    await page.getByRole('heading',{name:'固体比热容',exact:true}).waitFor();
    assert.equal(Number(await page.locator('.st-key-specific_heat_input_m_cu input').inputValue()),12.7);
    assert.equal(await page.getByTestId('stException').count(),0);
    await page.screenshot({path:path.join(__dirname,'navigation-desktop.png')});
    await sidebar.screenshot({path:path.join(__dirname,'navigation-sidebar.png')});
    await page.setViewportSize({width:390,height:1000});
    await page.waitForFunction(()=>document.querySelector('[data-testid="stSidebar"]').getBoundingClientRect().right<=1);
    await page.locator('button').filter({hasText:'keyboard_double_arrow_right'}).click();
    await sidebar.getByRole('button',{name:'◇ 双棱镜干涉测波长',exact:true}).waitFor({state:'visible'});
    await page.waitForFunction(()=>document.querySelector('[data-testid="stSidebar"]').getBoundingClientRect().x>=-0.5);
    const mobileButtons = await sidebar.locator('[class*="st-key-processing_experiment_"] button').evaluateAll(elements=>elements.map(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right})));
    const sidebarBox = await sidebar.boundingBox();
    assert.equal(mobileButtons.length,3);
    assert(mobileButtons.every(box=>box.left>=sidebarBox.x && box.right<=sidebarBox.x+sidebarBox.width));
    await page.screenshot({path:path.join(__dirname,'navigation-mobile.png')});
    fs.writeFileSync(path.join(__dirname,'verification.json'),JSON.stringify({passed:true,visualStyle,processingStyle,checks:['grouped buttons','matching visual styles','three experiments switch','drafts restored','mode restored','mobile sidebar']},null,2));
    console.log('Production passed: matching grouped buttons, three experiments, input restoration, mode switching and mobile navigation.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
