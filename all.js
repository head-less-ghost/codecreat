// Runs in the Base44 page: clicks every file in the tree and packs the code into one ZIP.
(async () => {
  if (window.__b44busy) return;
  window.__b44busy = true;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const visible = el => !!el && el.getClientRects().length > 0;
  const isFile = /^[\w@()\[\] .-]+\.(jsx?|tsx?|jsonc?|css|scss|html|md|svg|txt|ya?ml|toml|sql|py|mjs|cjs)$/i;
  const pathNow = () => new URL(location.href).searchParams.get("filePath");

  const box = document.createElement("div");
  box.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#3d2a99;color:#fff;padding:12px 14px;border-radius:8px;font:13px system-ui;max-width:320px";
  const msg = document.createElement("div");
  const stop = document.createElement("button");
  stop.textContent = "Stop and save";
  stop.style.cssText = "margin-top:8px;cursor:pointer;color:#000;background:#fff;border:0;border-radius:4px;padding:5px 10px";
  let stopped = false;
  stop.onclick = () => (stopped = true);
  box.append(msg, stop);
  document.body.append(box);

  function readCode() {
    const m = window.monaco?.editor?.getEditors?.().find(e => visible(e.getDomNode()));
    if (m) return m.getValue();
    for (const el of document.querySelectorAll(".cm-content")) {
      const v = el.cmTile?.view || el.cmView?.view;
      if (v && visible(el)) return v.state.doc.toString();
    }
    const cm5 = [...document.querySelectorAll(".CodeMirror")].find(visible);
    if (cm5?.CodeMirror) return cm5.CodeMirror.getValue();
    const pre = [...document.querySelectorAll("pre")].filter(visible)
      .sort((a, b) => b.textContent.length - a.textContent.length)[0];
    return pre ? pre.textContent : null;
  }

  // Wait until the editor has switched files and stopped changing
  async function settled(previous) {
    let last = null, same = 0;
    for (let i = 0; i < 40; i++) {
      await sleep(150);
      const now = readCode();
      same = now === last ? same + 1 : 0;
      last = now;
      if (same >= 4 && now !== null && (now !== previous || i > 20)) break;
    }
    return last;
  }

  const files = new Map(), done = new Map(), missed = [];
  let previous = null, scroller = null;
  while (!stopped) {
    const el = [...document.querySelectorAll("span,div,p,a,button")].find(e =>
      !e.children.length && visible(e) && isFile.test(e.textContent.trim()) &&
      done.get(e) !== e.textContent && !e.closest(".monaco-editor,.cm-editor,pre,[role=tablist]"));
    if (!el) {
      // Long trees only draw what's on screen, so scroll and look again
      if (!scroller || scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) break;
      scroller.scrollTop += scroller.clientHeight * 0.8;
      await sleep(400);
      continue;
    }
    done.set(el, el.textContent);
    if (!scroller) {
      for (let p = el.parentElement; p; p = p.parentElement)
        if (p.scrollHeight > p.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(p).overflowY)) { scroller = p; break; }
    }
    const name = el.textContent.trim(), before = pathNow();
    el.click();
    for (let i = 0; i < 20 && pathNow() === before; i++) await sleep(100);
    const path = pathNow();
    if (!path || path.split("/").pop() !== name || files.has(path)) continue;
    await sleep(1000); // let the file load fully
    const code = await settled(previous);
    if (code === null) { missed.push(path); continue; }
    files.set(path, code);
    previous = code;
    msg.textContent = `Saved ${files.size}: ${path}`;
  }

  // Minimal ZIP writer (no compression)
  function zip(entries) {
    const enc = new TextEncoder(), parts = [], dir = [];
    const table = Array.from({ length: 256 }, (_, n) => {
      for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
      return n >>> 0;
    });
    let offset = 0, dirSize = 0;
    for (const [path, text] of entries) {
      const name = enc.encode(path.replace(/^\/+/, "").replace(/\.\.\//g, "")), data = enc.encode(text);
      let crc = -1;
      for (const b of data) crc = table[(crc ^ b) & 255] ^ (crc >>> 8);
      crc = (crc ^ -1) >>> 0;
      const head = (size, sig) => { const v = new DataView(new ArrayBuffer(size)); v.setUint32(0, sig, true); return v; };
      const local = head(30, 0x04034b50), central = head(46, 0x02014b50);
      for (const [v, at] of [[local, 4], [central, 6]]) {
        v.setUint16(at, 20, true); v.setUint16(at + 2, 0x0800, true); v.setUint16(at + 8, 33, true);
        v.setUint32(at + 10, crc, true); v.setUint32(at + 14, data.length, true); v.setUint32(at + 18, data.length, true);
        v.setUint16(at + 22, name.length, true);
      }
      central.setUint16(4, 20, true);
      central.setUint32(42, offset, true);
      parts.push(local, name, data);
      dir.push(central, name);
      offset += 30 + name.length + data.length;
      dirSize += 46 + name.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.size, true); end.setUint16(10, entries.size, true);
    end.setUint32(12, dirSize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...dir, end], { type: "application/zip" });
  }

  if (files.size) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(zip(files));
    a.download = "codecrate-project.zip";
    a.click();
  }
  msg.textContent = files.size
    ? `Downloaded ${files.size} files.` + (missed.length ? ` Couldn’t read: ${missed.join(", ")}` : "")
    : "No files found. Open the Code view, expand all folders, then try again.";
  stop.textContent = "Close";
  stop.onclick = () => box.remove();
  window.__b44busy = false;
})();
