/** Running, zipping and downloading code-room files. Kept apart from CodeEditor so the page can load these without the editor bundle. */

export type LogLine = { level: "log" | "info" | "warn" | "error"; text: string };

const CAPTURE = `<script>(function(){
  var send=function(level,args){try{parent.postMessage({__quantRun:1,level:level,text:Array.prototype.map.call(args,function(a){
    if(a instanceof Error)return a.name+": "+a.message;
    if(typeof a==="object"){try{return JSON.stringify(a,null,1)}catch(e){return String(a)}}
    return String(a)}).join(" ")},"*")}catch(e){}};
  ["log","info","warn","error"].forEach(function(l){var o=console[l];console[l]=function(){send(l,arguments);o&&o.apply(console,arguments)}});
  window.addEventListener("error",function(e){send("error",[e.message+(e.lineno?" (line "+e.lineno+")":"")])});
  window.addEventListener("unhandledrejection",function(e){send("error",["Unhandled promise rejection: "+(e.reason&&e.reason.message||e.reason)])});
})();<\/script>`;

const safeScript = (code: string) => code.replace(/<\/script/gi, "<\\/script");
const safeStyle = (code: string) => code.replace(/<\/style/gi, "<\\/style");

/** Can this project run in the browser? Returns the page to run, or null. */
export function buildRunnable(files: Record<string, string>, active: string): string | null {
  const htmlName = files["index.html"] !== undefined ? "index.html" : Object.keys(files).find((f) => f.endsWith(".html"));
  if (htmlName) {
    let page = files[htmlName];
    // inline local stylesheets and scripts so the sandboxed page needs no server
    page = page.replace(/<link\b[^>]*href=["']([^"']+\.css)["'][^>]*>/gi, (tag, href: string) =>
      files[href] !== undefined ? `<style>\n${safeStyle(files[href])}\n</style>` : tag,
    );
    page = page.replace(/<script\b([^>]*)src=["']([^"']+\.m?js)["']([^>]*)><\/script>/gi, (tag, a: string, src: string, b: string) =>
      files[src] !== undefined ? `<script${a}${b}>\n${safeScript(files[src])}\n</script>` : tag,
    );
    return /<head[^>]*>/i.test(page) ? page.replace(/<head[^>]*>/i, (h) => h + CAPTURE) : CAPTURE + page;
  }
  const js = /\.m?js$/.test(active) ? active : Object.keys(files).find((f) => /\.m?js$/.test(f));
  if (js) return `<!doctype html><html><head>${CAPTURE}</head><body><script>\n${safeScript(files[js])}\n</script></body></html>`;
  return null;
}

/* ---------------- Download as .zip (no compression; no dependency) ---------------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zipFiles(files: Record<string, string>): Blob {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameB = enc.encode(name);
    const data = enc.encode(text);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, nameB.length, true);
    chunks.push(new Uint8Array(local.buffer), nameB, data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 20, true);
    cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x0800, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, data.length, true);
    cen.setUint32(24, data.length, true);
    cen.setUint16(28, nameB.length, true);
    cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), nameB);
    offset += 30 + nameB.length + data.length;
  }
  const size = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, Object.keys(files).length, true);
  end.setUint16(10, Object.keys(files).length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)] as BlobPart[], { type: "application/zip" });
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
