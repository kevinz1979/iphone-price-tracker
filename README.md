# Q小二 iPhone Pro Max 雲端價格追蹤

GitHub Actions 每三小時開啟商城 Apple 清單，向下捲動載入商品，記錄所有能辨識的 iPhone 數字世代 Pro Max 256G、512G，並產生手機可看的歷史最低觀察價折線圖。每台商品的成色、說明、門市與編號也列於表格。每個台北日期保留當日最後一次成功快照；圖表因此是每日最後一次觀察的最低價，而不是全天所有時刻最低價。起始前沒有歷史紀錄。

**限制**：網站清單沒有可驗證的總數或結束訊號。程式連續多次捲動沒新商品就停止，可能因延遲或頁面改版漏資料，不能保證完整，也不能證明沒列出的型號沒庫存。價格、成色和庫存隨時變動。此專案尚未在 GitHub 雲端實測；首次執行後一定要到商城手動比較兩種容量。若結果異常，暫時不要依賴報告。網站結構改變可能需要修改程式。

## 設定步驟

1. 註冊或登入 GitHub，在 https://github.com/new 建立一個 **Public** repository，例如 `iphone-price-tracker`。Public repository 與 GitHub Pages 網站上的檔案及價格紀錄都會公開；不要把密碼放入檔案。GitHub Pages 在免費帳戶上公開儲存庫可用，依帳戶方案而異。
2. 將本資料夾的內容（包含隱藏的 `.github` 資料夾）完整上傳到 repository 根目錄，確認 GitHub 上看得到 `.github/workflows/track.yml`。可用 GitHub Desktop 或命令列 Git；網頁上傳有時不易處理隱藏資料夾。
3. 在 repository 的 **Settings → Actions → General → Workflow permissions** 選 **Read and write permissions** 並儲存，讓工作流程能寫入價格歷史。若組織政策禁止，需管理員調整。
4. 在 **Settings → Pages → Build and deployment** 選 **Deploy from a branch**，branch 選 `main`、資料夾選 `/docs`，儲存。Pages 的公開網址通常是 `https://你的帳號.github.io/儲存庫名稱/`；實際網址以 Pages 設定頁為準。
5. 在手機安裝官方 [ntfy](https://ntfy.sh/) App，開啟通知權限。自行產生一個很長、難猜的 topic 名稱並在 App 訂閱。公開 ntfy.sh topic **知道名稱的人可以訂閱、讀取或發送訊息**；不要放個資，也不要分享 topic。若需要真正的存取控制，改用受保護的 ntfy 伺服器及驗證；本範例未提供該功能。
6. 在 GitHub repository 的 **Settings → Secrets and variables → Actions → New repository secret**，名稱輸入 `NTFY_TOPIC`，值填入手機訂閱的 topic 名稱（不是完整網址）。儲存後勿把它寫進公開檔案或聊天。
7. 到 **Actions → iPhone 價格追蹤 → Run workflow → Run workflow** 手動執行。等數分鐘，確認工作流程成功、手機收到通知，並開啟 Pages 檢查商品、容量與圖表。如果通知沒有收到，先檢查手機系統通知權限、topic 是否一致，以及 Actions 的「手機通知」步驟。
8. 成功後每三小時自動執行，台北時間約 02:17、05:17、08:17、11:17、14:17、17:17、20:17、23:17。GitHub 排程可能延遲或漏執行，並非即時監控；通知服務也可能延遲。工作流程執行失敗時會嘗試通知，但若 GitHub 未啟動或通知服務故障就無法通知。手動執行也會通知。

目前每次成功皆推送一則提醒；本範例未實作自動判斷「超低價」門檻。報告的商品連結通往商城清單，不是個別商品頁。

## 變更或停止

在 `.github/workflows/track.yml` 修改 `cron`（UTC），或到 Actions 停用 workflow。若不想繼續發布圖表，到 Settings → Pages 停用 Pages。舊的本機 Codex 排程是獨立的，雲端設定成功後可另外停用以免重複。

參考：[GitHub 排程說明](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)、[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)、[ntfy 手機訂閱](https://docs.ntfy.sh/subscribe/phone/)。
