# 學習進度簿

以學生為單位管理國語、數學、英文教材、課程、回家作業、學診與學習進度的繁體中文網站。

本包以目前已發布網站的原始碼為基礎，另加入可攜的測試入口、本機伺服器、GitHub Pages 工作流程與部署文件。**不需要 npm 安裝套件或編譯；網站檔案已在 `dist/`。**

## 先開始

1. 安裝 Node.js 24 或更新版本。
2. 在本專案資料夾開啟終端機，執行 `npm test`。
3. 執行 `npm start`，開啟終端機列出的本機網址。
4. 依 [DEPLOYMENT.md](DEPLOYMENT.md) 將專案上傳 GitHub 並啟用 Pages。

請以 HTTP 伺服器開啟，不要直接雙擊 `dist/index.html`。ES modules 與 Excel 範本的讀取需要正常的網站來源。

## 已包含的功能

- 學生名單、科目勾選、年級、各科階段、目前張號、固定上課／回家作業日及備註。
- 上課、回家作業、學診的建立、查看、編輯與日期／耗時安排。
- 每個 10 張單位分組、分次配置、重複練習次數、人工重新練習判斷。
- 逐張成績與訂正狀態：低於 80 分用 ↓，第一次訂正成功／未成功用相應符號。
- 週六日、國定假日設定、上課及作業月曆標示、請假後的帶回家／補課／順延處理。
- 教材紀錄篩選及排序、規則式表現分析、圖表與作業建議。
- 目標設定、上課／作業完整進度預排、跨階段安排、人工調整。
- 當月使用本數報表：排定即計入，重複練習另計，可勾選顯示未登記／未寫完本數，並匯出 Excel。
- 每生進度預測表：超越一／兩／三學年與目前進度選擇，學年分隔位於 7、8 月之間。
- 預測表 Excel：教材階段與 50／100／150／200 張格線、可編輯圖表、逐月數據、學年基準。
- 目前進度線只到目前日期，未來月份留空。國語 AI／AII、BI／BII、CI／CII 各自 200 張。

## 重要資料與功能範圍

目前資料以 `localStorage` 的 `classwork-desk-v1` 儲存在使用者瀏覽器，**沒有雲端資料庫、教師帳號系統、跨裝置／跨老師資料同步，也沒有接入 AI 模型**。畫面內的分析與建議由本地規則產生。

ZIP 只包含程式碼、內建範例資料與範本，不包含原網址瀏覽器內的實際學生紀錄。換網址後會是另一份瀏覽器儲存空間，請先看 [資料搬移說明](docs/DATA-MIGRATION.md)。

在 GitHub 等外部主機上，「分享網站」複製目前網址，並提示尚未串接登入／共用資料；原 ChatGPT 網站的存取權限不會跟著搬移。

Excel 檔案包含內嵌可編輯圖表。部分瀏覽器內建預覽未必完整呈現圖表，請下載後用 Excel 開啟。本包沒有驗證 iPad Safari、Numbers 或 Google 試算表的所有顯示差異。

## 檔案位置

| 路徑 | 用途 |
| --- | --- |
| `dist/index.html`、`dist/styles.css` | 網站入口及樣式 |
| `dist/app.js` | 介面、操作、表單與瀏覽器儲存 |
| `dist/model.js`、`dist/holidays.js` | 教材／學生資料規則及休假資料 |
| `dist/goal-planner.js`、`dist/performance.js`、`dist/record-order.js` | 目標預排、分析、排序 |
| `dist/monthly-report.js`、`dist/monthly-report-template.xlsx` | 月報表與完整 Excel 範本 |
| `dist/forecast.js`、`dist/forecast-export.js`、`dist/forecast-excel-grid.js`、`dist/forecast-template.xlsx` | 預測表、Excel 資料與原生圖表格線 |
| `tests/` | 原有五組測試及新增套件／子路徑檢查 |
| `scripts/` | 無外部依賴的啟動與測試工具 |
| `.github/workflows/pages.yml` | 測試後部署 `dist/` 至 GitHub Pages |
| `.openai/hosting.json` | 原 ChatGPT Site 的部署識別資料；GitHub Pages 不讀取它 |
| `SOURCE.json` | 原始碼版本、匯出調整、檔案雜湊及本次驗證範圍 |

## 維護

修改 `dist/` 中的程式碼，執行 `npm test` 後提交。Excel 範本是執行時需要的資產，必須一起保留，不要只上傳 HTML 或只上傳 ZIP。

本包未擅自指定開源授權。如要公開或授權他人使用，請由專案擁有者決定並加入適當的 LICENSE。

## 智慧學習助理（規則式）

學生 → 科目 → 表現分析 → AI Agent 智慧學習助理。提供規則式分析、建議依據、採用／修改／拒絕、預覽後教師確認排程及決策歷史。AI 模型尚未串接，資料仍儲存在目前瀏覽器。實作範圍與後續伺服器模型串接規劃見 [docs/LEARNING-ASSISTANT.md](docs/LEARNING-ASSISTANT.md)。

## 刪除學生

選擇學生 →「學生資料」→ 左下角「刪除學生」。輸入學生完整姓名、勾選確認後才會刪除該學生及本科／其他科目的全部紀錄、排程、分析、目標與歷月報表資料。其他學生不受影響。刪除無法直接復原；目前資料仍儲存在操作中的瀏覽器。若刪除最後一位學生，網站會提供新增第一位學生的入口。
