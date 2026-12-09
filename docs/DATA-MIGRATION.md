# 學生資料搬移與同步

## 程式碼與學生紀錄分開

ZIP 有完整應用程式、內建範例、測試及 Excel 範本。實際使用時新增的學生、成績、排程與備註在原網址與原瀏覽器的 localStorage，不在 Git 原始碼中。

搬到 GitHub Pages 不會自動搬移這些資料，也不會取得原 ChatGPT Site 的登入保護。不同老師、瀏覽器或裝置目前各自使用獨立資料。分享網址只分享程式的存取位置。

## 搬移前

保留原網址與原裝置，不清除瀏覽器資料。Excel 月報表／預測表是檢視匯出，不能作為完整資料庫的還原檔。

目前應用程式尚未提供完整 JSON 備份／匯入按鈕。若使用 iPad 而無法開啟開發者工具，請先在同一台 iPad 加入備份功能，再搬移資料，不要用另一台電腦的空白資料取代它。

## 開發者可用的手動備份

在**原網站、確實存有學生資料的瀏覽器**開啟開發者工具 Console，執行：

```js
const raw = localStorage.getItem('classwork-desk-v1');
if (!raw) throw new Error('這個瀏覽器沒有原始資料，請確認網址與裝置。');
const data = JSON.parse(raw);
if (!Array.isArray(data.students)) throw new Error('資料格式不符，停止備份。');
const link = document.createElement('a');
const objectUrl = URL.createObjectURL(new Blob([raw], {type:'application/json'}));
link.href = objectUrl;
link.download = 'learning-progress-backup.json';
link.click();
setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
```

備份檔含學生資料，請自行妥善保存，不要提交 GitHub。

## 還原前的必要工作

先備份新網址已有的資料，再由開發者提供「選擇 JSON → 驗證 students 與 courses 結構 → 預覽人數與日期 → 人工確認覆蓋／合併 → 儲存」的匯入流程。應用程式沒有內建合併衝突解決，不要直接覆蓋已有紀錄而未備份。

完整同步的後續工作是資料庫、登入、教室成員權限、資料讀寫授權與衝突處理；部署到 GitHub Pages 本身不會提供這些能力。
