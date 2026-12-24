const $ = id => document.getElementById(id);
let tab, path;

chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => {
  tab = t;
  const url = new URL(t.url || "about:blank");
  path = url.hostname === "app.base44.com" ? url.searchParams.get("filePath") : null;
  $("name").textContent = path || "Open a code file in the Base44 editor";
  $("all").disabled = !t.url?.startsWith("https://app.base44.com/");
  $("save").disabled = $("clip").disabled = !path;
});

// Runs inside the page, so it can ask the code editor for the whole file.
function readCode() {
  const visible = el => el && el.getClientRects().length > 0;
  const monacoEditor = window.monaco?.editor?.getEditors?.().find(e => visible(e.getDomNode()));
  if (monacoEditor) return monacoEditor.getValue();
  for (const el of document.querySelectorAll(".cm-content")) {
    const view = el.cmTile?.view || el.cmView?.view;
    if (view && visible(el)) return view.state.doc.toString();
  }
  const cm5 = [...document.querySelectorAll(".CodeMirror")].find(visible);
  if (cm5?.CodeMirror) return cm5.CodeMirror.getValue();
  // Plain (non-editor) code viewer
  const blocks = [...document.querySelectorAll("pre")].filter(visible);
  blocks.sort((a, b) => b.textContent.length - a.textContent.length);
  return blocks[0]?.textContent || null;
}

async function save(text) {
  // Keep folders, drop characters Chrome rejects in file names
  const safe = path.split("/").filter(p => p && p !== "." && p !== "..")
    .map(p => p.replace(/[<>:"\\|?*]/g, "_")).join("/");
  await chrome.downloads.download({
    url: "data:application/octet-stream;charset=utf-8," + encodeURIComponent(text),
    filename: "base44/" + safe,
    conflictAction: "uniquify"
  });
  $("msg").textContent = `Saved ${text.split("\n").length} lines to Downloads/base44/${safe}`;
}

async function run(getText, failure) {
  try {
    const text = await getText();
    if (text) await save(text);
    else $("msg").textContent = failure;
  } catch (e) {
    $("msg").textContent = "Couldn’t save: " + e.message;
  }
}

$("save").onclick = () => run(async () => {
  const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", func: readCode });
  return res.result;
}, "Couldn’t read the editor. Click in the code, press Ctrl+A then Ctrl+C, and use “Download copied text”.");

$("clip").onclick = () => run(() => navigator.clipboard.readText(), "The clipboard is empty. Copy the code first.");

$("all").onclick = async () => {
  const url = new URL(tab.url);
  const app = url.pathname.match(/^\/apps\/([^/]+)/);
  if (app && !url.pathname.endsWith("/workspace/code")) {
    await chrome.tabs.update(tab.id, { url: `${url.origin}/apps/${app[1]}/editor/workspace/code` });
    $("msg").textContent = "Opening Dashboard → Code. When it loads, expand all folders and click again.";
    return;
  }
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", files: ["all.js"] });
  window.close();
};
