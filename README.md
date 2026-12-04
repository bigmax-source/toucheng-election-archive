# 頭城24里互動式選舉地圖 V10.3

適用於 [bigmax-source/toucheng-election-archive](https://github.com/bigmax-source/toucheng-election-archive) 的 GitHub Pages 專案路徑。資料核對日期為 2026-12-04，選舉投票日為 2026-11-28。

## 替換網站

1. 解壓縮 ZIP。解壓後第一層會看到 `index.html`、`styles.css`、`atlas.js`、`elections.js`、`party-colors.js`、JSON／GeoJSON、`vendor/`、`history/`、`.nojekyll` 與本說明。
2. 在 GitHub repository 的 **Settings → Pages → Build and deployment** 查看發布來源，沿用現有設定。現有 `main` 分支根目錄的 `index.html` 與當前線上首頁內容一致。若 Pages 顯示 `main / (root)`，上傳至 `main` 根目錄。若設為 `/docs`，則放在該分支的 `docs/`。若由 GitHub Actions 部署，把檔案放入該工作流程原本發布的網站目錄。
3. 上傳**解壓後的檔案和資料夾**，維持資料夾結構，讓新版 `index.html` 覆蓋發布目錄中的舊首頁。可以在目標目錄選 **Add file → Upload files**，或使用 GitHub Desktop 複製檔案後提交。已有的 `.gitattributes` 及其他設定可保留。
4. GitHub Pages 完成部署後，開啟 [原網站首頁](https://bigmax-source.github.io/toucheng-election-archive/)。首頁導覽的「歷屆比較」會開啟 `history/index.html`，這是既有 2018–2026 歷史頁的完整快照（原始提交 `4ae0e07`）。

[GitHub Pages 發布來源官方說明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 本機試用

把解壓後的網站檔放入名為 `toucheng-election-archive` 的資料夾，在上一層執行 `python -m http.server 8000`，瀏覽 [http://localhost:8000/toucheng-election-archive/](http://localhost:8000/toucheng-election-archive/)。網站為靜態網頁，資料檔由 HTTP 載入。

## 地圖配色

- 國民黨用藍色、民進黨用綠色、無黨籍用紫色，親民黨用橘色，其他政黨用藍綠色。票數圖層使用相同票數分級，票越多顏色越深。得票率圖層另依百分比標示。灰色表示缺資料或無相應候選人，依圖例判讀。
- 「各里最高票類別」依該里政黨或無黨籍合計票數選擇色系，票數相同時標示並列。「指定類別得票數」切換要查看的政黨或無黨籍。無黨籍合併只用於票數統計。原住民選區維持官方鎮級及選區合計。

## 資料與校對

- **人口、里界**：沿用 V10.0 核對後的資料。人口為頭城鎮戶政事務所《各村里現住人口數按性別及年齡分》（民國 115 年 10 月底，表號 1222-01-02-3），全鎮 27,897 人。年齡結構分為 0–19 歲、20–39 歲、40–64 歲、65 歲以上，並列 20 歲以上戶籍人口及占比。實際選舉人數見各項開票明細。里界為國土測繪中心 115 年 12 月版。來源：[頭城鎮戶政事務所](https://tchhr.e-land.gov.tw/News_Content.aspx?n=4183&s=411839&sms=14338)、[國土測繪中心](https://maps.nlsc.gov.tw/pro/download.jsp)。
- **鎮長**：保留全鎮 32 所加總的 24 里票數、票差、得票率、投票率及蔡文益前十大票倉。來源：[中選會鎮長計票](https://vote.cec.gov.tw/2026-local/zh-TW/TD/10002000400000000.html)、[逐所選舉概況](https://vote.cec.gov.tw/2026-local/zh-TW/SD/10002000400000000.html)。
- **縣議員第 2 區、鎮民代表 4 區**：逐所候選人票數加總至名冊所屬里，逐一核對候選人全區總票、有效票、無效票、選舉人數與投票數。代表選區另按宜蘭縣選委會公告核對。來源：[縣議員第 2 區](https://vote.cec.gov.tw/2026-local/zh-TW/T1/10002020000000000.html)、[代表選區公告](https://web.cec.gov.tw/ilec/article/63594)、[投開票所名冊](https://web.cec.gov.tw/ilec/article/64288)。頁內提供各區開票連結。
- **縣議員第 11、12 區**：分別顯示中選會公布的全選區及頭城鎮合計。部分投開票所包含跨里選舉人，逐里票數、得票圖層與票倉待有可區分的來源。來源：[平地原住民第 11 區](https://vote.cec.gov.tw/2026-local/zh-TW/T2/10002110000000000.html)、[山地原住民第 12 區](https://vote.cec.gov.tw/2026-local/zh-TW/T3/10002120000000000.html)。
- **里長**：24 里各自是獨立選舉。候選人有效票核對各里選舉概況。地圖可看每里的當選人得票、得票率與投票率。來源：[中選會各類選舉計票查詢](https://vote.cec.gov.tw/2026-local/zh-TW/indexP.html?cr=0)。點里可開啟該里的官方結果。
- 官方開票的「◎ 當選」「● 婦女應當選」「－ 排擠」分別呈現。候選人票數嚴格分開記錄零票、未在該區參選、無此選區與缺資料。得票率分母是該項選舉有效票，投票率分母是選舉人數。票倉以候選人在所屬選區各里的得票數排序，同票依里代碼。縣長與歷屆比較可由「歷屆比較」閱讀原版，互動圖層使用本次校對的 2026 年資料。
