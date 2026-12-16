# 讀點 ReadSpot（MVP）

> 專為台北年輕閱讀族群設計的「閱讀空間即時空位 × YouBike 2.0 還車空柱 × 捷運步行距離」出發前決策地圖。

- **應徵職務**：前端工程師（Vue 3 + TypeScript）
- **線上部署（GitHub Pages）**：`https://york870198.github.io/ReadSpot/`
- **專案領域與架構文件**：
  - [領域詞彙表 GLOSSARY.md](./GLOSSARY.md)
  - [架構決策 ADR-0001（資料授權合規）](./docs/adr/0001-exclude-cafe-nomad-for-licensing-compliance.md)
  - [架構決策 ADR-0002（Cloudflare Worker CORS 與快取）](./docs/adr/0002-cloudflare-worker-proxy-for-cors-and-caching.md)
  - 產品提案（Q1–Q5）、AI 協作與資安紀錄、成果展示影片另隨面試回覆信件提交。

---

## 1. 核心功能與真實／模擬範圍標明

| 模組 | 狀態 | 資料來源與說明 |
| :--- | :---: | :--- |
| **北市圖 6 館即時座位**（總館、廣慈、西湖、稻香、士林、文山，共 29 區） | **真實串接** | 臺北市立圖書館公開座位 API（OGDL 開放授權），本機透過 Vite Proxy、線上透過 Cloudflare Worker 60 秒快取代理 |
| **YouBike 2.0 周邊站點與可還空柱** | **真實串接** | 臺北市資料大平臺 YouBike 2.0 即時 API（OGDL），逐站列出 5 分鐘步行內空柱數與站點更新時間 |
| **北市圖其他分館與台北捷運座標** | **靜態真實資料** | 內建於 `src/data/`，避免在前端暴露任何 TDX API 金鑰 |
| **社群咖啡廳點位（7 處）** | **模擬測試資料** | UI 與詳情頁明確標示「模擬使用者分享的資訊登錄測試資料、非真實結果」；因 Cafe Nomad 條款未明文授權商用，本 MVP 刻意排除並預留 Adapter 介面 |
| **現場回報（Crowd Report）** | **前端演示模擬** | 支援所有閱讀點提交擁擠度與備註（含表單驗證、XSS 純文字防護與 5 秒前端節流）；因無後端資料庫，介面明示僅於當前瀏覽器即時呈現，不持久化儲存 |
| **API 異常降級快照（Fallback）** | **真實快照降級** | 當即時 API 逾時、斷線或手動開啟「模擬 API 異常」時，平滑降級為內建真實公開資料快照並提供「重新連線」回復 |

---

## 2. 環境需求與本機啟動方式

- **Node.js**：`>= 20`（開發實測使用 Node `v24.22.1` / npm `11.19.1`）

```bash
# 1. 安裝相依套件
npm install

# 2. 啟動本機開發伺服器（內建 Vite Proxy 直連台北開放資料即時 API）
npm run dev
# 開啟 http://localhost:5173

# 3. 執行單元測試與資安防護測試（含 XSS payload 驗證）
npm test

# 4. 型別檢查與正式打包
npm run build
```

---

## 3. 線上部署（Cloudflare Worker + GitHub Pages）

因實測確認臺北市開放資料端點未回傳允許 GitHub Pages 跨網域讀取之 CORS 標頭（詳見 [ADR-0002](./docs/adr/0002-cloudflare-worker-proxy-for-cors-and-caching.md)），線上即時資料透過輕量 Cloudflare Worker 代理提供 60 秒 Edge Cache 與 CORS Origin 白名單保護：

```bash
# 1. 部署 Cloudflare Worker（免費額度）
cd worker
npm install
npx wrangler login
npx wrangler deploy
# 取得部署網址，例如 https://readspot-proxy.<your-subdomain>.workers.dev
```

```bash
# 2. 在 GitHub Repo Settings → Secrets and variables → Actions：
#    - Variables 分頁新增：VITE_API_PROXY_BASE = https://readspot-proxy.<your-subdomain>.workers.dev
#    - Secrets   分頁新增：VITE_CARTO_API_KEY  = <你的 CARTO Basemaps API Key>（選填；未填時自動使用免 Key 的 OpenStreetMap 圖磚）
#    ⚠️ 請務必於 CARTO Dashboard 設定 Allowed Referers 僅允許 york870198.github.io（及開發用 localhost），且勿將 Key 寫入程式碼
# 3. 推送至 main 分支，GitHub Actions (.github/workflows/deploy-pages.yml) 會自動執行測試並部署至 GitHub Pages
```

> 若尚未設定 `VITE_API_PROXY_BASE`，GitHub Pages 靜態版本仍可完整操作，系統會誠實提示並自動降級載入內建台北開放資料快照。

---

## 4. MVP 驗收步驟（正常與異常操作）

### A. 正常操作流程（核心流程端對端驗收）
1. **設定出發條件**：開啟網站，在「出發前條件設定」輸入關鍵字 `大安`、預計停留 `2` 小時、排序選擇 `YouBike 空柱優先`。
   - **預期結果**：列表與地圖即時篩選出大安區閱讀點（如「臺北市立圖書館 總館」），卡片顯示即時空位數、5 分鐘內可還空柱總數、最近捷運站與最後更新時間。
2. **檢視詳情與還車雷達**：點擊「臺北市立圖書館 總館」。
   - **預期結果**：手機版彈出底部詳情抽屜（桌機版於右側展開），列出各樓層自修區即時空位、步行 5 分鐘內各 YouBike 2.0 站點與**可還車空柱數**、最近捷運站步行時間。
3. **提交現場回報（功能演示）**：在詳情面板選擇擁擠程度「適中微忙」、輸入備註 `9F 插座區已滿，一般桌位充足`，點擊「送出回報（演示）」。
   - **預期結果**：顯示綠色成功訊息，回報立即出現在上方「最新現場回報」清單與地圖 Popup 中，且介面清楚標註為功能演示、無後端儲存。

### B. 異常操作與回復流程（至少展示三種）
1. **表單驗證錯誤與回復（Trip Filter）**：將「預計停留（小時）」改為 `12`（超出 0.5–8 合理區間）。
   - **預期結果**：欄位外框轉紅並出現錯誤提示「預計停留時間須介於 0.5 至 8 小時之間」；改回 `2` 或點擊「重設條件」即立即恢復正常。
2. **查無符合結果與回復**：搜尋關鍵字輸入 `不存在的圖書館xyz`。
   - **預期結果**：呈現空狀態卡片與引導說明，點擊「一鍵放寬並重設篩選條件」即回復完整清單。
3. **外部即時 API 故障降級與回復**：勾選頂部狀態列的「模擬 API 異常」。
   - **預期結果**：頂部立即轉為「Fallback 快照模式」並出現警示橫幅，頁面不白屏且仍可瀏覽內建真實快照資料；點擊橫幅中的「重新連線回復即時資料」按鈕後，系統清除快取並重新拉取即時資料回復連線。
4. **現場回報異常輸入與 XSS 防護驗證**：
   - 未選擁擠度直接送出 → 攔截並提示必填。
   - 連續 5 秒內重複送出 → 觸發前端節流提示（並於文件說明正式環境由後端控管 Rate Limit）。
   - 於備註輸入 `<img src=x onerror="alert(1)"><script>alert('xss')</script>` 送出 → 畫面與地圖 Popup 僅以純文字顯示，不觸發任何腳本執行。

---

## 5. 架構設計與關鍵工程取捨

1. **元件與領域分層**：將業務規則（`src/domain/`：閉館提示、距離計算、輸入驗證與安全 DOM Popup）、資料來源隔離（`src/adapters/`：官方 API / 靜態資料 / 模擬測試資料 / Fallback）、狀態管理（`src/stores/`）與 UI 元件（`src/components/`）分離，讓邏輯可獨立進行 Vitest 單元與資安測試。
2. **效能與可維護性取捨（Worker 欄位瘦身 + 60 秒雙層快取）**：原始 YouBike 2.0 JSON 超過 850KB 且含大量多語系冗餘欄位；在 Cloudflare Worker 端先過濾停用站並裁減欄位（縮減約 75% 傳輸量）搭配 60 秒 Edge Cache + 前端記憶體快取，大幅改善行動網路載入速度，同時以明確顯示「最後更新時間」取代過度複雜的 WebSocket 推播。
