# CodeCrate

**CodeCrate is a cloud code downloader for Base44, built with Claude.** It is a Chrome extension that downloads your project’s code, either as one ZIP or one file at a time.

![CodeCrate icon](icon.png)

## Features

- **Download all files:** opens each file in the editor and packs them into `codecrate-project.zip`, keeping folders.
- **Download this file:** saves the open file to `Downloads/base44/`.
- **Download copied text:** saves your clipboard under the open file’s name, as a fallback.

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.

## Use

1. Open your app on app.base44.com and go to **Dashboard → Code**. From another page of your app, **Download all files** takes you there.
2. Expand all folders.
3. Click the CodeCrate icon and choose a download option.
4. Keep the tab open and don’t click in it until the download finishes. Each file takes a few seconds.

## Limitations

- CodeCrate reads the editor page, so a change to Base44’s layout can break it.
- Check the file count and contents after downloading. Collapsed folders are skipped.
- It saves code only, not database records or secrets.
- If your plan includes Base44’s own **Export project as ZIP**, that is the more reliable option.

## Permissions

| Permission | Why |
|---|---|
| `activeTab`, `scripting` | Read the code in the tab you’re on |
| `downloads` | Save single files |
| `clipboardRead` | Used by “Download copied text” |

CodeCrate sends no data anywhere.

## Disclaimer

Unofficial project, not affiliated with Base44. Use it only on apps you have the right to copy.
