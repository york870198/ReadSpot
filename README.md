# 讀點 ReadSpot

> 台北閱讀族群的出發前決策地圖——整合閱讀點即時空位、周邊 YouBike 2.0 可還空柱與最近捷運站步行時間，出發前一次掌握去處與還車狀況。

- **線上體驗**：https://york870198.github.io/ReadSpot/
- **技術棧**：Vue 3、TypeScript、Pinia、Tailwind CSS、Leaflet、Cloudflare Workers

---

## 核心功能

- **出發條件篩選（Trip Filter）**：依關鍵字、行政區、預計停留時數（0.5–8 小時）、交通偏好與來源類型篩選並排序 **閱讀點（Reading Spot）**，支援地圖與清單聯動檢視。
- **即時空位與閉館提醒（Seat Availability & Closing Warning）**：串接北市圖即時座位資料並展示各樓層區域明細；依今日營業時間與國定／清潔休館日計算停留時段是否受閉館影響，僅顯示提醒而不隱藏結果。
- **周邊還車與捷運雷達（Nearby Bike Station & Nearest MRT Station）**：逐站列出步行 5 分鐘內的 YouBike 2.0 站點與 **可還空柱（Return Dock）**，並標示最近捷運站與預估步行時間。
- **資料更新時間與容錯降級（Data Freshness & Fallback）**：明確標示各資料來源的最後更新時間；外部 API 逾時或異常時可局部或完整平滑降級至內建公開資料快照，並支援手動重連。
- **現場回報（Crowd Report）**：針對任意閱讀點回報擁擠度與短備註，補充無官方座位 API 的場館狀態（純前端演示，重新整理後不保留）。

---

## 資料來源與涵蓋範圍

| 模組 | 資料型態 | 說明 |
| :--- | :---: | :--- |
| **北市圖即時座位（6 館）** | 真實串接 | 總館、廣慈、西湖、稻香、士林、文山分館之臺北市立圖書館公開座位 API（OGDL 授權）；總空位以自修座位區計算 |
| **YouBike 2.0 站點與可還空柱** | 真實串接 | 臺北市資料大平臺 YouBike 2.0 即時 API（OGDL 授權），列出步行 5 分鐘內（無站時延伸至 700 公尺內最近 2 站）空柱數 |
| **北市圖其他分館（4 館）、休館日與捷運座標** | 靜態真實資料 | 內建於 `src/data/`（道藩、中崙、大安、民生分館、官方休館日與台北捷運站點） |
| **社群咖啡廳閱讀點（7 處）** | 模擬測試資料 | 介面明確標示為測試資料；排除授權條款未明文允許商用之來源，並保留 Adapter 介面供日後替換（見 [ADR-0001](./docs/adr/0001-exclude-cafe-nomad-for-licensing-compliance.md)） |
| **現場回報（Crowd Report）** | 前端演示 | 僅存於當前瀏覽器狀態，含表單驗證、純文字防 XSS 處理與 5 秒前端節流 |
| **離線快照（Fallback）** | 真實快照降級 | 當即時 API 無法連線或靜態環境未設定代理時自動載入內建公開資料快照 |

---

## 專案架構

```text
src/
├── domain/       # 領域型別與純函式規則（閉館提醒、步行距離與站點匹配、表單驗證）
├── adapters/     # 資料來源整合、即時 API 抓取、記憶體快取與降級快照組裝
├── stores/       # Pinia 狀態管理（篩選條件、排序、現場回報）
├── components/   # 地圖、篩選列、閱讀點清單、詳情抽屜與狀態橫幅
├── data/         # 靜態分館、休館日、捷運站、模擬社群點與降級快照
└── tests/        # Vitest 單元、整合與輸入防護測試
worker/           # Cloudflare Worker 代理（CORS 白名單、欄位裁減、60 秒 Edge Cache）
```

- **資料代理與快取**：本機開發透過 Vite Proxy 直連臺北開放資料；線上版本透過 `worker/` 的 Cloudflare Worker 處理跨網域 CORS、過濾停用站與裁減 YouBike 冗餘欄位，並搭配 60 秒 Edge Cache 與前端記憶體快取。
- **相關文件**：
  - [領域詞彙表（GLOSSARY.md）](./GLOSSARY.md)
  - [ADR-0001：排除 Cafe Nomad API 以確保資料授權合規](./docs/adr/0001-exclude-cafe-nomad-for-licensing-compliance.md)
  - [ADR-0002：採用 Cloudflare Worker 代理處理 CORS 與 60 秒快取](./docs/adr/0002-cloudflare-worker-proxy-for-cors-and-caching.md)

---

## 本機開發

環境需求：Node.js `>= 20`

```bash
# 安裝相依套件
npm install

# 啟動本機開發伺服器（http://localhost:5173，內建 Vite Proxy 串接即時公開資料）
npm run dev

# 執行測試
npm test

# 型別檢查與正式打包
npm run build
```

選用環境變數可參考 [.env.example](./.env.example)（建立 `.env.local` 即可覆寫）：
- `VITE_API_PROXY_BASE`：自架 Cloudflare Worker 網址；留空時本機預設使用 Vite Proxy。
- `VITE_CARTO_API_KEY`：CARTO Basemaps API Key；未設定時自動改用免 Key 的 OpenStreetMap 圖磚。

---

## 部署（Cloudflare Worker + GitHub Pages）

1. **部署即時資料代理 Worker**
   ```bash
   cd worker
   npm install
   npx wrangler login
   npx wrangler deploy
   ```
2. **設定 GitHub Actions 環境變數**（Repo Settings → Secrets and variables → Actions）：
   - **Variables**：新增 `VITE_API_PROXY_BASE`，填入步驟 1 的 Worker 網址。
   - **Secrets**（選填）：新增 `VITE_CARTO_API_KEY`（建議於 CARTO 後台限制 Allowed Referers）。
3. 推送至 `main` 分支後，`.github/workflows/deploy-pages.yml` 會自動執行測試並部署至 GitHub Pages。若未設定 `VITE_API_PROXY_BASE`，靜態版本仍可完整運作並自動降級為內建公開資料快照。
