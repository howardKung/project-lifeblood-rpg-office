#!/usr/bin/env python3
"""
Automated Paper-Fund Settlement + News/Social Radar -> 3D Richman 4 RPG Office Check-In Sync (`auto_checkin_settlement.py`).
Runs automatically via GitHub Actions in `howardKung/project-lifeblood-rpg-office`
at Taiwan Time 08:22 (morning news brief), 14:38 (TWSE close), and 05:38 (US market close):
- Fetches latest `portfolio.json` from `howardKung/alpha-stock-warroom` ($0 cost, 0 AI quota).
- Fetches latest `news_feed.json` from `howardKung/alpha-stock-warroom` (gracefully skipped if missing).
- Updates `paper_fund_manager` (`百萬模擬操盤手`) and `news_social_radar` (`新聞輿情特派員`) in `state.json`.
- Inserts or updates today's automated check-in cards (`cost: 0`) at the top of `state.json["reports"]`.
"""

import json
import os
import urllib.request
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional

ROOT = Path(__file__).resolve().parent.parent
STATE_PATH = ROOT / "state.json"
TZ_TW = timezone(timedelta(hours=8))

PORTFOLIO_API_URL = "https://api.github.com/repos/howardKung/alpha-stock-warroom/contents/portfolio.json?ref=main"
PORTFOLIO_RAW_URL = "https://raw.githubusercontent.com/howardKung/alpha-stock-warroom/main/portfolio.json"
NEWS_RAW_URL = "https://raw.githubusercontent.com/howardKung/alpha-stock-warroom/main/news_feed.json"
NEWS_API_URL = "https://api.github.com/repos/howardKung/alpha-stock-warroom/contents/news_feed.json?ref=main"
CRYPTO_RAW_URL = "https://raw.githubusercontent.com/howardKung/crypto-alpha-warroom/main/crypto_portfolio.json"
CRYPTO_API_URL = "https://api.github.com/repos/howardKung/crypto-alpha-warroom/contents/crypto_portfolio.json?ref=main"


def fetch_json_urls(candidates: list[tuple[str, str]]) -> Optional[dict]:
    for url, accept in candidates:
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "ProjectLifeblood-OfficeSync/1.0", "Accept": accept},
            )
            with urllib.request.urlopen(req, timeout=15) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception:
            continue
    return None


def fetch_portfolio() -> dict:
    data = fetch_json_urls([
        (PORTFOLIO_API_URL, "application/vnd.github.raw+json"),
        (PORTFOLIO_RAW_URL, "application/json"),
    ])
    if data is None:
        raise RuntimeError("Unable to fetch portfolio.json from alpha-stock-warroom")
    return data


def fetch_news_feed_optional() -> Optional[dict]:
    return fetch_json_urls([
        (NEWS_RAW_URL, "application/json"),
        (NEWS_API_URL, "application/vnd.github.raw+json"),
    ])


def upsert_report(state: dict, agent_id: str, auto_key: str, new_report: dict) -> None:
    reports = state.get("reports", [])
    existing_idx = next((i for i, r in enumerate(reports) if r.get("id") == auto_key), None)
    if existing_idx is not None:
        reports[existing_idx] = new_report
    else:
        reports.insert(0, new_report)
        for agent in state.get("agents", []):
            if agent.get("id") == agent_id:
                agent["tasksCompleted"] = int(agent.get("tasksCompleted", 0)) + 1
                break
    state["reports"] = reports[:40]


def sync_paper_fund(state: dict, pf: dict, now_tw: datetime, ts_short: str, today_str: str) -> None:
    s = pf.get("summary", {})
    nav = int(s.get("navTwd", 1000000))
    cash = int(s.get("cashTwd", 0))
    total_ret_twd = int(s.get("totalReturnTwd", 0))
    total_ret_pct = float(s.get("totalReturnPct", 0.0))
    pos_count = len(pf.get("positions", []))
    pend_count = len(pf.get("pendingOrders", []))

    latest_daily = (pf.get("dailyReports") or [{}])[0]
    report_date = latest_daily.get("date", today_str)
    d_chg_twd = int(latest_daily.get("dailyChangeTwd", total_ret_twd))
    d_chg_pct = float(latest_daily.get("dailyChangePct", total_ret_pct))
    actions = latest_daily.get("actions") or []
    first_action = actions[0] if actions else "現有部位續抱追蹤中"

    slot_override = os.environ.get("OFFICE_SYNC_SLOT", "auto").strip().lower()
    is_tw_slot = (slot_override == "tw") if slot_override in ("am", "tw", "us") else (12 <= now_tw.hour < 20)
    session_label = "台股盤後結算" if is_tw_slot else "美股盤後／全日結算"
    auto_key = f"auto-settle-{report_date}-{'tw' if is_tw_slot else 'us'}"

    alpha_pct = s.get("alphaVs0050Pct")
    alpha_tag = f"｜🏆 vs 0050 超額報酬 {float(alpha_pct):+.2f}%" if alpha_pct is not None else ""

    summary_text = (
        f"【🤖 {report_date} {session_label}】總資產 NT${nav:,} "
        f"（當日 {d_chg_twd:+,} / {d_chg_pct:+.2f}%｜累計 {total_ret_twd:+,} / {total_ret_pct:+.2f}%{alpha_tag}）"
        f"｜現金 NT${cash:,}｜摘要：{first_action}"
    )
    task_text = (
        f"【0-額度自動排程】最新總淨值 NT${nav:,} ({total_ret_pct:+.2f}%{alpha_tag})｜"
        f"現金 NT${cash:,}｜持倉 {pos_count} 檔・條件單 {pend_count} 檔"
    )

    for agent in state.get("agents", []):
        if agent.get("id") == "paper_fund_manager":
            agent["status"] = "working"
            agent["currentTask"] = task_text
            agent["lastUpdate"] = ts_short
            break

    upsert_report(
        state,
        "paper_fund_manager",
        auto_key,
        {
            "id": auto_key,
            "time": ts_short,
            "agentId": "paper_fund_manager",
            "agentName": "百萬模擬操盤手",
            "status": "working",
            "cost": 0,
            "summary": summary_text,
        },
    )
    print(f"[AUTO-CHECKIN] Synced {auto_key}: NAV=NT${nav:,}, Daily={d_chg_twd:+,} ({d_chg_pct:+.2f}%)")


def sync_news_social_radar(state: dict, news: Optional[dict], now_tw: datetime, ts_short: str, today_str: str) -> None:
    if not news:
        print("[AUTO-NEWS] news_feed.json not available yet; gracefully skipped.")
        return

    exec_brief = news.get("executiveBrief") or {}
    live_pulse = exec_brief.get("livePulse") or {}
    sections = news.get("sections") or {}

    top_headline = live_pulse.get("topMarketHeadline")
    if not top_headline:
        market_items = sections.get("marketAndAi") or []
        top_headline = market_items[0].get("title", "全球財經新聞持續監測中") if market_items else "全球財經新聞持續監測中"

    ptt_sentiment = live_pulse.get("pttSentiment") or "PTT 股版輿情掃描中"
    top_ptt = live_pulse.get("topPttPost") or ""
    top_reddit = live_pulse.get("topRedditTicker") or ""
    if not top_reddit:
        reddit_items = sections.get("redditHot") or []
        if reddit_items:
            r0 = reddit_items[0]
            top_reddit = f"${r0.get('ticker', '')} ({r0.get('mentions', 0)} 則 / {r0.get('momentum24hPct', 0):+d}%)"

    slot_override = os.environ.get("OFFICE_SYNC_SLOT", "auto").strip().lower()
    if slot_override in ("am", "tw", "us"):
        slot = slot_override
    else:
        slot = "am" if now_tw.hour < 12 else ("tw" if now_tw.hour < 20 else "us")
    slot_label = "台美股早報" if slot == "am" else ("盤後輿情速報" if slot == "tw" else "美股夜盤風向")
    news_key = f"auto-news-{today_str}-{slot}"

    task_text = (
        f"【📺 NEWS 0-額度自動聯播】頭條：{top_headline[:46]}｜"
        f"PTT：{ptt_sentiment[:24]}｜Reddit：{top_reddit}"
    )
    summary_parts = [
        f"【📺 {today_str} {slot_label}】頭條：{top_headline}",
        f"PTT 股版風向：{ptt_sentiment}" + (f"（熱門：{top_ptt}）" if top_ptt else ""),
    ]
    if top_reddit:
        summary_parts.append(f"Reddit 熱度領頭：{top_reddit}")
    summary_text = "｜".join(summary_parts)

    for agent in state.get("agents", []):
        if agent.get("id") == "news_social_radar":
            agent["status"] = "working"
            agent["currentTask"] = task_text
            agent["lastUpdate"] = ts_short
            break

    upsert_report(
        state,
        "news_social_radar",
        news_key,
        {
            "id": news_key,
            "time": ts_short,
            "agentId": "news_social_radar",
            "agentName": "新聞輿情特派員",
            "status": "working",
            "cost": 0,
            "summary": summary_text,
        },
    )
    print(f"[AUTO-NEWS] Synced {news_key}: {top_headline}")


def auto_recover_quota_reset(state: dict, ts_short: str, today_str: str) -> None:
    """Roll forward expired 5h and weekly quota windows in UTC, update countdowns & wake depleted agents."""
    q = state.get("quota") or {}
    live = q.get("live") or {}
    buckets = live.get("buckets") or {}
    now_utc = datetime.now(timezone.utc)
    now_utc_iso = now_utc.strftime("%Y-%m-%dT%H:%M:%SZ")
    recovered_events = []

    g5 = buckets.get("gemini5h")
    if isinstance(g5, dict) and g5.get("resetTime"):
        try:
            rt5 = datetime.fromisoformat(str(g5["resetTime"]).replace("Z", "+00:00"))
            if now_utc >= rt5:
                g5["pct"] = 100
                g5["remainingFraction"] = 1.0
                g5["resetTime"] = None
                g5["resetInSeconds"] = None
                recovered_events.append("5h")
            else:
                g5["resetInSeconds"] = max(0, int((rt5 - now_utc).total_seconds()))
        except ValueError:
            pass

    gw = buckets.get("geminiWeekly")
    if isinstance(gw, dict) and gw.get("resetTime"):
        try:
            rtw = datetime.fromisoformat(str(gw["resetTime"]).replace("Z", "+00:00"))
            if now_utc >= rtw:
                while rtw <= now_utc:
                    rtw += timedelta(days=7)
                gw["pct"] = 100
                gw["remainingFraction"] = 1.0
                gw["resetTime"] = rtw.strftime("%Y-%m-%dT%H:%M:%SZ")
                gw["resetInSeconds"] = max(0, int((rtw - now_utc).total_seconds()))
                recovered_events.append("週額度")
            else:
                gw["resetInSeconds"] = max(0, int((rtw - now_utc).total_seconds()))
        except ValueError:
            pass

    g5_pct = int((g5 or {}).get("pct", 100)) if isinstance(g5, dict) else 100
    gw_pct = int((gw or {}).get("pct", 100)) if isinstance(gw, dict) else 100
    effective_pct = max(0, min(100, min(g5_pct, gw_pct)))

    live["primaryResetTime"] = (gw or {}).get("resetTime") if isinstance(gw, dict) else live.get("primaryResetTime")
    live["syncedAt"] = ts_short
    live["syncedAtUtc"] = now_utc_iso
    if recovered_events:
        live["source"] = "cloud-auto-reset-rollover"
    elif not live.get("source"):
        live["source"] = "cloud-heartbeat"

    prev_rem = int(q.get("remaining", effective_pct))
    q["remaining"] = effective_pct

    if effective_pct > 0:
        for agent in state.get("agents", []):
            if agent.get("isBoss"):
                continue
            agent["quota"] = effective_pct
            if agent.get("status") == "depleted":
                agent["status"] = "idle"
                agent["currentTask"] = f"算力額度已自動到期重置（可用 {effective_pct}%），待命準備上工"
                agent["lastUpdate"] = ts_short

    if recovered_events and prev_rem < effective_pct:
        joined = "＋".join(recovered_events)
        upsert_report(
            state,
            "office_steward",
            f"auto-quota-reset-{today_str}",
            {
                "id": f"auto-quota-reset-{today_str}",
                "time": ts_short,
                "agentId": "office_steward",
                "agentName": "集團總務長",
                "status": "working",
                "cost": 0,
                "summary": f"🔋【{joined}自動到期回血】排程偵測到重置週期已過，Gemini 額度自動回滿至 {effective_pct}%，全集團即時額度時鐘已同步刷新！",
            },
        )
        print(f"[AUTO-QUOTA] {joined} reset passed -> recovered to {effective_pct}%")


def sync_apify_free_quota_optional(state: dict, ts_short: str) -> None:
    token = os.environ.get("APIFY_TOKEN", "").strip()
    if not token:
        return
    try:
        req = urllib.request.Request(
            "https://api.apify.com/v2/users/me/limits",
            headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=12) as r:
            payload = json.loads(r.read().decode("utf-8")).get("data") or {}
        limits = payload.get("limits") or {}
        current = payload.get("current") or {}
        max_usd = float(limits.get("maxMonthlyUsageUsd") or 5.0)
        used_usd = float(current.get("monthlyUsageUsd") or 0.0)
        rem_pct = max(0, min(100, round(((max_usd - used_usd) / max_usd) * 100))) if max_usd > 0 else 0
        state.setdefault("quota", {})["apifyFreeTier"] = {
            "usedUsd": round(used_usd, 3),
            "maxUsd": round(max_usd, 2),
            "remainingPct": rem_pct,
            "syncedAt": ts_short,
        }
        print(f"[AUTO-APIFY] Apify usage: ${used_usd:.3f} / ${max_usd:.2f} ({rem_pct}% left)")
    except Exception as e:
        print(f"[AUTO-APIFY] Skipped ({e})")


def sync_crypto_paper_fund(state: dict, now_tw: datetime, ts_short: str, today_str: str) -> None:
    cpf = fetch_json_urls([
        (CRYPTO_RAW_URL, "application/json"),
        (CRYPTO_API_URL, "application/vnd.github.raw+json"),
    ])
    if not cpf or "summary" not in cpf:
        return
    cs = cpf["summary"]
    nav = int(cs.get("navTwd", 1000000))
    cash = int(cs.get("cashTwd", 0))
    ret_twd = int(cs.get("totalReturnTwd", 0))
    ret_pct = float(cs.get("totalReturnPct", 0.0))
    alpha = float(cs.get("alphaVsBtcPct", 0.0))
    pos_c = len(cpf.get("positions", []))
    ord_c = len(cpf.get("pendingOrders", []))

    task_text = (
        f"【24/7 0-額度自動撮合】最新總淨值 NT${nav:,} ({ret_pct:+.2f}%｜🏆 vs BTC {alpha:+.2f}%)｜"
        f"防爆現金 NT${cash:,}｜持倉 {pos_c} 檔・條件單 {ord_c} 檔"
    )
    for agent in state.get("agents", []):
        if agent.get("id") == "crypto_paper_trader":
            agent["status"] = "working"
            agent["currentTask"] = task_text
            agent["lastUpdate"] = ts_short
            break

    slot_tag = "am" if now_tw.hour < 12 else ("tw" if now_tw.hour < 20 else "us")
    upsert_report(
        state,
        "crypto_paper_trader",
        f"auto-crypto-{today_str}-{slot_tag}",
        {
            "id": f"auto-crypto-{today_str}-{slot_tag}",
            "time": ts_short,
            "agentId": "crypto_paper_trader",
            "agentName": "加密百萬操盤手",
            "status": "working",
            "cost": 0,
            "summary": f"🪙【24/7 百萬加密模擬倉】總資產 NT${nav:,}（累計 {ret_twd:+,} / {ret_pct:+.2f}%｜🏆 vs BTC {alpha:+.2f}%）｜防爆現金 NT${cash:,} ({cs.get('cashRatioPct', 0)}%)",
        },
    )


def sync_strategy_calibrator(state: dict, now_tw: datetime, ts_short: str, today_str: str) -> None:
    cal2 = fetch_json_urls([
        ("https://raw.githubusercontent.com/howardKung/alpha-stock-warroom/main/calibration_log.json", "application/json"),
        ("https://api.github.com/repos/howardKung/alpha-stock-warroom/contents/calibration_log.json?ref=main", "application/vnd.github.raw+json"),
    ])
    cal3 = fetch_json_urls([
        ("https://raw.githubusercontent.com/howardKung/crypto-alpha-warroom/main/crypto_calibration_log.json", "application/json"),
        ("https://api.github.com/repos/howardKung/crypto-alpha-warroom/contents/crypto_calibration_log.json?ref=main", "application/vnd.github.raw+json"),
    ])
    if not cal2 and not cal3:
        return

    g2 = (cal2 or {}).get("latestGrade", "-")
    g3 = (cal3 or {}).get("latestGrade", "-")
    p2 = len([p for p in (cal2 or {}).get("ruleProposals", []) if p.get("status") == "pending_boss_review"])
    p3 = len([p for p in (cal3 or {}).get("ruleProposals", []) if p.get("status") == "pending_boss_review"])
    r2 = (cal2 or {}).get("rolling14d") or {}
    r3 = (cal3 or {}).get("rolling14d") or {}

    task_text = (
        f"【0-額度跨二三部復盤】二部:{g2}(14日 🔴{r2.get('redCount', 0)}/🟡{r2.get('yellowCount', 0)} · 待審提案{p2})｜"
        f"三部:{g3}(14日 🔴{r3.get('redCount', 0)}/🟡{r3.get('yellowCount', 0)} · 待審提案{p3})"
    )
    for agent in state.get("agents", []):
        if agent.get("id") == "strategy_calibrator":
            agent["status"] = "working"
            agent["currentTask"] = task_text
            agent["lastUpdate"] = ts_short
            break

    slot_tag = "am" if now_tw.hour < 12 else ("tw" if now_tw.hour < 20 else "us")
    if slot_tag == "am":
        upsert_report(
            state,
            "strategy_calibrator",
            f"auto-calibrator-{today_str}",
            {
                "id": f"auto-calibrator-{today_str}",
                "time": ts_short,
                "agentId": "strategy_calibrator",
                "agentName": "策略復盤校準官",
                "status": "working",
                "cost": 0,
                "summary": (
                    f"🧭【跨二三部策略復盤】二部={g2}（14日 🔴{r2.get('redCount', 0)}/🟡{r2.get('yellowCount', 0)} · 提案 {p2}）｜"
                    f"三部={g3}（14日 🔴{r3.get('redCount', 0)}/🟡{r3.get('yellowCount', 0)} · 提案 {p3}）｜只記帳提案不自動改規則"
                ),
            },
        )


def sync_div1_traffic(state: dict, ts_short: str) -> None:
    d1 = fetch_json_urls([
        ("https://raw.githubusercontent.com/howardKung/alpha-stock-warroom/main/div1_traffic.json", "application/json"),
        ("https://api.github.com/repos/howardKung/alpha-stock-warroom/contents/div1_traffic.json?ref=main", "application/vnd.github.raw+json"),
    ])
    if not d1:
        return
    apify = d1.get("apify") or {}
    gh = d1.get("github") or {}
    task_text = (
        f"【0-額度流量雷達】Apify 上線 {apify.get('liveCount', 5)} 支 ({apify.get('totalRuns', 0)} Runs / {apify.get('totalUsers', 0)} Users)｜"
        f"GitHub 14日 {gh.get('totalClones14d', 0)} Clones｜SignalStack SEO 漏斗導流中"
    )
    for agent in state.get("agents", []):
        if agent.get("id") == "monetization_architect":
            agent["status"] = "working"
            agent["currentTask"] = task_text
            agent["lastUpdate"] = ts_short
            break


def sync_div4_quant_lab(state: dict, ts_short: str, today_str: str) -> None:
    ledger = fetch_json_urls([
        ("https://raw.githubusercontent.com/howardKung/quant-strategy-lab/main/forward_sandbox/ledger.json", "application/json"),
        ("https://api.github.com/repos/howardKung/quant-strategy-lab/contents/forward_sandbox/ledger.json?ref=main", "application/vnd.github.raw+json"),
    ])
    if not ledger:
        return
    active = ledger.get("activeProbationStrategies") or []
    markets = [s.get("market", "") for s in active]
    task_text = (
        f"【$0 前向沙盒監控】四大市場 {len(active)} 支策略試營運中 ({', '.join(markets)})｜"
        f"與二三部 100% 物理隔離・嚴守體制保護"
    )
    for agent in state.get("agents", []):
        if agent.get("id") == "forward_paper_verifier":
            agent["status"] = "working"
            agent["currentTask"] = task_text
            agent["lastUpdate"] = ts_short
            break


def main() -> None:
    pf = fetch_portfolio()
    news = fetch_news_feed_optional()
    state = json.loads(STATE_PATH.read_text(encoding="utf-8"))

    now_tw = datetime.now(TZ_TW)
    ts_short = now_tw.strftime("%Y-%m-%d %H:%M:%S")
    today_str = now_tw.strftime("%Y-%m-%d")

    auto_recover_quota_reset(state, ts_short, today_str)
    sync_apify_free_quota_optional(state, ts_short)
    sync_paper_fund(state, pf, now_tw, ts_short, today_str)
    sync_crypto_paper_fund(state, now_tw, ts_short, today_str)
    sync_strategy_calibrator(state, now_tw, ts_short, today_str)
    sync_div1_traffic(state, ts_short)
    sync_div4_quant_lab(state, ts_short, today_str)
    sync_news_social_radar(state, news, now_tw, ts_short, today_str)

    state["lastUpdated"] = ts_short
    STATE_PATH.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
