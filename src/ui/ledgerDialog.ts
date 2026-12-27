import { CN_NUM, toChineseVol } from '../data/almanac';
import { getDayMeta } from '../data/night';
import type { GameState } from '../data/types';
import { OUTCOME_LABELS, buildLedgerNotes, computeSystemLevel, isNightPhase } from '../engine';
import { escapeHtml } from './html';

export interface LedgerDialogController {
  dialog: HTMLDialogElement;
  open(state: GameState): void;
  render(state: GameState): void;
  flipPage(delta: number): void;
  markLogSeen(count: number): void;
}

function classifyLogEntry(text: string): { tag: string; cls: string } {
  if (text.includes('纸身异感')) return { tag: '异感', cls: 'eerie' };
  if (text.includes('识破') || text.includes('诱杀')) return { tag: '诡破', cls: 'eerie' };
  if (text.includes('阿契') || text.includes('系统') || text.includes('功德') || text.includes('兑换') || text.includes('指标')) {
    return { tag: '系统', cls: 'sys' };
  }
  if (text.includes('活人') || text.includes('订金') || text.includes('进货') || text.includes('补了货')) {
    return { tag: '阳账', cls: 'day' };
  }
  if (text.includes('夜') || text.includes('诡') || text.includes('把柄') || text.includes('阴气')) {
    return { tag: '阴账', cls: 'eerie' };
  }
  return { tag: '记事', cls: 'note' };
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
    const meta = getDayMeta(ledgerViewDay, metaOpts);
    const outcome = state.outcomes[ledgerViewDay];

    // 顶部按钮与红点同步
    byId('ledger-btn-label').textContent = nighttime ? '夜账' : '日账';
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
      tab.textContent = d === state.day ? `${CN_NUM[d] ?? d} · 今` : `${CN_NUM[d] ?? d}`;
      bmEl.append(tab);
    }

    // 左页头部与印章
    byId('ledger-page-vol').textContent = toChineseVol(ledgerViewDay);
    byId('ledger-title').textContent = isToday
      ? nighttime
        ? '夜里那本账'
        : '白天明面账'
      : '往日归档老账';
    byId('ledger-sub').textContent = isToday
      ? nighttime
        ? '阴页 · 子夜忌讳与铺面盘点'
        : '阳页 · 白昼收支与铺面盘点'
      : `封存旧页 · ${meta.title}`;

    const sealText = outcome
      ? OUTCOME_LABELS[outcome] ?? '已结'
      : isToday
        ? nighttime
          ? '夜审中'
          : '营业中'
        : '已归档';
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
          : '忌 未明'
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
      byId('ledger-archive-dayline').textContent = `【白昼】${meta.dayLine}`;
      byId('ledger-archive-nightline').textContent = `【入夜】${meta.nightLine}`;
      const statusSummary = outcome ? OUTCOME_LABELS[outcome] ?? outcome : '平稳度过';
      byId('ledger-archive-meta').innerHTML = `
        <span><b>当夜结账</b>${escapeHtml(statusSummary)}</span>
        <span><b>黄历日忌</b>${escapeHtml(meta.yiNight)}</span>
      `;
    }

    // 右页：筛选该日流水记录
    const prefix = `D${ledgerViewDay} · `;
    const dayEntries = state.log
      .filter((entry) => entry.startsWith(prefix))
      .map((entry) => entry.slice(prefix.length));

    byId('ledger-log-heading').textContent = isToday ? '今日收支与经过流水' : `${toChineseVol(ledgerViewDay)} · 当日流水明细`;
    byId('ledger-log-count').textContent = `共 ${dayEntries.length} 笔`;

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
        ? '今日尚未落笔流水。接下一笔活人单或外出走动后，账目会自动记入此页。'
        : outcome
          ? `【前账已合】当日「${meta.title}」以「${OUTCOME_LABELS[outcome] ?? outcome}」归档入册，细目已随旧页封存。`
          : '此页暂未记有额外流水。';
      logEl.append(li);
    }

    byId('ledger-page-num').textContent = `第 ${ledgerViewDay} / ${maxPage} 页`;
    byId('ledger-pager-info').textContent = `${toChineseVol(ledgerViewDay)} · ${meta.title}`;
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
      byId('ledger-btn-label').textContent = nighttime ? '夜账' : '日账';
      byId('ledger-dot').hidden = ledgerDialog.open || state.log.length <= seenLogCount;
      if (!ledgerDialog.open) {
        ledgerViewDay = state.day;
        return;
      }
      renderLedgerPage(state);
    }
  };
}
