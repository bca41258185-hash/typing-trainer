# R28 04:00 implementation report

| Item | Status | Result |
| --- | --- | --- |
| A | Complete | The result places 下一關, 再玩一次, and 回星圖 in one primary action row. 分享戰績, 下載圖片, and 複製挑戰 sit directly below as smaller, lower-contrast controls. Space advances or retries, and Enter is inert. |
| B | Complete | The top of 飛行員紀錄 contains a scrollable newest-first list with local date and 24-hour time, mode, 綜合分數, and all six axes. Each row opens a detail view with its title, radar and axis tooltips, score, switch reaction, and key stats. The share preview and controls sit beside the detail on desktop and beneath it on a phone. 返回出擊紀錄 restores the list and its chart selection. |
| C | Complete | The compact 出擊趨勢 chart sits below the result stats, action row, and share controls. Records places the same chart immediately above the history list. A single selector switches between 綜合分數 and the six axes. Points are chronological, ticks use 24-hour HH:MM, and hover or tap reveals the full local date and time, mode, and value. The chart supports an empty state and a single point. |
| D | Complete | The current title sits above each radar with a small ▾ and a campaign star prefix when earned. Click or tap opens the tier popover next to the title. It shows the previous and next tiers, what is missing, and all requirements with the current tier highlighted. A second click, outside click, or Escape closes it. |
| E | Complete | Updated the R27 and R28 score audits for grouped digits, the uncapped score formula, star prefixes, record wording, and the current best-single-run behavior. |
| F | Complete | Added `audit/r28-history-verify.cjs` for empty, single, and many-run histories, legacy scores, series and tooltips, record details and download, tier interactions, keyboard behavior, and desktop and 390×844 layouts. |
| G | Complete | Captured the six requested screenshots and refreshed the radar-tooltip screenshot for the updated result layout. Restored unrelated screenshots. |

The result keeps the headline score and radar prominent, leaves threshold details behind the existing question mark, and puts the trend under the actions. Specialist titles share one tier. The popover lists them in radar-axis order and gives a concrete route to 鈦金戰艦 when a specialist title is current. History uses a stored total first, then a legacy final score × 10 when available, and otherwise reconstructs the total from the saved stats.

## Title requirements

- **新兵** — The average across applicable axes is below 40.
- **閃電突擊手** — The average is at least 40, 速度 is the sole highest axis at 70 or above, and the 鈦金戰艦 requirements are unmet.
- **精準狙擊手** — The average is at least 40, 正確率 is the sole highest axis at 70 or above, and the 鈦金戰艦 requirements are unmet.
- **連擊狂人** — The average is at least 40, 連擊 is the sole highest axis at 70 or above, and the 鈦金戰艦 requirements are unmet.
- **迅雷反射** — The average is at least 40, 反應 is the sole highest axis at 70 or above, and the 鈦金戰艦 requirements are unmet.
- **選字名家** — The average is at least 40, 選字準度 is the sole highest axis at 70 or above, and the 鈦金戰艦 requirements are unmet.
- **鐵壁艦長** — The average is at least 40, 抗壓 is the sole highest axis at 70 or above, and the 鈦金戰艦 requirements are unmet.
- **鈦金戰艦** — The average is at least 75 with a highest-to-lowest spread of at most 25, or the average is at least 70 with a tied highest score, or the average is at least 40 and the highest score is below 70 or tied.

Raw 注音鍵位 excludes 選字準度 from the average and from title eligibility.

## Verification

- `python3 validate_arch_content.py` — PASS, 80 sentences.
- `python3 audit/content/verify_content.py` — PASS, 16 topics and 1,988 distinct practice items.
- Node audits — PASS with no console errors for `r25-preedit-verify.cjs`, `r26-endless-difficulty-verify.cjs`, `r27-radar-verify.cjs`, `r28-features-verify.cjs`, `r28-final-score-verify.cjs`, `r28-phase1-verify.cjs`, and `r28-history-verify.cjs`.
- `r24b-content-verify.cjs` authored-content section — PASS with a clean console. A separate full-script attempt timed out during the later interactive mission replay.
- `git diff --check` — PASS. The embedded `three-lib` is byte-identical to HEAD.

## Screenshots

- [Desktop result](../review/r28-result-desktop.png)
- [Phone result](../review/r28-result-phone.png)
- [Share card, 1080×1350](../review/r28-share-card.png)
- [Records trend](../review/r28-records-trend.png)
- [Record detail](../review/r28-record-detail.png)
- [Title tiers](../review/r28-title-tier-popover.png)
- [Radar tooltip](../review/r28-radar-tooltip.png)
