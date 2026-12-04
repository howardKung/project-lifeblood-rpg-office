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

| 台灣時間 | 星期 | 目標倉庫 / Workflow | 傳入參數 | 說明 |
| :--- | :--- | :--- | :--- | :--- |
| **08:15** | 週一～週五 | `alpha-stock-warroom` / `daily_nav_settlement.yml` | `mode=pre_tw`, `trigger_source=external_cron` | 台股盤前獨立早報 |
| **08:20** | 週一～週五 | `project-lifeblood-rpg-office` / `daily_office_sync.yml` | `slot=am`, `trigger_source=external_cron` | RPG 辦公室早報打卡同步 |
| **09:00～13:20（每 20m）** | 週一～週五 | `alpha-stock-warroom` / `intraday_sniper_radar.yml` | `trigger_source=auto_20m` | 台股盤中 20m 撮合與雷達 |
| **13:50** | 週一～週五 | `alpha-stock-warroom` / `daily_nav_settlement.yml` | `mode=post_tw`, `trigger_source=external_cron` | 台股盤後獨立結算專報 |
| **13:55** | 週一～週五 | `project-lifeblood-rpg-office` / `daily_office_sync.yml` | `slot=tw`, `trigger_source=external_cron` | RPG 辦公室台股盤後同步 |
| **21:00** | 週一～週五 | `alpha-stock-warroom` / `daily_nav_settlement.yml` | `mode=pre_us`, `trigger_source=external_cron` | 美股盤前獨立戰略專報 |
| **22:40～05:00（每 20m）** | 週一晚～週六晨 | `alpha-stock-warroom` / `intraday_sniper_radar.yml` | `trigger_source=auto_20m` | 美股冬令盤中 20m 盯盤 |
| **05:30** | 週二～週六 | `alpha-stock-warroom` / `daily_nav_settlement.yml` | `mode=post_us`, `trigger_source=external_cron` | 美股盤後暨全日總結算 |
| **05:35** | 週二～週六 | `project-lifeblood-rpg-office` / `daily_office_sync.yml` | `slot=us`, `trigger_source=external_cron` | RPG 辦公室美股盤後同步 |
| **20:00** | **週三 ＆ 週日** | `alpha-stock-warroom` / `boss_semiweekly_reaudit.yml` | `trigger_source=external_cron` | 二部台美股 25 檔均線重算與深度體檢 |
| **每 20 分鐘 (:00/:20/:40)** | **每日 24/7** | `crypto-alpha-warroom` / `crypto_auto_settle.yml` | — | 三部百萬加密模擬倉撮合、停損與淨值結算 |

---

## 3. 常用維運指令（忘記時直接複製貼上）

```bash
# 查看最近 30 筆準點派發紀錄
tail -n 30 ~/alpha-cron/cron.log

# 測試 GitHub PAT 權限與 API 連線（不會洗版 Telegram）
~/alpha-cron/alpha_cron.sh check

# 檢視 crontab 是否仍在運行
crontab -l | grep alpha_cron

# 從 GitHub 拉取最新版腳本（例如夏令時間調整時）
curl -fsSL https://raw.githubusercontent.com/howardKung/alpha-stock-warroom/main/external-cron/vps-cron/alpha_cron.sh -o ~/alpha-cron/alpha_cron.sh && chmod +x ~/alpha-cron/alpha_cron.sh

# 若 Fine-Grained PAT 到期需更換
printf 'GH_PAT=%s\n' 'NEW_GITHUB_PAT' > ~/.alpha_cron.env && chmod 600 ~/.alpha_cron.env && ~/alpha-cron/alpha_cron.sh check
```
