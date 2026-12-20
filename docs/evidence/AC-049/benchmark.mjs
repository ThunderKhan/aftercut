// Offline AC-049 fixture only. See OFFLINE-CHROMIUM-PROBE.MD. Not a product renderer.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
const repo = realpathSync(process.cwd());
assert.ok(process.argv[2] && isAbsolute(process.argv[2]), "Supply an existing absolute scratch output directory.");
const out = realpathSync(process.argv[2]);
const outputRelative = relative(repo, out);
assert.ok(outputRelative.startsWith(".." + sep) || isAbsolute(outputRelative), "Keep output outside the repo.");
function localPath(name) {
  const file = process.env[name];
  assert.ok(file && isAbsolute(file), "Supply an absolute local path via " + name);
  return realpathSync(file);
}
const executablePath = localPath("AFTERCUT_PDF_CHROMIUM");
const fontFiles = [localPath("AFTERCUT_PDF_LATIN_FONT"), localPath("AFTERCUT_PDF_HINDI_FONT")];
const nodeImport = p => import(pathToFileURL(join(repo,"node_modules",p)).href);
const { build } = await nodeImport("vite/dist/node/index.js");
const { chromium } = await nodeImport("@playwright/test/index.mjs");
const built = await build({root:repo,configFile:false,publicDir:false,logLevel:"error",
 resolve:{alias:{"@":join(repo,"src")}},
 build:{write:false,minify:false,chunkSizeWarningLimit:10000,lib:{entry:join(repo,"src/services/editorial-kit.ts"),formats:["es"]}}});
const outputs=Array.isArray(built)?built:[built];
const chunk = outputs.flatMap(x=>x.output).find(x => x.type === "chunk");
const { approvedPublicKit } = await import("data:text/javascript;base64,"+Buffer.from(chunk.code).toString("base64"));
const title = "Night Watch | रात्रि दृष्टि";
const markers = Array.from({length:24}, (_,i)=>"CUT"+String(i+1).padStart(2,"0"));
const bilingual = "Café at midnight. The reel runs late. क्षितिज के नीचे शहर की रात्रि दृष्टि और श्रंखला। The crew checks a second projection with no narration.";
const description = markers.map((m,i)=> m+" "+bilingual+(i===3?" https://example.invalid/film":"")).join("\n\n");
const revision = "fe7dadba-75c0-434e-9c14-ccc77cd15306";
const manual = {schemaVersion:1,origin:"manual",revision,approvedRevision:revision,title,description,hashtags:"#NightWatch #हिन्दी",tags:"short film\nरात्रि"};
const privateRecord = { rawContext:"PRIV-DO-NOT-PRINT-11f", credentials:"PRIV-DO-NOT-PRINT-229", account:"PRIV-DO-NOT-PRINT-aa2", approved:manual };
assert.ok(description.length > 3000 && description.length < 5000);
assert.equal(approvedPublicKit(manual,"3500becf-2324-4a6d-84d3-fb5946bb8463"),null);
assert.equal(approvedPublicKit({...manual,approvedRevision:null},revision),null);
assert.equal(approvedPublicKit({...manual,description:manual.description + ' <img src="https://blocked.invalid/asset">'},revision),null);
const kit = approvedPublicKit(privateRecord.approved,revision); assert.ok(kit);
assert.equal(kit.title,title); assert.deepEqual(Object.keys(kit),["title","description","hashtags","tags"]);
assert.doesNotMatch(JSON.stringify(kit),/PRIV-DO-NOT-PRINT/);
const names = ["NotoSans-Regular.ttf","NotoSansDevanagari-Regular.ttf"];
const fonts = await Promise.all(names.map(async (name,index)=>{
 const bytes=await readFile(fontFiles[index]);
 return {name,sha256:createHash("sha256").update(bytes).digest("hex"),data:bytes.toString("base64")};
}));
assert.deepEqual(fonts.map(x=>x.sha256),["89c3c497f618fdaa0b2d1e98fef93582f28c71debd2c4a8cdf41f190ced2909d","79a470365ccb210fa3c7d8d8ff2e005ef9d983cfd067f735a0caf7e15070ca9f"]);
const covered = /^[\u0020-\u007E\u00E9\u0900-\u097F\n]*$/u;
assert.ok(covered.test([kit.title,kit.description,...kit.hashtags,...kit.tags].join("\n")));
assert.equal(covered.test("𐍈"),false,"unsupported-script negative fixture");
const start = performance.now();
const browser = await chromium.launch({executablePath,
  args:["--no-sandbox","--disable-background-networking","--disable-component-update","--host-resolver-rules=MAP * ~NOTFOUND"], timeout:10000});
const afterLaunch = performance.now();
try {
 const ctx=await browser.newContext({serviceWorkers:"block"});
 const attempted=[];
 await ctx.route("**/*",route=>{attempted.push(new URL(route.request().url()).protocol);return route.abort();});
 const page=await ctx.newPage();
 page.setDefaultTimeout(8000);
 const style=`@font-face{font-family:ProofLatin;src:url(data:font/ttf;base64,${fonts[0].data}) format("truetype")}
 @font-face{font-family:ProofHindi;src:url(data:font/ttf;base64,${fonts[1].data}) format("truetype");unicode-range:U+0900-097f}
 @page{size:A4;margin:18mm}
 body{font-family:ProofHindi,ProofLatin,sans-serif;font-size:11pt;line-height:1.45;color:#202020}
 h1{font-size:22pt;font-weight:400;line-height:1.25;margin:0 0 6mm}
 h2{font-size:14pt;font-weight:400;margin:5mm 0 2mm}
 p{margin:0 0 2.7mm;overflow-wrap:anywhere;orphans:2;widows:2}
 ul{padding-left:5mm}li{break-inside:avoid}`;
 await page.setContent('<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; font-src data:"><title>Aftercut synthetic PDF probe</title><style>'+style+'</style><body><main></main></body></html>');
 const builtDoc=await page.evaluate(async payload=>{
   const main=document.querySelector("main");
   function tag(name,text,parent=main) {
     const element=document.createElement(name);
     if (text !== undefined) element.textContent=text;
     parent.appendChild(element);return element;
   }
   tag("h1",payload.title);
   tag("h2","Description");
   for(const line of payload.description.split("\n\n")) tag("p",line);
   for(const [name,terms] of [ ["Hashtags",payload.hashtags],["YouTube tags",payload.tags] ]) {
     tag("h2",name);
     const list=tag("ul");
     for(const text of terms) tag("li",text,list);
   }
   await document.fonts.ready;
   return {fonts:[...document.fonts].map(font=>({family:font.family,status:font.status})),
     remoteNodes:document.querySelectorAll("img,a,object,video,iframe").length, text:main.textContent};
 },kit);
 assert.equal(builtDoc.remoteNodes,0);
 assert.equal(builtDoc.fonts.length,2);
 assert.ok(builtDoc.fonts.every(x=>x.status==="loaded"));
 assert.doesNotMatch(builtDoc.text,/PRIV-DO-NOT-PRINT/);
 const printStart=performance.now();
 const pdf=await page.pdf({preferCSSPageSize:true,tagged:true,printBackground:false,timeout:10000});
 const printMs=Math.round(performance.now()-printStart);
 const cdp=await browser.newBrowserCDPSession();
 const {processInfo}=await cdp.send("SystemInfo.getProcessInfo");
 const snapshotRss=processInfo.map(({id,type})=>{
   try { const stat=readFileSync("/proc/"+id+"/status","utf8");
     return {type,rssKiB:Number(/^VmRSS:\s*(\d+)/m.exec(stat)?.[1]??0)}; }
   catch(e) { return {type,unavailable:e.code??"unavailable"}; }
 });
 await cdp.detach();
 assert.equal(attempted.length,0);
 assert.ok(pdf.byteLength<1024*1024);
 const result={browserVersion:browser.version(),node:process.version,descriptionLength:description.length,markers,
   fontPins:fonts.map(({name,sha256})=>({name,sha256})),browserLaunchMs:Math.round(afterLaunch-start),
   browserToPdfMs:Math.round(performance.now()-start),printMs,pdfBytes:pdf.byteLength,
   snapshotRss,
   browserCpuSeconds:processInfo.map(({type,cpuTime})=>({type,cpuTime})),networkAttempts:attempted.length};
 await writeFile(join(out,"aftercut-synthetic-en-hi.pdf"),pdf,{flag:"wx"});
 await writeFile(join(out,"result.json"),JSON.stringify(result,null,2),{flag:"wx"});
 console.log(JSON.stringify(result));
} finally { await browser.close(); }
