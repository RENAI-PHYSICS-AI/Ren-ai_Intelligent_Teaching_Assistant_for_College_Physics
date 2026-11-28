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
    await page.getByRole('button').first().waitFor({state:'visible',timeout:30000});
    console.log('TITLE:',await page.title());
    console.log('URL:',page.url());
    console.log('PAGE:',await page.locator('body').innerText());
    await page.screenshot({path:path.join(__dirname,'entry-diagnostic.png')});
  } finally {await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
