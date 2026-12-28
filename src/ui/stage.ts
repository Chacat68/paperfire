import type { ActionOption, CardIconKind, GameState, StageView } from '../data/types';
import { isNightPhase } from '../engine';
import { t } from '../i18n';

const CARD_ICONS: Record<CardIconKind, string> = {
  lantern: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 2v3M8 5h8M7 9c0-2.2 2.2-4 5-4s5 1.8 5 4v5c0 2.2-2.2 4-5 4s-5-1.8-5-4V9Z"/><path d="M12 5v13M9 18h6M12 18v4"/></svg>',
  horse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 10 9 5l3 2 2-3 2 5 3 2v4h-2l1 5h-2l-1-4h-5l-1 4H7l1-5H5v-5Z"/><circle cx="9.5" cy="8.5" r=".8" fill="currentColor"/></svg>',
  charm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="1"/><path d="M9 7h6M12 7v10M9.5 11.5h5M10 15h4"/></svg>',
  plaque: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7 20V7l5-4 5 4v13H7Z"/><path d="M12 8v8M9.5 11h5"/></svg>',
  doll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="6.5" r="3"/><path d="M7 20l1.5-8.5L6 10l3-1h6l3 1-2.5 1.5L17 20H7Z"/></svg>',
  umbrella: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 13a9 9 0 0 1 18 0H3Z"/><path d="M12 4v14a2 2 0 0 1-4 0"/></svg>',
  ledger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4Z"/><path d="M8.5 4v16M11.5 9h4.5M11.5 13h4.5"/></svg>',
  bride: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7 6h10l2 9H5l2-9Z"/><path d="M9 6V4h6v2M7 15l-1 5h12l-1-5"/></svg>',
  mirror: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="10" r="6"/><path d="M12 16v5M9.5 8.5l5 3"/></svg>',
  deity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 8h12l-1 9-5 3-5-3-1-9Z"/><path d="M8 8V4h8v4M9.5 12h1.5M13 12h1.5"/></svg>',
  opera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><ellipse cx="12" cy="12" rx="6" ry="7.5"/><path d="M8 4 5 2M16 4l3-2M9 11h2M13 11h2M10 15.5h4"/></svg>',
  supply: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 9 12 5l8 4-8 4-8-4Z"/><path d="M4 13l8 4 8-4M4 17l8 4 8-4"/></svg>',
  clinic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/></svg>',
  tailor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 19 19 5M14 5h5v5"/><path d="M6 9c2 0 4 2 4 4s-2 4-4 4"/></svg>',
  scissors: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="7" cy="7.5" r="2.5"/><circle cx="7" cy="16.5" r="2.5"/><path d="M9.2 8.8 19 16M9.2 15.2 19 8"/></svg>',
  rumor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 6h14v10H9l-4 3V6Z"/><path d="M8.5 10h7M8.5 13h4.5"/></svg>',
  broom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M15 4 9 13M6 12l6 4-3 5-6-3 3-6Z"/><path d="M17 16c0-1.5 1-2.5 0-4M20 15c0-1.5 1-2.5 0-4"/></svg>',
  helper: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/></svg>',
  wash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 5h14v14H5Z"/><path d="M8 16 16 8M8 8l8 8"/></svg>',
  rest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M18 14.5A6.5 6.5 0 0 1 9.5 6a6.5 6.5 0 1 0 8.5 8.5Z"/></svg>',
  teahouse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 11h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-4Z"/><path d="M16 12h2a2.5 2.5 0 0 1 0 5h-2M8 7c0-1.5 1-2 1-3M12 7c0-1.5 1-2 1-3"/></svg>',
  bookstore: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 5h6.5a2.5 2.5 0 0 1 2.5 2.5V20a2 2 0 0 0-2-2H4V5Z"/><path d="M20 5h-6.5A2.5 2.5 0 0 0 11 7.5V20a2 2 0 0 1 2-2h7V5Z"/></svg>',
  shrine: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 9 12 4l9 5H3Z"/><path d="M6 9v10M18 9v10M10 19v-5h4v5M4 19h16"/></svg>'
};

const CONTROL_ICONS: Record<string, string> = {
  night: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="4" y="8" width="10" height="7.5" rx="1"/><path d="M6.5 8V5.8a2.5 2.5 0 0 1 5 0V8"/><circle cx="9" cy="11.8" r="1" fill="currentColor"/></svg>',
  open_street: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 15V4.5l6-2v12.5M9 15V4.5l6 2V15M2 15h14"/><circle cx="7" cy="9.5" r=".8" fill="currentColor"/></svg>',
  skip_dialogue: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 5.5 9 9l-5 3.5V5.5ZM9.5 5.5 14.5 9l-5 3.5V5.5Z"/></svg>',
  skip_night_dialogue: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 5.5 9 9l-5 3.5V5.5ZM9.5 5.5 14.5 9l-5 3.5V5.5Z"/></svg>',
  pass_day: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3.5 9h10M9.5 5l4 4-4 4"/><path d="M14.5 5v8"/></svg>',
  trigger_max_ending: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="M9 5.2v7.6M5.2 9h7.6"/></svg>',
  skip: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 9h12M6 4v10M12 4v10"/></svg>',
  dawn: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 13h12M9 4v2.2M5 6.5l1.5 1.5M13 6.5 11.5 8"/><path d="M5.5 13a3.5 3.5 0 0 1 7 0"/></svg>',
  street_go_back: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4.5 9h9M9.5 5l4 4-4 4"/></svg>',
  street_go_front: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M13.5 9h-9M8.5 5l-4 4 4 4"/></svg>',
  return_to_shop: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M11.5 4.5 7 9l4.5 4.5"/><path d="M7 9h7.5"/></svg>',
  leave_street_shop: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M11.5 4.5 7 9l4.5 4.5"/><path d="M7 9h7.5"/></svg>',
  back_to_orders: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M11.5 4.5 7 9l4.5 4.5"/></svg>',
  back_to_night_board: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M11.5 4.5 7 9l4.5 4.5"/></svg>',
  replay_dialogue: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4.5 9a4.5 4.5 0 1 1 1.3 3.2"/><path d="M4.5 5.5v3.5H8"/></svg>',
  replay_night_dialogue: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4.5 9a4.5 4.5 0 1 1 1.3 3.2"/><path d="M4.5 5.5v3.5H8"/></svg>'
};

function bindMoveHighlight(
  button: HTMLButtonElement,
  move: ActionOption,
  onHighlight?: (actionId: string, active: boolean) => void
) {
  if (!move.reason && onHighlight) {
    button.addEventListener('pointerenter', () => onHighlight(move.id, true));
    button.addEventListener('pointerleave', () => onHighlight(move.id, false));
    button.addEventListener('focus', () => onHighlight(move.id, true));
    button.addEventListener('blur', () => onHighlight(move.id, false));
  }
}

function isSiteSupportMove(move: ActionOption): boolean {
  return (
    move.id.startsWith('skill-') ||
    move.id === 'use-ward-doll' ||
    move.id === 'use-talisman' ||
    move.id === 'use-extra-turn' ||
    move.id.startsWith('use-card-') ||
    move.id === 'helper-assist' ||
    move.id === 'use-paper'
  );
}

function inferActionCardTag(move: ActionOption, inSite = false): string {
  if (move.badge) return move.badge;
  if (inSite) {
    if (move.id === 'burn-five-diaries') return t('stage.tag.breakPact');
    if (move.skill && move.id.startsWith('skill-')) return t(move.title.startsWith('秘') ? 'stage.tag.secretSkill' : 'stage.tag.skill');
    if (move.id === 'deliver' || move.id === 'seal') return t('stage.tag.deliver');
    if (move.id === 'helper-assist') return t('stage.tag.helper');
    if (move.id.startsWith('use-card-')) return t('stage.tag.favor');
    if (move.id === 'use-paper') return t('stage.tag.suppress');
    if (move.id === 'use-ward-doll' || move.id === 'use-talisman' || move.id === 'use-extra-turn') return t('stage.tag.artifact');
    if (move.danger) return t('stage.tag.risky');
    return t('stage.tag.rite');
  }
  if (move.skill) return t(move.title.startsWith('秘') ? 'stage.tag.secretSkill' : 'stage.tag.skill');
  if (move.danger) return t('stage.tag.risky');
  if (move.id.startsWith('craft_ritual_')) return t('stage.tag.ritual');
  if (move.id.startsWith('craft_fine_')) return t('stage.tag.fine');
  if (move.id.startsWith('craft_rush_')) return t('stage.tag.rush');
  if (move.id.startsWith('craft_std_')) return t('stage.tag.standard');
  if (move.id.startsWith('accept_later_')) return t('stage.tag.defer');
  if (move.id.startsWith('extend_day_')) return t('stage.tag.extend');
  if (move.id.startsWith('decline_day_')) return t('stage.tag.decline');
  if (move.id.startsWith('defer_night_')) return t('stage.tag.postpone');
  if (move.id.startsWith('inspect_')) return t('stage.tag.inspect');
  if (move.id.startsWith('accept_night_')) return t('stage.tag.accept');
  if (move.id.startsWith('reject_night_')) return t('stage.tag.reject');
  if (move.id === 'advance_dialogue' || move.id === 'advance_night_dialogue') return t('stage.tag.reply');
  if (move.id.startsWith('chat_street_')) return t('stage.tag.chat');
  if (move.id.startsWith('supply_') || move.id.startsWith('incense_')) return t('stage.tag.trade');
  if (move.id === 'inquire_liu') return t('stage.tag.askTaboo');
  if (move.id === 'prepare_strip' || move.id === 'craft_talisman') return t('stage.tag.prep');
  if (move.id.startsWith('explore_') || move.id === 'calm_rumor') return t('stage.tag.story');
  if (move.id.startsWith('use-')) return t('stage.tag.artifact');
  if (move.primary) return t('stage.tag.primary');
  return t('stage.tag.action');
}

function classifyDetailChipTone(text: string): 'cost' | 'gain' | 'pts' | 'warn' | '' {
  if (/阴气[+＋]|把柄[+＋]|夜局面[+＋]|局面[+＋]|破忌|切勿误触|胆量[−\-]|Yin[+＋]|Pressure[+＋]|Leverage[+＋]/i.test(text)) return 'warn';
  if (/功德|纸火|信任[+＋]|人情[+＋]|Merit|Trust[+＋]|Favor[+＋]/i.test(text)) return 'pts';
  if (/现[+＋]|尾款[+＋]|局面[−\-]|阴气[−\-]|免耗|免料|免扣|零消耗|自带|Cash[+＋]|Pressure[−\-]|Yin[−\-]|Free|BYO/i.test(text)) return 'gain';
  if (/[−\-]\d|×\d|工时|纸料|料|Hrs|Paper/i.test(text)) return 'cost';
  return '';
}

function makeActionCard(
  move: ActionOption,
  key: string,
  onHighlight?: (actionId: string, active: boolean) => void,
  opts?: { inSite?: boolean; supportGroup?: boolean }
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = [
    'move',
    'action-card',
    move.primary ? 'main' : '',
    move.skill ? 'skill-move' : '',
    move.id.startsWith('chat_street_') ? 'chat-move' : '',
    move.visited ? 'visited-move' : '',
    move.danger ? 'danger' : '',
    opts?.supportGroup ? 'site-support-card' : ''
  ]
    .filter(Boolean)
    .join(' ');
  button.dataset.action = move.id;
  button.disabled = Boolean(move.reason);

  if (key) {
    button.dataset.key = key;
    button.setAttribute('aria-keyshortcuts', key);
  }

  const head = document.createElement('div');
  head.className = 'ac-head';
  const tag = document.createElement('span');
  tag.className = 'oc-tag ac-tag';
  tag.textContent = inferActionCardTag(move, Boolean(opts?.inSite));
  head.append(tag);

  if (move.reason) {
    const lock = document.createElement('span');
    lock.className = 'ac-lock';
    lock.textContent = move.reason;
    head.append(lock);
  }

  const body = document.createElement('div');
  body.className = 'ac-body';
  const title = document.createElement('strong');
  title.className = 'ac-title';
  title.textContent = move.title;
  body.append(title);

  const foot = document.createElement('div');
  foot.className = 'ac-foot';
  const rawParts = (move.detail ?? '')
    .split(/\s*·\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  const allShortChips = rawParts.length > 0 && rawParts.every((p) => p.length <= 12);
  if (allShortChips) {
    foot.classList.add('oc-stats', 'ac-chips');
    for (const part of rawParts) {
      const chip = document.createElement('span');
      const tone = classifyDetailChipTone(part);
      chip.className = `oc-chip${tone ? ` tone-${tone}` : ''}`;
      chip.textContent = part;
      foot.append(chip);
    }
  } else if (move.detail) {
    const note = document.createElement('p');
    note.className = 'ac-note';
    note.textContent = move.detail;
    foot.append(note);
  }

  button.append(head, body, foot);
  bindMoveHighlight(button, move, onHighlight);
  return button;
}

export function makeActionButton(
  move: ActionOption,
  key: string,
  onHighlight?: (actionId: string, active: boolean) => void
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = [
    'move',
    move.primary ? 'main' : '',
    move.skill ? 'skill-move' : '',
    move.id.startsWith('chat_street_') ? 'chat-move' : '',
    move.danger ? 'danger' : '',
    move.presentation === 'control' ? 'ctrl-btn' : ''
  ]
    .filter(Boolean)
    .join(' ');
  button.dataset.action = move.id;
  button.disabled = Boolean(move.reason);

  if (key) {
    button.dataset.key = key;
    button.setAttribute('aria-keyshortcuts', key);
  }

  const iconSvg = move.presentation === 'control' ? CONTROL_ICONS[move.id] : undefined;
  if (iconSvg) {
    const wrap = document.createElement('span');
    wrap.className = 'ctrl-title-row';
    wrap.innerHTML = iconSvg;
    const title = document.createElement('strong');
    title.textContent = move.title;
    wrap.append(title);
    if (move.reason) {
      const detail = document.createElement('small');
      detail.textContent = move.reason;
      button.append(wrap, detail);
    } else {
      button.append(wrap);
    }
  } else {
    const title = document.createElement('strong');
    title.textContent = move.badge ? `【${move.badge}】${move.title}` : move.title;
    const detailText = move.reason ? move.reason : move.detail;
    if (detailText) {
      const detail = document.createElement('small');
      detail.textContent = detailText;
      button.append(title, detail);
    } else {
      button.append(title);
    }
  }

  bindMoveHighlight(button, move, onHighlight);
  return button;
}

function makeOrderCard(
  move: ActionOption,
  key: string,
  onHighlight?: (actionId: string, active: boolean) => void
): HTMLButtonElement {
  const meta = move.card!;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = [
    'order-card',
    meta.kind === 'night_order'
      ? 'night-card'
      : meta.kind === 'street_spot'
        ? 'street-card'
        : meta.kind === 'shop_chore'
          ? 'shop-card-item'
          : 'day-card',
    move.primary ? 'featured' : '',
    meta.statusStamp ? 'stamped' : ''
  ]
    .filter(Boolean)
    .join(' ');
  button.dataset.action = move.id;
  button.disabled = Boolean(move.reason);

  if (key) {
    button.dataset.key = key;
    button.setAttribute('aria-keyshortcuts', key);
  }

  const head = document.createElement('div');
  head.className = 'oc-head';
  const tag = document.createElement('span');
  tag.className = 'oc-tag';
  tag.textContent = meta.tag;
  head.append(tag);

  if (meta.timeMeta && meta.timeMeta.length > 0) {
    const timeWrap = document.createElement('div');
    timeWrap.className = 'oc-time-group';
    for (const tm of meta.timeMeta) {
      const pill = document.createElement('span');
      pill.className = `oc-time-pill${tm.tone ? ` tone-${tm.tone}` : ''}`;
      pill.textContent = tm.text;
      timeWrap.append(pill);
    }
    head.append(timeWrap);
  }

  const iconWrap = document.createElement('span');
  iconWrap.className = 'oc-icon';
  iconWrap.innerHTML = CARD_ICONS[meta.icon] ?? CARD_ICONS.lantern;
  head.append(iconWrap);

  const body = document.createElement('div');
  body.className = 'oc-body';
  const title = document.createElement('strong');
  title.className = 'oc-title';
  title.textContent = move.title;
  body.append(title);
  if (meta.kind !== 'night_order' && meta.client && meta.client !== move.title) {
    const client = document.createElement('span');
    client.className = 'oc-client';
    client.textContent = meta.client;
    body.append(client);
  }

  const stats = document.createElement('div');
  stats.className = 'oc-stats';
  for (const st of meta.stats) {
    const chip = document.createElement('span');
    chip.className = `oc-chip${st.tone ? ` tone-${st.tone}` : ''}`;
    chip.textContent = `${st.label}${st.value}`;
    stats.append(chip);
  }

  button.append(head, body, stats);

  if (meta.statusStamp) {
    const stamp = document.createElement('span');
    stamp.className = `oc-stamp${move.reason ? ' done' : ''}`;
    stamp.textContent = meta.statusStamp;
    button.append(stamp);
  }

  bindMoveHighlight(button, move, onHighlight);
  return button;
}

export function renderStage(
  stageEl: HTMLElement,
  state: GameState,
  screen: StageView,
  _isSceneInteractive: boolean,
  onHighlight: (actionId: string, active: boolean) => void
): Map<string, ActionOption> {
  const nighttime = isNightPhase(state.phase);
  const inSite = state.phase === 'site';
  const isOutcomePhase = state.phase === 'end' || state.phase === 'bad_end';
  const inStreet = state.phase === 'day' && state.dayTab === 'street';

  // 统一所有阶段进入固定三段式外框：顶栏(36px) + 主交互区(左主槽+右固定196px控制槽) + 底栏常驻反馈(24px)
  const siteControlIds = new Set(['press', 'flee']);
  const availableMoves = screen.moves.filter((m) => !m.reason);
  const lockedMoves = screen.moves.filter((m) => Boolean(m.reason));
  const orderedMoves = inSite ? [...availableMoves, ...lockedMoves] : screen.moves;

  const cardMoves = orderedMoves.filter((m) => m.presentation === 'card' && m.card);
  const hasCards = cardMoves.length > 0;
  const controlMoves = isOutcomePhase
    ? orderedMoves
    : inSite
      ? orderedMoves.filter((m) => siteControlIds.has(m.id))
      : orderedMoves.filter((m) => m.presentation === 'control');
  const normalMoves = isOutcomePhase
    ? []
    : orderedMoves.filter(
        (m) =>
          m.presentation !== 'card' &&
          m.presentation !== 'control' &&
          !(inSite && siteControlIds.has(m.id))
      );

  const stampChar =
    state.phase === 'bad_end'
      ? t('stage.stamp.badEnd')
      : state.phase === 'end'
        ? t('stage.stamp.end')
        : state.phase === 'settle'
          ? t('stage.stamp.settle')
          : inSite
            ? t('stage.stamp.site')
            : inStreet
              ? t('stage.stamp.street')
              : nighttime
                ? t('stage.stamp.night')
                : t('stage.stamp.day');

  const hasDialogue = Boolean(screen.dialogue);

  const isAlertNotice = Boolean(
    screen.notice &&
      /(系统侦测警示|听声辨影|识破破绽|崩断示警|照出破绽|口粮告急|生存警报|待办提醒|顶格高压|余波｜|Flaw Spotted|Alert|Low Rations)/i.test(
        screen.notice
      )
  );

  // 正在逐句听客（未讲完）且尚未勘验、或履约现场（已由顶部 #encounter-hud 展示禁忌）时不占用 deck-tip；
  // 其余阶段（含对话中途弹红线/照铜镜后的即时勘验反馈）均正常展示！
  const hasMidDialogueInspect = Boolean(
    screen.notice &&
      (screen.notice.includes('红线墨斗') ||
        screen.notice.includes('破旧铜镜') ||
        screen.notice.includes('Red Thread') ||
        screen.notice.includes('Bronze Mirror'))
  );
  const isListeningMidDialogue = Boolean(screen.dialogue && !screen.dialogue.finished && !hasMidDialogueInspect);
  const tipText = isOutcomePhase
    ? screen.notice ?? ''
    : inSite || isListeningMidDialogue
      ? ''
      : screen.notice ?? '';

  const rawFeedback =
    state.phase === 'settle'
      ? state.message && state.message !== state.lastSettleSummary
        ? state.message
        : state.lastSettleSummary || state.message
      : state.message;
  const fbText =
    isOutcomePhase || inSite || !hasDialogue || inStreet || state.phase === 'settle'
      ? rawFeedback && rawFeedback !== tipText
        ? rawFeedback
        : ''
      : '';

  const siteRiteMoves = inSite
    ? [
        ...normalMoves.filter((m) => !isSiteSupportMove(m) && !m.reason),
        ...normalMoves.filter((m) => !isSiteSupportMove(m) && Boolean(m.reason))
      ]
    : [];
  const siteSupportMoves = inSite
    ? [
        ...normalMoves.filter((m) => isSiteSupportMove(m) && !m.reason),
        ...normalMoves.filter((m) => isSiteSupportMove(m) && Boolean(m.reason))
      ]
    : [];
  const useSiteGroups = inSite && siteRiteMoves.length > 0 && siteSupportMoves.length > 0;
  const inStreetBooth = inStreet && Boolean(state.activeStreetShop);
  const shopBusinessMoves = inStreetBooth
    ? normalMoves.filter((m) => !m.id.startsWith('chat_street_'))
    : [];
  const shopChatMoves = inStreetBooth
    ? normalMoves.filter((m) => m.id.startsWith('chat_street_'))
    : [];
  const useShopBoothGroups = inStreetBooth && shopBusinessMoves.length > 0 && shopChatMoves.length > 0;
  const shopBusinessLabel =
    state.activeStreetShop === 'grocery' ||
    state.activeStreetShop === 'clinic' ||
    state.activeStreetShop === 'incense'
      ? t('stage.groupTrade')
      : t('stage.groupBusiness');
  const riteAvailCount = siteRiteMoves.filter((m) => !m.reason).length;
  const supportAvailCount = siteSupportMoves.filter((m) => !m.reason).length;

  const badgeRightText = inSite
    ? useSiteGroups
      ? t('stage.badgeGrouped', {
          riteAvail: riteAvailCount,
          riteTotal: siteRiteMoves.length,
          supAvail: supportAvailCount,
          supTotal: siteSupportMoves.length
        })
      : t('stage.badgeAvail', { count: availableMoves.length })
    : '';

  const stageHeading =
    screen.dialogue && !inStreet && state.phase !== 'settle'
      ? nighttime
        ? t('stage.headingNightListen')
        : t('stage.headingDayListen')
      : screen.title;

  stageEl.innerHTML = `<div class="deck-shell">
    <div class="deck-bar">
      <div class="deck-bar-left">
        <span class="phase-stamp${inSite ? ' site' : inStreet ? ' street' : ''}" aria-hidden="true">${stampChar}</span>
        <h2 id="stage-title" tabindex="-1"></h2>
        <p id="stage-description" class="deck-tip${isAlertNotice ? ' alert-tip' : ''}"></p>
      </div>
      ${badgeRightText ? `<span class="deck-bar-badge">${badgeRightText}</span>` : ''}
    </div>
    <div class="deck-main with-controls" id="actions">
      <div class="deck-primary" id="deck-primary">
        ${
          isOutcomePhase
            ? '<div class="outcome-panel" id="outcome-panel"></div>'
            : hasCards
              ? '<div class="card-hand" id="card-hand"></div>'
              : '<div class="actions" id="normal-actions"></div>'
        }
      </div>
      <div class="deck-controls" id="deck-controls"></div>
    </div>
    <p id="feedback" class="feedback deck-feedback" role="status" tabindex="-1"${fbText ? '' : ' hidden'}></p>
  </div>`;

  const titleEl = stageEl.querySelector<HTMLElement>('#stage-title')!;
  const descEl = stageEl.querySelector<HTMLElement>('#stage-description')!;
  const fbEl = stageEl.querySelector<HTMLElement>('#feedback')!;
  titleEl.textContent = stageHeading;
  descEl.textContent = tipText;
  descEl.hidden = !tipText;
  fbEl.textContent = fbText;
  fbEl.hidden = !fbText;

  let shortcut = 0;
  if (isOutcomePhase) {
    const outEl = stageEl.querySelector<HTMLElement>('#outcome-panel')!;
    const p = document.createElement('p');
    p.className = 'lede';
    p.textContent = screen.description;
    outEl.replaceChildren(p);
  } else if (hasCards) {
    const handEl = stageEl.querySelector<HTMLElement>('#card-hand')!;
    handEl.replaceChildren(
      ...cardMoves.map((move) => makeOrderCard(move, move.reason ? '' : String(++shortcut), onHighlight))
    );
  } else {
    const normalEl = stageEl.querySelector<HTMLElement>('#normal-actions')!;
    normalEl.className =
      useSiteGroups || useShopBoothGroups ? 'actions action-card-hand site-grouped' : 'actions action-card-hand';
    const makeGroupPill = (label: string, cls: string) => {
      const pill = document.createElement('span');
      pill.className = `site-group-pill ${cls}`;
      pill.setAttribute('aria-hidden', 'true');
      pill.textContent = label;
      return pill;
    };
    if (useSiteGroups) {
      const nodes: HTMLElement[] = [
        makeGroupPill(t('stage.groupRite'), 'group-rite'),
        ...siteRiteMoves.map((move) =>
          makeActionCard(move, move.reason ? '' : String(++shortcut), onHighlight, { inSite: true })
        ),
        makeGroupPill(t('stage.groupSupport'), 'group-support'),
        ...siteSupportMoves.map((move) =>
          makeActionCard(move, move.reason ? '' : String(++shortcut), onHighlight, {
            inSite: true,
            supportGroup: true
          })
        )
      ];
      normalEl.replaceChildren(...nodes);
    } else if (useShopBoothGroups) {
      const nodes: HTMLElement[] = [
        makeGroupPill(shopBusinessLabel, 'group-rite'),
        ...shopBusinessMoves.map((move) =>
          makeActionCard(move, move.reason ? '' : String(++shortcut), onHighlight, { inSite: false })
        ),
        makeGroupPill(t('stage.groupChat'), 'group-support'),
        ...shopChatMoves.map((move) =>
          makeActionCard(move, move.reason ? '' : String(++shortcut), onHighlight, { inSite: false })
        )
      ];
      normalEl.replaceChildren(...nodes);
    } else {
      normalEl.replaceChildren(
        ...normalMoves.map((move) =>
          makeActionCard(move, move.reason ? '' : String(++shortcut), onHighlight, { inSite })
        )
      );
    }
  }

  const ctrlEl = stageEl.querySelector<HTMLElement>('#deck-controls')!;
  const ctrlNodes = controlMoves.map((move) =>
    makeActionButton(move, move.reason ? '' : String(++shortcut), onHighlight)
  );
  ctrlEl.replaceChildren(...ctrlNodes);

  return new Map(screen.moves.map((m) => [m.id, m]));
}
