import type { ActionOption, GameState } from '../data/types';
import { hasEndlessBlessing } from './endless';
import { getActiveNightOrder, settleNight } from './nightLoop';
import { hasSkill, hasToken, note } from './state';

export function isNightTabooVerified(state: GameState, orderId: string, day = state.day): boolean {
  if (state.informedDays.includes(day)) return true;
  const tools = state.inspectedNightOrderIds?.[orderId] ?? [];
  return tools.includes('bronze_mirror');
}

export function buildSiteMoves(state: GameState): ActionOption[] {
  const order = getActiveNightOrder(state);
  const tabooVerified = isNightTabooVerified(state, order.id, state.day);
  const has = (step: string) => state.steps.includes(step);
  const boltBonus = state.upgrades.includes('iron_bolt') ? 1 : 0;
  const hasCraftMaster = hasSkill(state, 'craft_master');
  const hasWardFlame = hasSkill(state, 'ward_flame');
  const hasWardHeart = hasSkill(state, 'ward_heart');
  const hasWardDecree = hasSkill(state, 'ward_decree');
  const hasWardSeal = hasSkill(state, 'ward_seal');
  const ritePaperCost = hasCraftMaster ? 0 : 1;
  const usedSkill = (key: string) => Boolean(state.skillUsesTonight?.includes(key));
  const markSkillUsed = (key: string) => {
    state.skillUsesTonight ??= [];
    if (!state.skillUsesTonight.includes(key)) state.skillUsesTonight.push(key);
  };
  const lowerThreat = (amount: number) => {
    state.threat = Math.max(0, state.threat - amount);
  };
  const recordStep = (step: string, text: string, threatDelta = 0) => {
    if (!state.steps.includes(step)) state.steps.push(step);
    if (threatDelta) lowerThreat(threatDelta);
    note(state, text);
  };

  const siteAction = (
    id: string,
    title: string,
    detail: string,
    next: () => void,
    reason = ''
  ): ActionOption => ({
    id,
    title,
    detail,
    reason,
    run: () => {
      next();
      state.turns -= 1;
      if (state.steps.includes('done') && state.threat <= 0) {
        settleNight(state, 'success');
      } else if (state.turns <= 0) {
        settleNight(state, 'failed');
      }
    }
  });

  const tabooAction = (
    id: string,
    title: string,
    unverifiedDetail: string,
    guardStep: string | string[],
    backlashText: string
  ): ActionOption => {
    const guards = Array.isArray(guardStep) ? guardStep : [guardStep];
    const resolved = guards.some((g) => has(g));
    const yinHit = order.peak ? (hasWardHeart ? 1 : 2) : 1;
    const reason = resolved
      ? '正仪已定，勿生枝节'
      : has('taboo_triggered')
        ? '已触破忌反噬'
        : '';
    return {
      id,
      title,
      detail: tabooVerified
        ? `【已核忌 · 切勿误触】违背禁忌（局面 +2 · 阴气 +${yinHit}）`
        : unverifiedDetail,
      badge: tabooVerified ? '破忌警示' : undefined,
      danger: tabooVerified
        ? `你已核实今夜禁忌：「${order.taboo}」。此举将直接破忌招致反噬（局面 +2、阴气 +${yinHit} 且白耗 1 回合），仍要强行尝试？`
        : undefined,
      reason,
      run: () => {
        if (!state.steps.includes('taboo_triggered')) {
          state.steps.push('taboo_triggered');
        }
        state.threat = Math.min(6, state.threat + 2);
        state.h += yinHit;
        note(state, `${backlashText}（耗 1 回合 · 局面 +2 · 阴气 +${yinHit}）`);
        state.turns -= 1;
        if (state.turns <= 0) {
          settleNight(state, 'failed');
        }
      }
    };
  };

  const finishReason = (reqStep: string, missingMsg: string, allowBolt = false) => {
    if (!has(reqStep)) return missingMsg;
    const threshold = allowBolt ? boltBonus : 0;
    if (state.threat > threshold) {
      return threshold > 0 ? `先把局面压到 ${threshold} 及以下（玄铁门闩）` : '先把局面压到 0';
    }
    return '';
  };

  let moves: ActionOption[] = [];

  if (order.id === 'n1_alley_sendoff') {
    moves = [
      siteAction(
        'place-horse',
        '把白纸马摆正向',
        '局面 −1',
        () => recordStep('place_horse', '你没多问，把白纸马朝巷口摆正了。', 1),
        has('place_horse') ? '纸马已摆正' : ''
      ),
      tabooAction(
        'taboo-ask-surname',
        '顺口搭话 · 问清来客生前姓氏',
        '零消耗 · 问明姓氏记清来账',
        'place_horse',
        '【破忌反噬 · 问姓招风】你刚问出「不知贵姓」，门外无名客阴风骤卷，纸马嘶然倾歪，红灯猛地矮了一寸！'
      ),
      siteAction(
        'deliver',
        '送行交差',
        '完成交付 · 领系统奖励',
        () => recordStep('done', '门外阴风骤停，留下一沓整整齐齐的现钱。'),
        finishReason('place_horse', '先摆正白纸马')
      )
    ];
  } else if (order.id === 'n2_wu_plain') {
    moves = [
      siteAction(
        'quiet-phone',
        '扣灭发烫的录音手机',
        '局面 −1',
        () => recordStep('quiet', '你反手把手机扣死在柜台上，红点熄灭了。', 1),
        has('quiet') ? '手机已扣灭' : ''
      ),
      siteAction(
        'identify',
        '请借面诡客指认纸牌',
        '局面 −1',
        () => recordStep('identified', '借面客伸出僵白手指，点了点桌上的替身纸牌。', 1),
        has('identified') ? '已指认' : !has('quiet') ? '先扣灭录音手机' : ''
      ),
      tabooAction(
        'taboo-keep-recording',
        '留个心眼 · 暗留手机录音存证',
        '零消耗 · 偷偷留存证据防赖账',
        'identified',
        '【破忌反噬 · 红点刺鸣】手机屏幕红点闪烁录下一声刺耳杂音，借面客面具上的朱砂缝陡然裂开，阴风扑灭了半边灯影！'
      ),
      siteAction(
        'deliver',
        '把替身纸牌交给借面客',
        '完成交付',
        () => recordStep('done', '纸牌一入手，门外的轮廓立刻淡成一缕青烟。'),
        finishReason('identified', '先请借面客指认纸牌')
      )
    ];
  } else if (order.id === 'n3_third_lamp') {
    const seatReason = () => {
      if (has('seated')) return '纸人已经安座';
      if (!has('lamp')) return '先稳住第三盏灯';
      return '';
    };
    moves = [
      siteAction(
        'use-strip',
        '用窄纸带封灯并安座',
        '窄纸带 ×1 · 局面 −2',
        () => {
          state.items.strip -= 1;
          state.steps.push('lamp');
          recordStep('seated', '窄纸带锁住了开关，红袍纸人也顺势坐稳回凳。', 2);
        },
        state.items.strip < 1
          ? '未备窄纸带'
          : state.turns !== order.turns
            ? '须用于第一手'
            : ''
      ),
      siteAction(
        'guard',
        '请阿杰守开关',
        '稳住第三盏灯',
        () => recordStep('lamp', '阿杰死死按住门外开关，第三盏灯仍旧没亮。'),
        has('lamp') ? '灯已稳住' : ''
      ),
      siteAction(
        'seat',
        '正统安座',
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −2`,
        () => {
          state.s -= ritePaperCost;
          recordStep('seated', '照正统手法压纸安座，纸人垂下了眼帘。', 2);
        },
        seatReason() || (state.s < ritePaperCost ? '缺纸料' : '')
      ),
      siteAction(
        'improvise',
        '临时安座（歪办）',
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep(
            'seated',
            hasWardHeart ? '纸人坐下去了，内火护心未让阴气趁虚而入。' : '纸人坐下去了，屋里却冷了一截。',
            1
          );
        },
        seatReason()
      ),
      tabooAction(
        'taboo-open-lamp',
        '推闸拉亮第三盏灯看清纸人',
        '零消耗 · 开灯照亮看清动静',
        'seated',
        '【破忌反噬 · 三灯骤亮】第三盏灯滋啦亮起惨白冷光，红袍纸人猛地前倾半步，阴煞压得满屋窗纸震颤！'
      ),
      siteAction(
        'seal',
        '封门交差',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '封门符拍稳，第三盏灯始终没有亮。', boltBonus),
        finishReason('seated', '先让纸人安座', true)
      )
    ];
  } else if (order.id === 'n4_cross_alley') {
    moves = [
      siteAction(
        'incense',
        '按旧例点定神香',
        '零消耗 · 局面 −2',
        () => {
          recordStep('incense', '三支定神香立稳，门槛黑水不再往前漫。', 2);
        },
        has('incense') ? '定神香已点' : ''
      ),
      siteAction(
        'escort',
        '背身把黑伞送出门槛',
        '局面 −1',
        () => recordStep('escort', '你盯着门槛绝不回头，湿透的黑伞被轻轻接走了。', 1),
        has('escort') ? '已送出门' : !has('incense') ? '先点定神香' : ''
      ),
      tabooAction(
        'taboo-look-back',
        '送伞时探头回望黑伞底下',
        '零消耗 · 确认是否接稳了黑伞',
        'escort',
        '【破忌反噬 · 伞底冷眸】你刚偏头回望半寸，伞檐下赫然垂下一双毫无眼白的惨白瞳孔，湿黑雨水顿时漫过门槛！'
      ),
      siteAction(
        'seal',
        '落闩交差',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '门闩落稳，巷口彻底静了下来。', boltBonus),
        finishReason('escort', '先把伞送出门槛', true)
      )
    ];
  } else if (order.id === 'n4_watched_door') {
    moves = [
      siteAction(
        'ward-door',
        '贴镇门敕令（不应答）',
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −${2 + boltBonus}`,
        () => {
          state.s -= ritePaperCost;
          recordStep('ward_door', '你一声未吭，把镇门敕令拍死在门缝上。', 2 + boltBonus);
        },
        has('ward_door')
          ? '镇门敕令已贴'
          : state.s < ritePaperCost
            ? '缺纸料'
            : ''
      ),
      tabooAction(
        'taboo-answer-name',
        '隔门沉声应答反问来者何人',
        '零消耗 · 先问清楚门口来历',
        'ward_door',
        '【破忌反噬 · 开口应名】话音刚落，门缝外那只惨白眼睛猛然瞪大，模仿你的嗓音咯咯复读了一遍，门闩咔嚓松动！'
      ),
      siteAction(
        'seal',
        '落闩驱离',
        '完成交付',
        () => recordStep('done', '门缝外的惨白视线退去了，门闩稳稳落定。'),
        finishReason('ward_door', '先贴镇门敕令')
      )
    ];
  } else if (order.id === 'n5_old_account' || order.id === 'n15_final_ledger') {
    const isFinale = order.id === 'n15_final_ledger';
    const hasAllDiaries = isFinale && (state.diaryPageIds?.length ?? 0) >= 5;
    moves = [
      siteAction(
        'audit-ledger',
        isFinale ? '呈交阴阳总账' : '摊开五日夜账对簿',
        '局面 −2 · 如实核对',
        () =>
          recordStep(
            'audit_ledger',
            isFinale
              ? '你把活人与诡异两本总账一齐摊开，纸马童微微颔首。'
              : '你把五天来的阴阳两页摊在灯下，阴差点头认账。',
            2
          ),
        has('audit_ledger') ? '已对簿核清' : ''
      ),
      siteAction(
        'calm-flame',
        '定住柜台平安烛火',
        '零消耗 · 局面 −2',
        () => {
          recordStep('calm_flame', '蜡芯剪齐，柜台平安蜡烛与檐下「纸」「火」双红灯一齐稳亮。', 2);
        },
        has('calm_flame')
          ? '烛火已稳'
          : !has('audit_ledger')
            ? '先摊账对簿'
            : ''
      ),
      tabooAction(
        'taboo-conceal-handle',
        '涂抹遮掩账上未清暗债求免责',
        '零消耗 · 瞒下一笔旧账少添麻烦',
        'calm_flame',
        '【破忌反噬 · 阴簿渗血】遮掩处刚落墨便腾起焦黑冷烟，阴差镜片泛出猩红微光，账页上凭空重重压下三道黑指印！'
      ),
      ...(hasAllDiaries
        ? [
            {
              ...siteAction(
                'burn-five-diaries',
                '终局破契 · 焚五页绝笔残笺',
                '零消耗 · 局面 −3 · 阴气 −2（唤出沈清晏残魂直面阿契）',
                () => {
                  state.h = Math.max(0, state.h - 2);
                  recordStep(
                    'burned_diaries',
                    '你摊开五篇沈清晏绝笔投入平安烛火！梁上契灵阿契冷笑骤凝：「区区人心也敢焚祖契？」火光中柜角红袍纸人悄然起身，替你挡下最后一道梁木反噬（局面 −3，阴气 −2）！',
                    3
                  );
                },
                has('burned_diaries') ? '五页绝笔已燃作破契真火' : ''
              ),
              primary: !has('burned_diaries'),
              skill: true
            }
          ]
        : []),
      siteAction(
        'deliver',
        isFinale
          ? has('burned_diaries')
            ? '以人心破契 · 落印化人通关'
            : '落朱砂总印通关'
          : '盖章结清五日旧账',
        '完成交付',
        () =>
          recordStep(
            'done',
            isFinale
              ? has('burned_diaries')
                ? '朱砂总印落在灰烬与香火之上，百年死契应声崩裂！柜角红袍纸人深深一揖化作青烟，你听见左胸口响起第一声清晰有力的心跳！'
                : '朱砂总印落下，阿契面板弹出「十五日考核通过」金红篆文！'
              : '朱砂印落定，旧账阴差收单告辞。'
          ),
        finishReason('calm_flame', '先定住灯火')
      )
    ];
  } else if (order.id === 'n6_peak_bride') {
    moves = [
      siteAction(
        'peak-veil-ward',
        '挂朱砂红帐隔目（避讳奇策）',
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −2 · 阴气 −1`,
        () => {
          state.s -= ritePaperCost;
          state.h = Math.max(0, state.h - 1);
          recordStep('veil_ward', '你垂下朱砂红帐遮住红盖头，隔断了那道直勾勾的婚煞（局面 −2，阴气 −1）。', 2);
        },
        has('veil_ward') ? '红帐已挂稳' : state.s < ritePaperCost ? '缺纸料' : ''
      ),
      siteAction(
        'rite-orthodox',
        '垂目敬香 · 献素纸花轿',
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −3（不视盖头）`,
        () => {
          state.s -= ritePaperCost;
          recordStep('rite_main', '你全程垂目不视红盖头，焚三炷安魂香将素纸花轿隔台献出。', 3);
        },
        has('rite_main')
          ? '已完成「垂目敬香献轿」'
          : state.s < ritePaperCost
            ? '缺纸料'
            : ''
      ),
      siteAction(
        'rite-improvise',
        '低头急糊替轿（歪办）',
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1（缺料兜底）',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep('rite_main', '勉强低头糊出一顶素替轿递出，门外无声唢呐愈发刺耳。', 1);
        },
        has('rite_main') ? '已完成「垂目敬香献轿」' : ''
      ),
      tabooAction(
        'taboo-peek-veil',
        '趁献轿抬眼窥看红盖头之下',
        '零消耗 · 辨明新娘面容是否对账',
        'rite_main',
        '【破忌反噬 · 盖头凝煞】目光刚扫到盖头金穗底下，无声唢呐骤然刺破耳膜，双红灯火猛地暴缩成一点猩红！'
      ),
      siteAction(
        'seal',
        '合卺送轿出门',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '红盖头微微颔首，素轿随无声唢呐退入北巷深处。', boltBonus),
        finishReason('rite_main', '先完成「垂目敬香献轿」', true)
      )
    ];
  } else if (order.id === 'n10_temple_fair_peak') {
    moves = [
      siteAction(
        'peak-trim-lamps',
        '挑亮平安烛与双红灯',
        '零消耗 · 局面 −2（护火抗神威，后续正统仪轨额外阴气 −1）',
        () => {
          recordStep('lamps_lit', '你稳手挑亮柜台平安蜡烛与门楣「纸」「火」双灯，火舌一涨，硬生生顶住门外百戏神威。', 2);
        },
        has('lamps_lit') ? '平安烛与双红灯已稳亮' : ''
      ),
      siteAction(
        'rite-orthodox',
        '焚高香 · 献三牲纸扎',
        has('lamps_lit')
          ? `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −3 · 护灯加成阴气 −1`
          : `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −3（不呼神讳）`,
        () => {
          state.s -= ritePaperCost;
          if (has('lamps_lit')) state.h = Math.max(0, state.h - 1);
          recordStep(
            'rite_main',
            has('lamps_lit')
              ? '前两红灯映照下，你按古礼献上引路大灯与三牲纸扎，游神威压顿消大半。'
              : '你闭口不呼神讳，按古礼燃高香献出三牲纸扎。',
            3
          );
        },
        has('rite_main')
          ? '已完成「亮灯献三牲纸扎」'
          : state.s < ritePaperCost
            ? '缺纸料'
            : ''
      ),
      siteAction(
        'rite-improvise',
        '急摆素纸牲（歪办）',
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1（缺料兜底）',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep('rite_main', '仓促摆出素纸牲顶数，门外鼓点沉了一拍，屋里阴气加重。', 1);
        },
        has('rite_main') ? '已完成「亮灯献三牲纸扎」' : ''
      ),
      tabooAction(
        'taboo-snuff-lamp',
        '暂压门楣红灯省火避神威',
        '零消耗 · 避开游神正面注视',
        'rite_main',
        '【破忌反噬 · 阴市夺灯】红灯刚暗半寸，门外百戏锣鼓轰然压顶，漫天纸钱狠狠扑撞木门！'
      ),
      siteAction(
        'seal',
        '礼送游神过街',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '百戏鼓点渐远，两道朱砂幡旗缓缓隐入十里阴市。', boltBonus),
        finishReason('rite_main', '先完成「亮灯献三牲纸扎」', true)
      )
    ];
  } else if (order.id === 'n13_peak_empty_chair') {
    moves = [
      siteAction(
        'peak-avert-chair',
        '摊账掩目 · 绝不数屋里人',
        '无消耗 · 局面 −2（紧盯账页压住空椅异响）',
        () => recordStep('avert_chair', '你低头紧盯阴阳账页，任凭身后太师椅吱呀作响，绝不回头清点人影。', 2),
        has('avert_chair') ? '已定神掩目' : ''
      ),
      siteAction(
        'rite-orthodox',
        '目不斜视 · 摆三折纸戏偶',
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −3`,
        () => {
          state.s -= ritePaperCost;
          recordStep('rite_main', '你目不斜视把生旦净丑三折纸戏偶依次摆在灯前，水袖戏腔顿时柔和下来。', 3);
        },
        has('rite_main')
          ? '已完成「献三折纸戏偶」'
          : state.s < ritePaperCost
            ? '缺纸料'
            : ''
      ),
      siteAction(
        'rite-improvise',
        '匆忙摆替偶（歪办）',
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1（缺料兜底）',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep('rite_main', '手忙脚乱摆上素纸替偶凑完堂会，空椅边阴风顿起。', 1);
        },
        has('rite_main') ? '已完成「献三折纸戏偶」' : ''
      ),
      tabooAction(
        'taboo-count-shadows',
        '回头默数屋里太师椅共坐几人',
        '零消耗 · 清点人数核实是否混进外客',
        'rite_main',
        '【破忌反噬 · 空座添名】你刚数到第三个影迹，身后那把空太师椅「嘎吱」狠狠一沉，仿佛多出了一位正盯着你后颈的看客！'
      ),
      siteAction(
        'seal',
        '鸣锣散戏送客',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '一声清脆散场锣落定，月光下的空太师椅悄然隐去。', boltBonus),
        finishReason('rite_main', '先完成「献三折纸戏偶」', true)
      )
    ];
  } else if (order.id === 'n7_mirror_guest') {
    moves = [
      siteAction(
        'd7-cover-mirror',
        '净白宣纸覆镜 · 遮断重影',
        '零消耗 · 局面 −1（后续正统点睛额外阴气 −1）',
        () => recordStep('mirror_covered', '你垂手铺上一张净白宣纸覆严铜镜，慢半拍的诡异倒影瞬间被遮断。', 1),
        has('mirror_covered') ? '铜镜已覆严' : ''
      ),
      siteAction(
        'rite-orthodox',
        '背镜悬笔 · 单点右瞳交纸偶',
        has('mirror_covered')
          ? `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −2 · 覆镜加成阴气 −1`
          : `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −2`,
        () => {
          state.s -= ritePaperCost;
          if (has('mirror_covered')) state.h = Math.max(0, state.h - 1);
          recordStep('rite_main', '你背身避开镜面反光，稳手只点右瞳不点左瞳，将纸偶隔台交妥。', 2);
        },
        has('rite_main') ? '已完成「白纸遮镜交偶」' : state.s < ritePaperCost ? '缺纸料' : ''
      ),
      siteAction(
        'rite-improvise',
        '偏头急扎素替偶（歪办）',
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1（缺料兜底）',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep('rite_main', '你侧头匆忙糊出替身偶递出，铜镜边缘发出细微嗡鸣。', 1);
        },
        has('rite_main') ? '已完成「白纸遮镜交偶」' : ''
      ),
      tabooAction(
        'taboo-gaze-mirror',
        '凑近古铜镜核对镜中自身瞳影',
        '零消耗 · 照镜细看是否画歪',
        'rite_main',
        '【破忌反噬 · 镜影滞拍】你目光刚落上铜镜，镜中的自己眨眼慢了半拍，惨白镜雾骤然扑出柜台！'
      ),
      siteAction(
        'seal',
        '收布送客收摊',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '铜镜照影诡收起独瞳纸偶，抱着覆纸古镜悄然退入雾夜。', boltBonus),
        finishReason('rite_main', '先完成「白纸遮镜交偶」', true)
      )
    ];
  } else if (order.id === 'n8_shadow_tailor') {
    moves = [
      siteAction(
        'd8-hide-scissors',
        '收老铁剪入屉落扣 · 镇住颤鸣',
        '零消耗 · 局面 −1',
        () => recordStep('scissors_hidden', '你利落将柜台老铁剪收进木屉扣紧铜环，刀锋摩擦的寒声立时平息。', 1),
        has('scissors_hidden') ? '老铁剪已收妥' : ''
      ),
      siteAction(
        'rite-orthodox',
        '木轴绕线 · 隔台递浸朱砂红线',
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −2`,
        () => {
          state.s -= ritePaperCost;
          recordStep('rite_main', '你将浸朱砂的韧红线整齐绕在木轴上，双手隔台平递出去，未露半分锋刃。', 2);
        },
        has('rite_main') ? '已完成「收剪递朱砂线」' : state.s < ritePaperCost ? '缺纸料' : ''
      ),
      siteAction(
        'rite-improvise',
        '扯散线头应急顶数（歪办）',
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1（缺料兜底）',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep('rite_main', '你仓促扯出一把散红线递出，屋里剪纸咔嚓声隐约响了一阵。', 1);
        },
        has('rite_main') ? '已完成「收剪递朱砂线」' : ''
      ),
      tabooAction(
        'taboo-pass-scissors',
        '顺手把老铁剪刀刃递向柜外助裁',
        '零消耗 · 借剪省事让对方自裁',
        'rite_main',
        '【破忌反噬 · 刃向阴客】剪刃刚朝柜外一指，苍白纸手骤然反扣剪环，「咔嚓」空剪在空气中震起一阵阴风！'
      ),
      siteAction(
        'seal',
        '缝毕送行',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '断线裁缝诡拢好红线补稳肩缝，微微颔首退入细雨雾中。', boltBonus),
        finishReason('rite_main', '先完成「收剪递朱砂线」', true)
      )
    ];
  } else if (order.id === 'n9_lantern_child') {
    moves = [
      siteAction(
        'd9-oil-tweezer',
        '竹纸镊浸净油 · 护稳青白火豆',
        '零消耗 · 局面 −1',
        () => recordStep('tweezer_oiled', '你以竹纸镊蘸足净油备在一旁，青白小灯里的火豆顿时安定下来。', 1),
        has('tweezer_oiled') ? '净油镊已备妥' : ''
      ),
      siteAction(
        'rite-orthodox',
        '纸镊夹芯过火 · 换妥新灯芯',
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −2`,
        () => {
          state.s -= ritePaperCost;
          recordStep('rite_main', '你用纸镊轻夹旧火接引新芯，火苗不灭反亮，验灯无一丝差池。', 2);
        },
        has('rite_main') ? '已完成「镊夹换新灯芯」' : state.s < ritePaperCost ? '缺纸料' : ''
      ),
      siteAction(
        'rite-improvise',
        '徒手急塞干灯芯（歪办）',
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1（缺料兜底）',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep('rite_main', '你急手塞进新芯，火苗猛地晃了两下才勉强接住。', 1);
        },
        has('rite_main') ? '已完成「镊夹换新灯芯」' : ''
      ),
      tabooAction(
        'taboo-blow-wick',
        '图省事一口气吹熄旧灯芯再换',
        '零消耗 · 吹灭火苗换芯更利索',
        'rite_main',
        '【破忌反噬 · 吹熄引路火】旧火骤灭成一缕青烟，提灯童漆黑眼珠瞬间失去光亮，门槛寒意暴涨！'
      ),
      siteAction(
        'seal',
        '验灯画押',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '无影提灯童满意提灯，在门楣外轻画一记朱砂验讫符便消失不见。', boltBonus),
        finishReason('rite_main', '先完成「镊夹换新灯芯」', true)
      )
    ];
  } else if (order.id === 'n11_ash_collector') {
    moves = [
      siteAction(
        'd11-pad-paper',
        '铺净纸垫稳冷陶钵 · 抚平躁灰',
        '零消耗 · 局面 −1 · 阴气 −1',
        () => {
          state.h = Math.max(0, state.h - 1);
          recordStep('ash_padded', '净纸铺满台面兜住浮灰，冷陶钵的低沉嗡鸣渐渐歇止。', 1);
        },
        has('ash_padded') ? '净纸已铺稳' : ''
      ),
      siteAction(
        'rite-orthodox',
        '竹铲平分三日旧香底灰入钵',
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −2`,
        () => {
          state.s -= ritePaperCost;
          recordStep('rite_main', '你稳手将沉淀三日的旧香底灰平分半钵，粒粒未曾撒出台外。', 2);
        },
        has('rite_main') ? '已完成「净纸平分旧香灰」' : state.s < ritePaperCost ? '缺纸料' : ''
      ),
      siteAction(
        'rite-improvise',
        '抓把浮灰凑满半钵（歪办）',
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1（缺料兜底）',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep('rite_main', '你胡乱抓起浮灰塞进陶钵，几缕冷灰飘荡在屋梁上迟迟不落。', 1);
        },
        has('rite_main') ? '已完成「净纸平分旧香灰」' : ''
      ),
      tabooAction(
        'taboo-spill-ash',
        '抖手将钵边余灰扫出柜台门槛外',
        '零消耗 · 顺手扫出门外省得积灰',
        'rite_main',
        '【破忌反噬 · 散灰招阴】香灰甫一越过柜台落出门外，庙会残烬瞬间顺灰引风倒灌进铺！'
      ),
      siteAction(
        'seal',
        '盖钵送离',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '收灰炉头诡合上钵盖，留下一股难得清净的陈香余味。', boltBonus),
        finishReason('rite_main', '先完成「净纸平分旧香灰」', true)
      )
    ];
  } else if (order.id === 'n12_drowned_ferry') {
    moves = [
      siteAction(
        'd12-mute-knot',
        '扣指守默 · 压住满屋寒江潮腥',
        '零消耗 · 局面 −2',
        () => recordStep('mute_vow', '你抿唇不接水深半字，双手稳稳结出镇水手印，江腥味顿时退去几分。', 2),
        has('mute_vow') ? '已守默定势' : ''
      ),
      siteAction(
        'rite-orthodox',
        '缄口不言 · 隔台稳交载魂纸船',
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −2`,
        () => {
          state.s -= ritePaperCost;
          recordStep('rite_main', '你全程守口如瓶，将糊密船底的载魂纸船稳稳递过柜台。', 2);
        },
        has('rite_main') ? '已完成「缄口交付渡河纸船」' : state.s < ritePaperCost ? '缺纸料' : ''
      ),
      siteAction(
        'rite-improvise',
        '低头急推素纸舟（歪办）',
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1（缺料兜底）',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep('rite_main', '你急忙糊出一叶素纸舟推出，湿冷江雾缠在门框久久不散。', 1);
        },
        has('rite_main') ? '已完成「缄口交付渡河纸船」' : ''
      ),
      tabooAction(
        'taboo-answer-depth',
        '顺着话茬开口答估江心水深',
        '零消耗 · 应一声搭话缓和气氛',
        'rite_main',
        '【破忌反噬 · 答渊招潮】你刚吐出「估摸几丈」，门外湿衣诡喉间滚出闷笑，一股冰冷江水瞬间浸湿门槛！'
      ),
      siteAction(
        'seal',
        '送客离铺',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '渡口湿衣诡抱船退入浓雾，只留下那枚锈迹古铜钱压在台角。', boltBonus),
        finishReason('rite_main', '先完成「缄口交付渡河纸船」', true)
      )
    ];
  } else if (order.id === 'n14_quiet_borrower') {
    moves = [
      siteAction(
        'd14-verify-tally',
        '核清旧借竹筹 · 拂净纸上寒霜',
        '零消耗 · 局面 −1 · 阴气 −1',
        () => {
          state.h = Math.max(0, state.h - 1);
          recordStep('tally_checked', '你逐一核对旧借竹筹，指尖拂去旧纸活上的薄霜，铺里灯焰愈发澄明。', 1);
        },
        has('tally_checked') ? '竹筹已核清' : ''
      ),
      siteAction(
        'rite-orthodox',
        '双手如礼收回旧纸活归架平账',
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −2`,
        () => {
          state.s -= ritePaperCost;
          recordStep('rite_main', '你双手接过归还的旧纸活与铜扣，规规矩矩归架平账。', 2);
        },
        has('rite_main') ? '已完成「如礼收回旧纸活」' : state.s < ritePaperCost ? '缺纸料' : ''
      ),
      siteAction(
        'rite-improvise',
        '草草拢回旧物入筐（歪办）',
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1（缺料兜底）',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep('rite_main', '你随手把退回的纸活塞进筐底，总觉账页上还缠着一丝余寒。', 1);
        },
        has('rite_main') ? '已完成「如礼收回旧纸活」' : ''
      ),
      tabooAction(
        'taboo-refuse-return',
        '嫌旧纸活沾阴推回门外拒收',
        '零消耗 · 撇清旧物少沾晦气',
        'rite_main',
        '【破忌反噬 · 拒还生隙】你刚把旧物推出柜外，纸马童般的轮廓骤然沉脸，门外结起一层惨白霜雾！'
      ),
      siteAction(
        'seal',
        '合账送别还物客',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '还物客深深一揖化作轻烟，柜台灯火安稳如初。', boltBonus),
        finishReason('rite_main', '先完成「如礼收回旧纸活」', true)
      )
    ];
  } else {
    // 7 位「异闻奇客」专属破局招式 + 破忌陷阱招式（正统/歪办分流）
    const mainStep = order.steps[0];
    const doneStep = order.steps[order.steps.length - 1];
    const isDrownedStudent = order.id === 'n_vir_drowned_student';
    const revealDrownedTruth = tabooVerified || has('vir_tactic') || has('taboo_triggered');
    const viralSpecialMove: ActionOption | null = (() => {
      if (order.id === 'n_vir_courier') {
        return siteAction(
          'vir-five-star',
          '奇策 · 朱砂勾五星好评',
          '零消耗 · 局面 −2 · 阴气 −1（不窥餐箱，直接稳住 4:44 骑手）',
          () => {
            state.h = Math.max(0, state.h - 1);
            recordStep('vir_tactic', '你目不斜视在湿回执上大笔勾出「★★★★★五星好评」，#444 餐箱顿时安静下来（局面 −2，阴气 −1）。', 2);
          },
          has('vir_tactic') ? '五星好评已勾妥' : ''
        );
      }
      if (order.id === 'n_vir_surgeon') {
        return siteAction(
          'vir-refuse-pill',
          '奇策 · 拒吞白药隔台验单',
          '零消耗 · 局面 −2 · 阴气 −1（推回试吃药片，立破三号病房威压）',
          () => {
            state.h = Math.max(0, state.h - 1);
            recordStep('vir_tactic', '你用纸镊把白药片原封推回柜外，笑面诡医眯眼赞了声「警觉」，收起手术刀（局面 −2，阴气 −1）。', 2);
          },
          has('vir_tactic') ? '已拒药立规' : ''
        );
      }
      if (order.id === 'n_vir_senior') {
        return siteAction(
          'vir-listen-elegy',
          '奇策 · 闭目静听断弦终曲',
          '零消耗 · 局面 −2 · 阴气 −1（不打断琴声，安抚四楼学姐执念）',
          () => {
            state.h = Math.max(0, state.h - 1);
            recordStep('vir_tactic', '你垂眸静听完最后一节断弦安魂调，血红裙摆上的阴煞悄然化作一缕暖雾（局面 −2，阴气 −1）。', 2);
          },
          has('vir_tactic') ? '终曲已静听毕' : ''
        );
      }
      if (order.id === 'n_vir_zodiac_goat') {
        return siteAction(
          'vir-rule-bet',
          '奇策 · 按规押筹拆穿谎牌',
          '零消耗 · 局面 −2 · 额外赢 +6 功德（直指猩红「谎」牌，不揭羊面）',
          () => {
            state.pts += 6;
            recordStep('vir_tactic', '你稳手点破悬空的猩红「谎」牌且绝不触碰面具，「人羊」击节轻笑掷下额外 6 份功德筹码（局面 −2，功德 +6）！', 2);
          },
          has('vir_tactic') ? '谎牌已拆穿赢筹' : ''
        );
      }
      if (order.id === 'n_vir_jester') {
        return siteAction(
          'vir-counter-bluff',
          '奇策 · 反将一军以假乱真',
          '零消耗 · 局面 −2 · 反薅 +8 功德（戳破红中老千骰，绝不换真名）',
          () => {
            state.pts += 8;
            recordStep('vir_tactic', '你一眼看穿他骨骰灌铅的把戏，顺手倒扣账本反将一军，红中客大笑认栽反赔 8 份功德（局面 −2，功德 +8）！', 2);
          },
          has('vir_tactic') ? '已反将一军薅点' : ''
        );
      }
      if (order.id === 'n_vir_puppets') {
        return siteAction(
          'vir-cut-echo',
          '奇策 · 无视木偶只答执线人',
          '零消耗 · 局面 −2 · 阴气 −1（截断腹语诱问，稳住镜廊双生煞）',
          () => {
            state.h = Math.max(0, state.h - 1);
            recordStep('vir_tactic', '任凭小红木偶歪头咯咯发问，你全程只向执线人报尺核线，绷紧的朱砂丝瞬间平息（局面 −2，阴气 −1）。', 2);
          },
          has('vir_tactic') ? '已无视腹语定局' : ''
        );
      }
      if (isDrownedStudent) {
        return {
          ...siteAction(
            'vir-paper-boat',
            revealDrownedTruth ? '奇策 · 改扎乌篷纸船贴镇水符' : '逆言改骨 · 改扎乌篷纸船贴镇水符',
            revealDrownedTruth
              ? '零消耗 · 局面 −2 · 阴气 −1 · 额外 +6 功德（看破溺亡水厄，以船代马送归）'
              : '零消耗 · 按水厄骨另扎乌篷纸船交渡',
            () => {
              state.h = Math.max(0, state.h - 1);
              state.pts += 6;
              recordStep(
                'vir_tactic',
                '你搁下白纸马，亲手糊出一叶乌篷纸船贴上镇水符轻声道：「姑娘，桥下水冷，马过不去，坐船回家吧。」女学生愣了一瞬，湿冷怨气骤然化作暖雾，低声致谢（局面 −2，阴气 −1，功德 +6）！',
                2
              );
            },
            has('vir_tactic') ? '乌篷纸船已备妥' : ''
          ),
          badge: tabooVerified ? '已核正策' : undefined
        };
      }
      return null;
    })();
    const viralTabooMove: ActionOption | null = (() => {
      if (order.id === 'n_vir_courier') {
        return tabooAction(
          'taboo-peek-box',
          '勾中差评并掀开#444餐箱缝隙窥看',
          '零消耗 · 核查箱内货物后再决定评分',
          ['rite_main', 'vir_tactic'],
          '【破忌反噬 · 箱缝渗寒】箱盖刚掀开半寸，刺骨铁锈腥风猛然冲脸，头盔后那双惨白瞳孔死死锁住了你的手腕！'
        );
      }
      if (order.id === 'n_vir_surgeon') {
        return tabooAction(
          'taboo-swallow-pill',
          '接过试吃白药吞下并伸腕把脉',
          '零消耗 · 顺从验身换取诡医好感',
          ['rite_main', 'vir_tactic'],
          '【破忌反噬 · 白药寒肺】白药片入喉冰凉如碎玻璃，笑面诡医眼底精光一闪，手术刀「嗡」地转快三倍！'
        );
      }
      if (order.id === 'n_vir_senior') {
        return tabooAction(
          'taboo-interrupt-violin',
          '出声催促打断琴声并低头数脚印',
          '零消耗 · 趁早打断尽快交货收摊',
          ['rite_main', 'vir_tactic'],
          '【破忌反噬 · 琴弦骤断】你刚开口催促，琴弦「崩」然断响震裂窗纸，学姐垂发下的冷眸骤然抬起！'
        );
      }
      if (order.id === 'n_vir_zodiac_goat') {
        return tabooAction(
          'taboo-lift-goat-mask',
          '探手去揭双角白羊面具看真容',
          '零消耗 · 确认裁判底细再押牌',
          ['rite_main', 'vir_tactic'],
          '【破忌反噬 · 羊面震慑】指尖离羊面尚余半寸，黄铜怀表「咔哒」倒走三格，猩红牌威顿时暴涨！'
        );
      }
      if (order.id === 'n_vir_jester') {
        return tabooAction(
          'taboo-swap-truename',
          '轻信赌咒在纸替身额头写下本名',
          '零消耗 · 落名立约换红中客守信',
          ['rite_main', 'vir_tactic'],
          '【破忌反噬 · 墨名入骰】笔尖刚落下，三颗白骨骰骤然停在血红一点上，疯笑声震得平安烛差点熄灭！'
        );
      }
      if (order.id === 'n_vir_puppets') {
        return tabooAction(
          'taboo-reply-puppet',
          '低头直接回答怀中小红木偶的搭话',
          '零消耗 · 哄稳木偶免得它吵闹',
          ['rite_main', 'vir_tactic'],
          '【破忌反噬 · 偶颈逆拧】你刚回半个字，小红木偶嘴角咧到耳根咯咯狂笑，绷紧的朱砂细丝差点勒断木架！'
        );
      }
      if (isDrownedStudent) {
        return tabooAction(
          'taboo-white-horse',
          '顺其所求 · 现扎高头白纸马',
          '零消耗 · 依女学生口头诉求扎白马送过桥',
          ['rite_main', 'vir_tactic'],
          '【破忌反噬 · 纸马坍水】高头白纸马刚递近门槛便被刺骨河寒浸成一滩烂纸浆！女学生脸色骤然青白，门外江雾倒灌：「马过不去……南旧桥下好冷啊！」'
        );
      }
      return null;
    })();
    const orthoLabel = isDrownedStudent && !revealDrownedTruth ? '备妥归乡镇水纸器' : mainStep.label;
    const orthoTitle = isDrownedStudent && !revealDrownedTruth ? '正统封符 · 备妥归乡镇水纸器' : `正统仪轨 · ${mainStep.label}`;
    const improviseTitle = isDrownedStudent && !revealDrownedTruth ? '应急歪办 · 急糊渡桥替纸器' : `应急歪办 · ${mainStep.label}`;
    const sealTitle = isDrownedStudent && !revealDrownedTruth ? '送女学生归乡' : doneStep.label;
    moves = [
      ...(viralSpecialMove ? [viralSpecialMove] : []),
      siteAction(
        'rite-orthodox',
        orthoTitle,
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −${order.peak ? 3 : 2}`,
        () => {
          state.s -= ritePaperCost;
          recordStep('rite_main', `你严守「${order.taboo}」，以正统仪轨办妥「${mainStep.label}」。`, order.peak ? 3 : 2);
        },
        has('rite_main')
          ? `已完成「${orthoLabel}」`
          : state.s < ritePaperCost
            ? '缺纸料'
            : ''
      ),
      siteAction(
        'rite-improvise',
        improviseTitle,
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1（缺料兜底）',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep('rite_main', `勉强以歪办糊弄完「${mainStep.label}」，屋里阴气沉了一截。`, 1);
        },
        has('rite_main') ? `已完成「${orthoLabel}」` : ''
      ),
      ...(viralTabooMove ? [viralTabooMove] : []),
      siteAction(
        'seal',
        sealTitle,
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', `${order.client}收妥纸活，悄无声息退入夜色。`, boltBonus),
        finishReason('rite_main', `先完成「${orthoLabel}」`, true)
      )
    ];
  }

  // 主动技能 1：初阶 · 借火定神（每夜限 1 次，零消耗，局面 -2 · 阴气 -1）
  if (hasWardFlame) {
    const flameAction = siteAction(
      'skill-ward-flame',
      '技 · 借灯定神',
      '零消耗 · 每夜 1 次 · 局面 −2 · 阴气 −1',
      () => {
        markSkillUsed('ward_flame');
        state.h = Math.max(0, state.h - 1);
        lowerThreat(2);
        note(state, '【借火定神】你抬手引柜台平安蜡烛与檐下「纸」「火」双灯阳火定神，诡影气焰立退两分（局面 −2，阴气 −1）！');
      },
      usedSkill('ward_flame') ? '今夜已施展过「借灯定神」' : state.threat <= 0 ? '局面已稳' : ''
    );
    flameAction.skill = true;
    moves.push(flameAction);
  }

  // 主动技能 2：宗师 · 阴阳敕令（每夜限 1 次，耗纸料 1；常规夜直推核心步骤且局面 -3，顶格夜煞威护体仅压局 -3 仍须亲行正仪）
  if (hasWardDecree) {
    const pendingStep = order.steps.find((st) => st.key !== 'done' && !has(st.key));
    const canSkipStep = Boolean(pendingStep && !order.peak);
    const decreeAction = siteAction(
      'skill-ward-decree',
      '技 · 阴阳敕令',
      canSkipStep
        ? `纸料 −1 · 每夜 1 次 · 直推「${pendingStep!.label}」且局面 −3`
        : order.peak
          ? '纸料 −1 · 每夜 1 次 · 局面 −3（顶格须亲行核心仪轨）'
          : '纸料 −1 · 每夜 1 次 · 局面 −3（全步骤已备）',
      () => {
        markSkillUsed('ward_decree');
        state.s = Math.max(0, state.s - 1);
        if (canSkipStep && pendingStep) {
          state.steps.push(pendingStep.key);
        }
        lowerThreat(3);
        note(
          state,
          canSkipStep && pendingStep
            ? `【阴阳敕令】耗纸料 1 请出朱砂总敕，稳妥办妥「${pendingStep.label}」并镇灭三分煞气（局面 −3）！`
            : `【阴阳敕令】耗纸料 1 请出朱砂总敕凌空一压，镇灭三分煞气（局面 −3${order.peak ? '；顶格大煞仍须亲行正统仪轨' : ''}）！`
        );
      },
      usedSkill('ward_decree')
        ? '今夜已施展过「阴阳敕令」'
        : state.s < 1
          ? '纸料至少需要 1'
          : !canSkipStep && state.threat <= 0
            ? '局面与步骤均已稳妥'
            : ''
    );
    decreeAction.skill = true;
    moves.push(decreeAction);
  }

  // 主动技能 3：秘传 · 双灯封界（每夜限 1 次，耗纸料 1 燃界，局面 -3、阴气 -2）
  if (hasWardSeal) {
    const sealAction = siteAction(
      'skill-ward-seal',
      '秘 · 双灯封界',
      '纸料 −1 · 每夜 1 次 · 局面 −3 · 阴气 −2',
      () => {
        markSkillUsed('ward_seal');
        state.s = Math.max(0, state.s - 1);
        lowerThreat(3);
        state.h = Math.max(0, state.h - 2);
        note(
          state,
          '【双灯封界】耗净纸 1 引燃门楣「纸」「火」双灯结界，门外阴煞寸步难进（局面 −3，阴气 −2）！'
        );
      },
      usedSkill('ward_seal')
        ? '今夜已施展过「双灯封界」'
        : state.s < 1
          ? '缺纸料'
          : ''
    );
    sealAction.skill = true;
    moves.push(sealAction);
  }

  // P0 系统兑换专属保命道具：护身替纸人（局面 -3！）
  if (state.items.wardDoll > 0) {
    moves.push(
      siteAction(
        'use-ward-doll',
        '祭出护身替纸人镇压',
        `替纸人 ×1（剩 ${state.items.wardDoll}） · 局面 −3`,
        () => {
          state.items.wardDoll -= 1;
          lowerThreat(3);
          note(state, '系统兑换的护身替纸人迎风立起，硬生生压平了屋里大半诡气！');
        },
        state.threat <= 0 ? '局面已稳' : ''
      )
    );
  }

  // 通用道具：安神纸符
  if (state.items.talisman > 0) {
    moves.push(
      siteAction(
        'use-talisman',
        '亮出安神纸符压阵',
        `安神纸符 ×1（剩 ${state.items.talisman}） · 局面 −2`,
        () => {
          state.items.talisman -= 1;
          lowerThreat(2);
          note(state, '朱砂安神纸符镇住了屋里大半动静。');
        },
        state.threat <= 0 ? '局面已稳' : ''
      )
    );
  }

  // P2 #11 具名人情卡：请柳裁缝出面 / 纸马童引路带门
  if (state.favorCards.includes('card_liu')) {
    moves.push(
      siteAction(
        'use-card-liu',
        '动用人情卡 · 请柳裁缝出面',
        '消耗人情卡 · 局面 −3（顶格夜利器）',
        () => {
          state.favorCards = state.favorCards.filter((c) => c !== 'card_liu');
          lowerThreat(3);
          note(state, '柳裁缝隔门喝破一句老行规，屋里的诡异气场骤然矮了三分！');
        },
        state.threat <= 0 ? '局面已稳' : ''
      )
    );
  }

  if (state.favorCards.includes('card_boy')) {
    const pendingStep = order.steps.find((st) => st.key !== 'done' && !has(st.key));
    moves.push(
      siteAction(
        'use-card-boy',
        '动用人情卡 · 纸马童引路带门',
        pendingStep ? '消耗人情卡 · 局面 −2 · 自动推进当前前置步骤' : '消耗人情卡 · 局面 −2',
        () => {
          state.favorCards = state.favorCards.filter((c) => c !== 'card_boy');
          lowerThreat(2);
          if (pendingStep) state.steps.push(pendingStep.key);
          note(state, '纸马童悄无声息上前递过纸活，替你直接压过了最棘手的一步！');
        },
        !pendingStep && state.threat <= 0 ? '局面与步骤均已稳妥' : ''
      )
    );
  }

  // 无尽专属道具：镇煞延更符（当夜剩余回合 +1 且局面 −1）
  if ((state.items.extraTurnCharm ?? 0) > 0) {
    moves.push(
      siteAction(
        'use-extra-turn',
        `祭出镇煞延更符（剩 ${state.items.extraTurnCharm}）`,
        '消耗延更符 ×1 · 本夜剩余回合 +1 · 局面 −1',
        () => {
          state.items.extraTurnCharm = Math.max(0, (state.items.extraTurnCharm ?? 1) - 1);
          // siteAction 末尾会自动 turns -= 1，因此 +2 净增 1 回合
          state.turns += 2;
          lowerThreat(1);
          note(state, '镇煞延更符燃作赤线锁住更漏，今夜生生多出 1 回合余地且局面 −1！');
        },
        ''
      )
    );
  }

  // 双生提线木栓（提线木偶师信物）：每夜首次用净纸或喊小栓搭手额外压局 −1
  const puppetCrossReady = hasToken(state, 'puppet_cross') && !usedSkill('token_puppet_cross');
  const hasIronNerve = hasEndlessBlessing(state, 'blessing_iron_nerve');
  const hasWardCraft = hasEndlessBlessing(state, 'blessing_ward_craft');
  const hasBloodPact = hasEndlessBlessing(state, 'blessing_blood_pact');

  // P2 #11 伙计小栓夜班搭手（胆量 <= 2 拒夜班；习得「纸火护心」每夜首次不掉胆量；无尽赐福「镇魂胆气」全程免掉胆量且压局 +1）
  if (state.helper.hired) {
    const freeNerve = hasIronNerve || (hasWardHeart && !usedSkill('helper_free_assist'));
    const assistPower = 1 + (puppetCrossReady ? 1 : 0) + (hasIronNerve ? 1 : 0);
    moves.push(
      siteAction(
        'helper-assist',
        `喊伙计小栓搭把手（胆量 ${state.helper.nerve}${hasIronNerve ? ' · 镇魂胆气' : puppetCrossReady ? ' · 木栓镇压' : ''}）`,
        freeNerve
          ? `不耗纸料 · 局面 −${assistPower} · ${hasIronNerve ? '镇魂胆气免掉胆量' : '纸火护心免掉胆量'}`
          : `不耗纸料 · 局面 −${assistPower} · 伙计胆量 −1`,
        () => {
          if (hasIronNerve) {
            // 镇魂胆气全程免掉胆量
          } else if (freeNerve) {
            markSkillUsed('helper_free_assist');
          } else {
            state.helper.nerve = Math.max(0, state.helper.nerve - 1);
          }
          if (puppetCrossReady) markSkillUsed('token_puppet_cross');
          lowerThreat(assistPower);
          note(
            state,
            freeNerve
              ? `小栓借${hasIronNerve ? '镇魂胆气' : '护心火势'}${puppetCrossReady ? '与双生提线木栓' : ''}稳住门框与香火（局面 −${assistPower}，未损胆量）。`
              : `小栓咬牙${puppetCrossReady ? '借双生提线木栓' : ''}替你稳住门框与香火（局面 −${assistPower}，胆量降至 ${state.helper.nerve}）。`
          );
        },
        !hasIronNerve && state.helper.nerve <= 2
          ? '小栓吓得发抖，拒上夜班（每晚收尾铺务须热汤安抚，或用醒神清心丸压惊）'
          : state.threat <= 0
            ? '局面已稳'
            : ''
      )
    );
  }

  const paperPower = 1 + (puppetCrossReady ? 1 : 0) + (hasWardCraft ? 1 : 0);
  moves.push(
    siteAction(
      'use-paper',
      hasWardCraft
        ? '用净纸稳住局面 · 替身纸工'
        : puppetCrossReady
          ? '用净纸稳住局面 · 木栓镇压'
          : '用净纸稳住局面',
      `纸料 −1 · 局面 −${paperPower}${hasWardCraft ? '（替身纸工 +1）' : ''}${puppetCrossReady ? '（双生木栓首击 +1）' : ''}`,
      () => {
        state.s -= 1;
        if (puppetCrossReady) markSkillUsed('token_puppet_cross');
        lowerThreat(paperPower);
        note(
          state,
          paperPower >= 2
            ? `净纸配${hasWardCraft ? '替身纸工手法' : '双生提线木栓'}齐压动静，煞气立退（局面 −${paperPower}）。`
            : '净纸压住了动静。'
        );
      },
      state.threat <= 0 ? '局面已稳' : state.s < 1 ? '缺净纸' : ''
    ),
    {
      id: 'press',
      title: '托人压下',
      detail: hasBloodPact ? '人情 −2 · 半报酬 · 借更延寿免把柄' : '人情 −2 · 半报酬 · 留把柄',
      reason: state.f < 2 ? '人情不足' : '',
      danger: hasBloodPact
        ? '这笔单拿一半报酬，消耗 2 人情（借更延寿赐福生效：本次不留把柄）。'
        : '这笔单拿一半报酬，消耗 2 人情并在账上留下一笔把柄。',
      run: () => settleNight(state, 'pressed')
    },
    {
      id: 'flee',
      title: '离开现场',
      detail: '按失败结算 · 夜口碑 −1',
      danger: '现在离开会按普通失败结算，夜口碑另减 1。',
      run: () => settleNight(state, 'fled')
    }
  );

  return moves;
}
