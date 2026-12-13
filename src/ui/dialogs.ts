import { getDayMeta, getNightOrderById, getScheduledNightOrder } from '../data/night';
import { SCENARIOS } from '../data/scenarios';
import {
  INSPECTION_TOOLS,
  SHOP_UPGRADES,
  SYSTEM_EXP_INFUSE,
  SYSTEM_LEVELS,
  SYSTEM_SUPPLIES,
  SYSTEM_TAB_UNLOCK_LEVELS,
  YONGAN_SHOP_RULES,
  type ShopIconKind
} from '../data/systemShop';
import type {
  GameState,
  InspectionToolId,
  NightOutcome,
  RunDifficulty,
  ScenarioId,
  ShopUpgradeId,
  SkillId
} from '../data/types';
import {
  OUTCOME_LABELS,
  buildLedgerNotes,
  computeRecognitionState,
  computeSystemLevel,
  exportBackupCode,
  getActiveSaveSlot,
  getInheritableTokens,
  getSystemProgressUnlocks,
  getWardDollCost,
  isNightPhase,
  isRuleRevealed,
  listSaveSlots,
  loadMetaArchive,
  type CreateRunOptions,
  type SaveSlotId
} from '../engine';
import {
  createSystemPanelController,
  type SystemTabId,
  type VisitorFilterKind
} from './systemPanel';

const SHOP_ITEM_ICONS: Record<ShopIconKind, string> = {
  ration_1:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17h22a11 11 0 0 1-22 0Z"/><path d="M10 17c1-3.5 3.5-5 6-5s5 1.5 6 5"/><path d="M12 8.5c0-1.5 1-2.5 1-3.5M16 9c0-1.5 1-2.5 1-4M20 8.5c0-1.5 1-2.5 1-3.5"/><path d="M10 27.5h12"/></svg>',
  ration_3:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11h14l3 14a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3l3-14Z"/><path d="M11 11 9 6h14l-2 5"/><path d="M8.5 15.5h15M16 11v17"/><circle cx="16" cy="15.5" r="2" fill="currentColor"/></svg>',
  clean_paper:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12 16 7l10 5-10 5-10-5Z"/><path d="M6 17l10 5 10-5M6 22l10 5 10-5"/><path d="M16 7v20"/></svg>',
  calm_pill:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5h8v3.5l4.5 5.5A8 8 0 0 1 22 27H10a8 8 0 0 1-2.5-13L12 8.5V5Z"/><path d="M11 5h10M11 18.5h10"/><circle cx="16" cy="22" r="2.2" fill="currentColor"/></svg>',
  talisman:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3.5" width="14" height="25" rx="1.5"/><path d="M12.5 8h7M16 8v15M12.5 13h7M13 18h6M16 23l-2.5 2M16 23l2.5 2"/></svg>',
  ward_doll:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="8.5" r="4"/><path d="M8.5 16l4-2.5h7l4 2.5-2.5 3-2-1.2 1.5 10.2h-9l1.5-10.2-2 1.2-2.5-3Z"/><circle cx="14.5" cy="8.2" r=".7" fill="currentColor"/><circle cx="17.5" cy="8.2" r=".7" fill="currentColor"/><path d="M16 14v13"/></svg>',
  copper_bell:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h22M16 7v4"/><path d="M10 20c0-5 2.5-9 6-9s6 4 6 9l2 3H8l2-3Z"/><circle cx="16" cy="25.5" r="2"/><path d="M16 27.5V30"/></svg>',
  jade_censer:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 15h18l-2 8H9l-2-8Z"/><path d="M5 15c0-2 1.5-3 3-3M27 15c0-2-1.5-3-3-3"/><path d="M10 23l-1.5 5M16 23v5.5M22 23l1.5 5"/><path d="M12 11c0-2 1.2-3 0-5M16 12c0-2.5 1.4-3.5 0-6M20 11c0-2 1.2-3 0-5"/></svg>',
  iron_bolt:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="13" width="24" height="6" rx="1"/><path d="M9 8v16M23 8v16"/><circle cx="13" cy="16" r="1.2" fill="currentColor"/><circle cx="19" cy="16" r="1.2" fill="currentColor"/><path d="M25 11v10"/></svg>',
  tall_cabinet:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="20" height="24" rx="1"/><path d="M6 12h20M6 20h20M16 4v24"/><path d="M10 8h2M20 8h2M10 16h2M20 16h2M10 24h2M20 24h2"/></svg>',
  red_thread:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="13" width="12" height="10" rx="2"/><circle cx="11" cy="18" r="2.2"/><path d="M17 18h10M24 14l3 4-3 4"/><path d="M9 13V8h4v5"/></svg>',
  bronze_mirror:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="13" r="8"/><circle cx="16" cy="13" r="5"/><path d="M16 21v7M12 28h8M13.5 10.5l5 5"/></svg>',
  spirit_dew:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 4.5c4.5 6.2 7.5 10.2 7.5 14a7.5 7.5 0 0 1-15 0c0-3.8 3-7.8 7.5-14Z"/><path d="M13 19.5c.6 1.8 2 2.8 3.8 2.8"/><path d="M16 11v4"/></svg>',
  cinnabar_inkstone:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="22" height="14" rx="2.5"/><ellipse cx="13" cy="17" rx="4.5" ry="3.2"/><path d="M20 14h4M20 17h4M20 20h3"/><path d="M9 7h14"/></svg>',
  beam_plaque:
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="9" width="24" height="14" rx="1.5"/><path d="M8 9V6M24 9V6M12 13v6M16 12v8M20 13v6"/><path d="M10 16h12"/></svg>'
};

export interface DialogsController {
  renderLedger(state: GameState): void;
  renderSystemShop(state: GameState): void;
  openLedger(state: GameState): void;
  flipLedgerPage(delta: number): void;
  openSystemShop(state: GameState, initialTab?: SystemTabId): void;
  getActiveSystemTab(): SystemTabId;
  openSettings(state?: GameState): void;
  openDawnRitual(state: GameState, survivedDay: number, prevOutcome: NightOutcome | undefined, onClose?: () => void): void;
  confirmDanger(text: string, onConfirm: () => void): void;
  isAnyOpen(): HTMLDialogElement | null;
  markLogSeen(count: number): void;
}

const CN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五'];

interface AlmanacDayNote {
  ganzhi: string;
  yi: string;
  ji: string;
  proverb: string;
}

/** 传统老黄历日常注意事项（仅作民俗日常叮嘱，绝不剧透次日剧情与来客） */
const ALMANAC_DAILY_NOTES: AlmanacDayNote[] = [
  {
    ganzhi: '乙亥日 · 晨雾初凝',
    yi: '宜 扫舍 · 净案 · 点检口粮',
    ji: '忌 子时吹灯 · 跨槛应门',
    proverb: '早起扫净门前灰，先检口粮与净纸；入夜落闩守双灯，凡事依规莫贪急。'
  },
  {
    ganzhi: '丙子日 · 露重风清',
    yi: '宜 开市 · 理账 · 晒竹裁纸',
    ji: '忌 湿手碰纸 · 轻信夜叩',
    proverb: '白日理清阳间账，纸料防潮莫堆墙角；夜半叩门先听声，不问来历不动闩。'
  },
  {
    ganzhi: '丁丑日 · 阴云蔽日',
    yi: '宜 敬香 · 修灯 · 街坊走动',
    ji: '忌 贪图便宜 · 违逆旧例',
    proverb: '勤往老街听闲话，多留人情好周转；柜台烛芯早修齐，火稳自然百邪退。'
  },
  {
    ganzhi: '戊寅日 · 寒露微凉',
    yi: '宜 补料 · 拂尘 · 备齐纸符',
    ji: '忌 留垢入夜 · 仓促交活',
    proverb: '纸扎重在手净心稳，切莫图快误了成色；临暮前清点符纸，有备方能无患。'
  },
  {
    ganzhi: '己卯日 · 轻烟绕巷',
    yi: '宜 整仓 · 盘点 · 静心养神',
    ji: '忌 吹熄平安烛 · 敞门迎风',
    proverb: '阳账收现、阴账循规，两本账目切忌混记；日落之前检门闩，莫留缝隙招寒气。'
  },
  {
    ganzhi: '庚辰日 · 霜风肃穆',
    yi: '宜 净铺 · 焚香 · 稳守柜台',
    ji: '忌 贸然离铺 · 贪利忘忌',
    proverb: '重利背后常藏虚实，夜来天价须多思量；宁可稳守半盏灯，莫随陌生出门槛。'
  },
  {
    ganzhi: '辛巳日 · 细雨润石',
    yi: '宜 焙纸 · 拭案 · 温茶待客',
    ji: '忌 潮纸糊骨 · 急躁失礼',
    proverb: '阴湿天最怕纸受潮，早起先焙干宣纸；待活人客多几分耐心，口碑自会传长街。'
  },
  {
    ganzhi: '壬午日 · 微风穿廊',
    yi: '宜 裁纸 · 查账 · 添置口粮',
    ji: '忌 断粮挨饿 · 拖延收尾',
    proverb: '人不食五谷则气弱，灯不添新油则火衰；每日留足两日粮，心里有底手不慌。'
  },
  {
    ganzhi: '癸未日 · 暮霭沉沉',
    yi: '宜 检炉 · 擦灯 · 温故旧录',
    ji: '忌 妄动禁忌 · 疏忽细节',
    proverb: '老镇规矩代代相传，宁可多问一句，不可自作主张；细看卷宗留心眼，处处皆学问。'
  },
  {
    ganzhi: '甲申日 · 秋气微寒',
    yi: '宜 祈福 · 整备 · 固守门户',
    ji: '忌 夜深远行 · 卸闩窥外',
    proverb: '香火不断则堂屋清，门闩紧闭则外煞难侵；凡遇异响莫慌神，稳住呼吸再应对。'
  },
  {
    ganzhi: '乙酉日 · 江雾弥漫',
    yi: '宜 扫尘 · 存料 · 结善人情',
    ji: '忌 贪功冒进 · 轻诺寡信',
    proverb: '既应人约便须守信，力所不及切莫硬撑；留一分余地给今夜，便是留一分生机。'
  },
  {
    ganzhi: '丙戌日 · 寒星初现',
    yi: '宜 剪烛 · 净手 · 整理货架',
    ji: '忌 乱丢纸灰 · 恶语伤邻',
    proverb: '废纸残灰归入炉底，莫随手散落门前；邻里和睦阳气盛，小铺自然安稳长久。'
  },
  {
    ganzhi: '丁亥日 · 霜月清冷',
    yi: '宜 静守 · 核账 · 备足护身',
    ji: '忌 分神张望 · 忘却本分',
    proverb: '越是临近盘账之时，越要守住平常心；案头洁净、灯火通明，便是守铺根本。'
  },
  {
    ganzhi: '戊子日 · 朔风微起',
    yi: '宜 清债 · 涤阴 · 修整器物',
    ji: '忌 积煞不除 · 懈怠大意',
    proverb: '阴气宜早化、把柄宜早消，莫等积重难返；趁着天明理顺手头杂务，夜里自省心。'
  },
  {
    ganzhi: '己丑日 · 岁序更始',
    yi: '宜 合账 · 敬灯 · 诚心守诺',
    ji: '忌 慌乱失矩 · 弃灯离位',
    proverb: '行百里者半九十，终日犹须慎始慎终；双红灯下守规矩，天明雾散见真章。'
  }
];

function getAlmanacDailyNote(day: number): AlmanacDayNote {
  const idx = Math.max(0, day - 1) % ALMANAC_DAILY_NOTES.length;
  return ALMANAC_DAILY_NOTES[idx];
}

function toChineseVol(day: number): string {
  return `卷之${CN_NUM[day] ?? day}`;
}

function classifyLogEntry(text: string): { tag: string; cls: string } {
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

export interface SystemDialogHooks {
  onLearnSkill?: (skillId: SkillId) => boolean;
  onIntelScan?: () => boolean;
  onIntelForecast?: () => boolean;
  onDecryptIntel?: (docId: string) => boolean;
  onDecryptDiary?: (pageId: string) => boolean;
  onBuyTool?: (toolId: InspectionToolId) => boolean;
  onInfuseExp?: () => { ok: boolean; leveledUp: boolean; level: number; title: string };
  onInspectCharacter?: (characterId: string) => void;
  onSyncRoster?: (state: GameState) => void;
  onStartConfiguredRun?: (options: CreateRunOptions) => void;
  onStartEndlessRun?: (options: CreateRunOptions) => void;
  onStartScenario?: (scenarioId: ScenarioId) => void;
  onSwitchSaveSlot?: (slot: SaveSlotId) => void;
  onSaveToSlot?: (slot: SaveSlotId) => void;
  onClearSaveSlot?: (slot: SaveSlotId) => void;
  onImportBackup?: (code: string) => { ok: boolean; message: string };
  onTearSound?: () => void;
}

export function createDialogsController(
  onRedeemSupply: (supplyId: string) => boolean,
  onBuyUpgrade: (upgradeId: ShopUpgradeId) => boolean,
  onReplayPrologue: () => void,
  onResetRun: () => void,
  onFlipSound?: () => void,
  systemHooks: SystemDialogHooks = {}
): DialogsController {
  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const ledgerDialog = byId<HTMLDialogElement>('ledger');
  const systemDialog = byId<HTMLDialogElement>('system-shop');
  const settingsDialog = byId<HTMLDialogElement>('settings-dialog');
  const confirmDialog = byId<HTMLDialogElement>('confirmation');
  const dawnDialog = byId<HTMLDialogElement>('dawn-ritual');
  const systemPanel = createSystemPanelController();

  let seenLogCount = 0;
  let pendingConfirm: (() => void) | null = null;
  let pendingDawnClose: (() => void) | null = null;
  let toastTimer = 0;
  let ledgerViewDay = 1;
  let lastLedgerState: GameState | null = null;
  let lastSystemState: GameState | null = null;
  let activeSystemTab: SystemTabId = 'exchange';
  let activeExchangeSub: 'supplies' | 'facilities' = 'supplies';
  let revealedMaxLevel: number | null = null;
  const freshUnlockLevels = new Set<number>();

  systemDialog.addEventListener('close', () => {
    freshUnlockLevels.clear();
  });

  const SYS_TAB_TITLES: Record<SystemTabId, string> = {
    exchange: '兑换阁',
    skills: '技能研习',
    intel: '情报卷宗',
    visitors: '人物卷',
    codex: '情报卷宗',
    level: '阿契等阶'
  };

  function setSystemTab(tab: SystemTabId) {
    const normalized: SystemTabId = tab === 'codex' ? 'intel' : tab;
    activeSystemTab = normalized;
    const tabsEl = byId('system-tabs');
    tabsEl.querySelectorAll<HTMLButtonElement>('button[data-sys-tab]').forEach((btn) => {
      const active = btn.dataset.sysTab === normalized;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    systemDialog.querySelectorAll<HTMLElement>('.sys-tab-panel[data-sys-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.sysPanel !== normalized;
    });
    const headingEl = document.getElementById('sys-section-heading');
    if (headingEl) {
      headingEl.textContent = SYS_TAB_TITLES[normalized] ?? '阿契';
    }
    const lvToggle = document.getElementById('sys-level-toggle');
    if (lvToggle) {
      lvToggle.classList.toggle('open', normalized === 'level');
      lvToggle.setAttribute('aria-pressed', String(normalized === 'level'));
    }
    if (normalized !== 'visitors') {
      const sideDrawer = document.getElementById('roster-side-drawer');
      if (sideDrawer) sideDrawer.hidden = true;
      systemDialog.classList.remove('has-roster-drawer');
    }
  }

  function setExchangeSubtab(sub: 'supplies' | 'facilities') {
    activeExchangeSub = sub;
    systemDialog.querySelectorAll<HTMLButtonElement>('#sys-exchange-subtabs .sys-subtab').forEach((btn) => {
      const on = btn.dataset.exSub === sub;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    systemDialog.querySelectorAll<HTMLElement>('.sys-ex-pane[data-ex-pane]').forEach((pane) => {
      pane.hidden = pane.dataset.exPane !== sub;
    });
    const panel = systemDialog.querySelector<HTMLElement>('.sys-tab-panel[data-sys-panel="exchange"]');
    if (panel) panel.scrollTop = 0;
  }

  document.getElementById('sys-exchange-subtabs')?.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('.sys-subtab');
    const sub = btn?.dataset.exSub as 'supplies' | 'facilities' | undefined;
    if (sub) setExchangeSubtab(sub);
  });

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
    const meta = getDayMeta(ledgerViewDay);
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
      tab.title = `${toChineseVol(d)} · ${getDayMeta(d).title}`;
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
        ? '阴页 · 今夜诡异需求、禁忌与系统奖惩'
        : '阳页 · 今日活人收支、口粮与铺面盘点'
      : `封存页 · ${meta.title} 经营记录`;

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

    byId('ledger-day-name').textContent = meta.title;
    byId('ledger-day-yi').textContent = isToday && nighttime ? meta.yiNight : meta.yiDay;

    // 左页主体切换：今日实时盘点 vs 往日归档摘要
    byId('ledger-today-panel').hidden = !isToday;
    byId('ledger-archive-panel').hidden = isToday;

    if (isToday) {
      const lines = buildLedgerNotes(state);
      byId('notes').innerHTML = lines.map(([label, detail]) => `<li><b>${label}</b>${detail}</li>`).join('');
    } else {
      byId('ledger-archive-dayline').textContent = `【白昼】${meta.dayLine}`;
      byId('ledger-archive-nightline').textContent = `【入夜】${meta.nightLine}`;
      const statusSummary = outcome ? OUTCOME_LABELS[outcome] ?? outcome : '平稳度过';
      byId('ledger-archive-meta').innerHTML = `
        <span><b>当夜结账</b>${statusSummary}</span>
        <span><b>黄历日忌</b>${meta.yiNight}</span>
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
    byId('ledger-pager-info').textContent = `当前翻阅：${toChineseVol(ledgerViewDay)} · ${meta.title}`;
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

  function showShopToast(text: string) {
    const el = document.getElementById('system-shop-toast');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    el.classList.remove('show', 'flash');
    void el.offsetWidth;
    el.classList.add('show', 'flash');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      el.classList.remove('show', 'flash');
      el.hidden = true;
    }, 2400);
  }

  byId('system-tabs').addEventListener('click', (event) => {
    const tabBtn = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-sys-tab]');
    if (!tabBtn) return;
    const tab = tabBtn.dataset.sysTab as SystemTabId;
    if (tab && tab !== activeSystemTab) {
      setSystemTab(tab);
      if (tab === 'visitors' && lastSystemState) {
        systemHooks.onSyncRoster?.(lastSystemState);
      }
      onFlipSound?.();
    }
  });

  systemDialog.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;

    const lvToggle = target.closest<HTMLButtonElement>('#sys-level-toggle');
    if (lvToggle) {
      const nextTab: SystemTabId = activeSystemTab === 'level' ? 'exchange' : 'level';
      setSystemTab(nextTab);
      onFlipSound?.();
      return;
    }

    const filterBtn = target.closest<HTMLButtonElement>('button[data-visitor-filter]');
    if (filterBtn) {
      const nextFilter = filterBtn.dataset.visitorFilter as VisitorFilterKind;
      if (nextFilter && lastSystemState) {
        systemPanel.setVisitorFilter(nextFilter);
        systemPanel.render(lastSystemState);
        onFlipSound?.();
      }
      return;
    }

    const charBtn = target.closest<HTMLButtonElement>('button[data-open-char]');
    if (charBtn) {
      const charId = charBtn.dataset.openChar;
      if (charId) {
        systemHooks.onInspectCharacter?.(charId);
      }
      return;
    }

    const button = target.closest<HTMLButtonElement>('button[data-action]');
    if (!button || button.disabled) return;
    const actionId = button.dataset.action ?? '';
    const cardName = button.dataset.cardTitle ?? '';
    if (actionId === 'sys_infuse_exp') {
      const res = systemHooks.onInfuseExp?.();
      if (res?.ok) {
        showShopToast(
          res.leveledUp
            ? `★ 系统晋升至 Lv.${res.level}「${res.title}」，新权限与物资已解封！`
            : `✓ 已凝火注入历练 +${SYSTEM_EXP_INFUSE.gainExp}`
        );
      }
    } else if (actionId.startsWith('sys_')) {
      if (onRedeemSupply(actionId) && cardName) {
        showShopToast(`✓ 已兑换：${cardName}`);
      }
    } else if (actionId.startsWith('upg_')) {
      if (onBuyUpgrade(actionId.slice(4) as ShopUpgradeId) && cardName) {
        showShopToast(`✓ 已永久装配：${cardName}`);
      }
    } else if (actionId.startsWith('skill_')) {
      const skillId = actionId.slice('skill_'.length) as SkillId;
      if (systemHooks.onLearnSkill?.(skillId)) {
        showShopToast(`✓ 已习得技能「${cardName}」`);
      }
    } else if (actionId === 'intel_scan_trap') {
      if (systemHooks.onIntelScan?.()) {
        showShopToast('✓ 破绽扫描完成：已核实今夜禁忌并截取诱杀破绽');
      }
    } else if (actionId === 'intel_forecast_next') {
      if (systemHooks.onIntelForecast?.()) {
        showShopToast('✓ 天机预演完成：明日夜客与禁忌已归档');
      }
    } else if (actionId.startsWith('intel_doc_')) {
      const docId = actionId.slice('intel_doc_'.length);
      if (systemHooks.onDecryptIntel?.(docId)) {
        showShopToast(`✓ 已解密《${cardName}》（阴气 −1）`);
      }
    } else if (actionId.startsWith('intel_diary_')) {
      const pageId = actionId.slice('intel_diary_'.length);
      if (systemHooks.onDecryptDiary?.(pageId)) {
        showShopToast(`✓ 已破译日记残页《${cardName}》（阴气 −1）`);
      }
    } else if (actionId.startsWith('tool_')) {
      const toolId = actionId.slice('tool_'.length) as InspectionToolId;
      if (systemHooks.onBuyTool?.(toolId)) {
        showShopToast(`✓ 已请得法器「${cardName}」（入夜可一键勘验）`);
      }
    }
  });

  byId('replay-prologue').addEventListener('click', () => {
    settingsDialog.close();
    onReplayPrologue();
  });

  byId('reset-run').addEventListener('click', () => {
    settingsDialog.close();
    pendingConfirm = onResetRun;
    byId('consequence').textContent = '确定清除本地保存的本周目进度与剩余时辰，从第一日清晨重新开铺吗？';
    confirmDialog.showModal();
  });

  const phaseNames: Record<string, string> = {
    day: '白昼营业',
    board: '入夜叩门',
    site: '履约现场',
    settle: '收尾结账',
    end: '终审已结',
    bad_end: '灯火俱灭'
  };

  let lastSettingsState: GameState | null = null;
  let activeSettingsTab: 'general' | 'saves' | 'runs' = 'general';

  function setSettingsTab(tab: 'general' | 'saves' | 'runs') {
    activeSettingsTab = tab;
    settingsDialog.querySelectorAll<HTMLButtonElement>('[data-settings-tab]').forEach((btn) => {
      const on = btn.dataset.settingsTab === tab;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    settingsDialog.querySelectorAll<HTMLElement>('[data-settings-pane]').forEach((pane) => {
      pane.hidden = pane.dataset.settingsPane !== tab;
    });
    const body = settingsDialog.querySelector<HTMLElement>('.settings-body');
    if (body) body.scrollTop = 0;
  }

  document.getElementById('settings-tabs')?.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-settings-tab]');
    const next = btn?.dataset.settingsTab as 'general' | 'saves' | 'runs' | undefined;
    if (next && next !== activeSettingsTab) {
      setSettingsTab(next);
    }
  });

  function renderSettingsPanel(state?: GameState | null) {
    if (state) lastSettingsState = state;
    const current = lastSettingsState;

    // 1. 传家信物下拉菜单（跨周目已收集信物）
    const tokenSelect = document.getElementById('inherit-token-select') as HTMLSelectElement | null;
    if (tokenSelect) {
      const inheritable = getInheritableTokens();
      tokenSelect.replaceChildren();
      const noneOpt = document.createElement('option');
      noneOpt.value = '';
      noneOpt.textContent =
        inheritable.length > 0
          ? `不携带（可选 ${inheritable.length} 件）`
          : '暂无已收集信物';
      tokenSelect.append(noneOpt);
      for (const tok of inheritable) {
        const opt = document.createElement('option');
        opt.value = tok.id;
        opt.textContent = `${tok.name} · ${tok.desc}`;
        tokenSelect.append(opt);
      }
      if (current?.inheritedTokenId && inheritable.some((t) => t.id === current.inheritedTokenId)) {
        tokenSelect.value = current.inheritedTokenId;
      }
    }

    // 2. 难度单选同步当前状态
    const diffNormal = document.getElementById('diff-normal') as HTMLInputElement | null;
    const diffStrict = document.getElementById('diff-strict') as HTMLInputElement | null;
    if (diffNormal && diffStrict && current) {
      diffStrict.checked = current.difficulty === 'strict';
      diffNormal.checked = current.difficulty !== 'strict';
    }

    // 2.5 直入无尽守铺按钮解锁态（通关任意结局后解锁）
    const endlessBtn = document.getElementById('start-endless-run') as HTMLButtonElement | null;
    const endlessHint = document.getElementById('start-endless-hint');
    if (endlessBtn && endlessHint) {
      const meta = loadMetaArchive();
      const unlocked = meta.endingsUnlocked.length > 0 || meta.runsCompleted > 0 || meta.bestEndlessDay > 0;
      endlessBtn.disabled = !unlocked;
      endlessHint.textContent = unlocked
        ? `最高 D${Math.max(15, meta.bestEndlessDay)} · 满备入场`
        : '通关任意结局解锁';
    }

    // 3. 三槽位存档横向精简列表
    const slotGrid = document.getElementById('save-slot-grid');
    if (slotGrid) {
      const activeSlot = getActiveSaveSlot();
      const slots = listSaveSlots();
      const cnSlot = ['', '槽一', '槽二', '槽三'];
      slotGrid.replaceChildren(
        ...slots.map((s) => {
          const isCurrent = s.slot === activeSlot;
          const row = document.createElement('div');
          row.className = `save-slot-row${isCurrent ? ' active' : ''}${s.empty ? ' empty' : ''}`;

          const info = document.createElement('div');
          info.className = 'save-slot-info';

          const head = document.createElement('div');
          head.className = 'save-slot-head';
          const slotTag = isCurrent
            ? '当前槽'
            : s.empty
              ? '空槽'
              : s.endless
                ? s.difficulty === 'strict'
                  ? '无尽·严'
                  : '无尽'
                : s.difficulty === 'strict'
                  ? '加严'
                  : '常规';
          head.innerHTML = `<strong>${cnSlot[s.slot]}</strong><span class="save-slot-tag${isCurrent ? ' current' : ''}">${slotTag}</span>`;

          const meta = document.createElement('div');
          meta.className = 'save-slot-meta';
          if (s.empty) {
            meta.innerHTML = '<span class="slot-empty-txt">暂无存档记录</span>';
          } else {
            const dayText = s.endless
              ? `无尽 D${s.day}`
              : s.maxDay <= 5
                ? `第 ${s.day}/${s.maxDay} 日`
                : `第 ${s.day} 日`;
            const phaseText = phaseNames[s.phase] ?? s.phase;
            meta.innerHTML = `<span>${dayText} · ${phaseText}</span><span class="slot-nums">现 ${s.m} · 功德 ${s.pts}</span>`;
          }
          info.append(head, meta);

          const btns = document.createElement('div');
          btns.className = 'save-slot-btns';

          const loadBtn = document.createElement('button');
          loadBtn.type = 'button';
          loadBtn.className = `quiet slot-act-btn${isCurrent ? '' : ' accent-txt'}`;
          loadBtn.textContent = isCurrent ? '重读' : s.empty ? '开新局' : '载入';
          loadBtn.title = isCurrent ? '重新读取当前槽存档' : s.empty ? '切至此槽开启新局' : '切换并载入此槽进度';
          loadBtn.addEventListener('click', () => {
            settingsDialog.close();
            systemHooks.onSwitchSaveSlot?.(s.slot);
          });

          const saveBtn = document.createElement('button');
          saveBtn.type = 'button';
          saveBtn.className = 'quiet slot-act-btn';
          saveBtn.textContent = '存入';
          saveBtn.disabled = Boolean(current && current.phase === 'site');
          saveBtn.title = current?.phase === 'site' ? '夜履约现场内禁止存盘' : '将当前进度复制到此槽';
          saveBtn.addEventListener('click', () => {
            systemHooks.onSaveToSlot?.(s.slot);
            renderSettingsPanel(lastSettingsState);
          });

          const clearBtn = document.createElement('button');
          clearBtn.type = 'button';
          clearBtn.className = 'quiet slot-act-btn danger-txt';
          clearBtn.textContent = '清空';
          clearBtn.disabled = s.empty;
          clearBtn.title = '清空该槽位存档';
          clearBtn.addEventListener('click', () => {
            systemHooks.onClearSaveSlot?.(s.slot);
            renderSettingsPanel(lastSettingsState);
          });

          btns.append(loadBtn, saveBtn, clearBtn);
          row.append(info, btns);
          return row;
        })
      );
    }

    // 4. 异闻卷宗快速选段
    const scenGrid = document.getElementById('scenario-grid');
    if (scenGrid && scenGrid.childElementCount === 0) {
      scenGrid.replaceChildren(
        ...SCENARIOS.map((sc) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'move scenario-btn';
          btn.innerHTML = `<strong>${sc.title}</strong><small>${sc.detail}</small>`;
          btn.addEventListener('click', () => {
            settingsDialog.close();
            systemHooks.onStartScenario?.(sc.id);
          });
          return btn;
        })
      );
    }
  }

  document.getElementById('start-configured-run')?.addEventListener('click', () => {
    const diffStrict = document.getElementById('diff-strict') as HTMLInputElement | null;
    const tokenSelect = document.getElementById('inherit-token-select') as HTMLSelectElement | null;
    const difficulty: RunDifficulty = diffStrict?.checked ? 'strict' : 'normal';
    const inheritedTokenId = tokenSelect?.value || undefined;
    pendingConfirm = () => {
      settingsDialog.close();
      systemHooks.onStartConfiguredRun?.({ difficulty, inheritedTokenId });
    };
    byId('consequence').textContent = `确定以【${difficulty === 'strict' ? '加严守铺' : '常规守铺'}】${inheritedTokenId ? '并携带所选传家信物' : ''}开启新一周目吗？当前存档槽进度将被覆盖（跨周目图鉴总卷会保留）。`;
    confirmDialog.showModal();
  });

  document.getElementById('start-endless-run')?.addEventListener('click', () => {
    const diffStrict = document.getElementById('diff-strict') as HTMLInputElement | null;
    const tokenSelect = document.getElementById('inherit-token-select') as HTMLSelectElement | null;
    const difficulty: RunDifficulty = diffStrict?.checked ? 'strict' : 'normal';
    const inheritedTokenId = tokenSelect?.value || undefined;
    pendingConfirm = () => {
      settingsDialog.close();
      systemHooks.onStartEndlessRun?.({ difficulty, inheritedTokenId });
    };
    byId('consequence').textContent = `确定以【${difficulty === 'strict' ? '加严无尽（铁人禁回溯）' : '常规无尽'}】直接从第 16 日开启无尽守铺吗？当前存档槽进度将被覆盖。`;
    confirmDialog.showModal();
  });

  document.getElementById('export-backup-btn')?.addEventListener('click', () => {
    const input = document.getElementById('backup-code-input') as HTMLTextAreaElement | null;
    const status = document.getElementById('backup-status');
    if (!lastSettingsState || !input || !status) return;
    const code = exportBackupCode(lastSettingsState);
    input.value = code;
    input.select();
    navigator.clipboard?.writeText(code).catch(() => {});
    status.textContent = '已生成完整存档备份码（含当前局与跨周目图鉴），并已尝试复制至剪贴板。';
  });

  document.getElementById('import-backup-btn')?.addEventListener('click', () => {
    const input = document.getElementById('backup-code-input') as HTMLTextAreaElement | null;
    const status = document.getElementById('backup-status');
    if (!input || !status) return;
    const res = systemHooks.onImportBackup?.(input.value);
    if (!res) return;
    status.textContent = res.message;
    if (res.ok) {
      settingsDialog.close();
    }
  });

  byId('confirm-action').addEventListener('click', () => {
    const fn = pendingConfirm;
    pendingConfirm = null;
    confirmDialog.close();
    if (fn) fn();
  });
  confirmDialog.addEventListener('close', () => {
    pendingConfirm = null;
  });

  let dawnTearing = false;
  let dawnTearTimer = 0;
  const calStackEl = document.getElementById('cal-stack');
  const calBoardEl = dawnDialog.querySelector<HTMLElement>('.cal-board');
  const calDogearEl = document.getElementById('cal-dogear');

  function triggerDawnTear() {
    if (dawnTearing) return;
    dawnTearing = true;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const confirmBtn = byId<HTMLButtonElement>('dawn-ritual-confirm');
    confirmBtn.disabled = true;
    systemHooks.onTearSound?.();
    calStackEl?.classList.add('is-tearing');
    calBoardEl?.classList.add('is-tearing');
    window.clearTimeout(dawnTearTimer);
    dawnTearTimer = window.setTimeout(() => {
      dawnDialog.close();
    }, reduced ? 240 : 1260);
  }

  byId('dawn-ritual-confirm').addEventListener('click', triggerDawnTear);
  calDogearEl?.addEventListener('click', triggerDawnTear);

  dawnDialog.addEventListener('close', () => {
    window.clearTimeout(dawnTearTimer);
    dawnTearing = false;
    calStackEl?.classList.remove('is-tearing');
    calBoardEl?.classList.remove('is-tearing');
    const confirmBtn = document.getElementById('dawn-ritual-confirm') as HTMLButtonElement | null;
    if (confirmBtn) confirmBtn.disabled = false;
    const fn = pendingDawnClose;
    pendingDawnClose = null;
    if (fn) fn();
  });

  return {
    markLogSeen(count: number) {
      seenLogCount = count;
      byId('ledger-dot').hidden = true;
    },
    isAnyOpen() {
      return document.querySelector<HTMLDialogElement>('dialog[open]');
    },
    openSettings(state?: GameState) {
      renderSettingsPanel(state ?? lastSettingsState);
      setSettingsTab(activeSettingsTab);
      const status = document.getElementById('backup-status');
      if (status) status.textContent = '';
      settingsDialog.showModal();
    },
    openLedger(state: GameState) {
      seenLogCount = state.log.length;
      byId('ledger-dot').hidden = true;
      ledgerViewDay = state.day;
      renderLedgerPage(state);
      ledgerDialog.showModal();
    },
    flipLedgerPage(delta: number) {
      if (!ledgerDialog.open) return;
      setLedgerDay(ledgerViewDay + delta);
    },
    openSystemShop(state: GameState, initialTab?: SystemTabId) {
      const lv = computeSystemLevel(state);
      let lockedMsg = '';
      if (initialTab) {
        const targetTab: SystemTabId = initialTab === 'codex' ? 'intel' : initialTab;
        const minLv = SYSTEM_TAB_UNLOCK_LEVELS[targetTab];
        if (lv.level >= minLv) {
          activeSystemTab = targetTab;
        } else {
          activeSystemTab = 'level';
          const tabNames: Record<SystemTabId, string> = {
            exchange: '兑换阁',
            skills: '技能研习',
            intel: '情报卷宗',
            visitors: '人物卷',
            codex: '情报卷宗',
            level: '阿契等阶'
          };
          lockedMsg = `「${tabNames[targetTab]}」需阿契升至 Lv.${minLv} 方可启封。`;
        }
      }
      this.renderSystemShop(state);
      if (!systemDialog.open) {
        systemDialog.showModal();
      }
      if (lockedMsg) {
        showShopToast(lockedMsg);
      }
    },
    getActiveSystemTab() {
      return activeSystemTab;
    },
    confirmDanger(text: string, onConfirm: () => void) {
      pendingConfirm = onConfirm;
      byId('consequence').textContent = text;
      confirmDialog.showModal();
    },
    openDawnRitual(
      state: GameState,
      survivedDay: number,
      prevOutcome: NightOutcome | undefined,
      onClose?: () => void
    ) {
      pendingDawnClose = onClose ?? null;
      const prevNight =
        getNightOrderById(state.nightOrderHistory?.[survivedDay]) ??
        getScheduledNightOrder(survivedDay, state.h);
      const almanac = getAlmanacDailyNote(state.day);
      const starved = state.starveStreak > 0;
      const survivedPeak = Boolean(prevNight.peak && prevOutcome === 'success');

      const seal = starved ? '危' : survivedPeak ? '胜' : '存';
      const title = starved
        ? '今天惊险活下来了 · 急需补粮'
        : survivedPeak
          ? '顶格诡夜生还 · 今天成功活下来了！'
          : '今天成功活下来了';

      const quoteByOutcome: Record<string, string> = {
        success: '门外诡影随晨雾散尽，门楣「纸」「火」双红灯与平安烛安稳燃至五更。阿契已核销昨夜阴账，又从诡异小镇手里抢回一天性命。',
        rested: '昨夜早早落闩熄灯，铺门紧闭未沾半点阴风。鸡鸣声起时门缝透进微光，你在静寂中安然熬到了天明。',
        refused: '你死守门闩未让诡异得逞，虽少挣一笔夜赏，但总算平平安安把这条命留到了天亮。',
        pressed: '昨夜借人情强行压住了局面，账上虽添一笔暗债，好歹又把白昼盼了回来。',
        failed: '昨夜惊魂险些失守，所幸红灯未绝、性命尚在——今日务必净铺整备，莫让阴气继续蔓延。',
        fled: '昨夜退避保住一命，天明雾散后铺门犹在，重新打起精神应对今日阳账吧。'
      };

      const sealEl = byId('dawn-seal');
      sealEl.textContent = seal;
      sealEl.classList.remove('stamp-drop');
      void sealEl.offsetWidth;
      sealEl.classList.add('stamp-drop');

      byId('dawn-kicker').textContent = '鸡鸣卯时 · 今日存活签核';
      byId('dawn-ritual-title').textContent = title;
      byId('dawn-quote').textContent = quoteByOutcome[prevOutcome ?? 'success'] ?? quoteByOutcome.success;

      byId('dawn-survived-label').textContent = '熬过时辰：戌 → 亥 → 子 → 丑 → 寅 → 卯';
      byId('dawn-remaining-label').textContent = '卯时 06:00 · 天色已明';
      byId('dawn-progress-fill').style.width = '100%';

      const outcomeText = OUTCOME_LABELS[prevOutcome ?? ''] ?? '平安度夜';
      const rationText = starved
        ? `断供警告（${state.starveStreak}/2）· 工时 −1`
        : `已耗 1 份 · 余 ${state.ration} 份`;
      const dawnPassives: string[] = [];
      if (state.upgrades.includes('jade_censer')) dawnPassives.push('沉香炉：阴气−2');
      if (state.upgrades.includes('cinnabar_inkstone')) dawnPassives.push('朱砂压契砚：阴气−1');
      const censerBonus = dawnPassives.length > 0 ? `（${dawnPassives.join(' · ')}）` : '';

      const items: Array<[string, string, boolean?]> = [
        ['昨夜结账', outcomeText, prevOutcome === 'failed' || prevOutcome === 'fled'],
        ['生存口粮', rationText, starved || state.ration === 0],
        ['铺面阴气', `阴气 ${state.h}${censerBonus}`, state.h >= 12],
        ['当前资产', `现金 ${state.m} · 功德 ${state.pts} · 纸料 ${state.s}`, false]
      ];
      byId('dawn-tally').innerHTML = items
        .map(
          ([k, v, warn]) =>
            `<div class="${warn ? 'warn' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`
        )
        .join('');

      dawnTearing = false;
      window.clearTimeout(dawnTearTimer);
      calStackEl?.classList.remove('is-tearing');
      calBoardEl?.classList.remove('is-tearing');
      const confirmBtn = byId<HTMLButtonElement>('dawn-ritual-confirm');
      confirmBtn.disabled = false;

      const prevNumEl = document.getElementById('cal-prev-num');
      const prevCnEl = document.getElementById('cal-prev-cn');
      const nextNumEl = document.getElementById('cal-next-num');
      const nextCnEl = document.getElementById('cal-next-cn');
      if (prevNumEl) prevNumEl.textContent = String(survivedDay).padStart(2, '0');
      if (prevCnEl) prevCnEl.textContent = `第 ${CN_NUM[survivedDay] ?? survivedDay} 日`;
      if (nextNumEl) nextNumEl.textContent = String(state.day).padStart(2, '0');
      if (nextCnEl) nextCnEl.textContent = `第 ${CN_NUM[state.day] ?? state.day} 日`;

      byId('dawn-next-badge').textContent = '通胜新页';
      byId('dawn-next-title').textContent = almanac.ganzhi;
      byId('dawn-next-yi').textContent = `${almanac.yi} · ${almanac.ji}`;
      byId('dawn-next-line').textContent = almanac.proverb;
      const previewTitleEl = document.getElementById('cal-preview-title');
      const previewYiEl = document.getElementById('cal-preview-yi');
      if (previewTitleEl) previewTitleEl.textContent = almanac.yi;
      if (previewYiEl) previewYiEl.textContent = almanac.ji;
      byId('dawn-confirm-label').textContent = '撕下旧黄历 · 迎明日开铺';

      dawnDialog.showModal();
      confirmBtn.focus({ preventScroll: true });
    },
    renderSystemShop(state: GameState) {
      lastSystemState = state;
      const inSite = state.phase === 'site';
      const unlocks = getSystemProgressUnlocks(state);
      const recog = computeRecognitionState(state);
      const recogLevel =
        unlocks.recognitionRevealed && recog.pct >= 75
          ? 'danger'
          : unlocks.recognitionRevealed && recog.pct >= 45
            ? 'watch'
            : 'calm';
      systemDialog.dataset.recogLevel = recogLevel;
      systemDialog.dataset.starve = state.ration === 0 ? 'true' : 'false';

      // 顶部状态徽标与网文「【叮】」实时播报
      const liveBadge = document.getElementById('system-live-badge');
      if (liveBadge) {
        if (state.ration === 0) {
          liveBadge.textContent = '断粮';
          liveBadge.dataset.tone = 'danger';
        } else if (recogLevel === 'danger') {
          liveBadge.textContent = '异动';
          liveBadge.dataset.tone = 'danger';
        } else if (state.h >= 12) {
          liveBadge.textContent = '阴重';
          liveBadge.dataset.tone = 'warn';
        } else if (state.endless) {
          liveBadge.textContent = '无尽';
          liveBadge.dataset.tone = 'endless';
        } else {
          liveBadge.textContent = '契约中';
          liveBadge.dataset.tone = 'ok';
        }
      }

      // 模块一：系统标题 + 时间周期 + 等级历练 + 承认度监控
      const lv = computeSystemLevel(state);
      if (revealedMaxLevel === null || lv.level < revealedMaxLevel) {
        revealedMaxLevel = lv.level;
        freshUnlockLevels.clear();
      } else if (lv.level > revealedMaxLevel) {
        for (let next = revealedMaxLevel + 1; next <= lv.level; next++) {
          freshUnlockLevels.add(next);
        }
        revealedMaxLevel = lv.level;
      }
      const cyclePill = document.getElementById('system-cycle-pill');
      if (cyclePill) {
        cyclePill.textContent = state.endless
          ? `无尽 · 第 ${state.day} 日`
          : state.maxDay <= 5
            ? `第 ${state.day}/${state.maxDay} 日`
            : `第 ${state.day} 日`;
      }
      const meritValEl = document.getElementById('system-merit-val');
      if (meritValEl) {
        meritValEl.textContent = String(state.pts);
      }
      const moodEl = document.getElementById('system-mood-meter');
      if (moodEl) {
        const barPct = Math.max(6, Math.min(100, unlocks.recognitionRevealed ? recog.pct : 12));
        const moodStateText = unlocks.recognitionRevealed
          ? `${recog.stageLabel} ${recog.pct}%`
          : recogLevel === 'danger'
            ? '反噬逼近'
            : state.h >= 8
              ? '躁动'
              : '平静';
        const moodTitle = unlocks.recognitionRevealed
          ? `阿契情绪与反噬监测（承认度 ${recog.pct}%）：${recog.glitchWhisper ?? recog.comment}`
          : `阿契情绪监测（防系统反噬）：${recog.comment}`;
        moodEl.innerHTML = `
          <div class="shm-cell shm-recog${recogLevel === 'danger' ? ' danger' : ''}" title="${moodTitle}">
            <div class="shm-row">
              <b>${unlocks.recognitionRevealed ? '契灵反噬' : '情绪监测'}</b>
              <strong>${moodStateText}</strong>
            </div>
            <i class="shm-bar" aria-hidden="true"><em style="width:${barPct}%"></em></i>
          </div>
        `;
      }
      const hostMetaEl = document.getElementById('system-host-meta');
      if (hostMetaEl) {
        const onLevelTab = activeSystemTab === 'level';
        hostMetaEl.innerHTML = `
          <button type="button" class="shm-level-btn${onLevelTab ? ' open' : ''}${lv.isMax ? ' max' : ''}" id="sys-level-toggle" aria-pressed="${onLevelTab}" title="点击切换至阿契等阶">
            <div class="shm-row">
              <span class="shm-lv-tag">Lv.${lv.level}</span>
              <strong class="shm-lv-title">${lv.title}</strong>
              <span class="shm-lv-exp">${lv.isMax ? '满阶' : `${lv.exp}/${lv.nextDef!.minExp}`}</span>
            </div>
            <i class="shm-lv-bar" aria-hidden="true"><em style="width:${lv.progressPct}%"></em></i>
          </button>
        `;
      }

      // 四大主功能页签按系统等级逐级显现（系统升级统一由左下角等级卡唤出）
      const tabNumerals = ['壹', '贰', '叁', '肆'];
      const tabsEl = byId('system-tabs');
      let visibleTabIdx = 0;
      tabsEl.querySelectorAll<HTMLButtonElement>('button[data-sys-tab]').forEach((btn) => {
        const tabId = btn.dataset.sysTab as SystemTabId | undefined;
        if (!tabId) return;
        const minLv = SYSTEM_TAB_UNLOCK_LEVELS[tabId];
        const unlocked = lv.level >= minLv;
        btn.hidden = !unlocked;
        btn.classList.toggle('sys-just-unlocked', unlocked && minLv > 1 && freshUnlockLevels.has(minLv));
        if (unlocked) {
          const idxEl = btn.querySelector<HTMLElement>('.sys-tab-idx');
          if (idxEl) idxEl.textContent = tabNumerals[visibleTabIdx] ?? String(visibleTabIdx + 1);
          visibleTabIdx += 1;
        }
      });
      if (lv.level < SYSTEM_TAB_UNLOCK_LEVELS[activeSystemTab]) {
        activeSystemTab = 'exchange';
      }
      setSystemTab(activeSystemTab);

      const drawerEl = document.getElementById('sys-level-drawer');
      if (drawerEl) {
        const infuseDisabled = inSite
          ? '现场禁用'
          : lv.isMax
            ? '已至满级'
            : state.pts < SYSTEM_EXP_INFUSE.costPts
              ? `需 ${SYSTEM_EXP_INFUSE.costPts} 功德`
              : '';
        const cardsHtml = SYSTEM_LEVELS.map((def) => {
          const isCurrent = def.level === lv.level;
          const isUnlocked = def.level <= lv.level;
          const justNew = freshUnlockLevels.has(def.level);
          if (!isUnlocked) {
            const widths = ['78%', '62%', '84%', '54%'];
            const rowCount = Math.min(4, Math.max(3, def.unlocks.length));
            const veilRows = Array.from(
              { length: rowCount },
              (_, i) => `<span class="sld-blur-line" style="width:${widths[i % widths.length]}"></span>`
            ).join('');
            return `<div class="sld-card locked" aria-label="Lv.${def.level} 需历练 ${def.minExp}">
              <div class="sld-card-top">
                <span class="sld-lv">Lv.${def.level}</span>
                <i class="sld-state sld-req">历练 ${def.minExp}</i>
              </div>
              <div class="sld-blur-body" aria-hidden="true">
                <div class="sld-blur-lines">${veilRows}</div>
                <span class="sld-blur-mist"></span>
              </div>
            </div>`;
          }
          const statusLabel = isCurrent ? '当前阶位' : '已启封';
          return `<div class="sld-card${isCurrent ? ' current' : ' unlocked'}${justNew ? ' sys-just-unlocked' : ''}">
            <div class="sld-card-top">
              <span class="sld-lv">Lv.${def.level}</span>
              <strong>${def.title}</strong>
              <i class="sld-state">${statusLabel}</i>
            </div>
            <p class="sld-facade"><b>铺面 · ${def.facadeTitle}</b><span>${def.facadeNote}</span></p>
            <ul class="sld-unlocks">${def.unlocks.map((u) => `<li>${u}</li>`).join('')}</ul>
          </div>`;
        }).join('');

        const revealedRules = YONGAN_SHOP_RULES.filter((r) => isRuleRevealed(state, r));
        const rulesSectionHtml =
          revealedRules.length > 0
            ? `<section class="sld-rules-sec" aria-label="永安铁律">
                <div class="ch-sec-head">
                  <h4>永安铁律</h4>
                  <span>${revealedRules.length} 条</span>
                </div>
                <div class="ch-rules-grid">
                  ${revealedRules
                    .map(
                      (r) => `<article class="intel-rule-card${freshUnlockLevels.has(r.minLevel) ? ' sys-just-unlocked' : ''}">
                        <div class="intel-rc-head">
                          <span class="intel-rc-num">${r.num}</span>
                          <h4>${r.title}</h4>
                        </div>
                        <p class="intel-rc-body">${r.rule}</p>
                        <p class="intel-rc-warn">※ ${r.warning}</p>
                      </article>`
                    )
                    .join('')}
                </div>
              </section>`
            : '';

        drawerEl.innerHTML = `
          ${
            lv.isMax
              ? ''
              : `<div class="sld-head sld-head-compact">
                  <button type="button" class="sld-infuse-btn" data-action="sys_infuse_exp" data-card-title="凝火升阶" ${infuseDisabled ? 'disabled' : ''}>
                    ${infuseDisabled || `凝火升阶 · ${SYSTEM_EXP_INFUSE.costPts} 功德`}
                  </button>
                </div>`
          }
          <div class="sld-grid">${cardsHtml}</div>
          ${rulesSectionHtml}
        `;
      }

      const statusEl = document.getElementById('system-shop-status');
      if (statusEl) {
        statusEl.innerHTML = '';
      }

      byId('system-quests').innerHTML = state.dailyQuests
        .map(
          (q) =>
            `<li class="${q.done ? 'quest-done' : ''}" title="${q.detail}">
              <span class="sq-mark">${q.done ? '✓' : '○'}</span>
              <strong>${q.title.replace(/^[^·]+·\s*/, '')}</strong>
              ${q.done ? '' : `<b>+${q.rewardPts}</b>`}
            </li>`
        )
        .join('');

      const buildShopCard = (opts: {
        actionId: string;
        categoryClass: 'survival' | 'talisman' | 'upgrade';
        title: string;
        detail: string;
        effectTags: string[];
        icon: ShopIconKind;
        priceText: string;
        ownedText?: string;
        levelTag?: string;
        justUnlocked?: boolean;
        ctaText: string;
        highlight?: boolean;
        ownedStamp?: string;
        disabledReason?: string;
      }) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = [
          'shop-card',
          `cat-${opts.categoryClass}`,
          opts.highlight ? 'urgent-card' : '',
          opts.ownedStamp ? 'owned-card' : '',
          opts.justUnlocked ? 'sys-just-unlocked' : ''
        ]
          .filter(Boolean)
          .join(' ');
        btn.dataset.action = opts.actionId;
        btn.dataset.cardTitle = opts.title;
        btn.title = opts.detail;
        btn.disabled = Boolean(opts.disabledReason);

        const shortEffect = opts.effectTags.slice(0, 2).join(' · ');
        btn.innerHTML = `<div class="sc-emblem">${SHOP_ITEM_ICONS[opts.icon]}</div>
          <div class="sc-main">
            <div class="sc-title-row">
              <strong class="sc-title">${opts.title}</strong>
              ${opts.justUnlocked ? '<span class="sc-new-pill">新</span>' : ''}
              ${opts.ownedText ? `<span class="sc-owned">${opts.ownedText}</span>` : ''}
            </div>
            <p class="sc-desc">${shortEffect}</p>
          </div>
          <div class="sc-side">
            <span class="sc-price">${opts.priceText}</span>
            <span class="sc-cta">${opts.disabledReason ? opts.disabledReason : opts.ctaText}</span>
          </div>
          ${opts.ownedStamp ? `<span class="sc-stamp">${opts.ownedStamp}</span>` : ''}`;
        return btn;
      };

      const survivalCards = SYSTEM_SUPPLIES.filter(
        (s) => s.category === 'survival' && (!s.endlessOnly || state.endless) && lv.level >= s.minLevel
      ).map((sup) => {
        const costM = sup.costM ?? 0;
        const reason = inSite
          ? '现场禁用'
          : state.pts < sup.costPts
            ? '功德不足'
            : costM > 0 && state.m < costM
              ? '现金不足'
              : '';
        return buildShopCard({
          actionId: sup.id,
          categoryClass: 'survival',
          title: sup.shortTitle,
          detail: sup.detail,
          effectTags: sup.effectTags,
          icon: sup.icon,
          levelTag: sup.minLevel > 1 ? `Lv.${sup.minLevel}` : undefined,
          justUnlocked: freshUnlockLevels.has(sup.minLevel),
          priceText: costM > 0 ? `${sup.costPts}功德 + ${costM}现` : `${sup.costPts} 功德`,
          ctaText: sup.endlessOnly ? '供奉' : '兑换',
          highlight: sup.id === 'sys_ration_1' && state.ration === 0 && !reason,
          disabledReason: reason
        });
      });

      const talismanCards = SYSTEM_SUPPLIES.filter(
        (s) => s.category === 'talisman' && (!s.endlessOnly || state.endless) && lv.level >= s.minLevel
      ).map((sup) => {
        const actualCostPts = sup.id === 'sys_ward_doll' ? getWardDollCost(state) : sup.costPts;
        const count =
          sup.id === 'sys_talisman'
            ? state.items.talisman
            : sup.id === 'sys_extra_turn'
              ? state.items.extraTurnCharm ?? 0
              : state.items.wardDoll;
        const atCap = sup.id === 'sys_extra_turn' && count >= 2;
        const reason = atCap
          ? '已满 2 张'
          : inSite
            ? '现场禁用'
            : state.pts < actualCostPts
              ? '功德不足'
              : '';
        return buildShopCard({
          actionId: sup.id,
          categoryClass: 'talisman',
          title: sup.shortTitle,
          detail: sup.detail,
          effectTags: sup.effectTags,
          icon: sup.icon,
          levelTag: sup.minLevel > 1 ? `Lv.${sup.minLevel}` : undefined,
          justUnlocked: freshUnlockLevels.has(sup.minLevel),
          priceText: `${actualCostPts} 功德`,
          ownedText: sup.id === 'sys_extra_turn' ? `${count}/2` : `×${count}`,
          ctaText: '兑换',
          disabledReason: reason
        });
      });

      const upgradeCards = SHOP_UPGRADES.filter(
        (upg) => lv.level >= upg.minLevel || state.upgrades.includes(upg.id)
      )
        .sort((a, b) => a.minLevel - b.minLevel)
        .map((upg) => {
          const owned = state.upgrades.includes(upg.id);
          const reason = owned
            ? '已装配'
            : inSite
              ? '现场禁用'
              : state.pts < upg.costPts
                ? '功德不足'
                : state.m < upg.costM
                  ? '现金不足'
                  : '';
          return buildShopCard({
            actionId: `upg_${upg.id}`,
            categoryClass: 'upgrade',
            title: upg.shortTitle,
            detail: upg.detail,
            effectTags: upg.effectTags,
            icon: upg.icon,
            levelTag: `Lv.${upg.minLevel}`,
            justUnlocked: !owned && freshUnlockLevels.has(upg.minLevel),
            priceText: `${upg.costPts}功德 + ${upg.costM}现`,
            ctaText: '装配',
            ownedStamp: owned ? '已装' : undefined,
            disabledReason: reason
          });
        });

      const toolCards = INSPECTION_TOOLS.filter(
        (tool) => lv.level >= tool.minLevel || Boolean(state.unlockedTools?.includes(tool.id))
      )
        .sort((a, b) => a.minLevel - b.minLevel)
        .map((tool) => {
          const owned = Boolean(state.unlockedTools?.includes(tool.id));
          const reason = owned
            ? '已入柜'
            : inSite
              ? '现场禁用'
              : state.pts < tool.costPts
                ? '功德不足'
                : state.m < tool.costM
                  ? '现金不足'
                  : '';
          return buildShopCard({
            actionId: `tool_${tool.id}`,
            categoryClass: 'talisman',
            title: tool.shortTitle,
            detail: tool.detail,
            effectTags: tool.effectTags,
            icon: tool.id,
            levelTag: `Lv.${tool.minLevel}`,
            justUnlocked: !owned && freshUnlockLevels.has(tool.minLevel),
            priceText: `${tool.costPts}功德 + ${tool.costM}现`,
            ctaText: '请入',
            ownedStamp: owned ? '已备' : undefined,
            disabledReason: reason
          });
        });

      byId('system-survival').replaceChildren(...survivalCards);
      byId('system-talisman').replaceChildren(...talismanCards);
      byId('system-upgrades').replaceChildren(...upgradeCards);

      const upgradesSection = byId('system-upgrades').closest<HTMLElement>('.sys-block');
      if (upgradesSection) upgradesSection.hidden = upgradeCards.length === 0;

      const toolsEl = document.getElementById('system-tools');
      if (toolsEl) {
        toolsEl.replaceChildren(...toolCards);
        const toolsSection = toolsEl.closest<HTMLElement>('.sys-block');
        if (toolsSection) toolsSection.hidden = toolCards.length === 0;
      }

      const hasFacilities = upgradeCards.length > 0 || toolCards.length > 0;
      const facilitiesBtn = systemDialog.querySelector<HTMLButtonElement>('#sys-exchange-subtabs [data-ex-sub="facilities"]');
      if (facilitiesBtn) {
        facilitiesBtn.hidden = !hasFacilities;
        facilitiesBtn.classList.toggle('sys-just-unlocked', hasFacilities && freshUnlockLevels.has(2));
      }
      if (!hasFacilities && activeExchangeSub === 'facilities') {
        setExchangeSubtab('supplies');
      } else {
        setExchangeSubtab(activeExchangeSub);
      }

      setSystemTab(activeSystemTab);
      systemPanel.render(state, freshUnlockLevels);
      systemHooks.onSyncRoster?.(state);
    },
    renderLedger(state: GameState) {
      if (!ledgerDialog.open) {
        ledgerViewDay = state.day;
      }
      renderLedgerPage(state);
    }
  };
}
