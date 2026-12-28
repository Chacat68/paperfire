import { t } from '../i18n';
import { getNightOrderById, getScheduledNightOrder } from '../data/night';
import { GAMEPLAY_UNLOCK_DAYS } from '../data/systemShop';
import type { ActionOption, CardIconKind, GameState } from '../data/types';
import { getEndlessWave, isEndlessPeakDay } from './endless';
import { ENDING_LABELS, getEligibleEndings, type EndingId } from './meta';
import {
  canContinueSecondNightOrder,
  continueSecondNightOrder,
  dawn,
  getRemainingSecondNightOrderIds,
  retireEndlessRun,
  triggerMaxLevelEnding
} from './nightLoop';
import { hasSkill, hasToken, markCharacterMet, note } from './state';
import { computeSystemLevel, syncAndClaimDailyQuests } from './systemEngine';
import { getWeatherEffect } from './weather';

const ENDING_CHOICE_META: Record<
  EndingId,
  { tag: string; client: string; icon: CardIconKind; statLabel: string; statValue: string }
> = {
  true_ending: {
    tag: '真结局 · 焚契',
    client: '焚五页残笺 · 破百年死契由纸化人',
    icon: 'lantern',
    statLabel: '路线',
    statValue: '阴阳两安'
  },
  street_patron: {
    tag: '烟火结局 · 人间',
    client: '借满街温热因果 · 扎根骑楼人间烟火',
    icon: 'teahouse',
    statLabel: '路线',
    statValue: '老街灯火'
  },
  folklore_warden: {
    tag: '异闻结局 · 百诡',
    client: '执两界信物 · 立十里阴市掌灯执契',
    icon: 'deity',
    statLabel: '路线',
    statValue: '百诡共契'
  },
  steady_foot: {
    tag: '宿命结局 · 镇魂',
    client: '承袭百年老竹凳 · 稳守永安阵眼',
    icon: 'ledger',
    statLabel: '路线',
    statValue: '永安镇魂'
  },
  barely_open: {
    tag: '破局结局 · 游方',
    client: '焚断旧账脱身 · 独行夜雾成游方匠',
    icon: 'umbrella',
    statLabel: '路线',
    statValue: '焚铺游方'
  },
  debt_left: {
    tag: '沉沦结局 · 易主',
    client: '红灯转青 · 永安铺沦为鬼市据点',
    icon: 'mirror',
    statLabel: '路线',
    statValue: '冥墟易主'
  }
};

export function buildSettleShopMoves(state: GameState): ActionOption[] {
  const sysLv = computeSystemLevel(state);
  const isShortEnd = !state.endless && state.maxDay <= 5 && state.day >= state.maxDay;
  const isMaxLvEnd = !state.endless && sysLv.isMax && Boolean(state.finalAuditDone);
  if (isShortEnd || isMaxLvEnd) {
    const eligible = isMaxLvEnd ? getEligibleEndings(state) : [];
    const endingChoiceCards: ActionOption[] =
      eligible.length >= 2
        ? eligible.map((eid, idx) => {
            const meta = ENDING_CHOICE_META[eid];
            return {
              id: `choose_ending_${eid}`,
              title: ENDING_LABELS[eid],
              detail: meta.client,
              primary: idx === 0,
              presentation: 'card',
              card: {
                kind: 'shop_chore',
                tag: meta.tag,
                client: meta.client,
                icon: meta.icon,
                stats: [
                  { label: meta.statLabel, value: meta.statValue, tone: idx === 0 ? 'pts' : 'gain' },
                  { label: '落印', value: '已达成', tone: 'pts' }
                ],
                statusStamp: idx === 0 ? '首推' : '可选'
              },
              run: () => {
                triggerMaxLevelEnding(state, eid);
              }
            };
          })
        : [];
    return [
      ...endingChoiceCards,
      {
        id: 'dawn',
        title: isMaxLvEnd ? '阿契满阶 · 启封终局' : '合账，盘点这场生死经营',
        detail: isMaxLvEnd
          ? eligible.length >= 2
            ? `默认落印「${ENDING_LABELS[eligible[0]]}」· 或左侧自选结局`
            : `已臻满级 Lv.${sysLv.level} 掌灯破界 · 查看最终结局`
          : '进入终局评级与系统清算',
        primary: endingChoiceCards.length === 0,
        presentation: 'control',
        run: () => dawn(state)
      }
    ];
  }

  const done = state.settleChoreDone;
  const chosenId = state.settleChosenId;
  const choreReason = (id: string, missing: string) =>
    done ? (chosenId === id ? '今日已定此项' : '今日已定收尾铺务') : missing;
  const stampFor = (id: string) => (done && chosenId === id ? '已定' : undefined);

  const chooseChore = (id: string, fn: () => void) => () => {
    fn();
    state.settleChoreDone = true;
    state.settleChosenId = id;
    syncAndClaimDailyQuests(state);
  };

  const hasWardHeart = hasSkill(state, 'ward_heart');
  const hasWardBadge = hasToken(state, 'ward_badge');
  const weather = getWeatherEffect(state.day);
  const cleanYinDrop = 2 + (hasWardHeart ? 1 : 0) + (hasWardBadge ? 1 : 0) + weather.cleanShopBonusYin;
  const uneasyReady = state.uneasy && state.uneasyCleanDays >= 1;

  const canSecondOrder = canContinueSecondNightOrder(state);
  const remainingOrderIds = canSecondOrder ? getRemainingSecondNightOrderIds(state) : [];
  const remainingTitles = remainingOrderIds
    .map((id) => getNightOrderById(id)?.title ?? id)
    .join(' / ');
  const urgentPendingForSecond = (state.pendingNightOrders ?? []).filter(
    (p) => p.deadlineDay <= state.day && remainingOrderIds.includes(p.orderId)
  );
  const secondOrderMove: ActionOption[] = canSecondOrder
    ? [
        {
          id: 'continue_second_night_order',
          title: '继续应门 · 连办第二单',
          detail: urgentPendingForSecond.length > 0
            ? `门外尚有到期跨夜待办「${remainingTitles}」· 次单初局 +1（免逾期）`
            : `门外尚余「${remainingTitles}」· 连轴疲惫：次单初局 +1`,
          primary: true,
          presentation: 'card',
          card: {
            kind: 'night_order',
            tag: '连夜应门',
            client: remainingTitles || '门外尚余候客',
            icon: 'lantern',
            timeMeta: urgentPendingForSecond.length > 0 ? [{ text: '今夜截止', tone: 'warn' }] : [{ text: '初局+1', tone: 'warn' }],
            stats: [
              { label: '次单', value: '可续办', tone: 'gain' },
              { label: '疲惫', value: '估局+1', tone: 'warn' }
            ],
            statusStamp: urgentPendingForSecond.length > 0 ? '防逾期' : undefined
          },
          run: () => {
            continueSecondNightOrder(state);
          }
        }
      ]
    : [];

  const moves: ActionOption[] = [
    ...secondOrderMove,
    {
      id: 'settle_clean_shop',
      title: hasWardHeart ? '扫灰焚香净铺 · 护心倍降' : '扫灰焚香净铺',
      detail: uneasyReady
        ? `【消煞就绪】纸料 −1 · 阴气 −${cleanYinDrop} · 立即清除「不对劲」`
        : state.uneasy
          ? `纸料 −1 · 阴气 −${cleanYinDrop}（消煞进度 0/1：需先稳过一晚常规夜或城隍堂上香）`
          : `纸料 −1 · 阴气 −${cleanYinDrop}${hasWardBadge ? '(通行牌额外−1)' : ''}${weather.cleanShopBonusYin ? `(天象额外−${weather.cleanShopBonusYin})` : ''}`,
      presentation: 'card',
      card: {
        kind: 'shop_chore',
        tag: '收尾铺务',
        client: uneasyReady
          ? '消煞进度 1/1 · 今晚可彻底驱散不对劲'
          : state.uneasy
            ? '消煞进度 0/1 · 需先稳夜或城隍堂上香'
            : '扫尽香灰 · 强效驱阴镇铺',
        icon: 'broom',
        stats: [
          { label: '纸料', value: '−1', tone: 'cost' },
          { label: '阴气', value: `−${cleanYinDrop}`, tone: 'pts' }
        ],
        statusStamp: stampFor('settle_clean_shop') ?? (uneasyReady ? '可消煞' : undefined)
      },
      reason: choreReason('settle_clean_shop', state.s < 1 ? '纸料不足' : ''),
      run: chooseChore('settle_clean_shop', () => {
        state.s -= 1;
        state.h = Math.max(0, state.h - cleanYinDrop);
        if (state.uneasy && state.uneasyCleanDays >= 1) {
          state.uneasy = false;
          state.uneasyCleanDays = 0;
          note(
            state,
            `收尾扫净香灰并走完净铺仪轨（阴气 −${cleanYinDrop}），铺里那股「不对劲」终于散尽。`
          );
        } else {
          note(
            state,
            `收尾扫净柜台香灰并焚香净铺：阴气 −${cleanYinDrop}${hasWardBadge ? '（三号病房通行牌额外 −1）' : ''}。`
          );
        }
      })
    },
    {
      id: 'settle_tidy_free',
      title: '收拾残纸守铺',
      detail: '无消耗 · 阴气 −1 · 省料稳妥收尾',
      presentation: 'card',
      card: {
        kind: 'shop_chore',
        tag: '稳妥收尾',
        client: '归拢纸边 · 零消耗压阴',
        icon: 'lantern',
        stats: [
          { label: '消耗', value: '免费', tone: 'pts' },
          { label: '阴气', value: '−1', tone: 'gain' }
        ],
        statusStamp: stampFor('settle_tidy_free')
      },
      reason: choreReason('settle_tidy_free', ''),
      run: chooseChore('settle_tidy_free', () => {
        state.h = Math.max(0, state.h - 1);
        note(state, '把散落纸屑扫进竹筐、理齐柜台工具，静候天明（阴气 −1）。');
      })
    }
  ];

  // 中后期现金出口：添置上等镇铺灯油（D6+ 开放）
  if (state.day >= 6) {
    moves.push({
      id: 'settle_lamp_oil',
      title: '添置上等镇铺灯油',
      detail: '现金 −30 · 阴气 −2 · 功德 +10 · 镇民信任 +1',
      presentation: 'card',
      card: {
        kind: 'shop_chore',
        tag: '阳火长明',
        client: '换新松烟灯油 · 以富余现金稳火积德',
        icon: 'lantern',
        stats: [
          { label: '现金', value: '−30', tone: 'cost' },
          { label: '功德', value: '+10', tone: 'pts' },
          { label: '阴气', value: '−2', tone: 'gain' }
        ],
        statusStamp: stampFor('settle_lamp_oil')
      },
      reason: choreReason('settle_lamp_oil', state.m < 30 ? '现金不足' : ''),
      run: chooseChore('settle_lamp_oil', () => {
        state.m -= 30;
        state.h = Math.max(0, state.h - 2);
        state.pts += 10;
        state.ty += 1;
        note(
          state,
          '收尾换上上等松烟长明灯油，门楣双红灯与平安烛光色大盛（现金 −30 · 阴气 −2 · 功德 +10 · 信任 +1）。'
        );
      })
    });
  }

  // 雇佣 / 安抚伙计小栓（D2 起开放雇佣，避免 D1 认知过载）
  if (!state.helper.hired) {
    if (state.day >= GAMEPLAY_UNLOCK_DAYS.hireHelper) {
      moves.push({
        id: 'settle_hire_helper',
        title: '雇佣伙计 · 小栓',
        detail: '现金 −25 · 初始胆量 6（夜履约可搭手减压 −1）',
        presentation: 'card',
        card: {
          kind: 'shop_chore',
          tag: '铺面帮工',
          client: '街口小栓 · 明日上工搭手',
          icon: 'helper',
          stats: [
            { label: '现金', value: '−25', tone: 'cost' },
            { label: '胆量', value: '6/10', tone: 'pts' }
          ],
          statusStamp: stampFor('settle_hire_helper')
        },
        reason: choreReason('settle_hire_helper', state.m < 25 ? '现金不足' : ''),
        run: chooseChore('settle_hire_helper', () => {
          state.m -= 25;
          state.helper.hired = true;
          state.helper.nerve = 6;
          markCharacterMet(state, 'helper_xiaoshuan');
          state.settleReaction = {
            choreId: 'settle_hire_helper',
            characterId: 'helper_xiaoshuan',
            speaker: '伙计小栓',
            roleTag: '永安纸扎铺帮工',
            playerLine: '小栓，这二十五块工钱先拿着，明晚起留在铺里搭把手。',
            cue: '小栓把汗巾往肩上一甩，接过现钱眼里发亮，又下意识瞟了眼柜角红灯。',
            line: '「谢掌柜收留！搬纸料劈竹篾我绝不偷懒——**夜里门外真有响动**，我也替你死死盯着香炉门框！」',
            mood: 'pleased',
            seq: (state.settleReaction?.seq ?? 0) + 1
          };
          note(state, '托人谈妥雇下小栓当帮工（胆量 6），明日夜里可喊他搭把手。');
        })
      });
    }
  } else if (state.helper.nerve < 9) {
    moves.push({
      id: 'settle_calm_helper',
      title: `热汤安抚小栓`,
      detail: `现金 −10 · 胆量 +2（当前 ${state.helper.nerve}/10）`,
      presentation: 'card',
      card: {
        kind: 'shop_chore',
        tag: '铺面帮工',
        client: `当前胆量 ${state.helper.nerve}/10 · 压惊恢复夜班`,
        icon: 'helper',
        stats: [
          { label: '现金', value: '−10', tone: 'cost' },
          { label: '胆量', value: '+2', tone: 'pts' }
        ],
        statusStamp: stampFor('settle_calm_helper')
      },
      reason: choreReason('settle_calm_helper', state.m < 10 ? '现金不足' : ''),
      run: chooseChore('settle_calm_helper', () => {
        state.m -= 10;
        state.helper.nerve = Math.min(10, state.helper.nerve + 2);
        markCharacterMet(state, 'helper_xiaoshuan');
        state.settleReaction = {
          choreId: 'settle_calm_helper',
          characterId: 'helper_xiaoshuan',
          speaker: '伙计小栓',
          roleTag: '永安纸扎铺帮工',
          playerLine: '小栓，刚熬好的姜丝热汤，趁热喝一碗压压惊。',
          cue: '小栓捧着滚烫粗瓷碗连喝两大口，发白的脸颊渐渐泛起血色。',
          line: `「呼……暖和透了！掌柜待我真厚道，**胆气回升到 ${state.helper.nerve}/10**，明晚我照旧替你守着铺门！」`,
          mood: 'warm',
          seq: (state.settleReaction?.seq ?? 0) + 1
        };
        note(state, `收摊后给小栓煮了碗热汤压惊，胆量回升至 ${state.helper.nerve}/10。`);
      })
    });
  }

  // 具名人情卡 · 陈婶街坊圆场
  if (state.favorCards.includes('card_chen')) {
    moves.push({
      id: 'settle_use_card_chen',
      title: '动用人情卡 · 陈婶圆场',
      detail: '镇民信任 +2 · 彻底消解镇群传闻',
      presentation: 'card',
      card: {
        kind: 'shop_chore',
        tag: '人情善后',
        client: '请陈婶街口替铺子说好话',
        icon: 'rumor',
        stats: [
          { label: '信任', value: '+2', tone: 'gain' },
          { label: '传闻', value: '清零', tone: 'pts' }
        ],
        statusStamp: stampFor('settle_use_card_chen')
      },
      reason: choreReason('settle_use_card_chen', ''),
      run: chooseChore('settle_use_card_chen', () => {
        state.favorCards = state.favorCards.filter((c) => c !== 'card_chen');
        state.ty += 2;
        state.rumor = false;
        state.calmDone = true;
        markCharacterMet(state, 'chen_auntie');
        state.settleReaction = {
          choreId: 'settle_use_card_chen',
          characterId: 'chen_auntie',
          speaker: '陈婶',
          roleTag: '巷尾热心街坊',
          playerLine: '陈婶，镇群里那些闲话，劳烦您替永安铺说句公道话。',
          cue: '陈婶一拍胸脯，把围裙解下来搭在臂弯里，满脸仗义。',
          line: '「小事一桩！永安铺替街坊扎的纸活最周正，**明早我就去菜市口把那些嚼舌根的嘴给堵严实**！」',
          mood: 'pleased',
          seq: (state.settleReaction?.seq ?? 0) + 1
        };
        note(state, '动用陈婶人情卡替铺子圆场：镇民信任 +2，传闻彻底压平。');
      })
    });
  }

  // 花钱托人洗掉一笔把柄（习得宗师技「阴阳敕令」半价 12 现且不限次数）
  if (state.handle > 0) {
    const hasDecree = hasSkill(state, 'ward_decree');
    const washCost = hasDecree ? 12 : 24;
    moves.push({
      id: 'settle_wash_handle',
      title: hasDecree ? '敕令清账 · 洗掉把柄' : '托人洗掉把柄',
      detail: hasDecree
        ? `现金 −${washCost} · 把柄 −1（阴阳敕令半价且不限次数）`
        : `现金 −${washCost} · 把柄 −1（本局限洗 1 次）`,
      presentation: 'card',
      card: {
        kind: 'shop_chore',
        tag: '清账除刺',
        client: `当前留有 ${state.handle} 笔暗债`,
        icon: 'wash',
        stats: [
          { label: '现金', value: `−${washCost}`, tone: 'cost' },
          { label: '把柄', value: '−1', tone: 'pts' }
        ],
        statusStamp: stampFor('settle_wash_handle')
      },
      reason: choreReason(
        'settle_wash_handle',
        !hasDecree && state.washedHandleThisRun
          ? '本局已洗过一次'
          : state.m < washCost
            ? '现金不足'
            : ''
      ),
      run: chooseChore('settle_wash_handle', () => {
        state.m -= washCost;
        state.handle = Math.max(0, state.handle - 1);
        if (!hasDecree) state.washedHandleThisRun = true;
        note(
          state,
          hasDecree
            ? '以阴阳敕令行文清账，半价抹平账上一笔把柄！'
            : '连夜托镇上熟人把账上一笔把柄抹平了。'
        );
      })
    });
  }

  // 高阴气或传闻时：预约明晚闭门歇铺
  const nextDayTarget = state.day + 1;
  const nextNightPreview = getScheduledNightOrder(nextDayTarget, state.h, {
    endless: Boolean(state.endless),
    isMaxLevel: sysLv.isMax
  });
  if (!nextNightPreview.peak && (state.h >= 10 || (state.day === 4 && state.rumor))) {
    moves.push({
      id: 'settle_plan_rest',
      title: '预约明晚闭门歇铺',
      detail: '无消耗 · 阴气 −2 · 明晚阴气 < 12 时直接平安歇夜',
      presentation: 'card',
      card: {
        kind: 'shop_chore',
        tag: '止损休整',
        client: '挂出歇业木牌 · 稳住阴气',
        icon: 'rest',
        stats: [
          { label: '阴气', value: '−2', tone: 'pts' },
          { label: '明夜', value: '闭门歇铺', tone: 'gain' }
        ],
        statusStamp: stampFor('settle_plan_rest')
      },
      reason: choreReason('settle_plan_rest', ''),
      run: chooseChore('settle_plan_rest', () => {
        state.h = Math.max(0, state.h - 2);
        state.restNextNight = true;
        note(state, '提前挂好明晚歇业木牌并净心收铺：阴气 −2，明晚若阴气 < 12 将直接平安歇夜。');
      })
    });
  }

  const canRetireEndless = Boolean(
    state.endless && isEndlessPeakDay(state.day) && state.outcomes[state.day] === 'success'
  );
  if (canRetireEndless) {
    const wave = state.endlessWave ?? getEndlessWave(state.day);
    moves.push({
      id: 'retire_endless',
      title: `功成挂印 · 第 ${wave} 旬体面结业`,
      detail: `见好就收 · 以第 ${state.day} 日战绩封存永安无尽总账`,
      presentation: 'control',
      danger: `确定于无尽第 ${wave} 旬（第 ${state.day} 日）功成挂印、体面合账结业吗？将生成专属《永安无尽守铺总账》并记录跨周目荣誉。`,
      run: () => retireEndlessRun(state)
    });
  }

  moves.push({
    id: 'dawn',
    title: canRetireEndless ? '续守下一旬 · 迎接天明' : t('engine.action.dawn'),
    detail: urgentPendingForSecond.length > 0
      ? `${urgentPendingForSecond.length} 笔到期夜单未办 · 直接天明将逾期`
      : done
        ? '铺务已定 · 核验口粮迎明日'
        : '铺务可选 · 也可直接进入明日',
    primary: !canSecondOrder || urgentPendingForSecond.length === 0,
    danger:
      urgentPendingForSecond.length > 0
        ? `你尚有 ${urgentPendingForSecond.length} 笔今夜到期的跨夜待办未履约！若不先「连办第二单」而直接迎接天明，将视为逾期违约（每单阴气 +2、夜口碑 −1、把柄 +1）。确定天明？`
        : undefined,
    presentation: 'control',
    run: () => dawn(state)
  });

  return moves;
}
