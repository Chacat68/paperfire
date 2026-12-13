import type { DayOrderDef } from './types';

export const DAY_ORDERS: DayOrderDef[] = [
  // D1 教学与开铺稳底（活人需求）
  {
    id: 'd1_chen_white',
    dayMin: 1,
    dayMax: 1,
    fixedDay: 1,
    client: '陈婶（活人街坊）',
    title: '老周家素白花篮与引路灯',
    summary: '老街坊托陈婶来订一对白事花篮与纸灯，要求干净利落。陈婶顺嘴嘀咕：昨夜巷口有人听见纸马蹄声。',
    guestArt: 'chen_auntie',
    hassleNote: '活人日常麻烦：挑剔纸面洁净，交货时别笑场，无性命之虞。',
    storyBeats: [
      {
        speaker: '陈婶',
        cue: '她挎着铺蓝花布的竹篮快步跨进铺门，先熟门熟路地把柜台角浮灰拂了拂，打量你两眼笑道。',
        line: '「哎呀，总算重挂红灯开张了！我叫陈婶，巷尾住了一辈子，街坊谁家办红白事都爱托我跑腿。前任老板十天前没打招呼就走了，铺子黑灯瞎火的，大家心里都发毛呢。」'
      },
      {
        speaker: '陈婶',
        cue: '她从篮子里摸出张折叠整齐的红白账条拍在柜台上，压低语气交代起正事。',
        line: '「今儿一早巷尾老周家走了位老太太，托我来订一对素白花篮和两盏引路纸灯。她家儿媳妇眼尖得很，极挑剔纸面洁净整齐；交货时候你也绷住脸，白事上切忌笑场。」'
      },
      {
        speaker: '陈婶',
        cue: '临了她往门外浓雾笼罩的老街瞥了一眼，特意往柜台凑近半步补了一句。',
        line: '「新掌柜，咱老街坊实话提醒你一句：昨夜半更有人听见巷口哒哒响，像纸马走夜路。白天咱们活人的活最多嘴碎麻烦些；可天黑后谁再拍门说是俺家亲戚——我娘家压根没人住镇里，你可千万听仔细再应！」'
      }
    ],
    payBase: 28,
    apCost: 2,
    needS: 2,
    tyReward: 1,
    ptsReward: 6,
    lightTaboo: '白事交货勿笑场',
    priority: 10
  },
  {
    id: 'd1_li_house',
    dayMin: 1,
    dayMax: 15,
    client: '李家新房（活人户主）',
    title: '老青砖院朱砂安神符',
    summary: '镇东新楼搬家图个心安，要一叠朱砂安神符和门贴。',
    guestArt: 'day_villager',
    hassleNote: '活人日常麻烦：催着中午前拿去贴门，活计简单稳妥。',
    storyBeats: [
      {
        speaker: '李家户主',
        cue: '他手里紧紧攥着一串新配的黄铜钥匙，跨进门先仰头看了眼门楣「纸」「火」双红灯，长松了口气。',
        line: '「掌柜在呢！我姓李，前些年一直在县城建材行跑业务，攒了十年钱刚在镇东头置下一套老青砖院子，赶今儿午时吉辰搬进去。」'
      },
      {
        speaker: '李家户主',
        cue: '他不好意思地搓了搓手，眼底带着几分失眠的青影，压低声音嘀咕。',
        line: '「说来也怪，那院子地段极好却空了半年，原房东签完过户连夜就搬去省城了。我老娘一眼瞧出檐下挂过旧丧幡，说寒气太重，非得贴上永安纸扎铺的朱砂安神符和门贴才敢住。」'
      },
      {
        speaker: '李家户主',
        cue: '他掏出一沓皱巴巴的现钞点齐拍在柜台上。',
        line: '「听说前任老板原先去看过那院子，留话说『活人阳气足反倒压得住』。麻烦新掌柜现折现画一叠，不用多花哨，今儿白天能拿走就行，工钱我现结！」'
      }
    ],
    payBase: 18,
    apCost: 2,
    needS: 1,
    tyReward: 1,
    ptsReward: 4,
    priority: 5
  },
  {
    id: 'd1_ajie_prop',
    dayMin: 1,
    dayMax: 1,
    fixedDay: 1,
    client: '阿杰（活人探店博主）',
    title: '复古红纸灯 · 探店道具',
    summary: '阿杰举着手机来买一盏老式灯笼拍短视频，口头答应少开闪光灯。',
    guestArt: 'ajie_day',
    hassleNote: '活人日常麻烦：爱凑近乱拍、嘴碎嫌光暗，注意挡住他的闪光灯。',
    storyBeats: [
      {
        speaker: '阿杰',
        cue: '他单手举着稳定器和手机倒退着走进铺门，镜头兴奋地扫过横梁惨白纸马与柜角红袍纸人。',
        line: '「哈喽家人们！我是阿杰，专拍冷门怪谈探店的——我在省城刷到帖子说这座民国老镇的纸扎铺老板一夜蒸发，连夜坐大巴赶来，没想到今天居然换新掌柜重新营业了！」'
      },
      {
        speaker: '阿杰',
        cue: '他顺手把镜头凑到柜台前差点开了补光灯，见你脸色沉下来赶紧手忙脚乱按掉，嘿嘿陪笑。',
        line: '「别赶我别赶我！我进门前问过巷口陈婶，知道你这老铺规矩大、成品不能开闪光灯直拍。我真照顾生意来的——买一盏最有年代感的老式红纸灯当探店道具！」'
      },
      {
        speaker: '阿杰',
        cue: '他把手机揣回卫衣兜里，朝门外雾气未散的巷尾努了努嘴。',
        line: '「我傍晚还打算一个人举稳定器去巷尾拍段民国夜景，麻烦掌柜把灯骨扎结实点儿。钱马上给你转现金——对了，我是一个人来拍的，可没带什么摄影搭档，回头成片发镇群里帮你免费打广告！」'
      }
    ],
    payBase: 20,
    apCost: 2,
    needS: 1,
    tyReward: 1,
    ptsReward: 5,
    lightTaboo: '勿让闪光灯直拍成品',
    priority: 8
  },

  // D2 活人单 + 日接夜交引子
  {
    id: 'd2_wu_cleanse',
    dayMin: 2,
    dayMax: 2,
    fixedDay: 2,
    client: '吴支书（活人干部）',
    title: '空烟盒下的「合规净宅」单',
    summary: '吴支书把一只空烟盒压在合同上，嘴上讲反封建宣传，私下交代今夜有位顶着他名头的「借面客」要来讨纸牌。',
    guestArt: 'wu_day',
    hassleNote: '活人麻烦带夜账牵连：白天先收 28 订金，但会牵出今夜「借面夜客」上门讨牌。',
    storyBeats: [
      {
        speaker: '吴支书',
        cue: '他背着手踱进门，一身笔挺中山装纤尘不染，推了推圆框眼镜，先将一只压扁的空朱砂红烟盒重重扣在公文合同上。',
        line: '「新掌柜，我是永安镇的吴支书，管这片儿二十多年了。镇里近来狠抓移风易俗与消防合规，我这儿有一笔『文化民俗展示道具』的采购单，明面儿上走净宅纸活。」'
      },
      {
        speaker: '吴支书',
        cue: '他不动声色回头确认巷口没有闲人，喉结滚动一下，嗓音陡然压低了两度。',
        line: '「关起门说句私房话：前两天镇里拆老祠堂偏墙，我从香案抽屉顺手揣了这只旧红烟盒压惊，结果当晚就冲撞了里头的旧司事。今夜八成有位顶着我轮廓、认这只空烟盒的『借面客』登门讨替身纸牌。」'
      },
      {
        speaker: '吴支书',
        cue: '他手指轻叩桌面，把 28 块私房订金往前一推，神色既是官威又藏着几分忌惮。',
        line: '「白天你先把纸底备好、订金收下。夜里那位上门时切记屋里别留录音、别进第三人——办利索了我给你开枚免抽查盖章卡；要是放了我鸽子，明早镇里合规抽查可就不好挡了。」'
      }
    ],
    payBase: 28,
    apCost: 2,
    needS: 1,
    tyReward: 0,
    ptsReward: 8,
    dayToNight: {
      deposit: 28,
      nightOrderId: 'n2_wu_plain',
      warning: '日接夜交：先收 28 订金；今夜借面客上门若未交付，按普通失败记账且次日抽查。'
    },
    priority: 20
  },
  {
    id: 'd2_zhang_horse',
    dayMin: 2,
    dayMax: 8,
    client: '老张头（活人乡邻）',
    title: '八十大寿朱砂彩纸马',
    summary: '老张头给家里老人备的彩纸马，料要齐，交得早能多赚点街坊口碑。',
    guestArt: 'elder_scholar',
    hassleNote: '活人日常麻烦：用料要足（2 纸料），老人挑颜色鲜亮。',
    storyBeats: [
      {
        speaker: '老张头',
        cue: '先闻枣木拐杖笃笃点在青石板上，老爷子笑得满脸褶子跨进门，朝门楣双红灯抱了抱拳。',
        line: '「新掌柜早啊！街坊都叫我老张头，早年给古戏楼拉过道具车，如今成天泡在北巷茶馆听风声。见你这铺子重亮红灯，我老头子心里也踏实——老镇里啥都能换，唯独这界碑灯可不能灭。」'
      },
      {
        speaker: '老张头',
        cue: '他伸手比划着纸马的高度，絮絮叨叨讲究起手艺来。',
        line: '「今儿来是给我家老伴下月八十大寿提前订一匹彩纸马摆堂屋讨彩头。她挑剔得很，马鞍非得用正朱砂彩纸，竹骨也得多扎两根，省得摆两天塌了腰叫亲戚笑话。」'
      },
      {
        speaker: '老张头',
        cue: '他把布兜里攒的零钱数了两遍稳稳码上柜台，顺口提点了一句。',
        line: '「活儿费 2 份纸料，你看着工时定夺。对了，对门香火店王老三早年跟前任老板原是同门师兄弟，后来卖脏料被赶出去的——你要是做得精亮，我在茶馆替你夸上三天，保准压他一头！」'
      }
    ],
    payBase: 22,
    apCost: 2,
    needS: 2,
    tyReward: 1,
    ptsReward: 5,
    priority: 6
  },

  // D3 第三盏灯日间单
  {
    id: 'd3_chen_horse',
    dayMin: 3,
    dayMax: 3,
    fixedDay: 3,
    client: '陈婶（活人街坊）',
    title: '出殡救急 · 补扎脚力纸马',
    summary: '陈婶急着取一只纸马，现结 15 现金；但做完这单就腾不出工时再去问柳裁缝今夜纸人的禁忌了。',
    guestArt: 'chen_auntie',
    hassleNote: '活人日常麻烦：催得急且耗 2 工时，若今日工时紧张须权衡是否留工时去街巷打听。',
    storyBeats: [
      {
        speaker: '陈婶',
        cue: '陈婶气喘吁吁推开门，手里拎着一条扯断的纸马缰绳。',
        line: '「哎哟掌柜救急！老周家那只小纸马昨儿叫野猫扑烂了半边身子，下午出殡可不能缺了脚力！」'
      },
      {
        speaker: '陈婶',
        cue: '她看了眼墙角那尊蒙尘的红袍纸人，心里微微打了个突。',
        line: '「我晓得你今儿事多，刚才还看见阿杰脸色发白地说什么『第三盏灯』。可这纸马实在等不得，得辛苦你现扎一只补上。」'
      },
      {
        speaker: '陈婶',
        cue: '她把 15 块现金按在账本边上。',
        line: '「工钱虽然不多，但街坊都看着呢。不过你要是工时紧、急着去街巷找柳裁缝问忌，不接我也去邻村凑合找找。」'
      }
    ],
    payBase: 15,
    apCost: 2,
    needS: 1,
    tyReward: 1,
    ptsReward: 5,
    priority: 15
  },
  {
    id: 'd3_shop_wreath',
    dayMin: 3,
    dayMax: 15,
    client: '镇集红白铺（活人同行）',
    title: '赶集转包 · 门联纸花',
    summary: '隔壁铺子赶集忙不过来，转包一对门联纸花，利润平平但稳当。',
    guestArt: 'day_villager',
    hassleNote: '活人日常麻烦：同行转包利薄，但只花 1 工时，适合填缝。',
    storyBeats: [
      {
        speaker: '红白铺伙计',
        cue: '隔壁铺的瘦伙计夹着一卷红白纸样快步跑进柜台。',
        line: '「掌柜搭把手！今儿镇集赶场，我家铺子接爆了单，手头还有两对门联纸花实在糊不过来。」'
      },
      {
        speaker: '红白铺伙计',
        cue: '他挠了挠头，露出些许不好意思的神色。',
        line: '「都是普通的阳间活儿，不讲究啥玄门规矩，就是剪纸花挺磨性子，利润也薄了点，给不了太高工钱。」'
      },
      {
        speaker: '红白铺伙计',
        cue: '他指了指门外吵闹的集市。',
        line: '「胜在只费 1 个工时、1 份纸料，你要是手头闲着，帮衬一把现结 16 块！」'
      }
    ],
    payBase: 16,
    apCost: 1,
    needS: 1,
    tyReward: 0,
    ptsReward: 3,
    priority: 4
  },

  // D4 余波与常规活人经营
  {
    id: 'd4_lin_charm',
    dayMin: 4,
    dayMax: 12,
    client: '林医生诊所（活人医生）',
    title: '候诊门框素雅平安挂',
    summary: '林医生嘴上说不信老话，还是来订一对干净利落的平安纸挂，临走提醒近来夜里多湿气。',
    guestArt: 'doctor_lin',
    hassleNote: '活人日常麻烦：医生有洁癖，忌高阴气（阴气 ≤ 10），但报酬爽快。',
    storyBeats: [
      {
        speaker: '林医生',
        cue: '他穿着浆洗得笔挺的白大褂，拎着朱砂红十字旧皮药箱进门，推了推细框眼镜，嫌弃地绕开地上的香灰。',
        line: '「鄙姓林，镇口林氏诊所的西医，早年留沪回乡接手祖父的旧医馆。先声明，我只信临床病理，不信镇上那些神神鬼鬼——只是近来输液的老街坊总说走廊阴冷得发抖。」'
      },
      {
        speaker: '林医生',
        cue: '他从口袋里抽出洁白手帕拭了拭指尖，语气一丝不苟地提要求。',
        line: '「给我扎一对素雅干净的平安纸挂，挂在候诊门框上权当心理安慰剂。注意卫生，铺内阴气太重我可绝不收货；你要是缺干净药纸，白天也能去我诊所买。」'
      },
      {
        speaker: '林医生',
        cue: '他顿了顿，透过镜片深深看了你一眼，声音忽而低了几分。',
        line: '「……顺便提醒你一句：前任老板失踪前夜曾来我诊所拿过镇静剂，当时他脉搏慢得不像活人。近几天晴夜返潮，我还撞见无雨打黑伞的人路过——晚上守铺，莫随便同外头人搭话。」'
      }
    ],
    payBase: 24,
    apCost: 2,
    needS: 2,
    maxH: 10,
    tyReward: 1,
    ptsReward: 6,
    priority: 9
  },
  {
    id: 'd4_tailor_scissors',
    dayMin: 4,
    dayMax: 10,
    client: '柳记裁缝铺学徒（活人学徒）',
    title: '朱砂暗纹铁剪纸匣',
    summary: '柳裁缝让小徒弟送来几块硬纸板，托你裱成收剪刀用的朱砂暗纹纸匣，顺嘴聊起近来夜里衣架总自己晃。',
    guestArt: 'merchant_woman',
    hassleNote: '活人日常麻烦：裁缝铺挑边角工整，仅耗 1 工时，适合搭配街巷打听。',
    storyBeats: [
      {
        speaker: '裁缝铺学徒',
        cue: '小姑娘抱着一摞青布料和硬纸板跨进门槛，规规矩矩朝你点头。',
        line: '「新掌柜好！师父叫我送几块硬底纸板过来，托你用朱砂暗纹纸裱两只收大铁剪的纸匣。」'
      },
      {
        speaker: '裁缝铺学徒',
        cue: '她压低声音朝柜台边凑了半步，眼睛睁得圆圆的。',
        line: '「师父说这两天镇上湿气重，铁剪刀放外头容易沾不干净的露水。纸匣边角得糊得方正洁净，别留毛刺。」'
      },
      {
        speaker: '裁缝铺学徒',
        cue: '她把工钱压在柜台角，临走回身小声叮嘱。',
        line: '「活儿轻省，只要 1 工时和 1 份纸料，现结 19 块。对了，师父说你白天有空不妨常去街巷她铺里坐坐，能少踩好多夜里的坑！」'
      }
    ],
    payBase: 19,
    apCost: 1,
    needS: 1,
    tyReward: 1,
    ptsReward: 5,
    priority: 10
  },
  {
    id: 'd4_relief_self',
    dayMin: 4,
    dayMax: 15,
    client: '路过香客（活人香客）',
    title: '还愿小香灯 · 自带黄纸',
    summary: '客人自带黄表纸和竹篾来找你扎一对小灯，不耗库存纸料，现结 12 现金。',
    guestArt: 'boatman_day',
    hassleNote: '活人救急单：自带纸料零消耗，虽赚得少，但绝无风险。',
    storyBeats: [
      {
        speaker: '路过香客',
        cue: '背着黄布香袋的香客把一捆扎好的竹篾与黄表纸轻放在柜台上。',
        line: '「掌柜打扰了！我从隔壁县来还愿，路上自己买了黄表纸和竹篾，可惜手笨怎么也糊不成灯笼。」'
      },
      {
        speaker: '路过香客',
        cue: '他见你柜台纸料见底，连忙摆手。',
        line: '「不费你铺里的库存纸料，用我自带的料就行。只要扎一对规规矩矩的小香灯，天黑前我拎去庙里烧了。」'
      },
      {
        speaker: '路过香客',
        cue: '他爽快地数出 12 块零钞。',
        line: '「手工费虽不多，好在现钱到手救急。掌柜若得空就帮我扎一对吧！」'
      }
    ],
    payBase: 12,
    apCost: 2,
    needS: 0,
    tyReward: 0,
    ptsReward: 4,
    reliefOnly: true,
    priority: 18
  },

  // D5 顶格预告前夕大单
  {
    id: 'd5_temple_prep',
    dayMin: 5,
    dayMax: 5,
    fixedDay: 5,
    client: '镇里红白理事会（活人）',
    title: '民俗仪仗 · 大红烫金彩灯',
    summary: '镇上要办老式仪仗，理事会先来订一批彩灯。活人嘴里说着喜庆，却提起明晚十里红妆的怪谈。',
    guestArt: 'wu_day',
    hassleNote: '活人麻烦大单：耗 3 工时、3 纸料且忌铺内阴气过重（阴气 ≤ 10），忌混用白事旧纸，但收益丰厚。',
    storyBeats: [
      {
        speaker: '理事会执事',
        cue: '执事翻开厚厚一沓红纸清单，指节在柜台上敲得梆梆响。',
        line: '「掌柜，镇里筹办传统民俗喜事仪仗，头批彩灯全交给你这老字号了，要大红烫金、扎得气派！」'
      },
      {
        speaker: '理事会执事',
        cue: '他特意凑近检查你架上的纸料堆。',
        line: '「活儿大，得耗 3 个工时、3 份新料，千万忌讳混用旧白事纸料，不然镇上老人们要挑理。」'
      },
      {
        speaker: '理事会执事',
        cue: '他搓着下巴叹了口气，眼神飘向北巷口。',
        line: '「说来也怪，咱们刚定下喜仪仗，北巷就传起『无轿纸新娘』的旧怪谈……不管那些，白天现钱 36 块，你看看接不接！」'
      }
    ],
    payBase: 36,
    apCost: 3,
    needS: 3,
    maxH: 10,
    tyReward: 2,
    ptsReward: 10,
    lightTaboo: '忌混用旧白事纸料',
    priority: 16
  },

  // D6–D9 中段活人订单
  {
    id: 'd6_teahouse_doorgod',
    dayMin: 6,
    dayMax: 6,
    fixedDay: 6,
    client: '茶馆老板娘（活人商户）',
    title: '新刻秦琼敬德镇宅门神',
    summary: '老板娘一早来换新门神，压低声音说昨夜听见无声唢呐从北巷飘过，劝你天黑别抬头看红盖头。',
    guestArt: 'merchant_woman',
    hassleNote: '活人日常麻烦：忌高阴气（阴气 ≤ 10） 且不可贴反门神左右，顺带透出今夜顶格预警。',
    storyBeats: [
      {
        speaker: '茶馆老板娘',
        cue: '老板娘一早便神色紧张地推开门，手里卷着两张发脆的旧门神画。',
        line: '「掌柜快帮我换一对新刻的朱砂镇宅门神！我家茶馆门板上的旧门神昨夜不知怎么自个儿裂了缝。」'
      },
      {
        speaker: '茶馆老板娘',
        cue: '她倒了杯凉茶定神，连声叮嘱细节。',
        line: '「秦琼敬德的脸可千万别裱反了，纸面也得干净鲜亮。我多给点现钱，就是图个镇宅安心。」'
      },
      {
        speaker: '茶馆老板娘',
        cue: '她临出门前回头拉住你的袖口，声音发颤。',
        line: '「昨儿后半夜北巷飘过一阵听不见调子的唢呐声……今晚不管谁穿大红衣裳敲门，千万别抬头看红盖头底下，更别跟着出门！」'
      }
    ],
    payBase: 30,
    apCost: 2,
    needS: 2,
    maxH: 10,
    tyReward: 1,
    ptsReward: 8,
    lightTaboo: '忌倒贴门神',
    priority: 15
  },
  {
    id: 'd6_bride_comb',
    dayMin: 6,
    dayMax: 11,
    client: '杂货铺周掌柜（活人商户）',
    title: '嫁娶双喜剪纸与灯罩',
    summary: '周掌柜趁着镇里几家办喜事来批量进一摞大红喜字剪纸与纸灯罩，顺道吐槽最近半夜老听见门板轻响。',
    guestArt: 'day_villager',
    hassleNote: '活人日常麻烦：走量生意要求双喜对称不破边，稳赚现金与街坊信任。',
    storyBeats: [
      {
        speaker: '周掌柜',
        cue: '杂货铺周掌柜夹着一只算盘晃悠进来，满脸精明笑意。',
        line: '「掌柜生意兴隆啊！这个月镇南头好几家嫁闺女，我铺里的大红喜字剪纸和灯罩卖断了货，特意来你这老字号补一批。」'
      },
      {
        speaker: '周掌柜',
        cue: '他捻起案头一角红纸对着亮光瞧了瞧，不住点头。',
        line: '「别的不挑，就是喜字一定得双喜齐整别剪破边角，省得讨媳妇的人家嫌不吉利，回来找我退货。」'
      },
      {
        speaker: '周掌柜',
        cue: '他收起算盘叹了口气，脸色略微发僵。',
        line: '「说起来这几晚怪得很，关门后总听见像有人拿指甲刮窗纸。咱活人管不了那些，白天把正经买卖做足，现结 26 块！」'
      }
    ],
    payBase: 26,
    apCost: 2,
    needS: 2,
    tyReward: 1,
    ptsReward: 6,
    lightTaboo: '喜字剪纸忌破边缺角',
    priority: 9
  },
  {
    id: 'd7_school_lantern',
    dayMin: 7,
    dayMax: 12,
    client: '旧女校老门房（活人看门人）',
    title: '西院巡夜 · 厚宣防风白灯',
    summary: '废弃旧女校看门的老伯来订一盏耐风厚纸灯，低声提起四楼琴房夜里常有断弦琴声，叮嘱别打断弹琴人。',
    guestArt: 'elder_scholar',
    hassleNote: '活人日常麻烦：要求纸厚耐风且稳妥细作，附带四楼琴房异闻线索。',
    storyBeats: [
      {
        speaker: '旧女校老门房',
        cue: '满头霜白的老伯提着一只生锈铜锁头走进来，肩头还落着旧梧桐叶。',
        line: '「掌柜，我在西边废弃老女校看了二十年大门。夜里院子风大，手电老莫名灭电，想请你扎一盏厚宣纸防风白灯笼。」'
      },
      {
        speaker: '旧女校老门房',
        cue: '他摩挲着旧灯架，语气平淡得像在说家常。',
        line: '「不用涂红，素净结实就好。只是别用糙纸，灯芯护得住风、纸面干净就行。」'
      },
      {
        speaker: '旧女校老门房',
        cue: '临走他在门槛停住脚，回头望了你一眼。',
        line: '「对了，这几天四楼琴房的琴声往街上飘了。要是哪晚有穿红裙抱残谱的女学生来敲你门，千万静静听她把曲子拉完，莫开口打断。」'
      }
    ],
    payBase: 25,
    apCost: 2,
    needS: 2,
    tyReward: 1,
    ptsReward: 7,
    priority: 10
  },
  {
    id: 'd7_opera_crown',
    dayMin: 7,
    dayMax: 11,
    client: '老戏班班主（活人艺人）',
    title: '《游园惊梦》轻纸凤冠补修',
    summary: '戏班为后几日庙会排老戏，托你补一顶轻纸凤冠。班主说后台铜镜夜里总映出多出来的人影。',
    guestArt: 'elder_scholar',
    hassleNote: '活人日常麻烦：细活儿费眼神，要求稳妥细作，酬劳体面。',
    storyBeats: [
      {
        speaker: '老戏班班主',
        cue: '班主捧着一只褪色红漆木匣走进铺来，掀开绸布露出一顶破了珠翠的纸扎凤冠。',
        line: '「掌柜好手艺！我们戏班为镇上大庙会排《游园惊梦》，角儿戴的这顶轻纸凤冠昨儿彩排摔裂了半边。」'
      },
      {
        speaker: '老戏班班主',
        cue: '他手指轻点凤冠上的竹丝骨架，细致交代。',
        line: '「重在轻巧贴头，不能用糙纸糊得沉甸甸的，得麻烦你细细修补并配两条新纸水袖。」'
      },
      {
        speaker: '老戏班班主',
        cue: '他合上木匣，若有所思地压低了声音。',
        line: '「说句闲话，这几天戏班后台那面老铜镜夜里总爱晃人影。咱们活人唱活人戏，天黑后若是有人捧着铜镜来敲你门，多留个心眼。」'
      }
    ],
    payBase: 28,
    apCost: 2,
    needS: 2,
    tyReward: 1,
    ptsReward: 7,
    priority: 11
  },
  {
    id: 'd8_clinic_herb_bag',
    dayMin: 8,
    dayMax: 13,
    client: '林医生诊所（活人医生）',
    title: '油光宣纸防潮药袋',
    summary: '林医生来订一批夹朱砂油纸的防潮药袋，顺嘴提到前晚有个满嘴消毒水味、笑得不对劲的怪医生在巷口张望。',
    guestArt: 'doctor_lin',
    hassleNote: '活人日常麻烦：严控卫生忌高阴气（阴气 ≤ 10），但只耗 2 工时，报酬干脆。',
    storyBeats: [
      {
        speaker: '林医生',
        cue: '林医生拎着一只白瓷药罐进门，眉头微蹙地闻了闻屋里的线香味。',
        line: '「掌柜，镇里近来夜雾湿重，我诊所库房里的草药包老受潮发霉，听说你铺里的油光宣纸最防潮，给我糊一沓封口药袋。」'
      },
      {
        speaker: '林医生',
        cue: '他推了推眼镜，语气一如既往地讲究规矩。',
        line: '「不用画那些玄乎符咒，边角压朱砂线防虫就行，但台面务必洁净，铺内阴气太重我可带不回药房。」'
      },
      {
        speaker: '林医生',
        cue: '他递回执单时指尖无意搭过你手腕，神色微微一震，旋即从白大褂兜里撕下一角病历纸轻轻压在柜台边。',
        line: '「纸角上我只写了一句——『心率 0，体温 19℃，但你在笑。』不管你究竟是什么，别吞巷口那怪医生递的白药，也好好在这条街活下去。」'
      }
    ],
    payBase: 29,
    apCost: 2,
    needS: 2,
    maxH: 10,
    tyReward: 1,
    ptsReward: 8,
    priority: 11
  },
  {
    id: 'd8_demolish_house',
    dayMin: 8,
    dayMax: 14,
    client: '镇西拆迁户（活人户主）',
    title: '迁坟单窗双层纸楼',
    summary: '老宅动迁前家里老人坚持要烧一座体面的双层纸楼，用料吃紧但现钱爽快。',
    guestArt: 'day_villager',
    hassleNote: '活人麻烦大单：费工时（3 AP）且费纸料（3 料），窗格要留单数，回款很高。',
    storyBeats: [
      {
        speaker: '镇西户主',
        cue: '中年汉子掏出烟刚想点，瞧见铺里满屋纸扎又赶紧把打火机塞回兜里。',
        line: '「掌柜，镇西老屋下周动迁，家里老爷子死活要给祖宗迁坟前烧一座气派的双层纸楼。」'
      },
      {
        speaker: '镇西户主',
        cue: '他苦笑着摊开一张手绘草图，上面密密麻麻标着尺寸。',
        line: '「老爷子讲究特别多：屋檐要翘角、窗格必须留单数、门前还要糊两棵纸松树，确实挺费你的工夫和纸料。」'
      },
      {
        speaker: '镇西户主',
        cue: '他干脆利落地拍出一叠现金。',
        line: '「工钱绝不亏待你，现结 38 块！你要是觉得太费工时也可以不接，我再去镇外打听打听。」'
      }
    ],
    payBase: 38,
    apCost: 3,
    needS: 3,
    maxH: 10,
    tyReward: 2,
    ptsReward: 10,
    lightTaboo: '纸楼窗格须留单数',
    priority: 12
  },
  {
    id: 'd9_fair_lanterns',
    dayMin: 9,
    dayMax: 9,
    fixedDay: 9,
    client: '庙会筹备组（活人）',
    title: '牌坊压场 · 大红引路灯',
    summary: '明日便是镇上大庙会！活人忙着挂灯招客，老人们却私下交代：明晚阴市借路，门前两盏灯万不能灭。',
    guestArt: 'wu_day',
    hassleNote: '活人日常麻烦：交期卡在庙会前夜，忌高阴气（阴气 ≤ 10），奖励可观。',
    storyBeats: [
      {
        speaker: '庙会筹备员',
        cue: '筹备员胳膊下夹着红绸布，急匆匆迈进铺门。',
        line: '「掌柜，明儿就是镇上一年一度的大庙会！街口差两盏压场的大红引路纸灯，大伙都指名要你铺子里的手艺。」'
      },
      {
        speaker: '庙会筹备员',
        cue: '他抹了把额头上的汗，指着你屋檐下的「纸」「火」双红灯。',
        line: '「得用上好红纸糊得通透，风吹不破、雨淋不塌，天黑前挂上牌坊，工钱 34 块立马结清。」'
      },
      {
        speaker: '庙会筹备员',
        cue: '他走出两步又回头压低嗓门。',
        line: '「镇上老人们都念叨，庙会白天迎活人、夜里阴市借路。明晚百戏游神过街，铺门前头两盏灯可千万护紧了别熄！」'
      }
    ],
    payBase: 34,
    apCost: 2,
    needS: 2,
    maxH: 10,
    tyReward: 2,
    ptsReward: 10,
    priority: 18
  },

  // D10 庙会日特殊活人订单
  {
    id: 'd10_temple_dragon',
    dayMin: 10,
    dayMax: 10,
    fixedDay: 10,
    client: '庙会会首（活人）',
    title: '压轴救急 · 彩扎游神龙头',
    summary: '庙会当日全镇沸腾，会首重金急订彩扎龙头压轴；接下可得丰厚现金与系统奖励，但务必压低阴气、留够纸料应对今夜百戏游神。',
    guestArt: 'elder_scholar',
    hassleNote: '庙会高难活人单：忌高阴气（阴气 ≤ 8）、3 工时、3 纸料，点睛前忌朝北摆，但报酬极高。',
    storyBeats: [
      {
        speaker: '庙会会首',
        cue: '穿长袍马褂的老会首在锣鼓声中踏进铺子，拱手深深一揖。',
        line: '「掌柜久仰！今日大庙会全镇沸腾，偏偏原定压轴的彩扎游神龙头在库房受潮散了架，全镇上下只能来请你救急！」'
      },
      {
        speaker: '庙会会首',
        cue: '他递上一张沉甸甸的红礼帖，神色庄重。',
        line: '「龙头须扎得龙须翻卷、洁净无尘，点睛之前切记不可朝北摆放。虽然极耗工时和纸料，但会里愿出 46 块重金！」'
      },
      {
        speaker: '庙会会首',
        cue: '他望了眼门外熙攘人群，语气陡然转沉。',
        line: '「只是庙会散场后的今夜最凶，若你怕耗空纸料应付不了夜里的百戏游神，不接这特单会里也绝不怪罪。」'
      }
    ],
    payBase: 46,
    apCost: 3,
    needS: 3,
    maxH: 8,
    tyReward: 2,
    ptsReward: 14,
    lightTaboo: '点睛前不可朝北摆放',
    priority: 22
  },

  // D11–D15 后期活人订单
  {
    id: 'd11_ferry_boat',
    dayMin: 11,
    dayMax: 14,
    client: '渡口老船工（活人）',
    title: '双层加厚压浪纸船',
    summary: '庙会刚过江雾浓重，老船工来求几只压浪纸船，顺嘴提起夜里渡口总有人问水有多深。',
    guestArt: 'boatman_day',
    hassleNote: '活人日常麻烦：要求船底糊厚实些防湿气，稳赚现金与功德。',
    storyBeats: [
      {
        speaker: '渡口老船工',
        cue: '老船工披着半干蓑衣走进来，鞋底还沾着江边青泥。',
        line: '「掌柜在屋呢？庙会一过，江面上起了三天白雾散不开，行船心里直发毛，来求几只压浪平安纸船。」'
      },
      {
        speaker: '渡口老船工',
        cue: '他拿粗糙手掌在柜台比划了个船头。',
        line: '「江上水汽大，纸船船底得双层加厚糊牢，免得我放进水里没漂三步就沉了，算个吉利。」'
      },
      {
        speaker: '渡口老船工',
        cue: '他搓了把冷脸，嘟囔了一句。',
        line: '「近来夜里渡口总有个湿衣裳的人站在雾里问水有多深——我可从来不答！掌柜你也记着，夜里谁叫你去江边，千万别去。」'
      }
    ],
    payBase: 26,
    apCost: 2,
    needS: 2,
    tyReward: 1,
    ptsReward: 7,
    priority: 10
  },
  {
    id: 'd11_teahouse_fan',
    dayMin: 11,
    dayMax: 15,
    client: '茶馆老板娘（活人商户）',
    title: '评书场招客 · 折扇挂灯',
    summary: '大庙会热闹过境，茶馆准备重新开评书场，老板娘来订一对说书醒目折扇纸灯，拉着你聊起昨晚满街飞灰。',
    guestArt: 'merchant_woman',
    hassleNote: '活人日常麻烦：挑竹骨匀称、彩面亮堂，收益稳健。',
    storyBeats: [
      {
        speaker: '茶馆老板娘',
        cue: '老板娘摇着蒲扇笑盈盈进门，手里还拎着两包刚炒好的瓜子放在柜台角。',
        line: '「掌柜可算熬过庙会啦！我家茶馆明儿重开评书场，门头差一对折扇样式的彩纸挂灯招客，还是信得过你手艺。」'
      },
      {
        speaker: '茶馆老板娘',
        cue: '她凑近看着架上新裁的竹篾，啧啧称赞。',
        line: '「折扇灯要扎得骨子匀称、色泽亮堂，挂在骑楼底下远远一看就喜气。这包瓜子算添头，工钱 30 块一分不少！」'
      },
      {
        speaker: '茶馆老板娘',
        cue: '她往门外扫了一眼，压低声音啧了一声。',
        line: '「话说庙会一散，清晨我扫门前扫出一堆雪白冷灰，风吹都不散。这几天后半夜寒气重，你晚上可别贪财乱开门！」'
      }
    ],
    payBase: 30,
    apCost: 2,
    needS: 2,
    tyReward: 1,
    ptsReward: 8,
    priority: 11
  },
  {
    id: 'd12_bridge_incense',
    dayMin: 12,
    dayMax: 15,
    client: '渡口老船工（活人）',
    title: '南旧桥安水朱砂纸莲',
    summary: '江雾未散，老船工与几户渔家凑钱请你扎一筐防水朱砂纸莲放到南旧桥下安水，酬金实在。',
    guestArt: 'boatman_day',
    hassleNote: '活人日常麻烦：花瓣须用双层净纸防浸沉（稳妥细作），兼具口碑与功德。',
    storyBeats: [
      {
        speaker: '渡口老船工',
        cue: '老船工把竹筐轻放在柜台旁，抹了把额角细汗。',
        line: '「掌柜，南旧桥那段江面这几天水汽冷得瘆人，几户打鱼人家凑了份子，想请你扎一筐防水朱砂纸莲傍晚放水里安安江神。」'
      },
      {
        speaker: '渡口老船工',
        cue: '他比划着巴掌大的莲盏，憨厚笑道。',
        line: '「莲瓣得用干净的双层宣纸折，底座浸点蜡油才浮得稳。咱们船上人实在，给足你 32 块手工费。」'
      },
      {
        speaker: '渡口老船工',
        cue: '他临出门望了眼灰蒙蒙的街尾，喃喃自语。',
        line: '「要是前几晚那个湿鞋的女娃子真坐上纸船回家了，这江雾兴许也就快散了吧……」'
      }
    ],
    payBase: 32,
    apCost: 2,
    needS: 2,
    tyReward: 2,
    ptsReward: 9,
    priority: 12
  },
  {
    id: 'd12_bookstore_scroll',
    dayMin: 12,
    dayMax: 15,
    client: '镇志老学究（活人）',
    title: '县志防蠹朱砂夹页',
    summary: '老学究清理旧县志书库，顺路来买一叠手裁朱砂防蠹书签纸，只耗 1 工时，方便后期灵活腾出时间逛街或蓄力。',
    guestArt: 'elder_scholar',
    hassleNote: '活人轻巧单：仅耗 1 工时、1 纸料，适合中后期搭配高耗大单填缝。',
    storyBeats: [
      {
        speaker: '镇志老学究',
        cue: '老学究袖口沾着几丝旧纸灰，推门进来客气地抱了抱拳。',
        line: '「掌柜忙着呢？我昨儿整理墨香书肆里那批民国县志，发现好几卷受潮长了书蠹，想裁一叠带朱砂印的防蠹夹页纸。」'
      },
      {
        speaker: '镇志老学究',
        cue: '他从怀里摸出一枚旧黄铜镇纸笑着摆了摆。',
        line: '「都是轻巧活计，只需裁齐纸边、落一方正统朱砂小印即可，绝不耽误你太多功夫。」'
      },
      {
        speaker: '镇志老学究',
        cue: '他付完现钱，轻声提起一桩旧事。',
        line: '「我翻旧档时看见前任掌柜也在书肆留过几行批注……你若有空去后街墨香书肆转转，说不定还能看出点门道。」'
      }
    ],
    payBase: 22,
    apCost: 1,
    needS: 1,
    tyReward: 1,
    ptsReward: 6,
    priority: 9
  },
  {
    id: 'd13_scholar_lamp',
    dayMin: 13,
    dayMax: 13,
    fixedDay: 13,
    client: '镇志老学究（活人）',
    title: '工笔戏文走马灯',
    summary: '老学究为县志拍照订一盏旧式走马灯，翻出旧档案说铺子以前每次大清算前，屋里都会多出一把空太师椅。',
    guestArt: 'elder_scholar',
    hassleNote: '活人日常麻烦：考据癖重、挑阴气 ≤ 10，顺手交出关于今夜顶格的旧档案。',
    storyBeats: [
      {
        speaker: '镇志老学究',
        cue: '老先生抱着一摞发黄线装县志，推了推厚眼镜片仔细打量铺子梁柱。',
        line: '「果然是民国旧制！我正编修镇志民俗卷，想向掌柜定制一盏老式手绘戏文走马灯，拍完照收进档案馆。」'
      },
      {
        speaker: '镇志老学究',
        cue: '他翻开县志一页，拿铅笔指着上面的工笔图样。',
        line: '「灯屏上的戏子水袖要描得清清楚楚，纸面务必洁净无污，工钱 34 块走县志经费，现结。」'
      },
      {
        speaker: '镇志老学究',
        cue: '他合上书时手指顿了顿，推镜片低声道。',
        line: '「对了，我在民国旧档里翻到条奇闻：你这间铺子每次大清算前两夜，屋里总会凭空多出一把空太师椅——切记，只看戏，莫数人。」'
      }
    ],
    payBase: 34,
    apCost: 2,
    needS: 2,
    maxH: 10,
    tyReward: 1,
    ptsReward: 10,
    priority: 18
  },
  {
    id: 'd14_wu_farewell',
    dayMin: 14,
    dayMax: 14,
    fixedDay: 14,
    client: '吴支书（活人干部）',
    title: '公所库房朱砂防火封条',
    summary: '终审前夕，吴支书亲自登门订一批镇口公所的朱砂防火贴与平安封条，暗示明晚便是十五日大限，特批丰厚酬金助你备战。',
    guestArt: 'wu_day',
    hassleNote: '终审前夜专单：忌高阴气（阴气 ≤ 10），报酬丰厚，助你在 D15 终审前备齐口粮与镇煞耗材。',
    storyBeats: [
      {
        speaker: '吴支书',
        cue: '吴支书难得没背手，把公文包轻放在柜台上，认真打量了你这间愈发齐整的铺子。',
        line: '「掌柜，一晃眼你在老街已经守了十四天。镇口公所库房翻修，批了一笔预算请你裁制一批朱砂防火贴与库门封条。」'
      },
      {
        speaker: '吴支书',
        cue: '他摘下圆框眼镜哈气擦拭，话里有话。',
        line: '「规格照旧走最严的合规标准，纸面务必洁净，不能有一点烟灰脏污。预算我给你按最高档批，现结 38 块。」'
      },
      {
        speaker: '吴支书',
        cue: '临出门他把一枚旧铜章轻轻按在门框上，声音低沉却难得诚恳。',
        line: '「明晚就是老镇十五日大清算。若是真撑不过……白天的账我吴某替你顶着。前任沈东家留下的那些旧纸页要是还没凑齐，趁这最后两天抓紧翻出来——保重。」'
      }
    ],
    payBase: 38,
    apCost: 2,
    needS: 2,
    maxH: 10,
    tyReward: 2,
    ptsReward: 12,
    priority: 20
  },
  {
    id: 'd15_grand_closing',
    dayMin: 15,
    dayMax: 15,
    fixedDay: 15,
    client: '全镇街坊联名（活人）',
    title: '镇口太平清醮大纸幡',
    summary: '你在镇上撑到第十五天，街坊们联名来订镇口大纸幡。办妥这一单，阳间口碑便算彻底立稳，静候今夜系统大账终审。',
    guestArt: 'chen_auntie',
    hassleNote: '十五日收官大单：耗 3 工时、3 纸料、忌高阴气（阴气 ≤ 10），办妥后阳间口碑圆满。',
    storyBeats: [
      {
        speaker: '陈婶（街坊代表）',
        cue: '陈婶领着几位老街坊把一张写满红字的联名帖郑重铺在柜台上。',
        line: '「掌柜，真叫你在这条老街撑满十五天啦！大伙商量着凑份子，请你扎一对镇口太平清醮大纸幡！」'
      },
      {
        speaker: '陈婶（街坊代表）',
        cue: '她看着整洁亮堂的铺面，眼里满是佩服与感激。',
        line: '「这半个月镇上风风雨雨，多亏你铺里这双红灯与平安烛一直没灭。纸幡个头大，费 3 工时和 3 份纸料，但街坊们凑了 44 块酬金！」'
      },
      {
        speaker: '陈婶（街坊代表）',
        cue: '她悄悄把一张平安红纸塞到你手心。',
        line: '「听说今晚就是你最后一道大关。接不接看你留的料够不够——不管怎样，天亮以后咱们全镇还来光顾你的纸火铺！」'
      }
    ],
    payBase: 44,
    apCost: 3,
    needS: 3,
    maxH: 10,
    tyReward: 2,
    ptsReward: 14,
    priority: 22
  },

  // ===== 扩展随机委托池（民国老镇百态 · 提升每日随机丰富度）=====
  {
    id: 'r_noodle_lantern',
    dayMin: 1,
    dayMax: 99,
    client: '巷口夜宵摊主（活人摊贩）',
    characterId: 'teahouse_mistress',
    title: '夜宵挑担 · 防油红纸罩',
    summary: '挑担卖阳春面的大姐嫌煤油灯老被风吹灭，来订一盏耐油烟的厚红纸罩，活儿轻巧现结。',
    guestArt: 'merchant_woman',
    hassleNote: '活人轻巧单：仅耗 1 工时、1 纸料，适合搭手补现钱。',
    storyBeats: [
      {
        speaker: '夜宵摊主',
        cue: '她围裙上还沾着几星白面粉，拎着一只熏黑铁丝灯架跨进铺门。',
        line: '「掌柜忙着呢？我在骑楼口摆面摊，入夜风大，煤油灯芯老晃得要灭，想请你给糊一盏结实的防油红纸罩。」'
      },
      {
        speaker: '夜宵摊主',
        cue: '她把铁丝架往柜台一搁，爽快地拍出零钞。',
        line: '「不用雕花刻字，只要纸厚防油烟、透红光招客就行，工钱 16 块现结，绝不拖欠！」'
      },
      {
        speaker: '夜宵摊主',
        cue: '她临走压低声音瞄了眼巷尾雾气。',
        line: '「说来怪得很，这两晚总有挑空担子的人从我摊前飘过去，连碗面钱都不问——掌柜你晚上守铺也多留神！」'
      }
    ],
    payBase: 16,
    apCost: 1,
    needS: 1,
    dueDays: 1,
    tyReward: 1,
    ptsReward: 4,
    priority: 6
  },
  {
    id: 'r_pawnshop_seal',
    dayMin: 1,
    dayMax: 99,
    client: '恒盛当铺朝奉（活人商户）',
    characterId: 'grocer_zhou',
    title: '死当老物件 · 镇库朱砂签',
    summary: '当铺库房收了几件来路不明的死当古玉，朝奉来订一叠带朱砂压边的封库纸签。',
    guestArt: 'elder_scholar',
    hassleNote: '活人日常单：要求稳妥细作，工期宽裕（2 日内），收益稳当。',
    storyBeats: [
      {
        speaker: '当铺朝奉',
        cue: '穿着藏青长衫的朝奉摘下瓜皮帽，袖口飘出一股陈年樟脑味。',
        line: '「新掌柜安好。恒盛当铺前日收了几件绝当旧物，塞进库房后夜里老听见架子咯吱响，东家命我来请一叠朱砂封库签。」'
      },
      {
        speaker: '当铺朝奉',
        cue: '他捻了捻八字胡，神情一丝不苟。',
        line: '「纸面须洁净平整，朱砂边不可晕染，贴在红木匣上才镇得住老物件的晦气。」'
      },
      {
        speaker: '当铺朝奉',
        cue: '他从袖袋摸出一张银票折角按在案头。',
        line: '「这两日送来都成，现付 24 块工钱。老字号之间多走动，往后铺里周转不开也可来当铺问声。」'
      }
    ],
    payBase: 24,
    apCost: 2,
    needS: 1,
    dueDays: 2,
    tyReward: 1,
    ptsReward: 6,
    priority: 7
  },
  {
    id: 'r_post_parcel',
    dayMin: 2,
    dayMax: 99,
    client: '老邮局信差（活人邮差）',
    characterId: 'neighbor_clerk',
    title: '退信无主包裹 · 防潮油纸匣',
    summary: '邮局积压了几个写着旧民国地址的退回死信包，信差来买防潮油纸匣打包封存。',
    guestArt: 'day_villager',
    hassleNote: '活人轻巧单：仅耗 1 工时、1 纸料，当日即可利落交差。',
    storyBeats: [
      {
        speaker: '邮局信差',
        cue: '背着褪色绿帆布邮包的青年抹了把额头细汗，把一只潮软的牛皮纸盒举给你看。',
        line: '「掌柜帮个忙！邮局库角翻出一堆退回的无主旧信，收件人全写着几十年前的老巷门牌，潮得直发霉。」'
      },
      {
        speaker: '邮局信差',
        cue: '他压低声音挠了挠帽檐。',
        line: '「局长不许烧也不许扔，只叫拿你铺里的防潮油纸糊两只严实纸匣封起来，省得半夜值班室老听见拆信封的沙沙声。」'
      },
      {
        speaker: '邮局信差',
        cue: '他爽快数出 18 块公费零钱。',
        line: '「活儿简单，只费 1 工时 1 份纸料，今儿顺路就能带走！」'
      }
    ],
    payBase: 18,
    apCost: 1,
    needS: 1,
    dueDays: 1,
    tyReward: 1,
    ptsReward: 5,
    priority: 6
  },
  {
    id: 'r_midwife_charm',
    dayMin: 2,
    dayMax: 99,
    client: '西街稳婆（活人街坊）',
    characterId: 'chen_auntie',
    title: '满月驱惊 · 五彩平安纸铃',
    summary: '西街刚添了娃娃的人家夜里孩子爱啼哭，稳婆来订一串挂在摇篮边的五彩平安纸铃。',
    guestArt: 'chen_auntie',
    hassleNote: '活人喜事单：重手艺规整，两日内交货，口碑与功德俱佳。',
    storyBeats: [
      {
        speaker: '西街稳婆',
        cue: '拎着红布药包的稳婆满面春风推门进来，说话利索带笑。',
        line: '「掌柜有喜活儿！西街孙家刚得了个大胖小子，偏偏近两晚雾重，娃娃一到三更就惊哭不止。」'
      },
      {
        speaker: '西街稳婆',
        cue: '她从兜里摸出五根彩丝绳比划着。',
        line: '「老辈规矩，用干净彩宣折一串平安纸铃挂摇篮头顶，响而不惊、最能定小儿心神。纸面切莫沾半点白事灰！」'
      },
      {
        speaker: '西街稳婆',
        cue: '她把红封包塞上柜台。',
        line: '「满月酒后天才办，两日内取货都来得及，现结 26 块喜钱！」'
      }
    ],
    payBase: 26,
    apCost: 2,
    needS: 2,
    dueDays: 2,
    tyReward: 1,
    ptsReward: 7,
    lightTaboo: '喜事纸铃忌沾白事香灰',
    priority: 7
  },
  {
    id: 'r_clockmaker_box',
    dayMin: 2,
    dayMax: 99,
    client: '骑楼修表匠（活人匠人）',
    characterId: 'old_scholar',
    title: '停摆座钟 · 避潮宣纸衬匣',
    summary: '修表匠替老宅修好一座总停在两点半的铜座钟，来订一只吸潮防锈的宣纸衬匣。',
    guestArt: 'elder_scholar',
    hassleNote: '活人细致单：耗 1 纸料、2 工时，两日内交付，附带民国旧闻。',
    storyBeats: [
      {
        speaker: '骑楼修表匠',
        cue: '额头架着单眼放大镜的老匠人轻手轻脚进门，指尖沾着细微机油味。',
        line: '「掌柜，我前儿替镇东旧宅修了一座老西洋铜座钟，齿轮都换新了，可每回走过凌晨两点半总莫名停摆一秒。」'
      },
      {
        speaker: '骑楼修表匠',
        cue: '他摇摇头笑了笑，递出一张尺寸纸条。',
        line: '「估摸是镇上夜潮太重锈了游丝。劳你用干爽宣纸糊一只内衬软匣，两日内交货，我拿回去装钟！」'
      },
      {
        speaker: '骑楼修表匠',
        cue: '他搁下 25 块现钱，顺嘴嘀咕。',
        line: '「说来也奇，前任老板当年也拿过一只停在两点半的怀表找我修……罢了，咱们匠人只管把手艺做地道。」'
      }
    ],
    payBase: 25,
    apCost: 2,
    needS: 1,
    dueDays: 2,
    tyReward: 1,
    ptsReward: 6,
    priority: 7
  },
  {
    id: 'r_silk_banner',
    dayMin: 3,
    dayMax: 99,
    client: '瑞丰绸缎庄掌柜（活人商户）',
    characterId: 'liu_tailor',
    title: '开市头彩 · 鎏金纸扎招幌',
    summary: '绸缎庄换季大开市，来订一幅气派的鎏金纸扎门头招幌，工期充裕、报酬丰厚。',
    guestArt: 'merchant_woman',
    hassleNote: '活人大单：耗 3 工时、2 纸料且忌高阴气（阴气 ≤ 10），3 日内交货即可。',
    storyBeats: [
      {
        speaker: '绸缎庄掌柜',
        cue: '身穿暗纹锦缎旗袍的老板娘款步进门，手里摇着一柄檀香折扇。',
        line: '「掌柜手艺在整条骑楼都传开啦！我家瑞丰绸缎庄后天大开市，想请你扎一幅气派的鎏金纸招幌挂在门楣讨头彩。」'
      },
      {
        speaker: '绸缎庄掌柜',
        cue: '她轻点案头金粉盒，眼光极毒。',
        line: '「字口要挺括、金边不能落灰，铺内阴气可别太重。活儿略费工时，三天里头交货就行。」'
      },
      {
        speaker: '绸缎庄掌柜',
        cue: '她含笑放下 36 块现洋。',
        line: '「只要挂出去压过整条街的气派，往后绸缎庄的边角彩绸都留给你扎纸活！」'
      }
    ],
    payBase: 36,
    apCost: 3,
    needS: 2,
    maxH: 10,
    dueDays: 3,
    tyReward: 2,
    ptsReward: 9,
    priority: 8
  },
  {
    id: 'r_dock_coolie',
    dayMin: 3,
    dayMax: 99,
    client: '南码头发货运汉（活人劳工）',
    characterId: 'old_boatman',
    title: '过江保平安 · 自带草纸小符',
    summary: '码头扛货汉子自带一叠粗草纸来求折几张过江平安符，零纸料消耗、仅 1 工时。',
    guestArt: 'boatman_day',
    hassleNote: '活人救急轻单：自带纸料零耗材、仅 1 工时，手紧缺料时的绝佳补给。',
    storyBeats: [
      {
        speaker: '码头货运汉',
        cue: '肩搭汗巾的壮实汉子把一叠自家裁好的黄草纸递上柜台，憨厚挠头。',
        line: '「掌柜行个方便！俺们几个弟兄明早扛夜船货过江，雾大心虚，自己扯了草纸想请你给折几张平安符揣怀里。」'
      },
      {
        speaker: '码头货运汉',
        cue: '他把一把铜板和零钞数齐推过来。',
        line: '「不费你铺里的好宣纸，就用俺带来的料！手工费 14 块虽不多，全是辛苦钱。」'
      },
      {
        speaker: '码头货运汉',
        cue: '他临出门抱拳笑道。',
        line: '「只要过江平平安安，俺们下回卸货顺手帮掌柜把柴米扛到门口！」'
      }
    ],
    payBase: 14,
    apCost: 1,
    needS: 0,
    dueDays: 1,
    tyReward: 1,
    ptsReward: 5,
    priority: 6
  },
  {
    id: 'r_night_school',
    dayMin: 3,
    dayMax: 99,
    client: '扫盲夜校先生（活人教书匠）',
    characterId: 'school_gatekeeper',
    title: '油灯挡风罩 · 识字纸灯屏',
    summary: '镇西夜校先生来订两扇透光素白纸灯屏，既替油灯挡穿堂风，又能映字教街坊认字。',
    guestArt: 'elder_scholar',
    hassleNote: '活人日常单：耗 2 工时、2 纸料，2 日内交货，功德口碑双收。',
    storyBeats: [
      {
        speaker: '夜校先生',
        cue: '穿洗得发白中山装的教书先生推了推胶框眼镜，温文尔雅地拱手。',
        line: '「掌柜有礼。镇西旧祠堂改办扫盲夜校，窗棂破风，油灯老晃得大伙儿看不清黑板。」'
      },
      {
        speaker: '夜校先生',
        cue: '他摊开一张手画的折叠灯屏草图。',
        line: '「想请你糊两扇透亮匀净的素白纸灯屏，既能挡穿堂冷风，也能把灯光聚在课本上。」'
      },
      {
        speaker: '夜校先生',
        cue: '他郑重数出 24 块凑来的学费。',
        line: '「后晚才开新课，两日内做好就行。这灯照亮街坊认字，也算一桩善德！」'
      }
    ],
    payBase: 24,
    apCost: 2,
    needS: 2,
    dueDays: 2,
    tyReward: 1,
    ptsReward: 7,
    priority: 7
  },
  {
    id: 'r_fortune_stall',
    dayMin: 4,
    dayMax: 99,
    client: '牌坊下盲眼测字先生（活人术士）',
    characterId: 'old_zhang',
    title: '问卦避风 · 墨竹签筒纸套',
    summary: '老牌坊下摆摊测字的盲眼老先生来订一只护竹签用的朱砂防潮纸套，顺嘴点拨半句老镇卦象。',
    guestArt: 'elder_scholar',
    hassleNote: '活人轻巧单：仅 1 工时、1 纸料，2 日内交货，轻松赚功德。',
    storyBeats: [
      {
        speaker: '测字先生',
        cue: '戴圆黑镜的老先生拿竹竿轻点门槛停步，仿佛能看见门楣上的双红灯。',
        line: '「呵呵，永安铺这火气养得正旺。老朽在牌坊下摆摊，近来雾湿得竹签发胀，来讨一只朱砂防潮纸套。」'
      },
      {
        speaker: '测字先生',
        cue: '他把一只磨得发亮的旧竹签筒递上柜台量尺寸。',
        line: '「只需 1 份纸料卷筒糊牢，封口画一道避湿细纹，今明两天取都使得。」'
      },
      {
        speaker: '测字先生',
        cue: '他搁下 19 块卦资，意味深长地轻敲桌面。',
        line: '「赠掌柜一句白话：活人求顺、诡客求规，把急单和缓单错开办，才能在这老镇细水长流。」'
      }
    ],
    payBase: 19,
    apCost: 1,
    needS: 1,
    dueDays: 2,
    tyReward: 1,
    ptsReward: 6,
    priority: 7
  },
  {
    id: 'r_coffin_paper_boy',
    dayMin: 4,
    dayMax: 99,
    client: '镇北寿材铺东家（活人同行）',
    characterId: 'west_resident',
    title: '大户出殡 · 成对金童玉女',
    summary: '镇北寿材铺接了外乡大户的体面丧礼，高价转订一对成套金童玉女纸扎，工期三天。',
    guestArt: 'day_villager',
    hassleNote: '活人高酬大单：耗 3 工时、3 纸料且重手艺规整，3 日内交货，回款丰厚。',
    storyBeats: [
      {
        speaker: '寿材铺东家',
        cue: '满身柏木香的东家大步进门，手里拎着一张红底烫金清单。',
        line: '「同行救个急！镇北来了位外乡大户订上好柏木寿材，顺道要配一对讲究的金童玉女纸人，我铺里专做木工，纸活全仰仗你了！」'
      },
      {
        speaker: '寿材铺东家',
        cue: '他特意压低嗓门叮嘱规矩。',
        line: '「主家阔绰，但挑剔眉眼对称、纸面洁净，而且点睛那笔一定要留着让孝子出殡前自己点！」'
      },
      {
        speaker: '寿材铺东家',
        cue: '他豪爽拍下 40 块现钞。',
        line: '「出殡定在大后天，给你足足三天工期慢慢扎，成活结清 40 块！」'
      }
    ],
    payBase: 40,
    apCost: 3,
    needS: 3,
    dueDays: 3,
    tyReward: 2,
    ptsReward: 11,
    lightTaboo: '金童玉女交货前不可自行点睛',
    priority: 8
  },
  {
    id: 'r_photo_studio',
    dayMin: 4,
    dayMax: 99,
    client: '留影照相馆师傅（活人摄影师）',
    characterId: 'ajie_day',
    title: '全家福补拍 · 仿古折纸屏风',
    summary: '镇上照相馆缺一扇复古水墨纸屏风当背景板，老师傅来订制一扇轻便耐折的宣纸屏风。',
    guestArt: 'ajie_day',
    hassleNote: '活人日常单：耗 2 工时、1 纸料、重手艺规整，2 日内交货。',
    storyBeats: [
      {
        speaker: '照相馆师傅',
        cue: '脖子挂着老式双反相机的师傅笑吟吟跨进门，打量着铺里古色古香的木格窗。',
        line: '「掌柜！我馆里那扇民国山水布景板受潮泛黄了，街坊拍全家福总嫌灰蒙蒙的，想请你扎一扇轻巧的仿古折纸屏风。」'
      },
      {
        speaker: '照相馆师傅',
        cue: '他掏出一张黑白底片样本摆在台面上。',
        line: '「竹骨要轻、宣纸面要干净无斑点，不然打上镁光灯全露馅。工钱 27 块，今明两天都能取！」'
      },
      {
        speaker: '照相馆师傅',
        cue: '他收起底片时小声念叨了一句。',
        line: '「对了，前两天半夜暗房显影，相纸边角无端多出半截红灯笼影——真邪门，还是白天拍活人踏实。」'
      }
    ],
    payBase: 27,
    apCost: 2,
    needS: 1,
    dueDays: 2,
    tyReward: 1,
    ptsReward: 7,
    priority: 7
  },
  {
    id: 'r_herbal_sachet',
    dayMin: 5,
    dayMax: 99,
    client: '百草堂抓药伙计（活人药童）',
    characterId: 'doctor_lin',
    title: '驱瘴艾草 · 封蜡宣纸香囊',
    summary: '老药房趁雾季配了一批苍术艾草驱瘴散，托你裁制一摞封蜡宣纸药囊，省时省料。',
    guestArt: 'doctor_lin',
    hassleNote: '活人轻巧单：仅 1 工时、1 纸料、重手艺规整，2 日内交付。',
    storyBeats: [
      {
        speaker: '百草堂药童',
        cue: '身上带着淡淡艾叶苦香的少年捧着只竹匾小跑进来。',
        line: '「掌柜好！我们百草堂刚配好一炉驱雾艾草散，普通草纸一受潮就散味，老掌柜叫我来订一摞封蜡宣纸香囊！」'
      },
      {
        speaker: '百草堂药童',
        cue: '他认真叮嘱药房的干净规矩。',
        line: '「装药的纸囊不能有灰尘油渍，稳妥细作 就稳妥。活儿不重，只费 1 个工时。」'
      },
      {
        speaker: '百草堂药童',
        cue: '他笑嘻嘻放下 20 块现钱。',
        line: '「今明两天交货都行，顺带送你一小撮晒干艾绒，放柜台底下还能驱潮气！」'
      }
    ],
    payBase: 20,
    apCost: 1,
    needS: 1,
    dueDays: 2,
    tyReward: 1,
    ptsReward: 6,
    priority: 7
  },
  {
    id: 'r_opera_mask_prop',
    dayMin: 5,
    dayMax: 99,
    client: '戏班武生头牌（活人艺人）',
    characterId: 'opera_master',
    title: '夜场压轴 · 轻胎彩绘纸盔',
    summary: '戏班武生排练翻跟头摔坏了大靠盔头，来急订一顶贴头轻便的彩绘纸胎武生盔。',
    guestArt: 'elder_scholar',
    hassleNote: '活人精工单：耗 2 工时、2 纸料、忌高阴气（阴气 ≤ 10），2 日内交付，报酬可观。',
    storyBeats: [
      {
        speaker: '戏班武生',
        cue: '剑眉朗目的青年武生拎着一只摔瘪的绒球盔头迈进铺子，步履生风。',
        line: '「掌柜江湖救急！后晚戏园压轴演《挑滑车》，我这顶老盔头翻跟头磕裂了，全镇只有你这手艺能扎出轻而不散的纸胎盔！」'
      },
      {
        speaker: '戏班武生',
        cue: '他试着比划了一记亮相身段。',
        line: '「重在竹丝贴合头围、彩面洁净鲜亮，上台灯光一打才威风。两日内交货，现结 31 块！」'
      },
      {
        speaker: '戏班武生',
        cue: '他临出门皱眉补了一句。',
        line: '「说来怪异，后台衣箱近来总自己多出一条湿水袖——咱唱武戏的阳气壮，倒是不怕那些虚头巴脑的！」'
      }
    ],
    payBase: 31,
    apCost: 2,
    needS: 2,
    maxH: 10,
    dueDays: 2,
    tyReward: 1,
    ptsReward: 8,
    priority: 8
  },
  {
    id: 'r_mount_scroll',
    dayMin: 6,
    dayMax: 99,
    client: '古玩裱画铺老师傅（活人匠人）',
    characterId: 'old_scholar',
    title: '残轴重裱 · 夹层朱砂托纸',
    summary: '裱画铺接到一幅清末旧山水残轴，需你铺里特制的一卷细密朱砂托纸防虫防潮。',
    guestArt: 'elder_scholar',
    hassleNote: '活人高净单：耗 2 工时、2 纸料、忌高阴气（阴气 ≤ 10），3 日内交货。',
    storyBeats: [
      {
        speaker: '裱画老师傅',
        cue: '戴老花镜的老师傅手里捧着一卷包在青布里的古画，神色格外郑重。',
        line: '「掌柜，我收了幅清末老镇全图残轴，原托纸早朽了，寻遍全镇唯独你铺里的净宣韧性最够。」'
      },
      {
        speaker: '裱画老师傅',
        cue: '他轻抚柜台宣纸连连点头。',
        line: '「烦请你浸一道淡朱砂汁、阴干裁平，纸面务必阴气 ≤ 10，三天里头我去取，工钱 33 块！」'
      },
      {
        speaker: '裱画老师傅',
        cue: '他悄悄展开画角一寸给你瞧了一眼。',
        line: '「你看这画上百年前的老街——整条巷子店铺换了七八茬，唯独你这间红灯纸扎铺，原地一寸没挪过。」'
      }
    ],
    payBase: 33,
    apCost: 2,
    needS: 2,
    maxH: 10,
    dueDays: 3,
    tyReward: 1,
    ptsReward: 9,
    priority: 8
  },
  {
    id: 'r_fisherman_flag',
    dayMin: 6,
    dayMax: 99,
    client: '江湾老渔婆（活人渔家）',
    characterId: 'old_boatman',
    title: '开网敬水神 · 五色压浪纸旗',
    summary: '江湾渔户准备开春第一网，老渔婆来订一套插在船头的五色压浪小纸旗讨个风平浪静。',
    guestArt: 'boatman_day',
    hassleNote: '活人日常单：耗 2 工时、2 纸料，2 日内交付，无阴气门槛。',
    storyBeats: [
      {
        speaker: '江湾老渔婆',
        cue: '包着蓝布头巾的老渔婆拎着只小竹篓进来，衣角带着清淡江风气息。',
        line: '「掌柜早啊！江雾散了些，我们几条渔船明后天要下头网，照老规矩得在船头插五色压浪小纸旗敬江神。」'
      },
      {
        speaker: '江湾老渔婆',
        cue: '她粗糙的手掌在台面比划着三角旗形。',
        line: '「青赤黄白黑五色配齐、竹签削尖点，插在船篷上风吹不倒就行，两日内拿都赶趟！」'
      },
      {
        speaker: '江湾老渔婆',
        cue: '她解开手帕数出 28 块现钱。',
        line: '「保佑这趟渔汛顺顺当当，回来给掌柜送两条最肥的江鲫鱼熬汤！」'
      }
    ],
    payBase: 28,
    apCost: 2,
    needS: 2,
    dueDays: 2,
    tyReward: 1,
    ptsReward: 7,
    priority: 7
  },
  {
    id: 'r_tea_merchant',
    dayMin: 7,
    dayMax: 99,
    client: '外埠收茶客商（活人客商）',
    characterId: 'fair_leader',
    title: '商队出关 · 整套镇路纸马车',
    summary: '外埠茶商赶在浓雾前押货出山，重金订一套烧祭山神的镇路纸马车，三天内交货。',
    guestArt: 'wu_day',
    hassleNote: '活人重金大单：耗 3 工时、3 纸料、忌高阴气（阴气 ≤ 10），3 日内交货，收益极丰。',
    storyBeats: [
      {
        speaker: '外埠茶商',
        cue: '披着深褐呢子披风的客商大步迈进铺门，随手拂去肩头寒雾。',
        line: '「久闻永安纸扎铺手艺灵验！我押着二十担春茶过西岭黑松林，沿途雾重，想烧一套体面的镇路纸马车祭山神。」'
      },
      {
        speaker: '外埠茶商',
        cue: '他竖起三根手指，出手阔绰。',
        line: '「车轮要扎四辐、双马并驾、纸面须洁净无瑕。商队大后天寅时启程，给你三天宽裕工期！」'
      },
      {
        speaker: '外埠茶商',
        cue: '他直接拍下一沓厚实钞票。',
        line: '「办得体面，现结 42 块重金！这单大买卖掌柜可别推辞。」'
      }
    ],
    payBase: 42,
    apCost: 3,
    needS: 3,
    maxH: 10,
    dueDays: 3,
    tyReward: 2,
    ptsReward: 11,
    priority: 8
  },
  {
    id: 'r_bell_temple',
    dayMin: 7,
    dayMax: 99,
    client: '城隍庙守庙道人（活人庙祝）',
    characterId: 'pilgrim_day',
    title: '朔望换新 · 长明殿防风宫灯',
    summary: '城隍庙朔望法事在即，守庙道人来订一对悬挂大殿廊下的六角防风红纸宫灯。',
    guestArt: 'boatman_day',
    hassleNote: '活人功德单：耗 2 工时、2 纸料、忌高阴气（阴气 ≤ 10），2 日内交付，功德丰厚。',
    storyBeats: [
      {
        speaker: '守庙道人',
        cue: '身着青布道袍的老庙祝稽首为礼，袖间飘来一阵淡淡檀香。',
        line: '「福生无量。城隍殿檐下那对旧六角宫灯叫寒风吹破了纱面，朔望法事在即，特来请掌柜重扎一对防风宫灯。」'
      },
      {
        speaker: '守庙道人',
        cue: '他望了眼你柜台上的平安烛，微微颔首。',
        line: '「殿前供灯最重洁净清正，须阴气 ≤ 10、灯骨稳正。今明两日送去香火堂即可。」'
      },
      {
        speaker: '守庙道人',
        cue: '他奉上 32 块香火礼金。',
        line: '「替城隍殿续灯本是大善缘，阿契记账也必厚赏功德。」'
      }
    ],
    payBase: 32,
    apCost: 2,
    needS: 2,
    maxH: 10,
    dueDays: 2,
    tyReward: 2,
    ptsReward: 9,
    priority: 8
  },
  {
    id: 'r_wedding_sedan',
    dayMin: 8,
    dayMax: 99,
    client: '镇南大户管家（活人管家）',
    characterId: 'council_steward',
    title: '重阳祭祖 · 描金三进纸宅院',
    summary: '镇南大户筹备宗族祭祖，重金定制一座描金三进大纸宅院，耗料高但现金与功德顶格。',
    guestArt: 'merchant_woman',
    hassleNote: '活人顶格大单：耗 3 工时、3 纸料、忌高阴气（阴气 ≤ 10），3 日内交货即可。',
    storyBeats: [
      {
        speaker: '大户管家',
        cue: '拎着红木手杖的管家慢条斯理跨进铺门，上下打量一番满意点头。',
        line: '「老爷家下周宗族大祭，全镇纸扎铺里只有你这手艺配得上府里体面——订一座描金三进大纸宅院，庭院影壁一样不能少！」'
      },
      {
        speaker: '大户管家',
        cue: '他递出一张工整的朱笔图样，要求极细。',
        line: '「须用足 3 份上好净纸、3 个工时精扎，纸面阴气 ≤ 10，门槛朝南不可扎歪。」'
      },
      {
        speaker: '大户管家',
        cue: '他轻敲折扇，笑得极有分寸。',
        line: '「工期给足你三天，不必赶在一日里累着。交货现结 44 块大洋，绝不亏待！」'
      }
    ],
    payBase: 44,
    apCost: 3,
    needS: 3,
    maxH: 10,
    dueDays: 3,
    tyReward: 2,
    ptsReward: 12,
    lightTaboo: '三进纸宅门槛忌朝北扎歪',
    priority: 8
  }
];

export const ORDER_BY_ID: Record<string, DayOrderDef> = Object.fromEntries(
  DAY_ORDERS.map((o) => [o.id, o])
);
