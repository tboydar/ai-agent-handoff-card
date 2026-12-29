# AI Agent 交辦卡產生器

把任務目標、背景脈絡、執行限制與交付成果整理成一張結構清楚、可一鍵複製的 AI Agent 交辦卡（handoff prompt）。

**線上使用：https://tboydar.github.io/ai-agent-handoff-card/**

## 功能

- 表單欄位：任務目標、背景／必要脈絡、執行要求或限制、交付成果；選填回報格式與優先度。
- 即時預覽：輸入時同步產生 Markdown 格式的交辦卡；多行的限制或成果會自動轉成條列。
- 一鍵複製：優先使用 Clipboard API，失敗時改用傳統複製方式；若都不可用，會自動選取預覽內容方便手動複製。
- 下載 `.md`：把交辦卡存成 `handoff-card.md`。
- 載入範例／清除：一組可直接體驗的虛構範例，以及一鍵重設。
- 首屏 Three.js 視覺：四張卡片對應四個主要欄位，填寫後對應卡片會浮起並標示完成。偏好減少動態、WebGL 不可用或 Three.js 載入失敗時，改顯示靜態卡片。
- 響應式與無障礙：桌機雙欄、手機單欄；按鈕與輸入區至少 44px 高；欄位皆有標籤；複製狀態以 `aria-live` 通知。

## 隱私

- 不需登入，沒有後端，沒有分析或追蹤。
- 輸入內容只在你的瀏覽器中處理，不會送到任何伺服器，也不會寫入 localStorage 或 cookie；重新整理頁面後內容會清空。
- 唯一的外部請求是從 jsDelivr 載入 Three.js（`three@0.170.0`）這個程式庫本身，請求中不包含任何使用者輸入。

## 在本機執行

這是純靜態網站，不需要建置。因為使用 ES module，請用本機伺服器開啟，不要直接以 `file://` 開啟：

```bash
git clone https://github.com/tboydar/ai-agent-handoff-card.git
cd ai-agent-handoff-card
python3 -m http.server 8000
# 打開 http://localhost:8000/
```

## 部署

推送到 `main` 後，由 GitHub Actions（`.github/workflows/pages.yml`）自動部署到 GitHub Pages。首次啟用需在 repository 的 Settings > Pages 將 Source 設為 GitHub Actions。

## 檔案

| 檔案 | 說明 |
| --- | --- |
| `index.html` | 頁面結構與 meta 資訊 |
| `styles.css` | 樣式與響應式版面 |
| `app.js` | 表單、預覽、複製、下載與 Three.js 視覺 |
| `og.png.b64` | 社群分享預覽圖 `og.png`（1200×630）的 base64；部署時由 workflow 解碼成 `og.png` |
| `.nojekyll` | 讓 GitHub Pages 直接提供靜態檔案 |

## 授權

[MIT](LICENSE)
