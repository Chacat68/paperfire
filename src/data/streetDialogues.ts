import { getScheduledNightOrder } from './night';
import { TEAHOUSE_GOSSIPS } from './street';
import type { DialogueMood, GameState, StreetShopId } from './types';

export interface StreetShopKeeperMeta {
  shopId: StreetShopId;
  shopName: string;
  zone: 'front' | 'back';
  characterId: string;
  speaker: string;
  roleTag: string;
  enterSfx: 'abacus' | 'paper' | 'bell' | 'incense' | 'tea' | 'wood';
  greet: (state: GameState) => { cue: string; line: string; mood: DialogueMood; eerie?: boolean };
  farewell: (state: GameState) => string;
  chatTopics: Array<{
    id: string;
    buttonTitle: string;
    buttonDetail: string;
    playerLine: string;
    reply: (state: GameState) => { cue: string; line: string; mood: DialogueMood; eerie?: boolean };
  }>;
}

export const STREET_SHOP_META: Record<StreetShopId, StreetShopKeeperMeta> = {
  grocery: {
    shopId: 'grocery',
    shopName: '镇集杂货铺',
    zone: 'front',
    characterId: 'grocer_zhou',
    speaker: '杂货铺周掌柜',
    roleTag: '镇集杂货铺',
    enterSfx: 'abacus',
    greet: (state) => {
      if (state.s <= 2) {
        return {
          cue: '周掌柜拨了两下红木算盘，探身朝你手里的空帆布袋瞥了一眼。',
          line: '「哟，新掌柜脸色紧着呢——铺里**纸料见底**了吧？我刚晒出一批干爽宣纸，要小捆还是大捆？」',
          mood: 'pleased'
        };
      }
      if (state.h >= 8) {
        return {
          cue: '周掌柜鼻尖轻耸，顺手把柜台上的黄纸往里挪了半寸。',
          line: '「嘶……掌柜你身上这股**潮冷香灰味**够冲的。昨夜没少费神吧？快进来说话，别把雾气带柜台上来。」',
          mood: 'wary'
        };
      }
      return {
        cue: '周掌柜把油亮红木算盘夹在臂弯里，笑眯眯扬了扬下巴。',
        line: '「永安铺掌柜稀客呀！今早天雾重，我特意留了几捆**防潮好纸**在里架，先聊聊还是直接点货？」',
        mood: 'warm'
      };
    },
    farewell: () => '周掌柜拨响算盘珠送你出门：「慢走！哪天缺纸了只管过来，老街坊不坑你。」',
    chatTopics: [
      {
        id: 'price',
        buttonTitle: '「周掌柜，今儿纸价与货色可稳当？」',
        buttonDetail: '闲聊行情 · 免工时',
        playerLine: '周掌柜，最近雾重潮大，您这批宣纸价钱与干湿度可还稳当？',
        reply: (state) => {
          const left = Math.max(0, 2 - state.streetSupplyUses);
          return {
            cue: '周掌柜拍拍身旁摞得齐整的油纸包，算盘珠清脆一响。',
            line:
              left > 0
                ? `「放心！我给永安铺留的都是**顶层防潮料**，大捆折算下来比散买省两块现钱。今日还能替你匀 **${left} 回** 货。」`
                : '「今儿两趟货额都匀给你啦！再多我自家红白散客就断供咯，明早卯时再来拿头茬干纸。」',
            mood: 'pleased'
          };
        }
      },
      {
        id: 'abacus',
        buttonTitle: '「您这红木算盘，怎缺了颗底珠？」',
        buttonDetail: '打听旧事 · 免工时',
        playerLine: '周掌柜，我瞧您这把油亮红木算盘，右下档怎么单单缺了一颗底珠？',
        reply: (state) => ({
          cue: '周掌柜拨珠的手顿了一瞬，神色收起几分商人的精明，压低嗓音。',
          line:
            state.day >= 5
              ? '「嘘……早年老沈替整条街压一笔**鬼账**时，差颗活人阳木珠镇档，借走后再没还回来。只要你们铺里双红灯亮着，这笔账就算值了。」'
              : '「嘿，老物件咯！当年跟你们铺前任东家打过一回交道，**缺颗珠子反倒算不清阴间烂账**，也算是保平安的土法子。」',
          mood: 'wary',
          eerie: state.day >= 5
        })
      }
    ]
  },

  clinic: {
    shopId: 'clinic',
    shopName: '林氏诊所',
    zone: 'front',
    characterId: 'doctor_lin',
    speaker: '林医生',
    roleTag: '林氏诊所',
    enterSfx: 'paper',
    greet: (state) => {
      if (state.h >= 8) {
        return {
          cue: '林医生推了推细框眼镜，眉头微皱地朝你递来一片酒精棉。',
          line: '「你指尖发青、体温偏低——从医学角度看这是**湿寒入体**。先擦擦手，我这儿刚配好一批艾草药香纸，最能散潮气。」',
          mood: 'wary'
        };
      }
      return {
        cue: '林医生刚擦拭完玻璃药柜，闻声转过身来，诊所里飘着淡淡来苏水与艾草香。',
        line: '「永安铺掌柜来了？诊所刚熏过艾叶，我留了些**洁净药香纸料**。若觉得屋里发闷发冷，拿回去既能扎活也能清气。」',
        mood: 'warm'
      };
    },
    farewell: () => '林医生扶正听诊器目送你离去：「夜里湿气重，少吹穿堂风——纸挂务必保持干燥洁净。」',
    chatTopics: [
      {
        id: 'symptom',
        buttonTitle: '「林医生，近来镇上可有人染怪寒症？」',
        buttonDetail: '询问镇情 · 免工时',
        playerLine: '林医生，最近连日浓雾，来诊所看病的街坊里可有觉得发冷、听见怪响的？',
        reply: (state) => {
          const nightOrder = getScheduledNightOrder(state.day, state.h);
          return {
            cue: '林医生合上病历本，语气故作镇定却微微压低了声音。',
            line:
              state.h >= 7
                ? '「低气压诱发的集体幻觉罢了……不过昨夜好几户都说听见门外有动静。**你铺子阴气偏重**，趁白天拿包药香纸回去压一压更稳妥。」'
                : `「大多是受凉失眠。倒是今早有街坊念叨**「${nightOrder.title.split('·')[0].trim()}」**那一块雾特别厚……纯属气象反常，你夜里关紧门窗便是。」`,
            mood: 'wary'
          };
        }
      },
      {
        id: 'former',
        buttonTitle: '「前任老掌柜从前也常来诊所拿药？」',
        buttonDetail: '探听旧档 · 免工时',
        playerLine: '林医生，我接手纸扎铺前，上一任沈掌柜是不是也常半夜来您这儿拿药？',
        reply: (state) => ({
          cue: '林医生握着钢笔的指节微微发白，目光无意识扫过锁着的抽屉底层。',
          line:
            state.day >= 4
              ? '「……他失踪前夜确实来敲过门，说自己**听不见心跳**。我拿听诊器贴上去，他胸口响的不是脉搏，倒像宣纸被风轻轻吹动。」'
              : '「他偶尔来买点安神片与艾草纸。说来奇怪，那人从不让我量体温，总说**活人火气太盛反而容易招门外的东西盯上**。」',
          mood: 'eerie',
          eerie: true
        })
      }
    ]
  },

  tailor: {
    shopId: 'tailor',
    shopName: '柳记裁缝铺',
    zone: 'front',
    characterId: 'liu_tailor',
    speaker: '柳裁缝',
    roleTag: '柳记裁缝铺',
    enterSfx: 'paper',
    greet: (state) => {
      const informed = state.informedDays.includes(state.day);
      const nightOrder = getScheduledNightOrder(state.day, state.h);
      if (informed) {
        return {
          cue: '柳裁缝捏着一截朱砂红线，抬眼淡淡扫过你衣袖上的纸灰。',
          line: `「今夜的忌讳我已交代清楚：**${nightOrder.taboo}** 案台上的朱砂墨和剪刀还温着，要用便趁早。」`,
          mood: 'warm'
        };
      }
      if (state.day === 3) {
        return {
          cue: '柳裁缝把老铁剪「咔」地按在案板上，神色少见地凝重。',
          line: '「你来得正好。今夜老街要犯**第三盏灯**的忌，先听我把规矩说透，再借我案台裁一条窄纸带备着。」',
          mood: 'wary',
          eerie: true
        };
      }
      return {
        cue: '柳裁缝放下磨得发亮的竹尺，左腕那截朱砂红线在灯下隐隐发亮。',
        line: '「新掌柜脚步倒是轻。白天推我这扇门，无非两件事——**问今夜规矩**，或是**借案台备符料**。说吧，先问哪样？」',
        mood: 'warm'
      };
    },
    farewell: () => '柳裁缝低头理了理红线：「记牢我说的话，子时以后宁可少赚一单，也莫拿阳间嘴硬去撞旧忌。」',
    chatTopics: [
      {
        id: 'rules',
        buttonTitle: '「柳姐，辨别门外假客有什么窍门？」',
        buttonDetail: '讨教行规 · 免工时',
        playerLine: '柳姐，入夜敲门的不止一路人，您教教我怎么一眼识破披皮骗门的诱杀诡？',
        reply: () => ({
          cue: '柳裁缝拿竹尺在桌沿轻轻敲了三下，眼神如针般锋利。',
          line: '「记住两条死规矩：真来买纸活的，**只在柜台前按旧例谈价**；凡是催你**熄灯、跨出门槛、顺着他去暗处**的，十成十是索命的伪装！」',
          mood: 'wary'
        })
      },
      {
        id: 'red_thread',
        buttonTitle: '「您手腕这截朱砂红线，很有年头了吧？」',
        buttonDetail: '探问旧情 · 免工时',
        playerLine: '柳姐，我看您左腕总绕着这截褪了色的朱砂红线，也是裁衣用的压线么？',
        reply: (state) => ({
          cue: '柳裁缝下意识用指腹摩挲腕间红线，眸光沉了一瞬。',
          line:
            state.day >= 8
              ? '「这是老沈走前最后一晚托我收好的**压线信物**。他说哪天新掌柜真撑过半月大账，便把这条线替他系在门闩上。」'
              : '「这可不是量活人衣裳的线。二十年前大雾封镇那夜，它曾缝过永安铺的**镇门红帐**——等你多守几夜，自会明白它有多沉。」',
          mood: 'eerie',
          eerie: true
        })
      }
    ]
  },

  incense: {
    shopId: 'incense',
    shopName: '对门香火店',
    zone: 'front',
    characterId: 'incense_rival',
    speaker: '香火王老三',
    roleTag: '对门香火店',
    enterSfx: 'incense',
    greet: (state) => {
      if (state.incenseDealToday) {
        return {
          cue: '王老三翘着二郎腿磕了磕烟灰，斜着眼打量你。',
          line: '「嘿，今儿的买卖不都两清了么？怎么，新掌柜还打算在我这儿白蹭茶喝？明儿缺料再过来！」',
          mood: 'wary'
        };
      }
      if (state.s <= 2 || state.handle > 0 || state.h >= 8) {
        return {
          cue: '王老三眼尖地瞧出你眉间倦色，咧嘴露出半口黄牙。',
          line: '「哟呵，永安铺的大掌柜也肯迈进我这破门啦？手头紧还是**阴气把柄压不住**了？只要肯掏现钱，老三我这儿什么野路子都有！」',
          mood: 'pleased'
        };
      }
      return {
        cue: '王老三甩着沾满硫磺香灰的袖口，靠在门框上阴阳怪气地哼了一声。',
        line: '「稀奇呀，对门高贵的正统纸扎铺掌柜大驾光临！我这儿只有**便宜脏纸料**和**江湖偏门路子**，瞧得上就谈，瞧不上请便！」',
        mood: 'wary'
      };
    },
    farewell: () => '王老三冲你背影啐了一口又嘟囔道：「哼，夜里把你那两盏红灯看牢咯，别连累对门！」',
    chatTopics: [
      {
        id: 'banter',
        buttonTitle: '「王老三，你这香怎么一股硫磺味？」',
        buttonDetail: '同行呛声 · 免工时',
        playerLine: '王老三，隔着条街都闻见你炉里冲鼻子的硫磺味，就不怕熏跑街坊主顾？',
        reply: () => ({
          cue: '王老三翻了个白眼，一把抓起把便宜黄香抖得哗哗响。',
          line: '「少拿师门那套端架子！活人买香图个便宜响亮，哪像你们永安铺专接那些**见不得光的夜单**？真到揭不开锅的时候，还不是得来求我的 8 块脏料！」',
          mood: 'wary'
        })
      },
      {
        id: 'secret_incense',
        buttonTitle: '「听说老沈出事那晚，你朝我铺门扔过香？」',
        buttonDetail: '试探真心 · 免工时',
        playerLine: '街坊私下都说，十天前老沈失踪那晚，有人看见你朝永安铺门前扔了三支上等安神香。',
        reply: () => ({
          cue: '王老三脸色骤然一僵，连忙扭头去拨弄香炉盖，嘴硬地辩解。',
          line: '「胡扯！谁嚼的舌根？我是……我是怕你们那两盏**破红灯真灭了**，巷子里的脏东西顺道拐进我铺子！别多想，谈正事！」',
          mood: 'pleased'
        })
      }
    ]
  },

  teahouse: {
    shopId: 'teahouse',
    shopName: '德昌茶楼',
    zone: 'back',
    characterId: 'teahouse_mistress',
    speaker: '茶馆老板娘',
    roleTag: '德昌茶楼',
    enterSfx: 'tea',
    greet: (state) => {
      const visited = (state.streetVisitedToday ?? []).includes('teahouse');
      if (visited) {
        return {
          cue: '茶馆老板娘提着铜嘴长壶过来添了半盏滚水，茉莉茶香扑面。',
          line: '「茶还温着呢，掌柜慢些喝。今天茶客嘴里的风声都告诉你了，歇够了再回铺子也不迟。」',
          mood: 'warm'
        };
      }
      return {
        cue: '茶馆老板娘挽着银簪迎上来，眼波灵动地打量了你一圈，引你往临窗茶座坐。',
        line: '「永安铺掌柜难得偷半个时辰闲！刚沏好的**头茬茉莉压惊茶**，花六个现钱坐下来听听街坊闲话，顺带散散身上寒气？」',
        mood: 'warm'
      };
    },
    farewell: () => '茶馆老板娘笑着拂袖相送：「得空常来坐坐，北巷口有点风吹草动，我头一个给你捎信。」',
    chatTopics: [
      {
        id: 'gossip',
        buttonTitle: '「老板娘，今儿茶客都在嚼什么舌根？」',
        buttonDetail: '白听一耳朵 · 免工时',
        playerLine: '老板娘耳目最灵，今天满堂茶客压低嗓门都在聊哪桩新鲜事？',
        reply: (state) => {
          const line = TEAHOUSE_GOSSIPS[(state.day + 2) % TEAHOUSE_GOSSIPS.length];
          return {
            cue: '老板娘拿团扇半遮嘴角，朝临窗那桌轻抬下巴。',
            line: `「诺，刚散的那桌跑码头客商正说呢——**${line}** 你心里有数就行。」`,
            mood: 'warm'
          };
        }
      },
      {
        id: 'empty_cup',
        buttonTitle: '「柜台角那只空茶杯，是留给谁的？」',
        buttonDetail: '探问旧俗 · 免工时',
        playerLine: '老板娘，我留神看了两回，您柜台暗角总摆着一只不让人碰的空茶杯，这是老规矩？',
        reply: () => ({
          cue: '老板娘脸上笑意敛去三分，望向北巷深处雾气沉沉的牌坊。',
          line: '「北巷开茶馆的都知道，**给过路无名客留半盏热气，省得夜里来讨茶**。倒是你们纸扎铺门楣那双红灯，比我这一百盏茶都管用。」',
          mood: 'eerie',
          eerie: true
        })
      }
    ]
  },

  bookstore: {
    shopId: 'bookstore',
    shopName: '墨香书肆',
    zone: 'back',
    characterId: 'old_scholar',
    speaker: '镇志老学究',
    roleTag: '墨香书肆',
    enterSfx: 'paper',
    greet: (state) => {
      const visited = (state.streetVisitedToday ?? []).includes('bookstore');
      if (visited) {
        return {
          cue: '老学究推了推厚底圆框眼镜，小心抚平案上的线装旧页。',
          line: '「方才那卷残志抄录得仔细。明日再来翻下一匣罢，旧纸经不起连着折腾。」',
          mood: 'warm'
        };
      }
      return {
        cue: '老学究从成堆线装县志后抬起头，镜片反射着案头微弱的煤油灯光。',
        line: '「哦？是永安纸扎铺的新东家！我这儿刚收进几册**民国残缺旧县志**，里头记着不少老镇异闻，可有兴致翻检一番？」',
        mood: 'warm'
      };
    },
    farewell: () => '老学究拱了拱手：「纸墨记真史，灯火照人心。掌柜若在铺里翻出什么旧残页，不妨也带来对一对。」',
    chatTopics: [
      {
        id: 'chronicle',
        buttonTitle: '「老先生，县志里怎么写永安镇的来历？」',
        buttonDetail: '考据镇史 · 免工时',
        playerLine: '老先生编修县志多年，清末民国旧图里对咱们永安镇到底是怎么记的？',
        reply: () => ({
          cue: '老学究压低嗓音，枯瘦手指在泛黄舆图上轻轻一点。',
          line: '「说来骇人——清末舆图上根本没有「永安镇」，这片雾地原名**「冥墟口」**。后来镇口立起纸扎铺挂了双红灯，才改叫「永安」。」',
          mood: 'eerie',
          eerie: true
        })
      },
      {
        id: 'ledger_lore',
        buttonTitle: '「听说每过几年，纸扎铺就会换新掌柜？」',
        buttonDetail: '追问异档 · 免工时',
        playerLine: '老先生，我在旧账里瞧见好几种笔迹，这铺子从前每隔几年就换一位外乡掌柜么？',
        reply: (state) => ({
          cue: '老学究叹了口气，摘下眼镜慢慢擦拭镜片。',
          line:
            state.day >= 6
              ? '「不错……可档案里查不到半份迁出户籍。唯有**每逢十五日大账收官前**，戏楼与堂屋总会多出一把空椅子，你务必留个心眼。」'
              : '「县档里确实缺了几十页户籍记录。每任掌柜字迹虽不同，账尾落的朱砂印却分毫不差——**多翻旧档攒些线索**，总比蒙在鼓里强。」',
          mood: 'wary'
        })
      }
    ]
  },

  shrine: {
    shopId: 'shrine',
    shopName: '城隍香火堂',
    zone: 'back',
    characterId: 'pilgrim_day',
    speaker: '守堂老香客',
    roleTag: '城隍香火堂',
    enterSfx: 'bell',
    greet: (state) => {
      const visited = (state.streetVisitedToday ?? []).includes('shrine');
      if (visited) {
        return {
          cue: '铁香炉里三炷清香笔直燃着，檀烟缭绕间，守堂香客合掌微颔。',
          line: '「今日香火已敬，神案清烟未散。掌柜心中定稳，可安心回铺迎客。」',
          mood: 'warm'
        };
      }
      return {
        cue: '城隍堂内青烟袅袅，背着竹笠的还愿香客正添完香灰，见你踏进门槛忙让开半步。',
        line:
          state.h >= 7
            ? '「哎呀，掌柜眉间青气这么重！快趁白天在城隍老爷案前**敬三炷清香压煞**，铁炉香火最能化阴寒。」'
            : '「掌柜也来上香啦？城隍堂这口老铁炉灵验得很，心里发毛或伙计胆怯时，来求缕清烟最安神。」',
        mood: state.h >= 7 ? 'wary' : 'warm'
      };
    },
    farewell: () => '香客朝城隍像拜了拜，转头叮嘱你：「愿神明保佑，门楣那对红灯长明不灭！」',
    chatTopics: [
      {
        id: 'vow',
        buttonTitle: '「老哥，听说您年年翻山来还香灯愿？」',
        buttonDetail: '闲话善缘 · 免工时',
        playerLine: '老哥您这竹笠看着走了不少山路，每年雾季都特意翻山来镇上还愿么？',
        reply: () => ({
          cue: '香客憨厚地笑了笑，眼眶却微微泛红。',
          line: '「三年前娃子走丢在荒坡枯井边，子时浓雾里漂来一盏写着**「火」字的破红纸灯**领他回家。老辈说，那是永安铺灯火结下的善缘！」',
          mood: 'pleased'
        })
      },
      {
        id: 'incense_omen',
        buttonTitle: '「这铁炉里的香烟，能看出今夜动静么？」',
        buttonDetail: '观烟察煞 · 免工时',
        playerLine: '老哥在庙里待得久，您瞧今日铁炉里这几缕青烟，可有什么讲究？',
        reply: (state) => ({
          cue: '香客眯眼望着香炉上盘旋的青烟，神色渐渐端肃。',
          line:
            state.h >= 8
              ? '「烟柱发散往地砖压——说明你铺子里**积的阴气重了**，赶紧上三炷清香散一散，夜里履约能少吃大亏。」'
              : '「青烟笔直冲梁，这叫**阳气护顶**！只要夜里守住门规不乱吹灯，稳当得很。」',
          mood: state.h >= 8 ? 'wary' : 'warm'
        })
      }
    ]
  },

  alley: {
    shopId: 'alley',
    shopName: '老槐巷口',
    zone: 'back',
    characterId: 'ajie_day',
    speaker: '阿杰',
    roleTag: '老槐巷口 · 探店博主',
    enterSfx: 'wood',
    greet: (state) => {
      if (state.rumor && state.day === 4 && !state.calmDone) {
        return {
          cue: '阿杰正低头猛戳手机屏幕，听见脚步声尴尬地挠了挠后脑勺。',
          line: '「哎掌柜你来得正好！镇群里那些闲话闹得太凶，你若信得过我，拿 8 块钱请群里几个热心肠喝杯茶，我当场替你**递话圆场**！」',
          mood: 'wary'
        };
      }
      return {
        cue: '阿杰举着防抖云台对着青石牌坊拍个不停，见你走近连忙把镜头偏开。',
        line: '「哟，永安铺掌柜也来逛深巷啦？这老槐树根和石龛缝里经常能翻出**街坊丢下的旧纸旧钱**，要不要顺手巡查拾遗？」',
        mood: 'pleased'
      };
    },
    farewell: () => '阿杰朝你比了个手势：「回见啊掌柜！哪天拍完老手艺正片，我头一个拿去给你审！」',
    chatTopics: [
      {
        id: 'camera',
        buttonTitle: '「阿杰，你镜头在老槐巷拍到什么了？」',
        buttonDetail: '打听见闻 · 免工时',
        playerLine: '阿杰，你整天举着手机在深巷里钻，这青石牌坊后头真拍出什么稀奇画面没？',
        reply: (state) => ({
          cue: '阿杰凑近半步，神秘兮兮地把手机屏往你跟前递了递，又飞快收回。',
          line:
            state.day >= 3
              ? '「别提了！昨晚回放素材，牌坊下明明没人，镜头右下角却飘过半片**带方孔的黄纸钱**……吓得我赶紧把直播间关了！」'
              : '「白天看着就是条老青石巷，可每次走到老槐树底下，手机信号立马归零、电量哗哗掉——我估摸着这儿磁场邪门得很！」',
          mood: 'eerie',
          eerie: state.day >= 3
        })
      },
      {
        id: 'tips',
        buttonTitle: '「这深巷里拾遗，平日都能捡着啥？」',
        buttonDetail: '聊巷尾拾遗 · 免工时',
        playerLine: '我看你常在石牌坊附近转悠，老槐树根那片每日都能翻出些什么物件？',
        reply: () => ({
          cue: '阿杰压低声音笑了笑，指了指青砖墙角的小土地龛。',
          line: '「看运道！有时是防潮油纸包着的**无主净宣**、旧铜洋，碰上浓雾天还能在砖壁拓到**罕见民俗诡纹**，白赚一笔功德呢！」',
          mood: 'warm'
        })
      }
    ]
  }
};

export function getShopActionReaction(
  _shopId: StreetShopId,
  actionId: string,
  state: GameState
): { playerLine: string; cue: string; line: string; mood: DialogueMood; eerie?: boolean } {
  const nightOrder = getScheduledNightOrder(state.day, state.h);
  switch (actionId) {
    case 'supply_small':
      return {
        playerLine: '周掌柜，给我来一小捆干爽普通纸料。',
        cue: '周掌柜利落扯过麻绳把四刀宣纸扎紧，算盘珠噼啪一响。',
        line: '「好嘞！**四份干爽净纸**捆严实了。提回去莫挨墙角返潮，不够随时再来！」',
        mood: 'pleased'
      };
    case 'supply_large':
      return {
        playerLine: '周掌柜，来一大捆纸料，照老规矩算实惠点。',
        cue: '周掌柜喜笑颜开，亲自抱出一大摞扎得方方正正的厚宣纸放上柜台。',
        line: '「掌柜敞亮！**十份大捆好料**给你码齐了，够铺子连扎好几场大活，慢拿慢放！」',
        mood: 'pleased'
      };
    case 'supply_lin_clean':
      return {
        playerLine: '林医生，劳烦配一包艾草药香纸料，铺里有些发潮。',
        cue: '林医生从恒温药柜取出油纸封好的清冽药纸，顺手递给你一张干爽纸巾。',
        line: '「拿好，这批用艾叶与檀木熏过，**三份洁净纸料外加散潮压寒**——记住，保持干燥比什么偏方都管用。」',
        mood: 'warm'
      };
    case 'inquire_liu':
      return {
        playerLine: '柳姐，麻烦替我掌掌眼，今夜登门的那位有什么忌讳？',
        cue: '柳裁缝捏紧腕间朱砂红线，凑近柜台压低嗓音一字一顿道。',
        line: `「记死了——今夜那位最忌：**${nightOrder.taboo}** ${nightOrder.intelHintVerified.replace(/^已核实｜/, '')}」`,
        mood: 'wary',
        eerie: true
      };
    case 'prepare_strip':
      return {
        playerLine: '柳姐，借您的铁剪与朱砂案台一用，我裁一条窄纸带。',
        cue: '柳裁缝让出半边案台，看着你用老铁剪利落裁出一条朱砂窄纸带。',
        line: '「手倒是稳。把这条**窄纸带**夹进夜账头一页，今夜见到第三盏灯动静，头一手便封上去。」',
        mood: 'warm'
      };
    case 'craft_talisman':
      return {
        playerLine: '柳姐，借您案头朱砂墨，我提前折一张安神纸符备着。',
        cue: '柳裁缝替你研开朱砂，目送你一折一压叠出棱角分明的三角纸符。',
        line: '「符角折得齐整。夜里履约若觉场面压不住，祭出这张**安神纸符**，能硬生生把局面压下两格。」',
        mood: 'pleased'
      };
    case 'incense_dirty_supply':
      return {
        playerLine: '王老三，低价那捆次料我收了，快拿出来。',
        cue: '王老三贼兮兮往门外瞅了一眼，从柜底拖出一捆带着冷灰味的受潮黄纸。',
        line: '「嘿嘿，识时务！**六份便宜料**归你，现钱两清——沾了点阴灰别赖我，救急嘛！」',
        mood: 'wary',
        eerie: true
      };
    case 'incense_shift_heat':
      return {
        playerLine: '王老三，这十四块现钱你拿着，替我把这桩麻烦压下去。',
        cue: '王老三一把攥紧现钞塞进怀里，嘴角扯出个意味深长的冷笑。',
        line: '「钱到位好说！这股晦气我先替你揽进炉里……不过**街坊嘴碎**，明儿铺子名声掉点渣可怨不得老三。」',
        mood: 'eerie',
        eerie: true
      };
    case 'explore_teahouse': {
      const rumor = TEAHOUSE_GOSSIPS[(state.day - 1) % TEAHOUSE_GOSSIPS.length];
      return {
        playerLine: '老板娘，沏壶茉莉热茶，我想坐会儿听听街坊闲谈。',
        cue: '茶馆老板娘高提铜壶斟满清亮热茶，茶雾升腾间压低声儿附耳道。',
        line: `「喝口热茶压压惊。**${rumor}** 街坊们见你肯来叙旧，心里也踏实多了。」`,
        mood: 'pleased'
      };
    }
    case 'explore_bookstore':
      return {
        playerLine: '老先生，容我花点茶水钱翻检一番那几匣旧县志残卷。',
        cue: '老学究点亮案头小灯，陪你一页页拂去宣纸灰尘，眼中渐露赞许。',
        line: '「好眼力！这几段**老镇民国旧档**你抄得极细，既有考据功德，也能帮你看清暗处的门道。」',
        mood: 'pleased'
      };
    case 'explore_shrine':
      return {
        playerLine: '劳烦借火，我想在城隍老爷案前敬三炷清香。',
        cue: '三炷清香稳稳插入铁炉，青烟笔直上升，满堂阴寒顿时消散大半。',
        line: '「香烟直上不偏，**大吉压煞之象**！掌柜身上的寒气退了不少，连带铺里伙计也能心安几分。」',
        mood: 'pleased'
      };
    case 'explore_alley':
      return {
        playerLine: '阿杰，我顺着老槐树根和土地小龛仔细瞧瞧，看有没有遗落物件。',
        cue: '阿杰凑过来替你打着手机电筒，忽地低呼一声指向青砖石缝。',
        line: '「卧槽掌柜你手气真旺！这缝里藏的好东西我转了三圈都没瞧见，赶紧收好！」',
        mood: 'pleased'
      };
    case 'calm_rumor':
      return {
        playerLine: '阿杰，这 8 块钱你拿去请群里街坊喝茶，帮我把闲话圆过去。',
        cue: '阿杰立马在镇群里连发两条语音外加红包，屏幕叮咚响成一片。',
        line: '「搞定！我把那晚的事说成老街民俗拍摄误会，**街坊们口风立刻松下来了**，放心！」',
        mood: 'pleased'
      };
    default:
      return {
        playerLine: '多谢照应。',
        cue: '对方微微颔首。',
        line: '「老街坊客气什么，慢走。」',
        mood: 'warm'
      };
  }
}
