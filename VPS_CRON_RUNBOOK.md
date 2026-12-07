# 🖥️ Contabo VPS 外部準點排程維運手冊（集團基礎設施永久備忘）

> **啟用日期**：2026-12-01（台灣時間）  
> **成本**：\$0（掛載於大 Boss 現有 Contabo VPS，免第三方付費）  
> **用途**：根治 GitHub Actions 免費版 `on: schedule` 延遲 2.5～6 小時與盤中 20 分鐘丟包問題，改由 Contabo VPS 每 5 分鐘以台灣時間精準呼叫 GitHub `workflow_dispatch` API。

---

## 1. VPS 檔案位置與 Crontab 設定

| 項目 | Contabo VPS 路徑 / 設定 |
| :--- | :--- |
| **派發腳本** | `~/alpha-cron/alpha_cron.sh`（來源：`howardKung/alpha-stock-warroom/external-cron/vps-cron/alpha_cron.sh`） |
| **GitHub PAT 金鑰** | `~/.alpha_cron.env`（權限 `600`，內容 `GH_PAT=github_pat_...`，僅開 `Actions: Read and write` 於 `alpha-stock-warroom` 與 `project-lifeblood-rpg-office`） |
| **執行日誌** | `~/alpha-cron/cron.log` |
| **Crontab 排程** | `*/5 * * * * $HOME/alpha-cron/alpha_cron.sh tick >> $HOME/alpha-cron/cron.log 2>&1` |
| **時區保護** | 腳本內建強制 `TZ='Asia/Taipei'`，不受 Contabo VPS 系統時區（UTC / CET）影響 |

---

## 2. 完整準點觸發時刻表（台灣時間 UTC+8）

| **台灣時間** | **美東基準 (自動夏冬令)** | 星期 | 目標倉庫 / Workflow | 傳入參數 | 說明 |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **07:30** *(夏 06:30)* | `18:30 ET` | 週二～六 | `alpha-stock-warroom` / `intraday_sniper_radar.yml` | `mode=us_post_watch` | 🆕 美股盤後財報／公告異動靜音哨（僅異動觸發） |
| **08:05** | 固定台灣時 | 週一～六 | `crypto-alpha-warroom` / `crypto_calibration.yml` | `mode=daily`, `force_notify=false` | 🧭 三部加密每日復盤校準（0 額度；異常或提案才推 Discord） |
| **08:15** | 固定台灣時 | 週一～週五 | `alpha-stock-warroom` / `daily_nav_settlement.yml` | `mode=pre_tw`, `trigger_source=external_cron` | 台股盤前獨立早報 |
| **08:20** | 固定台灣時 | 週一～週五 | `project-lifeblood-rpg-office` / `daily_office_sync.yml` | `slot=am`, `trigger_source=external_cron` | RPG 辦公室早報打卡同步 |
| **08:25** | 固定台灣時 | 週二～六 | `alpha-stock-warroom` / `daily_calibration.yml` | `mode=daily`, `force_notify=false` | 🧭 二部台美股每日復盤校準（0 額度；異常或提案才推 Discord） |
| **09:00 / 09:05** | 固定台灣時 | **週日** | `alpha-stock-warroom` / `crypto-alpha-warroom` | `mode=weekly`, `force_notify=true` | 🧭 二／三部週復盤成績單（7 日彙整＋待審規則提案） |
| **09:00～13:20（每 20m）** | 固定台灣時 | 週一～週五 | `alpha-stock-warroom` / `intraday_sniper_radar.yml` | `mode=normal`, `trigger_source=auto_20m` | 台股盤中 20m 撮合與雷達（`11:20`/`13:20` 附美股夜盤風向） |
| **13:50** | 固定台灣時 | 週一～週五 | `alpha-stock-warroom` / `daily_nav_settlement.yml` | `mode=post_tw` (`--market tw`) | 台股盤後獨立結算專報（盤前不跑結算） |
| **13:55** | 固定台灣時 | 週一～週五 | `project-lifeblood-rpg-office` / `daily_office_sync.yml` | `slot=tw`, `trigger_source=external_cron` | RPG 辦公室台股盤後同步 |
| **17:15** *(夏 16:15)* | `04:15 ET` | 週一～五 | `alpha-stock-warroom` / `intraday_sniper_radar.yml` | `mode=us_pre_yuanta` | 🆕 元大美股盤前開跑速覽（僅大幅跳空／破線觸發） |
| **19:45** | 固定台灣時 | **週三 ＆ 週日** | `alpha-stock-warroom` / `boss_semiweekly_reaudit.yml` | `trigger_source=external_cron` | 二部台美 25 檔＋量子／機器人主題均線重算（避開 20:05 衝突） |
| **21:00** *(夏 20:00)* | `08:00 ET` | 週一～週五 | `alpha-stock-warroom` / `daily_nav_settlement.yml` | `mode=pre_us`, `trigger_source=external_cron` | 美股盤前獨立戰略專報（含雙軌盤前報價＋元大提醒） |
| **22:40～05:00（每 20m）** | `09:40~16:00 ET` | 美東週一～五 | `alpha-stock-warroom` / `intraday_sniper_radar.yml` | `mode=normal`, `trigger_source=auto_20m` | 美股正規盤 20m 盯盤（模擬倉嚴格僅限正規盤撮合） |
| **05:30** *(夏 04:30)* | `16:30 ET` | 週二～六 | `alpha-stock-warroom` / `daily_nav_settlement.yml` | `mode=post_us` (`--market us`) | 美股盤後暨全日總結算（美東交易日對齊＋不回滾台股） |
| **05:35** *(夏 04:35)* | `16:35 ET` | 週二～六 | `project-lifeblood-rpg-office` / `daily_office_sync.yml` | `slot=us`, `trigger_source=external_cron` | RPG 辦公室美股盤後同步 |
| **每 20 分鐘 (:00/:20/:40)** | 24/7 | **每日 24/7** | `crypto-alpha-warroom` / `crypto_auto_settle.yml` | — | 三部百萬加密模擬倉撮合、停損與淨值結算 |

---

## 3. 常用維運指令（忘記時直接複製貼上）

```bash
# 查看最近 30 筆準點派發紀錄
tail -n 30 ~/alpha-cron/cron.log

# 測試 GitHub PAT 權限與 API 連線（不會洗版 Telegram）
~/alpha-cron/alpha_cron.sh check

# 檢視 crontab 是否仍在運行
crontab -l | grep alpha_cron

# 從 GitHub 拉取最新版腳本（支援自動美東夏冬令、19:45 錯開、策略復盤校準與 23/5 延長盤監控）
curl -fsSL https://raw.githubusercontent.com/howardKung/alpha-stock-warroom/main/external-cron/vps-cron/alpha_cron.sh -o ~/alpha-cron/alpha_cron.sh && curl -fsSL https://raw.githubusercontent.com/howardKung/alpha-stock-warroom/main/external-cron/vps-cron/vps_agy_reaudit.sh -o ~/alpha-cron/vps_agy_reaudit.sh && curl -fsSL https://raw.githubusercontent.com/howardKung/alpha-stock-warroom/main/external-cron/vps-cron/vps_crypto_reaudit.sh -o ~/alpha-cron/vps_crypto_reaudit.sh && chmod +x ~/alpha-cron/alpha_cron.sh ~/alpha-cron/vps_agy_reaudit.sh ~/alpha-cron/vps_crypto_reaudit.sh

# 在 ~/.alpha_cron.env 掛載策略復盤校準官 Discord Webhook（讓週三/日 agy 深度反思也能推至復盤頻道）
# echo 'DISCORD_WEBHOOK_CALIBRATOR="<你的 Webhook URL>"' >> ~/.alpha_cron.env

# 若 Fine-Grained PAT 到期需更換
printf 'GH_PAT=%s\n' 'NEW_GITHUB_PAT' > ~/.alpha_cron.env && chmod 600 ~/.alpha_cron.env && ~/alpha-cron/alpha_cron.sh check

# 手動 0 額度測試 8 大類風暴／突破偵測器
~/alpha-cron/vps_agy_reaudit.sh test-storm
```

---

## 4. 事件型風暴觸發器 ＆ 美股 23/5 雙軌防線規格（2026-12-07 強化版）

- **美股 23/5 雙軌隔離與市場分帳鐵律**：
  - [`us_market_clock.py`](https://github.com/howardKung/alpha-stock-warroom/blob/main/scripts/us_market_clock.py) 自動依 `America/New_York` 切換夏冬令，模擬倉停損／條件單／NAV 永遠鎖定正規盤。
  - [`daily_settle.py`](https://github.com/howardKung/alpha-stock-warroom/blob/main/scripts/daily_settle.py) 嚴格只在 `post_tw` (`--market tw`) 與 `post_us` (`--market us`) 執行、`regularMarketPrice` 優先防快取回滾、且條件單同步套用大盤／VIX／FX 與 `20MA 正乖離 <= 15%` CRO 濾網。
- **8 大類 0-額度自動偵測**（[`check_storm_trigger.py`](https://github.com/howardKung/alpha-stock-warroom/blob/main/scripts/check_storm_trigger.py)，盤中 `:15`、延長盤 `04:20`/`18:35 ET` 與週末 `10:15`/`20:15` 巡檢；**24h 全域冷卻 ＋ 72h 同類防重複**；**週末僅看 `BTC` ＋黑天鵝新聞、且週三／日例行重審前 12h 自動靜音非災難觸發**）：
  1. **總經衝擊**：`^TNX >= 5.00%`（且日漲 `>= +0.8%`）或 `>= 5.15%`；`^VIX >= 25` 或 `+15%`；`S&P <= -2.2%` / `費半 <= -4.0%` / `台股 <= -2.5%`
  2. **核心權值急殺**：當盤 `NVDA` / `2449.TW` / `8112.TW` 單日 `<= -6.0%`
  3. **匯率＆戰事原物料**：`USD/TWD >= 33.20`（`+0.35%`）或 `+0.8%/日`；原油 `CL=F >= +5%`；黃金 `GC=F >= +2.5%`
  4. **持股群體破防**：當盤持股 `>= 3` 檔破防守死線，或模擬倉單日 `<= -2.5%`
  5. **黑天鵝新聞共振**：`news_feed.json` 出現 `>= 2` 則戰爭／封鎖／熔斷／晶片禁令新聞
  6. **週末流動性金絲雀**：`BTC-USD <= -7.0%`
  7. **正向鎖利／主題突破**：`>= 3` 檔達反彈減碼區；或 **量子／機器人**（`QTUM` / `2049` / `2395` / `ISRG` / `SYM`）帶量突破且 20MA 乖離 `<= 12%`
  8. **🆕 美股延長／夜盤高門檻預警**：`NVDA` 盤前／盤後／夜盤 `<= -6.0%`（或具黑天鵝／正盤急殺前提下 `<= -3.5%`），或 `QQQ <= -2.5%`。
- **Discord 7 頻道分流與專屬角色頭像**（[`notify_discord.py`](https://github.com/howardKung/alpha-stock-warroom/blob/main/scripts/notify_discord.py)）：
  - `div1`（`💰 金流一部・收銀台雷達`）、`div2`（`🚨 毒舌風控官 CRO`）、`div2_tw` / `div2_us`（`📰 新聞輿情特派員`、`⚡ 盤中 20m 狙擊雷達`、`📈 百萬模擬操盤手`）、`div3`（三部加密）、`intel`（`🌍 全球情報總監`，嚴格過濾只發台灣時事／國際戰爭／AI 工具／加密與重大總經，不含個股）、`calibrator`（`🧭 策略復盤校準官`，跨二、三部每日 0-額度對答案、異常警報與週日週復盤成績單）。
- **主線＋主題追蹤**：台股 10 檔（`?tab=boss`）、美股 15 檔（`?tab=boss-us`）、量子電腦（`QTUM`/`IONQ`/`QBTS`/`RGTI`）＆ 物理機器人零件（`TSLA`/`2395`/`2049`/`2308`/`ISRG`/`SYM` 等）。

