import { getDayMeta } from '../data/night';
import type { GameState } from '../data/types';
import { buildLedgerNotes, computeSystemLevel, isNightPhase } from '../engine';
import { formatDayNumber, formatVolumeLabel, t } from '../i18n';
import { localizeDayMeta } from '../i18n/data';
import { escapeHtml } from './html';

function getOutcomeLabel(code: string | undefined): string {
  switch (code) {
    case 'success':
      return t('ledger.outcome.success');
    case 'quiet':
      return t('ledger.outcome.quiet');
    case 'pressed':
      return t('ledger.outcome.pressed');
    case 'refused':
      return t('ledger.outcome.refused');
    case 'rested':
      return t('ledger.outcome.rested');
    case 'failed':
      return t('ledger.outcome.failed');
    case 'fled':
      return t('ledger.outcome.fled');
    default:
      return t('ledger.outcomeDefault');
  }
}

export interface LedgerDialogController {
  dialog: HTMLDialogElement;
  open(state: GameState): void;
  render(state: GameState): void;
  flipPage(delta: number): void;
  markLogSeen(count: number): void;
}

function classifyLogEntry(text: string): { tag: string; cls: string } {
  if (/纸身异感|Paper Anomaly/i.test(text)) return { tag: t('ledger.logTag.anomaly'), cls: 'eerie' };
  if (/识破|诱杀|Trap|Exposed/i.test(text)) return { tag: t('ledger.logTag.expose'), cls: 'eerie' };
  if (/阿契|系统|功德|兑换|指标|Aqi|System|Merit|Redeem/i.test(text)) {
    return { tag: t('ledger.logTag.sys'), cls: 'sys' };
  }
  if (/活人|订金|进货|补了货|Living|Deposit|Paper \+/i.test(text)) {
    return { tag: t('ledger.logTag.day'), cls: 'day' };
  }
  if (/夜|诡|把柄|阴气|Night|Spirit|Yin|Leverage/i.test(text)) {
    return { tag: t('ledger.logTag.eerie'), cls: 'eerie' };
  }
  return { tag: t('ledger.logTag.note'), cls: 'note' };
}

export function createLedgerDialogController(onFlipSound?: () => void): LedgerDialogController {
  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const ledgerDialog = byId<HTMLDialogElement>('ledger');

  let seenLogCount = 0;
  let ledgerViewDay = 1;
  let lastLedgerState: GameState | null = null;

  function animateLedgerFlip(dir: 'prev' | 'next') {
    const book = byId('ledger-book');
    book.classList.remove('flip-next', 'flip-prev');
    void book.offsetWidth;
    book.classList.add(dir === 'next' ? 'flip-next' : 'flip-prev');
  }

  function renderLedgerPage(state: GameState) {
    lastLedgerState = state;
    const maxPage = Math.max(1, state.day);
    ledgerViewDay = Math.max(1, Math.min(maxPage, ledgerViewDay));
    const isToday = ledgerViewDay === state.day;
    const nighttime = isNightPhase(state.phase);
    const metaOpts = { endless: Boolean(state.endless), isMaxLevel: computeSystemLevel(state).isMax };
    const meta = localizeDayMeta(ledgerViewDay, getDayMeta(ledgerViewDay, metaOpts));
    const outcome = state.outcomes[ledgerViewDay];

    // 顶部按钮与红点同步
    byId('ledger-btn-label').textContent = nighttime ? t('hud.ledgerBtnNight') : t('hud.ledgerBtnDay');
    byId('ledger-dot').hidden = ledgerDialog.open || state.log.length <= seenLogCount;

    // 顶部书签条：超过 15 天自动显示最近 15 卷滑动窗口，防止无尽高天数撑爆顶栏
    const bmEl = byId('ledger-bookmarks');
    bmEl.replaceChildren();
    const startPage = maxPage > 15 ? Math.max(1, Math.min(maxPage - 14, ledgerViewDay - 7)) : 1;
    const endPage = Math.min(maxPage, startPage + 14);
    for (let d = startPage; d <= endPage; d++) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.role = 'tab';
      tab.className = `ledger-bm${d === ledgerViewDay ? ' active' : ''}${d === state.day ? ' today' : ''}`;
      tab.setAttribute('aria-selected', String(d === ledgerViewDay));
      tab.dataset.day = String(d);
      const dayLabel = formatDayNumber(d);
      tab.textContent = d === state.day ? t('ledger.bmTodayFmt', { num: dayLabel }) : dayLabel;
      bmEl.append(tab);
    }

    // 左页头部与印章
    const volLabel = formatVolumeLabel(ledgerViewDay);
    byId('ledger-page-vol').textContent = volLabel;
    byId('ledger-title').textContent = isToday
      ? nighttime
        ? t('ledger.titleNight')
        : t('ledger.titleDay')
      : t('ledger.titleArchive');
    byId('ledger-sub').textContent = isToday
      ? nighttime
        ? t('ledger.subNight')
        : t('ledger.subDay')
      : t('ledger.subArchive', { title: meta.title });

    const sealText = outcome
      ? getOutcomeLabel(outcome)
      : isToday
        ? nighttime
          ? t('ledger.sealNight')
          : t('ledger.sealOpen')
        : t('ledger.sealArchived');
    const sealEl = byId('ledger-page-seal');
    sealEl.textContent = sealText;
    sealEl.classList.toggle('settled', Boolean(outcome));

    const nightVerified =
      state.informedDays.includes(state.day) || (state.scannedTrapDays ?? []).includes(state.day);
    byId('ledger-day-name').textContent = meta.title;
    byId('ledger-day-yi').textContent =
      isToday && nighttime
        ? nightVerified
          ? meta.yiNight
          : t('ledger.yiUnknown')
        : meta.yiDay;

    // 左页主体切换：今日实时盘点 vs 往日归档摘要
    byId('ledger-today-panel').hidden = !isToday;
    byId('ledger-archive-panel').hidden = isToday;

    if (isToday) {
      const lines = buildLedgerNotes(state).filter(([label]) => label !== '生存');
      byId('notes').innerHTML = lines
        .map(([label, detail]) => {
          const isQuestDone = label === '指标✓';
          const isQuest = label === '指标' || isQuestDone;
          const isWarn =
            label === '把柄' || label === '不对劲' || label === '余波' || label === '今夜忌' || label === '已承诺';
          if (isQuest) {
            const rewardMatch = detail.match(/（(\+\d+\s*功德)）/);
            const reward = rewardMatch ? rewardMatch[1] : '';
            const cleanBody = detail
              .replace(/（\+\d+\s*功德）/, '')
              .replace(/^[^·]+·\s*/, '')
              .trim();
            return `<li class="ln-quest${isQuestDone ? ' done' : ''}">
              <span class="ln-check" aria-hidden="true">${isQuestDone ? '✓' : '○'}</span>
              <span class="ln-body">${escapeHtml(cleanBody)}</span>
              ${reward ? `<em class="ln-reward">${escapeHtml(reward)}</em>` : ''}
            </li>`;
          }
          return `<li class="ln-row${isWarn ? ' warn' : ''}"><b>${escapeHtml(label)}</b><span class="ln-body">${escapeHtml(detail)}</span></li>`;
        })
        .join('');
    } else {
      byId('ledger-archive-dayline').textContent = t('ledger.archiveDayPrefix', { line: meta.dayLine });
      byId('ledger-archive-nightline').textContent = t('ledger.archiveNightPrefix', { line: meta.nightLine });
      const statusSummary = getOutcomeLabel(outcome);
      byId('ledger-archive-meta').innerHTML = `
        <span><b>${escapeHtml(t('ledger.archiveOutcomeLabel'))}</b>${escapeHtml(statusSummary)}</span>
        <span><b>${escapeHtml(t('ledger.archiveTabooLabel'))}</b>${escapeHtml(meta.yiNight)}</span>
      `;
    }

    // 右页：筛选该日流水记录
    const prefix = `D${ledgerViewDay} · `;
    const dayEntries = state.log
      .filter((entry) => entry.startsWith(prefix))
      .map((entry) => entry.slice(prefix.length));

    byId('ledger-log-heading').textContent = isToday
      ? t('ledger.logHeadingToday')
      : t('ledger.logHeadingArchive', { vol: volLabel });
    byId('ledger-log-count').textContent = t('ledger.logCount', { count: dayEntries.length });

    const logEl = byId('log');
    logEl.replaceChildren();
    if (dayEntries.length > 0) {
      dayEntries.forEach((text, idx) => {
        const { tag, cls } = classifyLogEntry(text);
        const li = document.createElement('li');
        li.className = `lf-item lf-${cls}`;
        const num = document.createElement('span');
        num.className = 'lf-num';
        num.textContent = String(idx + 1).padStart(2, '0');
        const badge = document.createElement('b');
        badge.className = 'lf-tag';
        badge.textContent = tag;
        const body = document.createElement('span');
        body.className = 'lf-text';
        body.textContent = text;
        li.append(num, badge, body);
        logEl.append(li);
      });
    } else {
      const li = document.createElement('li');
      li.className = 'lf-empty';
      li.textContent = isToday
        ? t('ledger.emptyToday')
        : outcome
          ? t('ledger.emptyArchived', { title: meta.title, outcome: getOutcomeLabel(outcome) })
          : t('ledger.emptyNone');
      logEl.append(li);
    }

    byId('ledger-page-num').textContent = t('ledger.pageNum', { cur: ledgerViewDay, max: maxPage });
    byId('ledger-pager-info').textContent = `${volLabel} · ${meta.title}`;
    (byId('ledger-prev') as HTMLButtonElement).disabled = ledgerViewDay <= 1;
    (byId('ledger-next') as HTMLButtonElement).disabled = ledgerViewDay >= maxPage;
  }

  function setLedgerDay(nextDay: number) {
    if (!lastLedgerState) return;
    const clamped = Math.max(1, Math.min(lastLedgerState.day, nextDay));
    if (clamped === ledgerViewDay) return;
    const dir = clamped > ledgerViewDay ? 'next' : 'prev';
    ledgerViewDay = clamped;
    renderLedgerPage(lastLedgerState);
    animateLedgerFlip(dir);
    onFlipSound?.();
  }

  byId('ledger-bookmarks').addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-day]');
    if (!btn) return;
    const d = Number(btn.dataset.day);
    if (Number.isFinite(d)) setLedgerDay(d);
  });

  byId('ledger-prev').addEventListener('click', () => setLedgerDay(ledgerViewDay - 1));
  byId('ledger-next').addEventListener('click', () => setLedgerDay(ledgerViewDay + 1));
  byId('ledger-jump-today').addEventListener('click', () => {
    if (lastLedgerState) setLedgerDay(lastLedgerState.day);
  });

  return {
    dialog: ledgerDialog,
    markLogSeen(count: number) {
      seenLogCount = count;
      byId('ledger-dot').hidden = true;
    },
    open(state: GameState) {
      seenLogCount = state.log.length;
      byId('ledger-dot').hidden = true;
      ledgerViewDay = state.day;
      renderLedgerPage(state);
      if (!ledgerDialog.open) ledgerDialog.showModal();
    },
    flipPage(delta: number) {
      if (!ledgerDialog.open) return;
      setLedgerDay(ledgerViewDay + delta);
    },
    render(state: GameState) {
      lastLedgerState = state;
      const nighttime = isNightPhase(state.phase);
      byId('ledger-btn-label').textContent = nighttime ? t('hud.ledgerBtnNight') : t('hud.ledgerBtnDay');
      byId('ledger-dot').hidden = ledgerDialog.open || state.log.length <= seenLogCount;
      if (!ledgerDialog.open) {
        ledgerViewDay = state.day;
        return;
      }
      renderLedgerPage(state);
    }
  };
}
