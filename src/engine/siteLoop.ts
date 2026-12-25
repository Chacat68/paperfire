import type { ActionOption, GameState } from '../data/types';
import { getActiveNightOrder, settleNight } from './nightLoop';
import { hasSkill, hasToken, note } from './state';

export function buildSiteMoves(state: GameState): ActionOption[] {
  const order = getActiveNightOrder(state);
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
        '局面 −1 · 不问姓氏',
        () => recordStep('place_horse', '你没多问，把白纸马朝巷口摆正了。', 1),
        has('place_horse') ? '纸马已摆正' : ''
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
          ? '白天找柳裁缝打听后可备窄纸带'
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
        '局面 −1 · 不回头',
        () => recordStep('escort', '你盯着门槛绝不回头，湿透的黑伞被轻轻接走了。', 1),
        has('escort') ? '已送出门' : !has('incense') ? '先点定神香' : ''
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
        isFinale ? '呈交十五日阴阳总账' : '摊开五日夜账对簿',
        '局面 −2 · 如实核对',
        () =>
          recordStep(
            'audit_ledger',
            isFinale
              ? '你把十五日活人与诡异两本账一齐摊开，纸马童微微颔首。'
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
      siteAction(
        'seal',
        '鸣锣散戏送客',
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', '一声清脆散场锣落定，月光下的空太师椅悄然隐去。', boltBonus),
        finishReason('rite_main', '先完成「献三折纸戏偶」', true)
      )
    ];
  } else {
    // D7–D14 常规诡异履约 + 7 位「异闻奇客」专属破局招式（正统/歪办分流）
    const mainStep = order.steps[0];
    const doneStep = order.steps[order.steps.length - 1];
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
      if (order.id === 'n_vir_drowned_student') {
        return siteAction(
          'vir-paper-boat',
          '奇策 · 改扎乌篷纸船贴镇水符',
          '零消耗 · 局面 −2 · 阴气 −1 · 额外 +6 功德（看破溺亡水厄，以船代马送归）',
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
        );
      }
      return null;
    })();
    moves = [
      ...(viralSpecialMove ? [viralSpecialMove] : []),
      siteAction(
        'rite-orthodox',
        `正统仪轨 · ${mainStep.label}`,
        `${ritePaperCost ? '纸料 −1 · ' : '鬼斧免料 · '}局面 −${order.peak ? 3 : 2}`,
        () => {
          state.s -= ritePaperCost;
          recordStep('rite_main', `你严守「${order.taboo}」，以正统仪轨办妥「${mainStep.label}」。`, order.peak ? 3 : 2);
        },
        has('rite_main')
          ? `已完成「${mainStep.label}」`
          : state.s < ritePaperCost
            ? '缺纸料'
            : ''
      ),
      siteAction(
        'rite-improvise',
        `应急歪办 · ${mainStep.label}`,
        hasWardHeart ? '局面 −1 · 纸火护心免增阴气' : '局面 −1 · 阴气 +1（缺料兜底）',
        () => {
          if (!hasWardHeart) state.h += 1;
          recordStep('rite_main', `勉强以歪办糊弄完「${mainStep.label}」，屋里阴气沉了一截。`, 1);
        },
        has('rite_main') ? `已完成「${mainStep.label}」` : ''
      ),
      siteAction(
        'seal',
        doneStep.label,
        boltBonus ? '玄铁门闩 · 局面≤1可封门交付' : '完成交付',
        () => recordStep('done', `${order.client}收妥纸活，悄无声息退入夜色。`, boltBonus),
        finishReason('rite_main', `先完成「${mainStep.label}」`, true)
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

  // P2 #11 伙计小栓夜班搭手（胆量 <= 2 拒夜班；习得「纸火护心」每夜首次不掉胆量）
  if (state.helper.hired) {
    const freeNerve = hasWardHeart && !usedSkill('helper_free_assist');
    const assistPower = puppetCrossReady ? 2 : 1;
    moves.push(
      siteAction(
        'helper-assist',
        `喊伙计小栓搭把手（胆量 ${state.helper.nerve}${puppetCrossReady ? ' · 木栓镇压' : ''}）`,
        freeNerve
          ? `不耗纸料 · 局面 −${assistPower} · 纸火护心免掉胆量`
          : `不耗纸料 · 局面 −${assistPower} · 伙计胆量 −1`,
        () => {
          if (freeNerve) {
            markSkillUsed('helper_free_assist');
          } else {
            state.helper.nerve = Math.max(0, state.helper.nerve - 1);
          }
          if (puppetCrossReady) markSkillUsed('token_puppet_cross');
          lowerThreat(assistPower);
          note(
            state,
            freeNerve
              ? `小栓借你护心火势${puppetCrossReady ? '与双生提线木栓' : ''}稳住门框与香火（局面 −${assistPower}，纸火护心未损胆量）。`
              : `小栓咬牙${puppetCrossReady ? '借双生提线木栓' : ''}替你稳住门框与香火（局面 −${assistPower}，胆量降至 ${state.helper.nerve}）。`
          );
        },
        state.helper.nerve <= 2
          ? '小栓吓得发抖，拒上夜班（每晚收尾铺务须热汤安抚，或用醒神清心丸压惊）'
          : state.threat <= 0
            ? '局面已稳'
            : ''
      )
    );
  }

  const paperPower = puppetCrossReady ? 2 : 1;
  moves.push(
    siteAction(
      'use-paper',
      puppetCrossReady ? '用净纸稳住局面 · 木栓镇压' : '用净纸稳住局面',
      `纸料 −1 · 局面 −${paperPower}${puppetCrossReady ? '（双生木栓每夜首击 +1）' : ''}`,
      () => {
        state.s -= 1;
        if (puppetCrossReady) markSkillUsed('token_puppet_cross');
        lowerThreat(paperPower);
        note(
          state,
          puppetCrossReady
            ? '净纸配双生提线木栓齐压动静，煞气立退两分（局面 −2）。'
            : '净纸压住了动静。'
        );
      },
      state.threat <= 0 ? '局面已稳' : state.s < 1 ? '缺净纸' : ''
    ),
    {
      id: 'press',
      title: '托人压下',
      detail: '人情 −2 · 半报酬 · 留把柄',
      reason: state.f < 2 ? '人情不足' : '',
      danger: '这笔单拿一半报酬，消耗 2 人情并在账上留下一笔把柄。',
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
