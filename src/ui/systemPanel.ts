import { CHARACTER_LIST, CHARACTER_PROFILES } from '../data/characters';
import { BODY_ANOMALY_BEATS } from '../data/immersion';
import {
  DIARY_REDACTIONS,
  FULL_DIARY_PAGES as DIARY_PAGES,
  FULL_TOWN_INTEL_DOCS as TOWN_INTEL_DOCS,
  TOKEN_ECHOES
} from '../data/codexProse';
import { getDayMeta, getNightOrderById, getScheduledNightOrder, getScheduledTrapOrder } from '../data/night';
import {
  CODEX_MILESTONES,
  SKILL_BRANCHES,
  SYSTEM_SKILLS,
  SYSTEM_UNLOCK_LEVELS,
  isCharacterLevelUnlocked,
  type CodexMilestoneDef
} from '../data/systemShop';
import type { GameState, VisitRecord, VisitResultKind } from '../data/types';
import {
  ENDING_LABELS,
  computeSystemLevel,
  getIntelForecastCost,
  getIntelScanCost,
  getLoreDecryptCost,
  getSystemDiagnostics,
  getSystemProgressUnlocks,
  getTokenById,
  hasSkill,
  loadMetaArchive
} from '../engine';
import { t } from '../i18n';
import { escapeHtml } from './html';

export type SystemTabId = 'exchange' | 'skills' | 'intel' | 'visitors' | 'codex' | 'level';
export type VisitorFilterKind = 'all' | 'living' | 'eerie' | 'trap';

const RESULT_TONES: Record<VisitResultKind, 'good' | 'eerie' | 'trap' | 'warn' | 'muted'> = {
  completed_standard: 'good',
  completed_rush: 'warn',
  completed_fine: 'good',
  completed_ritual: 'good',
  completed_proxy: 'warn',
  night_success: 'eerie',
  trap_exposed: 'trap',
  trap_survived: 'warn',
  trap_killed: 'trap',
  night_pressed: 'warn',
  night_refused: 'muted',
  night_failed: 'warn',
  night_fled: 'warn'
};

const getResultMeta = (kind: VisitResultKind): { label: string; tone: 'good' | 'eerie' | 'trap' | 'warn' | 'muted' } => ({
  label: t(`system.visitResult.${kind}` as Parameters<typeof t>[0]),
  tone: RESULT_TONES[kind]
});

const RESULT_META: Record<VisitResultKind, { label: string; tone: 'good' | 'eerie' | 'trap' | 'warn' | 'muted' }> = new Proxy(
  {} as Record<VisitResultKind, { label: string; tone: 'good' | 'eerie' | 'trap' | 'warn' | 'muted' }>,
  {
    get(_target, prop: string) {
      return getResultMeta(prop as VisitResultKind);
    }
  }
);

function renderDeltaBadges(rec: VisitRecord): string {
  const badges: string[] = [];
  const cashDelta = Number(rec.cashDelta) || 0;
  const ptsDelta = Number(rec.ptsDelta) || 0;
  if (cashDelta !== 0) {
    const sign = cashDelta > 0 ? '+' : '';
    badges.push(`<span class="vr-delta cash">${escapeHtml(t('system.visitDeltaCash', { sign, val: cashDelta }))}</span>`);
  }
  if (ptsDelta !== 0) {
    const sign = ptsDelta > 0 ? '+' : '';
    badges.push(`<span class="vr-delta pts">${escapeHtml(t('system.visitDeltaPts', { sign, val: ptsDelta }))}</span>`);
  }
  return badges.join('');
}

export interface SystemPanelController {
  getVisitorFilter(): VisitorFilterKind;
  setVisitorFilter(filter: VisitorFilterKind): void;
  render(state: GameState, freshUnlockLevels?: ReadonlySet<number>, activeTab?: SystemTabId): void;
}

interface IntelChapterDef {
  id: string;
  code: string;
  title: string;
  dayStart: number;
  dayEnd: number;
  diaryIds: string[];
  docIds: string[];
  hasAudit?: boolean;
}

const INTEL_CHAPTERS: IntelChapterDef[] = [
  {
    id: 'ch1',
    code: '第一卷',
    title: '初入永安',
    dayStart: 1,
    dayEnd: 3,
    diaryIds: ['diary_1'],
    docIds: ['intel_three_lamps', 'intel_system_origin']
  },
  {
    id: 'ch2',
    code: '第二卷',
    title: '血月红轿',
    dayStart: 4,
    dayEnd: 6,
    diaryIds: ['diary_2', 'diary_3'],
    docIds: ['intel_red_bride', 'intel_three_sins']
  },
  {
    id: 'ch3',
    code: '第三卷',
    title: '十里阴市',
    dayStart: 7,
    dayEnd: 10,
    diaryIds: ['diary_4'],
    docIds: ['intel_temple_market', 'intel_ancestral_pact']
  },
  {
    id: 'ch4',
    code: '第四卷',
    title: '空椅余灰',
    dayStart: 11,
    dayEnd: 13,
    diaryIds: ['diary_5'],
    docIds: ['intel_empty_chair']
  },
  {
    id: 'ch5',
    code: '第五卷',
    title: '阴阳终审',
    dayStart: 14,
    dayEnd: 15,
    diaryIds: [],
    docIds: ['intel_true_ending', 'intel_beyond_fog'],
    hasAudit: true
  }
];

export function createSystemPanelController(
  onTokenEchoSound?: (sound: 'paper' | 'stamp' | 'reward' | 'creak' | 'knock' | 'omen') => void
): SystemPanelController {
  let visitorFilter: VisitorFilterKind = 'all';
  type IntelSubTabId = 'tonight' | 'chapters' | 'relics';
  let activeIntelTab: IntelSubTabId = 'tonight';
  let selectedChapterId: string | null = null;
  let lastIntelState: GameState | null = null;
  let lastFreshLevels: ReadonlySet<number> = new Set();
  const revealedRedactions = new Set<string>();
  let activeEchoTokenId: string | null = null;

  function renderSkillsTab(state: GameState, freshLevels: ReadonlySet<number>) {
    const el = document.getElementById('sys-skills-panel');
    if (!el) return;

    const learned = state.learnedSkills ?? [];
    const sysLv = computeSystemLevel(state);
    const inLockedPhase = state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end';
    let visibleTotal = 0;

    const branchesHtml = SKILL_BRANCHES.map((branch) => {
      const skills = SYSTEM_SKILLS.filter(
        (s) => s.branch === branch.id && (sysLv.level >= s.minLevel || learned.includes(s.id))
      ).sort((a, b) => a.tier - b.tier);
      visibleTotal += skills.length;
      const branchLearned = skills.filter((s) => learned.includes(s.id)).length;

      const nodesHtml = skills
        .map((sk, idx) => {
          const isLearned = learned.includes(sk.id);
          const prereqDef = sk.prereq ? SYSTEM_SKILLS.find((s) => s.id === sk.prereq) : undefined;
          const prereqMet = !sk.prereq || learned.includes(sk.prereq);
          const justUnlocked = !isLearned && freshLevels.has(sk.minLevel);
          const disabledReason = isLearned
            ? t('system.reason.learned')
            : inLockedPhase
              ? t('system.reason.site')
              : !prereqMet
                ? t('system.reason.needPrereq', { name: prereqDef?.name ?? '' })
                : state.pts < sk.costPts
                  ? t('system.reason.noPts')
                  : '';
          const canBuy = !isLearned && !disabledReason;
          const tierLabel = t(`system.skillTier.${sk.tier}` as Parameters<typeof t>[0]);

          const connector =
            idx > 0
              ? `<div class="skill-connector${prereqMet ? ' active' : ''}${justUnlocked ? ' sys-just-unlocked' : ''}" aria-hidden="true"><span>↓</span></div>`
              : '';

          const effectsHtml =
            isLearned || prereqMet
              ? sk.effects.map((ef) => `<li>${escapeHtml(ef)}</li>`).join('')
              : `<li class="sn-veiled">先习「${escapeHtml(prereqDef?.name ?? '前置技能')}」后显法门</li>`;

          return `${connector}<article class="skill-node tier-${sk.tier}${isLearned ? ' learned' : canBuy ? ' ready' : ' locked'}${justUnlocked ? ' sys-just-unlocked' : ''}">
            <div class="sn-head">
              <span class="sn-tier">${tierLabel}</span>
              <h4>${escapeHtml(sk.name)}</h4>
              ${justUnlocked ? '<span class="sn-new">新启封</span>' : `<span class="sn-lv">Lv.${sk.minLevel}</span>`}
            </div>
            <ul class="sn-effects">
              ${effectsHtml}
            </ul>
            <div class="sn-foot">
              ${
                isLearned
                  ? '<span class="sn-stamp">已习得 ✓</span>'
                  : `<button type="button" class="intel-btn${canBuy ? ' primary' : ''}" data-action="skill_${sk.id}" data-card-title="${escapeHtml(sk.name)}" ${disabledReason ? 'disabled' : ''}>
                      ${disabledReason ? escapeHtml(disabledReason) : `研习 · ${sk.costPts} 功德`}
                    </button>`
              }
            </div>
          </article>`;
        })
        .join('');

      return `<section class="skill-branch branch-${branch.accent}">
        <header class="sb-header">
          <span class="sb-seal" aria-hidden="true">${escapeHtml(branch.seal)}</span>
          <div class="sb-meta">
            <h3>${escapeHtml(branch.name)}</h3>
          </div>
          <span class="sb-count">${branchLearned}/${skills.length}</span>
        </header>
        <div class="sb-nodes">${nodesHtml}</div>
      </section>`;
    }).join('');

    el.innerHTML = `<div class="skill-tree-grid">${branchesHtml}</div>`;
  }

  function renderIntelTab(state: GameState, freshLevels: ReadonlySet<number>) {
    const el = document.getElementById('sys-intel-panel');
    if (!el) return;
    lastIntelState = state;
    lastFreshLevels = freshLevels;

    if (!el.dataset.diaryBound) {
      el.dataset.diaryBound = '1';
      const handleIntelInteract = (target: HTMLElement) => {
        const tabBtn = target.closest<HTMLButtonElement>('[data-diary-tab]');
        if (tabBtn?.dataset.diaryTab) {
          activeIntelTab = tabBtn.dataset.diaryTab as IntelSubTabId;
          if (lastIntelState) renderIntelTab(lastIntelState, lastFreshLevels);
          return;
        }
        const chapterBtn = target.closest<HTMLButtonElement>('[data-chapter-select]');
        if (chapterBtn?.dataset.chapterSelect) {
          selectedChapterId = chapterBtn.dataset.chapterSelect;
          if (lastIntelState) renderIntelTab(lastIntelState, lastFreshLevels);
          return;
        }
        const redactEl = target.closest<HTMLElement>('[data-redact-id]');
        if (redactEl?.dataset.redactId) {
          revealedRedactions.add(redactEl.dataset.redactId);
          if (lastIntelState) renderIntelTab(lastIntelState, lastFreshLevels);
          return;
        }
        const echoBtn = target.closest<HTMLButtonElement>('[data-token-echo]');
        if (echoBtn?.dataset.tokenEcho) {
          const tokenId = echoBtn.dataset.tokenEcho;
          const opening = activeEchoTokenId !== tokenId;
          activeEchoTokenId = opening ? tokenId : null;
          if (opening) {
            const echoData = TOKEN_ECHOES[tokenId];
            if (echoData) onTokenEchoSound?.(echoData.sound);
          }
          if (lastIntelState) renderIntelTab(lastIntelState, lastFreshLevels);
        }
      };
      el.addEventListener('click', (event) => {
        handleIntelInteract(event.target as HTMLElement);
      });
      el.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        const redactEl = (event.target as HTMLElement).closest<HTMLElement>('[data-redact-id]');
        if (redactEl) {
          event.preventDefault();
          handleIntelInteract(redactEl);
        }
      });
    }

    const diag = getSystemDiagnostics(state);
    const unlocks = getSystemProgressUnlocks(state);
    const cp = diag.codexProgress;
    const inLockedPhase = state.phase === 'site' || state.phase === 'end' || state.phase === 'bad_end';
    const scannedToday = (state.scannedTrapDays ?? []).includes(state.day);
    const nextDay = state.day + 1;
    const forecastedTomorrow = (state.forecastDays ?? []).includes(nextDay);
    const unlockedDocIds = state.unlockedIntelIds ?? [];
    const unlockedDiaryIds = state.diaryPageIds ?? [];
    const schedOpts = { endless: Boolean(state.endless), isMaxLevel: diag.systemLevel.isMax };
    const todayOrder = getScheduledNightOrder(state.day, state.h, schedOpts);
    const todayTrap = getScheduledTrapOrder(state.day, schedOpts);
    const hasNextDay = state.endless || state.maxDay > 5 || nextDay <= state.maxDay;
    const tomorrowOrder = hasNextDay ? getScheduledNightOrder(nextDay, state.h, schedOpts) : null;
    const tomorrowMeta = hasNextDay ? getDayMeta(nextDay, schedOpts) : null;
    const scanCost = getIntelScanCost(state);
    const forecastCost = getIntelForecastCost(state);
    const hasEcho = hasSkill(state, 'sight_echo');
    const recog = diag.recognition;

    const revealedDiarySet = new Set(unlocks.revealedDiaryPages.map((p) => p.id));
    const revealedDocSet = new Set(unlocks.revealedIntelDocs.map((d) => d.id));
    const claimed = state.claimedCodexMilestones ?? [];
    const visibleMilestones = getVisibleMilestones(state);
    const claimedVisibleCount = visibleMilestones.filter((m) => claimed.includes(m.id)).length;

    const exposedTrapDays = new Set(
      (state.visitRecords ?? [])
        .filter((r) => r.result === 'trap_exposed' || r.result === 'trap_survived')
        .map((r) => r.day)
    );

    const chapters: IntelChapterDef[] = [
      ...INTEL_CHAPTERS,
      ...(state.endless || state.day >= 16
        ? [
            {
              id: 'ch_endless',
              code: '番外卷',
              title: '无尽夜巡',
              dayStart: 16,
              dayEnd: Math.max(16, state.day),
              diaryIds: [],
              docIds: []
            }
          ]
        : [])
    ];

    const visibleChapters = chapters.filter((ch) => {
      if (ch.id === 'ch1') return true;
      if (state.day >= ch.dayStart) return true;
      if (ch.diaryIds.some((id) => revealedDiarySet.has(id))) return true;
      if (ch.docIds.some((id) => revealedDocSet.has(id))) return true;
      if (ch.hasAudit && unlocks.finalAuditRevealed) return true;
      return false;
    });

    const currentDayChapter =
      visibleChapters.find((ch) => state.day >= ch.dayStart && state.day <= ch.dayEnd) ??
      visibleChapters[visibleChapters.length - 1] ??
      chapters[0];
    if (!selectedChapterId || !visibleChapters.some((ch) => ch.id === selectedChapterId)) {
      selectedChapterId = currentDayChapter.id;
    }

    const totalUnlockedArchives = unlockedDiaryIds.length + unlockedDocIds.length;
    const totalRevealedArchives = unlocks.revealedDiaryPages.length + unlocks.revealedIntelDocs.length;

    const tabSpecs: Array<{ id: IntelSubTabId; label: string; count?: string; fresh?: boolean }> = [
      { id: 'tonight', label: '今夜推演' },
      {
        id: 'chapters',
        label: '章节卷宗',
        count: totalRevealedArchives > 0 ? `${totalUnlockedArchives}/${totalRevealedArchives}` : `${visibleChapters.length} 卷`,
        fresh:
          unlocks.revealedDiaryPages.some((p) => freshLevels.has(p.minLevel)) ||
          unlocks.revealedIntelDocs.some((d) => freshLevels.has(d.minLevel))
      },
      {
        id: 'relics',
        label: '信物与功勋',
        count: `${claimedVisibleCount}/${visibleMilestones.length}`,
        fresh: freshLevels.has(SYSTEM_UNLOCK_LEVELS.metaArchive)
      }
    ];

    const tabsHtml = tabSpecs
      .map(
        (b) => `<button type="button" class="intel-subtab${activeIntelTab === b.id ? ' active' : ''}${b.fresh ? ' sys-just-unlocked' : ''}" data-diary-tab="${b.id}" role="tab" aria-selected="${activeIntelTab === b.id}">
          <span>${b.label}</span>
          ${b.count ? `<em class="intel-subtab-count">${b.count}</em>` : ''}
        </button>`
      )
      .join('');

    let stageHtml = '';

    if (activeIntelTab === 'tonight') {
      const revealTonightIdentity =
        state.phase !== 'day' ||
        state.informedDays.includes(state.day) ||
        (state.forecastDays ?? []).includes(state.day) ||
        diag.tonightPeak;

      const scanDisabledReason = !unlocks.canScanTrap
        ? `需 Lv.${SYSTEM_UNLOCK_LEVELS.scanTrap}`
        : scannedToday
          ? '卦象已现'
          : inLockedPhase
            ? '当前不可起卦'
            : state.pts < scanCost
              ? '功德不足'
              : '';

      const forecastDisabledReason = !unlocks.canForecastNext
        ? `需 Lv.${SYSTEM_UNLOCK_LEVELS.forecastNext}`
        : !state.endless && state.maxDay <= 5 && state.day >= state.maxDay
          ? '已至终局日'
          : forecastedTomorrow
            ? '天机已演'
            : inLockedPhase
              ? '当前不可演盘'
              : state.pts < forecastCost
                ? '功德不足'
                : '';

      const threatPills = diag.threatFormulaParts
        .map((part) => `<span class="intel-chip">${escapeHtml(part)}</span>`)
        .join('');
      const threatMax = Math.max(5, diag.tonightPeak || state.endless ? 6 : 5, diag.estimatedThreat0);
      const threatLevel = Math.max(1, Math.min(threatMax, Math.round(diag.estimatedThreat0)));
      const threatTone = threatLevel >= 4 ? 'danger' : threatLevel === 3 ? 'warn' : 'calm';
      const hexagramTable: Record<number, { gua: string; verdict: string; symbol: string }> = {
        1: { gua: '坤安卦', verdict: '初吉', symbol: '☷' },
        2: { gua: '离明卦', verdict: '平卦', symbol: '☲' },
        3: { gua: '坎险卦', verdict: '中厄', symbol: '☵' },
        4: { gua: '艮止卦', verdict: '重煞', symbol: '☶' },
        5: { gua: '剥凶卦', verdict: '绝煞', symbol: '☶' },
        6: { gua: '剥极卦', verdict: '极煞', symbol: '☶' }
      };
      const hexMeta = hexagramTable[threatLevel] ?? hexagramTable[2];
      const yaoBarsHtml = Array.from({ length: threatMax }, (_, idx) => {
        const filled = idx < threatLevel;
        const isBroken = idx % 2 === 1;
        return `<span class="bagua-yao${filled ? ` on ${threatTone}` : ''}${isBroken ? ' yin' : ' yang'}" aria-hidden="true"><i></i>${isBroken ? '<i></i>' : ''}</span>`;
      }).join('');

      const baguaCompassSvg = `
        <svg class="bagua-compass-svg" viewBox="0 0 260 260" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="baguaGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="${threatTone === 'danger' ? '#db3c30' : '#c9863a'}" stop-opacity="0.24"/>
              <stop offset="68%" stop-color="#17252a" stop-opacity="0.16"/>
              <stop offset="100%" stop-color="#070a0c" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <circle cx="130" cy="130" r="124" fill="url(#baguaGlow)"/>
          <!-- 外层八角青铜罗盘框 -->
          <polygon points="130,8 216,44 252,130 216,216 130,252 44,216 8,130 44,44" stroke="rgba(201,134,58,0.46)" stroke-width="1.2" fill="rgba(7,10,12,0.58)"/>
          <polygon points="130,16 210,50 244,130 210,210 130,244 50,210 16,130 50,50" stroke="rgba(110,162,163,0.22)" stroke-width="0.9" fill="none"/>
          <circle cx="130" cy="130" r="106" stroke="rgba(201,134,58,0.34)" stroke-width="1"/>
          <circle cx="130" cy="130" r="76" stroke="rgba(110,162,163,0.28)" stroke-width="0.9" stroke-dasharray="3 4"/>

          <!-- 缓转后天八卦与卦名环 -->
          <g class="bagua-ring-outer">
            <g stroke="rgba(201,134,58,0.24)" stroke-width="0.8">
              <line x1="130" y1="24" x2="130" y2="54"/>
              <line x1="130" y1="206" x2="130" y2="236"/>
              <line x1="24" y1="130" x2="54" y2="130"/>
              <line x1="206" y1="130" x2="236" y2="130"/>
              <line x1="55" y1="55" x2="76" y2="76"/>
              <line x1="184" y1="184" x2="205" y2="205"/>
              <line x1="205" y1="55" x2="184" y2="76"/>
              <line x1="76" y1="184" x2="55" y2="205"/>
            </g>
            <g font-family="serif" text-anchor="middle" dominant-baseline="central">
              <text x="130" y="38" fill="#e5b874" font-size="14">☲</text>
              <text x="130" y="54" fill="rgba(230,225,213,0.72)" font-size="9">离</text>
              <text x="196" y="64" fill="#d4b88c" font-size="13" transform="rotate(45 196 64)">☷</text>
              <text x="184" y="76" fill="rgba(230,225,213,0.66)" font-size="9" transform="rotate(45 184 76)">坤</text>
              <text x="222" y="130" fill="#e5b874" font-size="14" transform="rotate(90 222 130)">☱</text>
              <text x="206" y="130" fill="rgba(230,225,213,0.72)" font-size="9" transform="rotate(90 206 130)">兑</text>
              <text x="196" y="196" fill="#d4b88c" font-size="13" transform="rotate(135 196 196)">☰</text>
              <text x="184" y="184" fill="rgba(230,225,213,0.66)" font-size="9" transform="rotate(135 184 184)">乾</text>
              <text x="130" y="222" fill="#9bc9ca" font-size="14" transform="rotate(180 130 222)">☵</text>
              <text x="130" y="206" fill="rgba(230,225,213,0.72)" font-size="9" transform="rotate(180 130 206)">坎</text>
              <text x="64" y="196" fill="#d4b88c" font-size="13" transform="rotate(225 64 196)">☶</text>
              <text x="76" y="184" fill="rgba(230,225,213,0.66)" font-size="9" transform="rotate(225 76 184)">艮</text>
              <text x="38" y="130" fill="#e5b874" font-size="14" transform="rotate(270 38 130)">☳</text>
              <text x="54" y="130" fill="rgba(230,225,213,0.72)" font-size="9" transform="rotate(270 54 130)">震</text>
              <text x="64" y="64" fill="#d4b88c" font-size="13" transform="rotate(315 64 64)">☴</text>
              <text x="76" y="76" fill="rgba(230,225,213,0.66)" font-size="9" transform="rotate(315 76 76)">巽</text>
            </g>
          </g>

          <!-- 内层四正星盘针位 -->
          <g class="bagua-ring-inner">
            <circle cx="130" cy="130" r="64" stroke="rgba(219,60,48,0.34)" stroke-width="0.9"/>
            <circle cx="130" cy="66" r="2.2" fill="#db3c30"/>
            <circle cx="130" cy="194" r="2.2" fill="#6ea2a3"/>
            <circle cx="66" cy="130" r="2.2" fill="#c9863a"/>
            <circle cx="194" cy="130" r="2.2" fill="#c9863a"/>
          </g>

          <!-- 中心太极阴阳鱼 -->
          <g class="bagua-taiji">
            <circle cx="130" cy="130" r="48" fill="#0b1217" stroke="rgba(201,134,58,0.62)" stroke-width="1.4"/>
            <path d="M130,82 A48,48 0 0,1 130,178 A24,24 0 0,1 130,130 A24,24 0 0,0 130,82 Z" fill="rgba(230,225,213,0.9)"/>
            <circle cx="130" cy="106" r="6.5" fill="#0b1217" stroke="rgba(201,134,58,0.45)" stroke-width="0.9"/>
            <circle cx="130" cy="154" r="6.5" fill="${threatTone === 'danger' ? '#db3c30' : '#d6a45e'}"/>
            <circle cx="130" cy="130" r="48" fill="none" stroke="rgba(230,225,213,0.22)" stroke-width="0.8"/>
          </g>
        </svg>
      `;

      const coinBtnIcon =
        '<svg class="bagua-btn-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="9" cy="9" r="7"/><rect x="6.7" y="6.7" width="4.6" height="4.6"/></svg>';
      const compassBtnIcon =
        '<svg class="bagua-btn-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="9" cy="9" r="7"/><path d="M9 3.2V5M9 13v1.8M3.2 9H5M13 9h1.8"/><polygon points="9,5.5 11.2,9 9,12.5 6.8,9" fill="currentColor" opacity="0.72"/></svg>';

      const recogNoteHtml = unlocks.recognitionRevealed
        ? `<div class="intel-red-margin bagua-margin${recog.pct >= 75 ? ' urgent' : ''}">
            <div class="intel-rm-head">
              <b>朱批眉注 · 承认度 ${recog.pct}%</b>
              <span>${escapeHtml(recog.stageLabel)}</span>
            </div>
            <p>${escapeHtml(recog.glitchWhisper || recog.comment)}</p>
          </div>`
        : '';

      const scanResultHtml = scannedToday
        ? `<div class="bagua-slip">
            <p><b>核实禁忌</b><span>${escapeHtml(todayOrder.taboo)}</span></p>
            <p><b>破绽显象</b><span>${escapeHtml(todayTrap.trapClueHint ?? todayTrap.intelHintVerified)}</span></p>
          </div>`
        : '';

      const forecastResultHtml =
        forecastedTomorrow && tomorrowOrder && tomorrowMeta
          ? `<div class="bagua-slip brass">
              <p><b>明日来客</b><span>第 ${nextDay} 日「${escapeHtml(tomorrowMeta.title)}」· ${escapeHtml(tomorrowOrder.client)}${tomorrowOrder.peak ? '（顶格3回合）' : ''}</span></p>
              <p><b>明日忌讳</b><span>${escapeHtml(tomorrowOrder.taboo)}</span></p>
            </div>`
          : '';

      const scanSlipHtml = unlocks.canScanTrap
        ? `<article class="bagua-ritual-card tone-scan${scannedToday ? ' done' : ''}${freshLevels.has(SYSTEM_UNLOCK_LEVELS.scanTrap) ? ' sys-just-unlocked' : ''}">
            <div class="brc-head">
              <span class="brc-trigram" aria-hidden="true">☵</span>
              <div class="brc-title-wrap">
                <strong>起卦 · 照今夜破绽</strong>
                <span class="brc-cost">${scanCost} 功德${hasEcho ? ' · 阴气−1' : ''}</span>
              </div>
              <button type="button" class="bagua-cast-btn" data-action="intel_scan_trap" data-card-title="起卦照破绽" ${scanDisabledReason ? 'disabled' : ''}>
                ${coinBtnIcon}
                <span>${scanDisabledReason ? escapeHtml(scanDisabledReason) : '掷钱起卦'}</span>
              </button>
            </div>
            ${scanResultHtml}
          </article>`
        : '';

      const forecastSlipHtml = unlocks.canForecastNext
        ? `<article class="bagua-ritual-card tone-forecast${forecastedTomorrow ? ' done' : ''}${freshLevels.has(SYSTEM_UNLOCK_LEVELS.forecastNext) ? ' sys-just-unlocked' : ''}">
            <div class="brc-head">
              <span class="brc-trigram" aria-hidden="true">☲</span>
              <div class="brc-title-wrap">
                <strong>排盘 · 演明日天机</strong>
                <span class="brc-cost">${forecastCost} 功德</span>
              </div>
              <button type="button" class="bagua-cast-btn tone-brass" data-action="intel_forecast_next" data-card-title="排盘演明日" ${forecastDisabledReason ? 'disabled' : ''}>
                ${compassBtnIcon}
                <span>${forecastDisabledReason ? escapeHtml(forecastDisabledReason) : '转盘演卦'}</span>
              </button>
            </div>
            ${forecastResultHtml}
          </article>`
        : '';

      stageHtml = `
        <div class="intel-layout-tonight bagua-stage tone-${threatTone}">
          <section class="intel-col intel-col-left bagua-altar">
            <div class="bagua-dial-wrap">
              ${baguaCompassSvg}
              <div class="bagua-verdict-pill tone-${threatTone}">
                <span class="bvp-gua">${hexMeta.symbol} ${hexMeta.gua}</span>
                <b>${hexMeta.verdict}</b>
                <em>煞 ${diag.estimatedThreat0}/${threatMax}</em>
              </div>
            </div>

            <div class="bagua-reading-plaque${diag.tonightPeak || diag.tonightWatched ? ' alert' : ''}">
              <div class="brp-top">
                <p class="intel-target-title${revealTonightIdentity ? '' : ' veiled'}">${
                  revealTonightIdentity
                    ? `${escapeHtml(diag.tonightClient)} · ${escapeHtml(diag.tonightOrderTitle)}`
                    : '待入夜叩门显象'
                }</p>
                <div class="intel-tags">
                  ${diag.tonightPeak ? '<span class="intel-tag red">顶格 · 3回合</span>' : '<span class="intel-tag">常规夜单</span>'}
                  ${diag.tonightWatched ? '<span class="intel-tag red">暗中窥视</span>' : ''}
                  ${state.informedDays.includes(state.day) ? '<span class="intel-tag ok">禁忌已核</span>' : '<span class="intel-tag muted">禁忌未核</span>'}
                </div>
              </div>
              <div class="bagua-yao-row" aria-label="预估初始煞气 ${diag.estimatedThreat0} / ${threatMax}">${yaoBarsHtml}</div>
              <div class="intel-chips">${threatPills}</div>
            </div>
          </section>

          <section class="intel-col intel-col-right bagua-rituals">
            <header class="intel-col-head">
              <h3>起卦演局</h3>
              <span class="intel-seal${diag.tonightPeak ? ' peak' : ''}">卦</span>
            </header>
            <div class="intel-actions-stack">
              ${
                scanSlipHtml || forecastSlipHtml
                  ? `${scanSlipHtml}${forecastSlipHtml}`
                  : `<div class="intel-empty-state">
                      <span class="intel-seal muted">静</span>
                      <p>待阿契升阶启封卦盘</p>
                    </div>`
              }
            </div>
            ${recogNoteHtml}
          </section>
        </div>
      `;
    } else if (activeIntelTab === 'chapters') {
      const chapterIndexHtml = visibleChapters
        .map((ch) => {
          const isCur = state.day >= ch.dayStart && state.day <= ch.dayEnd;
          const active = ch.id === selectedChapterId;
          const chDiaries = DIARY_PAGES.filter((p) => ch.diaryIds.includes(p.id) && revealedDiarySet.has(p.id));
          const chDocs = TOWN_INTEL_DOCS.filter((d) => ch.docIds.includes(d.id) && revealedDocSet.has(d.id));
          const chTotal = chDiaries.length + chDocs.length;
          const chDone =
            chDiaries.filter((p) => unlockedDiaryIds.includes(p.id)).length +
            chDocs.filter((d) => unlockedDocIds.includes(d.id)).length;
          const dayRange = ch.id === 'ch_endless' ? `D16–D${ch.dayEnd}` : `D${ch.dayStart}–D${ch.dayEnd}`;
          const badgeHtml = isCur
            ? '<i class="intel-ii-badge current">当前</i>'
            : chTotal > 0
              ? `<i class="intel-ii-badge${chDone >= chTotal ? ' done' : ''}">${chDone}/${chTotal}</i>`
              : `<i class="intel-ii-badge done">${dayRange}</i>`;

          return `<button type="button" class="intel-index-item${active ? ' active' : ''}" data-chapter-select="${ch.id}">
            <div class="intel-ii-top">
              <span class="intel-ii-code">${ch.code} · ${dayRange}</span>
              ${badgeHtml}
            </div>
            <strong class="intel-ii-title">${ch.title}</strong>
          </button>`;
        })
        .join('');

      const curCh = visibleChapters.find((ch) => ch.id === selectedChapterId) ?? visibleChapters[0];

      // 1) 本章夜忌与破绽录（按日收束，不重复展示未至之日）
      const chapterDaysHtml: string[] = [];
      for (let d = curCh.dayStart; d <= curCh.dayEnd; d++) {
        const known =
          state.informedDays.includes(d) ||
          (state.scannedTrapDays ?? []).includes(d) ||
          (state.forecastDays ?? []).includes(d) ||
          Boolean(state.outcomes[d]) ||
          exposedTrapDays.has(d);
        if (!known) continue;
        const meta = getDayMeta(d, schedOpts);
        const recorded = getNightOrderById(state.nightOrderHistory?.[d]);
        const order = recorded && !recorded.isTrap ? recorded : getScheduledNightOrder(d, state.h, schedOpts);
        const trapDay = d > 15 ? ((d - 1) % 15) + 1 : d;
        const trap = getScheduledTrapOrder(trapDay, schedOpts);
        const hasTrapClue = (state.scannedTrapDays ?? []).includes(d) || exposedTrapDays.has(d);
        chapterDaysHtml.push(`<article class="ch-day-card">
          <div class="ch-day-head">
            <span class="ch-day-pill">D${d}</span>
            <strong>${escapeHtml(meta.title)} · ${escapeHtml(order.client)}</strong>
            ${order.peak ? '<span class="intel-tag red">顶格</span>' : ''}
            ${hasTrapClue ? '<span class="intel-tag ok">破绽已录</span>' : ''}
          </div>
          <p class="ch-day-line"><b>禁忌</b>${escapeHtml(order.taboo)}</p>
          ${
            hasTrapClue
              ? `<p class="ch-day-line trap"><b>诱杀破绽</b>${escapeHtml(trap.trapClueHint ?? trap.intelHintVerified)}</p>`
              : ''
          }
        </article>`);
      }

      const nightsSectionHtml =
        chapterDaysHtml.length > 0
          ? `<section class="ch-section">
              <div class="ch-sec-head">
                <h4>夜忌与破绽</h4>
                <span>${chapterDaysHtml.length} 日</span>
              </div>
              <div class="ch-day-list">${chapterDaysHtml.join('')}</div>
            </section>`
          : '';

      // 1.5) 本章纸身异感录（持久化可回看，避免顶部浮层 9 秒错过）
      const seenAnomalySet = new Set(state.seenAnomalyDays ?? []);
      const chAnomalies = BODY_ANOMALY_BEATS.filter(
        (b) => b.day >= curCh.dayStart && b.day <= curCh.dayEnd && seenAnomalySet.has(b.day)
      );
      const anomalySectionHtml =
        chAnomalies.length > 0
          ? `<section class="ch-section">
              <div class="ch-sec-head">
                <h4>纸身异感录</h4>
                <span>${chAnomalies.length} 段</span>
              </div>
              <div class="ch-day-list">
                ${chAnomalies
                  .map(
                    (b) => `<article class="ch-day-card">
                      <div class="ch-day-head">
                        <span class="ch-day-pill">D${b.day}</span>
                        <strong>${escapeHtml(b.title)}</strong>
                        <span class="intel-tag red">纸身异感</span>
                      </div>
                      <p class="ch-day-line">${escapeHtml(b.whisper)}</p>
                    </article>`
                  )
                  .join('')}
              </div>
            </section>`
          : '';

      // 2) 本章前任日记残页
      const chDiaries = DIARY_PAGES.filter((p) => curCh.diaryIds.includes(p.id) && revealedDiarySet.has(p.id));
      const diarySectionHtml =
        chDiaries.length > 0
          ? `<section class="ch-section">
              <div class="ch-sec-head">
                <h4>旧主日记残页</h4>
                <span>已破译 ${chDiaries.filter((p) => unlockedDiaryIds.includes(p.id)).length} / ${chDiaries.length}</span>
              </div>
              <div class="ch-entry-stack">
                ${chDiaries
                  .map((page) => {
                    const unlocked = unlockedDiaryIds.includes(page.id);
                    if (unlocked) {
                      const redactMeta = DIARY_REDACTIONS[page.id];
                      const isRedactionRevealed = revealedRedactions.has(page.id);
                      return `<article class="ch-doc-card unlocked">
                        <div class="ch-doc-head">
                          <span class="ch-doc-code">${escapeHtml(page.code)}</span>
                          <h5>${escapeHtml(page.title)}</h5>
                          <span class="intel-tag ok">已破译</span>
                        </div>
                        <div class="intel-prose">
                          <p>${escapeHtml(page.body)}</p>
                          ${
                            redactMeta
                              ? `<div class="pd-redacted-box${isRedactionRevealed ? ' revealed' : ''}" data-redact-id="${escapeHtml(page.id)}" role="button" tabindex="0">
                                  <div class="pd-redacted-head">
                                    <span>被阿契墨迹涂黑的删节句</span>
                                    <span>${isRedactionRevealed ? '已显字' : '点此摩挲显字 ›'}</span>
                                  </div>
                                  <p class="pd-redacted-text">${escapeHtml(redactMeta.redactedLine)}</p>
                                </div>`
                              : ''
                          }
                        </div>
                        ${redactMeta ? `<div class="pd-boy-margin">${escapeHtml(redactMeta.boyMarginNote)}</div>` : ''}
                        <div class="intel-red-margin urgent">
                          <div class="intel-rm-head"><b>旧主朱批</b><span>切记</span></div>
                          <p>${escapeHtml(page.secretNote)}</p>
                        </div>
                      </article>`;
                    }
                    const cost = getLoreDecryptCost(state, page.costPts);
                    const disabledReason = inLockedPhase ? '当前不可用' : state.pts < cost ? '功德不足' : '';
                    return `<article class="ch-doc-card locked">
                      <div class="ch-doc-head">
                        <span class="ch-doc-code">${escapeHtml(page.code)}</span>
                        <h5>${escapeHtml(page.title)}</h5>
                        <button type="button" class="intel-act-btn" data-action="intel_diary_${escapeHtml(page.id)}" data-card-title="${escapeHtml(page.title)}" ${disabledReason ? 'disabled' : ''}>
                          ${disabledReason ? escapeHtml(disabledReason) : `破译 · ${cost} 功德`}
                        </button>
                      </div>
                    </article>`;
                  })
                  .join('')}
              </div>
            </section>`
          : '';

      // 3) 本章镇志密档（正文 + 实战批注合一，不再另页重复）
      const chDocs = TOWN_INTEL_DOCS.filter((d) => curCh.docIds.includes(d.id) && revealedDocSet.has(d.id));
      const docsSectionHtml =
        chDocs.length > 0
          ? `<section class="ch-section">
              <div class="ch-sec-head">
                <h4>镇志密档</h4>
                <span>已解密 ${chDocs.filter((d) => unlockedDocIds.includes(d.id)).length} / ${chDocs.length}</span>
              </div>
              <div class="ch-entry-stack">
                ${chDocs
                  .map((doc) => {
                    const unlocked = unlockedDocIds.includes(doc.id);
                    if (unlocked) {
                      return `<article class="ch-doc-card unlocked">
                        <div class="ch-doc-head">
                          <span class="ch-doc-code">${escapeHtml(doc.code)} · ${escapeHtml(doc.category)}</span>
                          <h5>${escapeHtml(doc.title)}</h5>
                          <span class="intel-tag ok">已解密</span>
                        </div>
                        <div class="intel-prose"><p>${escapeHtml(doc.body)}</p></div>
                        <div class="intel-red-margin">
                          <div class="intel-rm-head"><b>批注备忘</b><span>已录</span></div>
                          <p>${escapeHtml(doc.tip)}</p>
                        </div>
                      </article>`;
                    }
                    const cost = getLoreDecryptCost(state, doc.costPts);
                    const disabledReason = inLockedPhase ? '当前不可用' : state.pts < cost ? '功德不足' : '';
                    return `<article class="ch-doc-card locked">
                      <div class="ch-doc-head">
                        <span class="ch-doc-code">${escapeHtml(doc.code)}</span>
                        <h5>${escapeHtml(doc.title)}</h5>
                        <button type="button" class="intel-act-btn" data-action="intel_doc_${escapeHtml(doc.id)}" data-card-title="${escapeHtml(doc.title)}" ${disabledReason ? 'disabled' : ''}>
                          ${disabledReason ? escapeHtml(disabledReason) : `解密 · ${cost} 功德`}
                        </button>
                      </div>
                    </article>`;
                  })
                  .join('')}
              </div>
            </section>`
          : '';

      // 4) 第五卷附带十五日终审核销体检
      const auditSectionHtml =
        curCh.hasAudit && unlocks.finalAuditRevealed
          ? `<section class="ch-section">
              <div class="ch-sec-head">
                <h4>十五日终审 · 核销体检</h4>
                <span>${
                  unlocks.diaryTruthRevealed && cp.diaryCount >= 3
                    ? '五项硬指标 + 5 篇日记全满开启「真结局 · 阴阳两安」'
                    : 'D15 总清算核验指标'
                }</span>
              </div>
              <ul class="ending-checks">
                ${diag.trueEndingChecks
                  .map(
                    (chk) => `<li class="ec-item${chk.met ? ' met' : ''}">
                      <span class="ec-mark">${chk.met ? '✓' : '○'}</span>
                      <strong>${escapeHtml(chk.label)}</strong>
                      <span class="ec-val">${escapeHtml(chk.current)}</span>
                    </li>`
                  )
                  .join('')}
              </ul>
              ${
                unlocks.diaryTruthRevealed
                  ? `<div class="diary-truth-bar${diag.diaryProgress.readyForTrueEnding ? ' met' : ''}">
                      <span>${diag.diaryProgress.readyForTrueEnding ? '✓' : '○'} 暗线残页：《前任老板日记》 ${diag.diaryProgress.unlocked}/${diag.diaryProgress.total}</span>
                      <small>${
                        diag.diaryProgress.readyForTrueEnding
                          ? '已识破镇魂契约真相，D15 达标将进入【真结局 · 阴阳两安】！'
                          : '继续破译各章遗留残页以识破契约真相。'
                      }</small>
                    </div>`
                  : ''
              }
            </section>`
          : '';

      const isCurCh = state.day >= curCh.dayStart && state.day <= curCh.dayEnd;
      const hasAnyChapterContent = Boolean(
        nightsSectionHtml || anomalySectionHtml || diarySectionHtml || docsSectionHtml || auditSectionHtml
      );
      stageHtml = `
        <div class="intel-layout-split">
          <aside class="intel-index-col" aria-label="章节卷宗目录">
            <div class="intel-index-list">${chapterIndexHtml}</div>
          </aside>
          <section class="intel-reader-col">
            <header class="intel-col-head">
              <h3>${curCh.code} · ${curCh.title}</h3>
              <span class="intel-seal${isCurCh ? ' peak' : ''}">${isCurCh ? '今' : '卷'}</span>
            </header>
            ${
              hasAnyChapterContent
                ? `${nightsSectionHtml}${anomalySectionHtml}${diarySectionHtml}${docsSectionHtml}${auditSectionHtml}`
                : `<div class="intel-empty-state"><span class="intel-seal muted">空</span><p>本章尚无归档</p></div>`
            }
          </section>
        </div>
      `;
    } else {
      // relics: 仅保留无重复的「信物匣 · 抚物听声」「收集里程碑」「跨周目永久总卷」
      const trapExposedCount = diag.visitorStats.trapsExposed;
      const meta = loadMetaArchive();
      const endingsHtml =
        meta.endingsUnlocked.length > 0
          ? meta.endingsUnlocked
              .map(
                (eid) =>
                  `<span class="meta-ending-pill${eid === 'true_ending' ? ' true-end' : ''}">${escapeHtml(ENDING_LABELS[eid])}</span>`
              )
              .join('')
          : '<span class="meta-ending-empty">尚未达成终局</span>';
      const showMetaBar = unlocks.metaArchiveRevealed || meta.runsCompleted > 0 || meta.bestEndlessDay >= 16;

      const tokensHtml =
        state.tokens.length > 0
          ? `<div class="ch-entry-stack">${state.tokens
              .map((tok) => {
                const echoData = TOKEN_ECHOES[tok.id];
                const open = activeEchoTokenId === tok.id;
                return `<article class="ch-doc-card unlocked">
                  <div class="ch-doc-head">
                    <span class="ch-doc-code">信物</span>
                    <h5>${escapeHtml(tok.name)}</h5>
                    ${
                      echoData
                        ? `<button type="button" class="token-echo-btn" data-token-echo="${escapeHtml(tok.id)}">${open ? '收起回响' : '抚物听声 ›'}</button>`
                        : ''
                    }
                  </div>
                  <p class="ch-doc-summary">${escapeHtml(getTokenById(tok.id)?.desc ?? tok.desc)}</p>
                  ${open && echoData ? `<div class="token-echo-box">${escapeHtml(echoData.echo)}</div>` : ''}
                </article>`;
              })
              .join('')}</div>`
          : `<div class="intel-empty-state">
              <span class="intel-seal muted">匣</span>
              <p>暂未收存信物。熬过顶格夜或善待奇客后，可在此轻抚信物听见民国旧影回响。</p>
            </div>`;

      const milestonesHtml = visibleMilestones
        .map((ms) => {
          const done = claimed.includes(ms.id);
          const cur =
            ms.kind === 'met'
              ? cp.metCount
              : ms.kind === 'intel'
                ? cp.intelCount
                : ms.kind === 'skills'
                  ? cp.skillsCount
                  : ms.kind === 'viral_tokens'
                    ? cp.viralTokensCount
                    : ms.kind === 'diary'
                      ? cp.diaryCount
                      : ms.kind === 'level'
                        ? diag.systemLevel.level
                        : ms.kind === 'echoes'
                          ? cp.echoesCount
                          : trapExposedCount;
          const clampedCur = Math.min(ms.target, cur);
          return `<li class="intel-ms-item${done ? ' done' : ''}">
            <div class="intel-ms-top">
              <strong>${escapeHtml(ms.title)}</strong>
              <span class="intel-ms-reward">${done ? '已领 ✓' : `+${ms.rewardPts} 功德`}</span>
            </div>
            <div class="intel-ms-sub">
              <span>${escapeHtml(ms.detail)}</span>
              <em>${clampedCur}/${ms.target}</em>
            </div>
          </li>`;
        })
        .join('');

      stageHtml = `
        <div class="intel-layout-tonight">
          <section class="intel-col intel-col-left">
            <header class="intel-col-head">
              <h3>信物匣</h3>
              <span class="intel-seal">信</span>
            </header>
            ${tokensHtml}
            ${
              showMetaBar
                ? `<div class="intel-meta-card">
                    <div class="intel-rm-head">
                      <b>跨周目总卷</b>
                      <span>${meta.runsCompleted} 局</span>
                    </div>
                    <div class="mab-endings">${endingsHtml}</div>
                  </div>`
                : ''
            }
          </section>

          <section class="intel-col intel-col-right">
            <header class="intel-col-head">
              <h3>收集里程碑</h3>
              <span class="intel-seal">功</span>
            </header>
            <ul class="intel-ms-list">${milestonesHtml}</ul>
          </section>
        </div>
      `;
    }

    el.innerHTML = `
      <div class="intel-shell">
        <div class="intel-topbar">
          <div class="intel-subtabs" role="tablist" aria-label="情报卷宗分类">
            ${tabsHtml}
          </div>
        </div>
        <div class="intel-stage">
          ${stageHtml}
        </div>
      </div>
    `;
  }

  function renderVisitorsTab(state: GameState) {
    const el = document.getElementById('sys-visitors-panel');
    if (!el) return;

    const diag = getSystemDiagnostics(state);
    const records = [...(state.visitRecords ?? [])].reverse();

    const listHtml =
      records.length > 0
        ? records
            .map((rec) => {
              const profile = rec.characterId ? CHARACTER_PROFILES[rec.characterId] : undefined;
              const seal = profile?.sealChar ?? rec.guestName.slice(0, 1);
              const res = RESULT_META[rec.result] ?? { label: '已记录', tone: 'muted' as const };
              const deltas = renderDeltaBadges(rec);
              return `<li class="visitor-row kind-${escapeHtml(rec.kind)}">
                <div class="vr-seal" aria-hidden="true">${escapeHtml(seal)}</div>
                <div class="vr-body">
                  <div class="vr-top">
                    <span class="vr-day">第 ${escapeHtml(rec.day)} 日 · ${rec.period === 'day' ? '白天' : '夜里'}</span>
                    <strong class="vr-name">${escapeHtml(rec.guestName)}</strong>
                    <span class="vr-order">${escapeHtml(rec.orderTitle)}</span>
                    <span class="vr-result tone-${escapeHtml(res.tone)}">${escapeHtml(res.label)}</span>
                  </div>
                  <p class="vr-note">${escapeHtml(rec.note)}</p>
                </div>
                <div class="vr-side">
                  ${deltas ? `<div class="vr-deltas">${deltas}</div>` : ''}
                  ${
                    profile
                      ? `<button type="button" class="vr-char-btn" data-open-char="${escapeHtml(profile.id)}">查档案 ›</button>`
                      : ''
                  }
                </div>
              </li>`;
            })
            .join('')
        : '<li class="visitor-empty">尚无来访记录</li>';

    el.innerHTML = `
      <section class="visitors-section" aria-label="来访记录">
        <div class="visitor-stats">
          <div class="vs-card"><span>累计接待</span><strong>${diag.visitorStats.total}</strong></div>
          <div class="vs-card"><span>活人完单</span><strong>${diag.visitorStats.livingDone}</strong></div>
          <div class="vs-card"><span>夜客履约</span><strong>${diag.visitorStats.eerieSuccess}</strong></div>
          <div class="vs-card trap"><span>识破诱杀</span><strong>${diag.visitorStats.trapsExposed}</strong></div>
          <div class="vs-card"><span>客源现金</span><strong>+${diag.visitorStats.totalCash}</strong></div>
          <div class="vs-card pts"><span>客源功德</span><strong>+${diag.visitorStats.totalPts}</strong></div>
        </div>

        <ul class="visitor-list">${listHtml}</ul>
      </section>
    `;
  }

  function getVisibleMilestones(state: GameState): CodexMilestoneDef[] {
    const claimed = state.claimedCodexMilestones ?? [];
    const unlocks = getSystemProgressUnlocks(state);
    const lv = unlocks.level;
    return CODEX_MILESTONES.filter((ms) => {
      if (claimed.includes(ms.id)) return true;
      if (ms.id === 'ms_met_18') return (state.metCharacterIds?.length ?? 0) >= 8 || state.day >= 5;
      if (ms.id === 'ms_skill_6') return (state.learnedSkills?.length ?? 0) >= 2 || state.day >= 5;
      if (ms.id === 'ms_skill_9') return (state.learnedSkills?.length ?? 0) >= 6 || lv >= 6;
      if (ms.id === 'ms_intel_6') return (state.unlockedIntelIds?.length ?? 0) >= 2 || state.day >= 9;
      if (ms.id === 'ms_intel_9') return (state.unlockedIntelIds?.length ?? 0) >= 5 || lv >= 7;
      if (ms.id === 'ms_viral_3') return state.day >= 2;
      if (ms.id === 'ms_diary_5') return unlocks.revealedDiaryPages.length > 0;
      if (ms.id === 'ms_level_7') return lv >= 5 || state.day >= 8;
      if (ms.id === 'ms_echo_3') return (state.triggeredEchoIds?.length ?? 0) >= 1 || state.day >= 2;
      return true;
    });
  }

  function updateTabCounts(state: GameState) {
    const skillsEl = document.getElementById('sys-count-skills');
    const visitsEl = document.getElementById('sys-count-visitors');
    const intelEl = document.getElementById('sys-count-intel');
    const unlocks = getSystemProgressUnlocks(state);
    const lv = unlocks.level;
    const intelCombined = (state.unlockedIntelIds ?? []).length + (state.diaryPageIds ?? []).length;
    const intelRevealedTotal = unlocks.revealedIntelDocs.length + unlocks.revealedDiaryPages.length;
    const visibleSkillsCount = SYSTEM_SKILLS.filter(
      (s) => lv >= s.minLevel || (state.learnedSkills ?? []).includes(s.id)
    ).length;
    const unlockedCharsCount = CHARACTER_LIST.filter((c) => isCharacterLevelUnlocked(lv, c)).length;
    if (skillsEl) skillsEl.textContent = `${(state.learnedSkills ?? []).length}/${visibleSkillsCount}`;
    if (visitsEl) visitsEl.textContent = `${unlockedCharsCount}/${CHARACTER_LIST.length}`;
    if (intelEl) intelEl.textContent = `${intelCombined}/${Math.max(1, intelRevealedTotal)}`;
  }

  return {
    getVisitorFilter() {
      return visitorFilter;
    },
    setVisitorFilter(filter: VisitorFilterKind) {
      visitorFilter = filter;
    },
    render(state: GameState, freshUnlockLevels: ReadonlySet<number> = new Set(), activeTab?: SystemTabId) {
      updateTabCounts(state);
      if (!activeTab || activeTab === 'skills') {
        renderSkillsTab(state, freshUnlockLevels);
      }
      if (!activeTab || activeTab === 'intel' || activeTab === 'codex') {
        renderIntelTab(state, freshUnlockLevels);
      }
      if (!activeTab || activeTab === 'visitors') {
        renderVisitorsTab(state);
      }
    }
  };
}
