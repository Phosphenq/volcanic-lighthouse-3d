import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

export const flags=[
  '--enable-unsafe-webgpu','--enable-webgpu-developer-features','--ignore-gpu-blocklist',
  '--force_high_performance_gpu','--enable-gpu-rasterization','--disable-background-timer-throttling',
  ...(process.platform==='win32'?['--use-angle=d3d11']:[])
];

export async function launch(){
  return chromium.launch({
    ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),
    args:flags,headless:true
  });
}

export async function openWorld(browser, {
  width=1920,height=1080, url=pathToFileURL(path.resolve('dist/index.html')).href+'?hud=0&capture=1',
  verbose=false
}={}) {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  const errors=[];
  let adapter;
  page.on('console',message=>{
    const t=message.text();
    if(t.startsWith('[gpu] adapter'))adapter=t;
    if(message.type()==='error'||/validation error|invalid shader|error while parsing|pipeline is invalid/i.test(t))errors.push(t);
    if(verbose||message.type()==='error'||t.startsWith('[gpu]')||t.startsWith('[world]'))console.log(t.slice(0,2000));
  });
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  page.on('requestfailed',r=>errors.push('Failed request '+r.url()));
  await page.goto(url,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>window.__worldReady!==undefined,null,{timeout:30000});
  const status=await page.evaluate(()=>window.__worldReady);
  if(!status?.webgpu || !adapter || /swiftshader|llvmpipe|software/i.test(adapter))throw Error('Hardware WebGPU initialization failed '+JSON.stringify(status));
  if(process.env.REQUIRE_RTX==='1'&&!/NVIDIA GeForce RTX 5080/i.test(adapter))throw Error('Unexpected adapter '+adapter);
  function check(){if(errors.length)throw Error(errors.slice(0,3).join('\n'))}
  check();
  async function frame(input,dt=0){
    await page.evaluate(async ({input,dt})=>{
      window.__setCaptureState(input);
      await window.__stepFrame(dt);
    },{input,dt});
    check();
  }
  return {page,adapter,errors,frame,check};
}
