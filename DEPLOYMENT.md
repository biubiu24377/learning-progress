# 上傳 GitHub 與取得網站網址

## 1. 解壓縮及建立儲存庫

解壓縮 ZIP，開啟 `learning-progress` 資料夾。請把**這個資料夾內的內容**放在儲存庫根目錄，使 GitHub 上直接看到 `README.md`、`package.json`、`dist/`、`tests/`、`.github/`。

GitHub 網頁的「Add file → Upload files」可上傳解壓縮的內容。請特別確認隱藏資料夾 `.github/workflows/pages.yml` 有一起上傳；若檔案選擇器隱藏它，可在 GitHub 用「Add file → Create new file」建立同一路徑並貼入包內 YAML 的內容。

免費方案的 GitHub Pages 支援公開儲存庫。若要保留私有程式碼，請先確認帳號方案支援私有儲存庫的 Pages，或改用其他靜態託管平台。不要為了部署把實際學生資料備份上傳到公開儲存庫。

若使用 Git，先在空白新儲存庫建立後，於解壓縮資料夾執行，替換最後的帳號與儲存庫名稱：

```sh
git init
git add .
git commit -m "Import learning progress website"
git branch -M main
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPOSITORY.git
git push -u origin main
```

GitHub 登入與推送授權請使用 GitHub 的正常流程，本包不含任何密碼或 Token。

## 2. 啟用 GitHub Pages

1. 進入儲存庫的 **Settings → Pages**。
2. 在 **Build and deployment → Source** 選擇 **GitHub Actions**。
3. 進入 **Actions → Test and deploy learning progress → Run workflow**，選 `main` 手動執行一次。往後每次推送至 `main` 都會自動觸發。
4. `test` 必須成功後，`deploy` 才會執行。Pull Request 只做測試，不發布網站。
5. 工作流程完成後，從部署工作、儲存庫的 Deployments 或 Settings → Pages 取得**實際產生的網址**。

網址通常類似 `https://YOUR-ACCOUNT.github.io/YOUR-REPOSITORY/`。這只是格式示例，本包尚未連接你的 GitHub 帳號，也尚未替你建立新的線上部署。

工作流程使用 Node.js 24 跑測試，透過官方 Pages actions 上傳 `dist/`。不需要 `npm install`、Secrets、額外 Build command 或手動搬動 Excel 檔。

## 3. 發布後檢查

- 能看到學生名單，切換科目及開啟學生資料。
- 月報表的括號本數可勾選顯示，兩種 Excel 均可下載。
- 預測表的目前進度線在當月截止，未來月份留空。
- 分享對話框顯示的是自己的新網址。
- 更換網址／裝置後不會沿用另一個來源的瀏覽器資料，這是目前本地儲存架構的預期結果。

若只看見範例學生，請先確認是否已完成資料搬移，不要刪除原網址的資料。

## 4. 之後更新與還原

1. 修改程式碼並執行 `npm test`。
2. 將修改提交／合併至 `main`。
3. 在 Actions 確認測試與部署成功，再重新整理網站。
4. 若要還原，用 Git revert 還原特定程式提交並推送，再讓相同流程發布。

程式碼還原不會還原 localStorage；學生資料要另外備份。

## 其他靜態主機

本專案是純靜態網站。將 `dist/` 設為發布目錄即可，無須伺服器 API 或編譯步驟。主機需正確提供 JavaScript 與 `.xlsx` MIME 類型；所有前端資產使用相對路徑，根網址與 `/儲存庫名稱/` 子路徑均有本地測試。

## 官方參考資料（本包編寫時查核）

- https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- https://github.com/actions/checkout
- https://github.com/actions/setup-node

本地測試通過不代表 GitHub 帳號權限、Pages 方案與環境保護規則已設定完成。請依 Actions 實際結果處理。
