import type { NarrativeOverlay } from './types';

/**
 * Proofread & polished English narrative overlay:
 * - All 5 Prologue beats (full sensory & plot parity)
 * - Day 1 & Day 2 almanac & dayMeta
 * - Day 1 body anomaly, all 3 living orders, Day 1 night order, Day 1 lure trap
 *   (with exact deduction clues & bold contradictions preserved)
 * - All 14 Day 1 & street characters
 * - All 3 street supplies & all 8 street shops (exact topic IDs + day-gated replyLate)
 * - System supplies, upgrades, Lv.1–Lv.3 levels, scenarios, shop props (+ Aqi banter),
 *   5 Aqi personality stages, daily quests, and all 9 endings.
 */
export const enData: NarrativeOverlay = {
  prologueBeats: {
    'beat-1': {
      chapter: 'Prologue · I',
      title: '2:30 AM · Remnant Memory Awakens',
      speaker: 'Narrator',
      lines: [
        'At 2:30 AM, the progress bar froze at 99%. Thunder stopped abruptly outside, and every white bulb went dead with a single quiet snap.',
        'When you open your eyes, the cold scent of damp xuan paper and stale cinnabar fills your nose. Half-dried paste clings to your pale palms. Above the mist-wrapped lintel hangs an old wooden plaque: "Yong\'an Paper Craft Shop."'
      ],
      buttonText: 'Look around the shop',
      panels: [
        {
          text: 'At 2:30 AM, the progress bar froze at 99%. Thunder stopped abruptly outside, and every white bulb went dead with a single quiet snap.'
        },
        {
          text: 'When you open your eyes, damp xuan paper and stale cinnabar fill your lungs. Half-dried paste clings to your pale palms. Above the misty lintel hangs a plaque: "Yong\'an Paper Craft Shop."'
        }
      ],
      comicSfx: ['Bzzzt...', 'Rustle...']
    },
    'beat-2': {
      chapter: 'Prologue · II',
      title: 'Vanished Keeper · Crimson Effigy',
      speaker: 'Narrator',
      lines: [
        'Neighbors say the former keeper, Shen Qingyan, vanished ten nights ago without a word. Inside remain only shelves of plain white paper horses, twin unextinguished lanterns marked "Paper" and "Fire," and a red-robed paper effigy seated upright on an old bamboo stool.',
        'You reach for the door to leave, but a fedora-clad shadow in a long robe glides silently past the paper lattice. In that exact instant, a freezing bronze bell tolls from deep in the rafters—'
      ],
      buttonText: 'Listen to the rafters',
      panels: [
        {
          text: 'Neighbors say former keeper Shen Qingyan vanished ten nights ago, leaving white paper horses, twin lanterns marked "Paper" and "Fire," and a red-robed effigy on an old bamboo stool.'
        },
        {
          text: 'As you reach for the door, a fedora-clad shadow glides past the paper window. Deep in the rafters, a cold bronze bell tolls—'
        }
      ],
      comicSfx: ['Clang...']
    },
    'beat-3': {
      chapter: 'Prologue · III',
      title: 'Rafter Spirit · Paperfire Pact',
      speaker: 'Paperfire Spirit · Aqi',
      lines: [
        '"Ding— Host linked to Yong\'an Paper Craft Shop. After dusk this old street slips into the Nether Veil. Only by holding watch within the twin red lanterns and peace candle boundary—and raising the Pact Flame to [Lantern Breaker]—can the town gate reopen."',
        '"Town food cannot ease your hunger. Each dawn consumes 1 [Survival Ration], redeemed solely with [Merit] from Aqi. Keep the [Mood Monitor] calm lest Yin Qi backlash claim you—Aqi will stay right beside you."'
      ],
      buttonText: 'Read the Shop Rules',
      panels: [
        {
          speaker: 'Rafter Spirit · Aqi',
          text: '"Ding— Host linked to Yong\'an Shop. At dusk the street slips into the Nether Veil; hold the lantern-and-candle ward and reach [Lantern Breaker] to reopen the gate."'
        },
        {
          speaker: 'Pact Rule · Rations',
          text: '"Town food cannot feed you. Redeem 1 [Survival Ration] each dawn with [Merit], and keep the [Mood Monitor] calm—Aqi will stay right beside you."'
        }
      ],
      comicSfx: ['Ding...']
    },
    'beat-4': {
      chapter: 'Prologue · IV',
      title: 'Two Ledgers · Brush in the Dark',
      speaker: 'Paper-Horse Boy',
      lines: [
        '"Serve living clients by day, put orders on tab or rest, gather paper, and inquire about old taboos on the street. By night listen to the wind and judge callers—some nights stay quiet, others bring spirits to your door. Never let a lure trap trick you outside!"',
        'From the counter shadow, a small paper boy slides forward an old brush heavy with cinnabar, jet-black eyes fixed on you: "New keeper, stray scraps of the former owner\'s diary remain in the hidden drawer... When the flame reaches full rank, whether you break free or stay forever depends on what you have recorded."'
      ],
      buttonText: 'Take the cinnabar brush',
      panels: [
        {
          speaker: 'Pact Rule · Dual Ledgers',
          text: '"Serve living clients by day, gather rumors and taboos. At night judge every knock—never let a lure trap coax you past the threshold!"'
        },
        {
          speaker: 'Paper-Horse Boy',
          leadText: 'From the counter shadow, the paper boy slides out a cinnabar-soaked brush:',
          text: '"Stray scraps of the former owner\'s diary lie hidden... At full flame, break free or remain forever—it depends on what you record."'
        }
      ],
      comicSfx: ['Knock...']
    },
    'beat-5': {
      chapter: 'Prologue · V',
      title: 'First Ember · Grand Opening',
      speaker: 'Paperfire Spirit · Pact Sealed',
      lines: [
        'You grasp the heavy cinnabar brush—strangely, your knuckles seal the opening ledger page as naturally as if rehearsed for ten years. The twin red lanterns warm softly as the blue mist outside gives way to morning light.',
        '"The Yong\'an Pact is sealed. Day and night turn at your command. Keep the shop rules, steady the Yin Qi, and press S anytime to summon Aqi for rations and ascension—welcome to Yong\'an Town, new keeper."'
      ],
      buttonText: 'Seal & Open · Begin Day 1',
      panels: [
        {
          text: 'Your knuckles seal the ledger page as naturally as if practiced for ten years. The twin lanterns glow warm as blue mist yields to dawn.'
        },
        {
          speaker: 'Aqi · Pact Sealed',
          text: '"The pact is sealed. Press S anytime to summon Aqi for rations and ascension—welcome to Yong\'an Town, new keeper."'
        }
      ],
      comicSfx: ['STAMP!']
    }
  },

  dayMeta: {
    1: {
      title: 'Grand Opening',
      weather: 'Thick Mist',
      yiDay: 'Auspicious · Open & serve living',
      yiNight: 'Taboo · Ask names / step outside',
      dayLine: "Yong'an Paper Craft Shop relights its red lanterns. Serve living townsfolk first to earn cash and stock paper.",
      nightLine: 'Doors bolt at dusk. Different knocks echo through the mist—listen carefully to tell true spirits from traps.'
    },
    2: {
      title: 'Borrowed Face',
      weather: 'Yin Wind',
      yiDay: 'Auspicious · Cleanse & watch',
      yiNight: 'Taboo · Recording / leaving shop',
      dayLine: "Behind Secretary Wu's official phrasing lurks a shadow waiting for nightfall.",
      nightLine: 'Two silhouettes knock beneath the moon. Which borrows a face, and which lures you into the back alley?'
    }
  },

  almanacNotes: {
    0: {
      ganzhi: 'Yihai Day · Gathering Mist',
      yi: 'Good for: Sweeping · Clearing Counter · Checking Rations',
      ji: 'Avoid: Blowing out lamps · Answering across threshold',
      proverb: 'Sweep the steps at dawn and check your rations and clean paper. Bolt up before dusk, guard the twin lanterns, and never rush the rules.'
    },
    1: {
      ganzhi: 'Bingzi Day · Heavy Dew',
      yi: 'Good for: Opening Trade · Balancing Books · Drying Paper',
      ji: 'Avoid: Handling paper wet · Trusting midnight knocks',
      proverb: 'Keep daylight accounts clear and store paper away from damp walls. When midnight knocks, listen first—never touch the bolt blindly.'
    }
  },

  bodyAnomalies: {
    anom_d1: {
      title: 'Fading Taste',
      whisper: 'Auntie Chen pressed a steaming bun straight from the basket into your palm. You took a bite—yet tasted neither salt nor grease. Only after swallowing a Ration redeemed from Aqi did a thread of warmth return to your throat.'
    }
  },

  dayOrders: {
    d1_chen_white: {
      client: 'Auntie Chen (Neighbor)',
      title: 'White Funeral Baskets & Guide Lanterns',
      summary: 'A neighbor asked Auntie Chen to order plain white funeral baskets and lanterns—spotless craft required. She murmurs someone heard paper hooves clacking in the alley last night.',
      hassleNote: 'Living client hassle: picky about spotless paper; keep a straight face during handover. No mortal danger.',
      lightTaboo: 'Do not smile during handover',
      storyBeats: [
        {
          speaker: 'Auntie Chen',
          cue: 'Carrying a bamboo basket draped in indigo-patterned cloth, she briskly steps inside, brushes dust off the counter out of habit, and sizes you up with a warm smile.',
          line: '"Well now, the red lanterns are finally lit again! I\'m Auntie Chen—lived down the lane my whole life. When the former owner vanished ten days ago without a word and left the shop dark, it gave everyone the chills."'
        },
        {
          speaker: 'Auntie Chen',
          cue: 'She draws a neatly folded white-and-red order slip from her basket, sets it firmly on the counter, and lowers her voice.',
          line: '"Old Zhou\'s mother passed early this morning. They want a pair of plain white funeral baskets and two guide lanterns. The daughter-in-law has razor-sharp eyes for spotless seams—and keep a straight face at handover; never grin over funeral goods."'
        },
        {
          speaker: 'Auntie Chen',
          cue: 'Glancing out into the mist-wrapped lane, she leans half a step closer to add a warning.',
          line: '"One honest tip from an old neighbor: past midnight someone heard clacking hooves—like a paper horse walking the dark. Daytime living folk only fuss and nag; but if anyone knocks after dark claiming to be my relative... none of my maiden family live in town. Listen closely before answering!"'
        }
      ]
    },
    d1_li_house: {
      client: 'Householder Li (Resident)',
      title: 'Cinnabar Peace Charms for Old Courtyard',
      summary: 'Moving into an old brick courtyard on the east side of town, Master Li wants a stack of cinnabar peace talismans and door slips for peace of mind.',
      hassleNote: 'Living client hassle: eager to hang them before noon. Straightforward, dependable order.',
      storyBeats: [
        {
          speaker: 'Householder Li',
          cue: 'Clutching a shiny ring of brass keys, he steps inside, gazes up at the twin "Paper" and "Fire" lanterns, and lets out a long breath.',
          line: '"Keeper! My name\'s Li—spent ten years hauling building materials in the county seat, and finally saved enough for an old brick courtyard on the east side. Moving in at noon today."'
        },
        {
          speaker: 'Householder Li',
          cue: 'He rubs his hands sheepishly, faint dark circles under his eyes, his voice sinking lower.',
          line: '"Funny thing, though—that prime courtyard sat empty half a year, and the previous owner moved to the provincial capital the very night he signed the deed. My old mother spotted old mourning-banner marks under the eaves and refuses to sleep there without Yong\'an cinnabar charms."'
        },
        {
          speaker: 'Householder Li',
          cue: 'He counts out a neat stack of crumpled bills and taps them onto the counter.',
          line: '"Heard the former keeper once looked over the place and said, \'Strong living warmth holds it steady.\' Fold me a simple stack today—nothing fancy, just done before dusk, and I\'ll settle in cash!"'
        }
      ]
    },
    d1_ajie_prop: {
      client: 'Ajie (Explorer Vlogger)',
      title: 'Vintage Red Paper Lantern · Video Prop',
      summary: 'Ajie arrives holding a phone gimbal to buy an old-fashioned lantern for a short video, promising to keep his flash off.',
      hassleNote: 'Living client hassle: chatty and eager to shove his camera close—keep his flash off finished goods.',
      lightTaboo: 'Keep camera flash off finished goods',
      storyBeats: [
        {
          speaker: 'Ajie',
          cue: 'He backs through the door holding a phone gimbal, excitedly sweeping his lens across the pale paper horse on the beam and the red-robed effigy in the corner.',
          line: '"What\'s up, everyone! It\'s Ajie, hunting eerie spots! Saw a post saying the keeper of this Republican-era paper shop vanished overnight—hopped the night bus from the capital, and boom, a brand-new keeper reopened today!"'
        },
        {
          speaker: 'Ajie',
          cue: 'His lens edges toward the counter, fill light almost flaring; catching your glare, he scrambles to shut it off with a sheepish grin.',
          line: '"Whoa, don\'t kick me out! Auntie Chen already warned me—no camera flash on finished crafts. I\'m here to pay real cash for one vintage red paper lantern as a prop!"'
        },
        {
          speaker: 'Ajie',
          cue: 'He slips the phone into his hoodie pocket and nods toward the foggy lane outside.',
          line: '"I\'m heading down to the alley alone at dusk to shoot night footage—definitely no camera partner tagging along. Build the bamboo ribs sturdy, and when the edit drops I\'ll post it in the town group for free publicity!"'
        }
      ]
    }
  },

  nightOrders: {
    n1_alley_sendoff: {
      client: 'Paper-Horse Boy (Messenger)',
      title: 'Nameless Traveler · White Paper Horse',
      boardTitle: 'Triangular Yellow Slip from the Paper Boy',
      boardDesc: 'A folded yellow slip slides beneath the door. The Paper-Horse Boy whispers that a nameless traveler in the alley urgently needs a white paper horse.',
      siteTitle: 'Alley Send-Off',
      siteDesc: 'Face the white paper horse squarely toward the alley, bring Pressure down to zero, and hand it over to claim your first night reward.',
      siteIntro: 'A cold draft slips under the door crack. The white paper horse\'s shadow quivers faintly against the wall.',
      taboo: 'Never ask the traveler\'s name from life.',
      intelHintUnverified: 'System Forecast | A low-threat nameless spirit seeks a white paper horse tonight—handle it strictly inside the shop.',
      intelHintVerified: 'Verified | The nameless spirit deals only across the counter and forbids asking its name. Anyone urging you outside is a lure trap!',
      steps: [
        { key: 'place_horse', label: 'Align the white paper horse' },
        { key: 'done', label: 'Complete the send-off' }
      ],
      failNote: 'The paper horse was never steadied. Cold drafts circled the shop all night, pushing Yin Qi higher.',
      storyBeats: [
        {
          speaker: 'Paper-Horse Boy',
          cue: 'The small paper child stands neatly half an inch outside the threshold, painted cinnabar cheeks glinting softly under the red lanterns.',
          line: '"New keeper, since it\'s your first night opening the shadow ledger, I\'ll guide the way. I\'ve seen off several past keepers here and know how tense the first watch feels—tonight\'s job is light: a nameless traveler in the lane needs one white paper horse."'
        },
        {
          speaker: 'Paper-Horse Boy',
          cue: 'He pushes the triangular yellow slip onto the counter edge and points a pale paper finger toward the white steed against the wall.',
          line: '"They accept only honest craft passed from beneath the counter lamp. Face the white paper horse squarely toward the lane, steady the draft, and send it cleanly through."'
        },
        {
          speaker: 'Paper-Horse Boy',
          cue: 'Lowering his voice, jet-black eyes hold yours with quiet, unexpected goodwill.',
          line: '"Keep one iron taboo: never ask what name the traveler bore in life. Finish clean for 36 Cash, 18 Merit, and my guide favor card. Will you take your opening night order?"'
        }
      ]
    },
    trap_d1_niece: {
      client: 'Caller Claiming to Be "Chen\'s Niece"',
      title: 'Old Locust Tree Rush · Deliver a Paper Horse',
      boardTitle: '"Chen\'s Niece" Holding a Red Lantern',
      boardDesc: 'A woman in a blue cloth jacket stands outside claiming Auntie Chen twisted her ankle down the lane and offering double pay if you rush a paper horse over.',
      siteTitle: '',
      siteDesc: '',
      siteIntro: '',
      taboo: 'Never trust a stranger asking you to step outside.',
      intelHintUnverified: 'System Tip | Night callers may wear false faces—listen to every word before deciding.',
      intelHintVerified: 'Verified | Never let anyone lure you past the threshold! Compare their claims against the real night weather.',
      trapClueHint: '[Flaw Spotted] The moonlit sky is clear and dry, yet she insists it is "pouring rain"—and begs you to unbolt the door and walk out to the old locust tree. A classic skin-wearing lure trap!',
      trapKillTitle: 'Under the Locust Tree · Lured & Slain',
      trapKillNarrative: 'Three steps beyond the threshold, the "niece" twists her neck 180 degrees with a dry crack. Dense fog swallows the red lanterns behind you. By dawn, only an empty paper horse and one cold shoe remain before the shop.',
      trapExposeText: 'You call out that not a single drop of rain has fallen and refuse to step past the bolt. Her stiff smile rips wide with a shriek before bursting into freezing black mist (Trap Exposed: Merit +6, Yin Qi −1).',
      storyBeats: [
        {
          speaker: '"Chen\'s Niece"',
          cue: 'Pressing a woven basket tight to her chest, her face shines paper-white beneath the pale moon, lips fixed in a rigid smile.',
          line: '"Keeper, open up! I\'m Auntie Chen\'s niece from her maiden family. She twisted her ankle by the old locust tree in the west lane, and the Zhou household needs that white paper horse right away!"'
        },
        {
          speaker: '"Chen\'s Niece"',
          cue: 'She edges half an inch closer to the door crack without blinking, refusing to tilt her lantern down toward her own feet.',
          line: '"Auntie feels dreadful troubling you so late—she\'s paying double, 58 Cash straight, and the system counts it too! It\'s feather-light, back in the blink of an eye."'
        },
        {
          speaker: '"Chen\'s Niece"',
          cue: 'Though the moonlit sky outside is completely dry and cloudless, her voice turns slick and thin as her fingers hook the iron door ring.',
          line: '"The shop lamps hurt my eyes—**unbolt the door and carry the paper horse across the threshold with me**. It\'s **pouring rain** out here, hurry now..."'
        }
      ]
    }
  },

  characters: {
    liu_tailor: {
      name: 'Master Liu',
      title: 'Liu Tailor Shop · Keeper of Old Rules',
      traits: ['Knows old taboos', 'Strict on craft', 'Sharp eyes, tight lips'],
      bubbleIdentity: 'Liu Tailor Shop Owner · Old Rules Keeper',
      bubbleTraits: ['Bamboo ruler', 'Red thread', 'Points out taboos']
    },
    helper_xiaoshuan: {
      name: 'Xiaoshuan',
      title: 'Street Errand Boy · Shop Assistant',
      traits: ['Quick hands', 'Limited nerve', 'Calmed by hot soup'],
      bubbleIdentity: 'Shop Helper · Lane Lad',
      bubbleTraits: ['Coarse tunic', 'Night shift aid', 'Easily spooked']
    },
    chen_auntie: {
      name: 'Auntie Chen',
      title: 'Neighborhood Matchmaker · Funeral Liaison',
      traits: ['Well-informed', 'Values neatness', 'Warm-hearted'],
      bubbleIdentity: 'Lane Elder · Red & White Affairs',
      bubbleTraits: ['Indigo cloth jacket', 'Bamboo basket', 'Picky on neatness']
    },
    li_householder: {
      name: 'Householder Li',
      title: 'East Town Newcomer · Living Client',
      traits: ['Seeks peace of mind', 'Pays cash upfront', 'Watches auspicious hours'],
      bubbleIdentity: 'New Courtyard Owner · Regular Client',
      bubbleTraits: ['Brass keys', 'Peace charms', 'Cash upfront']
    },
    ajie_day: {
      name: 'Ajie',
      title: 'Folklore Vlogger · Town Group Regular',
      traits: ['Chases legends', 'Talkative & timid', 'Town group speaker'],
      bubbleIdentity: 'Explorer Vlogger · Familiar Face',
      bubbleTraits: ['Phone gimbal', 'Hoodie', 'No flash allowed']
    },
    paper_boy: {
      name: 'Paper-Horse Boy',
      title: 'Threshold Courier · First-Night Guide',
      traits: ['Punctual', 'Stays outside door', 'Favors honest keepers'],
      bubbleIdentity: 'Yellow-Slip Messenger · Paper Child',
      bubbleTraits: ['Cinnabar cheeks', 'Forbids asking names', 'Day 1 guide']
    },
    night_auntie: {
      name: 'Night-Knock Auntie',
      title: 'Fogbound Caller · Unverified Visitor',
      traits: ['Rigid smile', 'Hides her feet', 'Urgent double pay'],
      bubbleIdentity: 'Night Caller · Blue Cloth Jacket',
      bubbleTraits: ['Paper-white face', 'Hooks door ring', 'Check claims carefully']
    },
    grocer_zhou: {
      name: 'Keeper Zhou',
      title: 'Market Grocery · Paper Wholesaler',
      traits: ['Fair merchant', 'Dry xuan stock', 'Abacus missing a bead'],
      bubbleIdentity: 'Market Grocery · Wholesale Paper',
      bubbleTraits: ['Rosewood abacus', 'Moisture-proof stock', 'Old neighbor']
    },
    doctor_lin: {
      name: 'Dr. Lin',
      title: "Lin's Clinic · Rational Physician",
      traits: ['Spotless neatness', 'Blunt yet careful', 'Herbal paper source'],
      bubbleIdentity: "Lin's Clinic · Western Physician",
      bubbleTraits: ['White coat', 'Mugwort scent', 'Rational skeptic']
    },
    incense_rival: {
      name: 'Wang Laosan',
      title: 'Incense Shop Across the Street · Rival',
      traits: ['Sharp tongue', 'Cheap sulfur ash', 'Secretly protective'],
      bubbleIdentity: 'Incense Shop · Former Fellow Apprentice',
      bubbleTraits: ['Sulfur smoke', 'Cheap bundles', 'Soft beneath bluster']
    },
    teahouse_mistress: {
      name: 'Teahouse Mistress',
      title: 'Dechang Teahouse · Town Ears',
      traits: ['Observant', 'Generous host', 'Leaves an empty cup'],
      bubbleIdentity: 'Dechang Teahouse · North Lane Host',
      bubbleTraits: ['Silver hairpin', 'Jasmine tea', 'Knows street gossip']
    },
    old_scholar: {
      name: 'Old Scholar',
      title: 'Ink Fragrance Bookstore · Town Chronicler',
      traits: ['Guards old gazetteers', 'Knows Qing maps', 'Sharp memory'],
      bubbleIdentity: 'Town Chronicler · Old Bookstore',
      bubbleTraits: ['Thick round glasses', 'Thread-bound books', 'Nether-Gate lore']
    },
    pilgrim_day: {
      name: 'Shrine Pilgrim',
      title: 'City God Shrine · Vow-Keeper',
      traits: ['Reads incense smoke', 'Grateful heart', 'Devout'],
      bubbleIdentity: 'City God Shrine · Devout Pilgrim',
      bubbleTraits: ['Bamboo hat', 'Old iron censer', 'Repays lantern vow']
    },
    system_mascot: {
      name: 'Aqi',
      title: 'Paperfire Pact Spirit · Bound Terminal',
      traits: ['Cheerful facade', 'Guards the pact', 'Hates diary scraps'],
      bubbleIdentity: 'Paperfire Spirit · Rafter Companion',
      bubbleTraits: ['Cinnabar seal', 'Tracks Merit', 'Watches recognition']
    }
  },

  streetSupplies: {
    supply_small: {
      vendor: 'Market Grocery',
      title: 'Buy Small Bundle of Paper',
      detail: 'Hrs −1 · Cash −10 · Paper +4'
    },
    supply_large: {
      vendor: 'Market Grocery',
      title: 'Buy Large Bundle of Paper',
      detail: 'Hrs −1 · Cash −22 · Paper +10'
    },
    supply_lin_clean: {
      vendor: "Lin's Clinic",
      title: 'Herbal Scented Paper Pack',
      detail: 'Hrs −1 · Cash −18 · Paper +3 · Yin −1'
    }
  },

  streetShops: {
    grocery: {
      shopName: 'Market Grocery',
      speaker: 'Keeper Zhou',
      roleTag: 'Market Grocery',
      farewell: 'Keeper Zhou clicks his abacus: "Walk easy! Whenever you run short on paper, come by—old neighbors never cheat you."',
      greetDefault: {
        cue: 'Keeper Zhou tucks his glossy rosewood abacus under his arm and lifts his chin with a grin.',
        line: '"Rare visitor from Yong\'an! Thick fog today, so I kept a few bundles of **dry moisture-proof paper** on the inner shelf. Care to chat or stock up?"'
      },
      greetLowPaper: {
        cue: 'Keeper Zhou flicks two beads and glances down at your empty canvas sack.',
        line: '"Aha, looking tight—**running low on paper**, aren\'t you? Just aired a crisp batch of xuan sheets. Small bundle or large?"'
      },
      greetHighYin: {
        cue: 'Keeper Zhou sniffs faintly and nudges a stack of yellow paper back half an inch.',
        line: '"Hiss... you carry a fierce chill of **damp incense ash**. Rough night? Step in and keep the fog off my counter."'
      },
      chats: {
        price: {
          buttonTitle: '"Are paper prices and dryness steady today?"',
          buttonDetail: 'Ask market prices · Free',
          playerLine: 'Keeper Zhou, with all this damp mist, are prices and dryness holding steady?',
          reply: {
            cue: 'He pats a neat pile of oil-paper bundles with a crisp snap of abacus beads.',
            line: '"Rest easy! Only **top-shelf dry stock** for Yong\'an. Large bundles save two coins over loose sheets—and I still have quota left for you today."'
          }
        },
        abacus: {
          buttonTitle: '"Why is a bottom bead missing on your abacus?"',
          buttonDetail: 'Ask old rumor · Free',
          playerLine: 'I noticed the bottom-right bead is missing from your glossy rosewood abacus.',
          reply: {
            cue: 'His fingers pause on the beads; the merchant grin dims into a hushed whisper.',
            line: '"Old keepsake! Had dealings with your predecessor once—**missing one bead keeps foul ghost debts from adding up right**. A folk charm for safety."'
          },
          replyLate: {
            cue: 'His fingers freeze for a heartbeat; he drops his voice to barely a breath.',
            line: '"Shh... Years ago Old Shen needed a living Yang-wood bead to pin down a **ghost ledger** for the whole street. He borrowed mine and never returned it. As long as your twin red lanterns stay lit, it was worth it."'
          }
        }
      }
    },
    clinic: {
      shopName: "Lin's Clinic",
      speaker: 'Dr. Lin',
      roleTag: "Lin's Clinic",
      farewell: 'Dr. Lin straightens his stethoscope: "Avoid midnight drafts—and keep your paper thoroughly dry and clean."',
      greetDefault: {
        cue: 'Dr. Lin finishes wiping the glass medicine cabinet; faint scents of Lysol and mugwort hang in the air.',
        line: '"Yong\'an keeper? We just fumigated with mugwort. I saved some **clean herbal paper**—good for crafting and clearing damp air."'
      },
      greetHighYin: {
        cue: 'Dr. Lin adjusts his wire-rim glasses and hands you an alcohol swab with a slight frown.',
        line: '"Blue fingertips, low body temperature—medically speaking, **damp chill exposure**. Wipe your hands and take a pack of herbal paper home."'
      },
      chats: {
        symptom: {
          buttonTitle: '"Have townsfolk caught any strange chills lately?"',
          buttonDetail: 'Check town health · Free',
          playerLine: 'Dr. Lin, with this endless fog, have neighbors complained of chills or weird noises?',
          reply: {
            cue: 'Dr. Lin shuts his patient ledger, keeping his tone clinical yet low.',
            line: '"Mostly colds and sleeplessness from low pressure... though several households swear they heard **strange knocks after dusk**. Pure weather anomaly—just bolt your windows tight."'
          }
        },
        former: {
          buttonTitle: '"Did the old keeper come here often for medicine?"',
          buttonDetail: 'Probe old files · Free',
          playerLine: 'Before I took over the shop, did former keeper Shen stop by at night for medicine?',
          reply: {
            cue: 'Dr. Lin\'s knuckles pale around his fountain pen; his gaze flicks toward a locked bottom drawer.',
            line: '"He dropped by for calming pills and mugwort paper now and then. Odd thing—he never let me take his temperature, saying **too much living heat draws things outside the door to stare**."'
          },
          replyLate: {
            cue: 'Dr. Lin exhales slowly, fingers tightening around his pen as his voice nearly vanishes.',
            line: '"...The night before he vanished, he did knock. Said he **couldn\'t hear his own heartbeat**. When I pressed my stethoscope to his chest, it wasn\'t a pulse—it sounded like xuan paper rustling gently in the wind."'
          }
        }
      }
    },
    tailor: {
      shopName: 'Liu Tailor Shop',
      speaker: 'Master Liu',
      roleTag: 'Liu Tailor Shop',
      farewell: 'Master Liu winds back her red thread: "Remember what I said—past Zi hour, better lose a coin than challenge old taboos."',
      greetDefault: {
        cue: 'Master Liu sets down her worn bamboo ruler; the cinnabar red thread around her left wrist glints softly.',
        line: '"Light footsteps for a new keeper. Opening my door by day means one of two things—**asking tonight\'s rule**, or **borrowing my table for charm paper**. Which comes first?"'
      },
      chats: {
        rules: {
          buttonTitle: '"How do I spot a fake caller outside the door?"',
          buttonDetail: 'Learn old rules · Free',
          playerLine: 'Sister Liu, more than one kind of caller knocks at night—how do I spot a skin-wearing trap?',
          reply: {
            cue: 'She taps her bamboo ruler three crisp times against the edge of the table, eyes sharp as needles.',
            line: '"Remember two iron rules: genuine clients **negotiate strictly across the counter by old custom**. Anyone urging you to **blow out the lamps, step past the threshold, or follow them into the dark** is ten parts out of ten a lethal lure!"'
          }
        },
        red_thread: {
          buttonTitle: '"That red cinnabar thread on your wrist looks ancient."',
          buttonDetail: 'Ask old story · Free',
          playerLine: 'Sister Liu, you always wear that faded cinnabar thread on your left wrist—is it for tailoring?',
          reply: {
            cue: 'Her thumb unconsciously brushes the thread; her gaze darkens for an instant.',
            line: '"This thread never measures living cloth. Twenty years ago when the Great Fog sealed the town, it stitched Yong\'an\'s **door-warding crimson curtain**—after a few more nights, you\'ll feel its weight."'
          },
          replyLate: {
            cue: 'She gazes down at the faded thread, tone quiet yet unyielding.',
            line: '"Old Shen left this **binding token** with me on his final night. He told me if a new keeper ever survived the half-month ledger, I should tie it across their door bolt."'
          }
        }
      }
    },
    incense: {
      shopName: 'Incense Shop',
      speaker: 'Wang Laosan',
      roleTag: 'Incense Shop',
      farewell: 'Wang spits toward the ground yet mutters: "Keep those twin red lanterns burning tight at night—don\'t drag my shop down with you!"',
      greetDefault: {
        cue: 'Wang Laosan flicks sulfur ash from his cuff, leaning on the doorframe with a mocking sniff.',
        line: '"Well, well—the noble orthodox keeper gracing my shabby shop! I\'ve only got **cheap dirty paper** and **back-alley shortcuts**. Take it or leave it!"'
      },
      greetLowPaper: {
        cue: 'Wang spots the fatigue on your brow and flashes a toothy grin.',
        line: '"Haha, finally knocked on my door! Running short on stock, or **can\'t hold down Yin Qi and leverage**? Flash some cash and Old Wang has every shortcut you need!"'
      },
      chats: {
        banter: {
          buttonTitle: '"Wang, why does your incense reek of sulfur?"',
          buttonDetail: 'Trade banter · Free',
          playerLine: 'From across the street your burner reeks of harsh sulfur—aren\'t you scared of chasing customers off?',
          reply: {
            cue: 'Wang rolls his eyes and shakes a bundle of cheap yellow sticks.',
            line: '"Spare me the master\'s lectures! Living folk want cheap smoke and loud crackle—unlike Yong\'an taking **unseen midnight orders**. When the till runs dry, you\'ll still crawl back for my 8-cash dirty stock!"'
          }
        },
        secret_incense: {
          buttonTitle: '"Heard you tossed incense at my door the night Shen vanished?"',
          buttonDetail: 'Test his heart · Free',
          playerLine: 'Neighbors whisper that on the night Old Shen disappeared, someone saw you toss three fine calming sticks before Yong\'an\'s door.',
          reply: {
            cue: 'Wang\'s face stiffens; he hastily spins around to fiddle with the censer lid.',
            line: '"Nonsense! Who\'s wagging tongues? I just... I just didn\'t want your **damned red lanterns dying** and sending street filth wandering into my store! Don\'t read into it—talk business!"'
          }
        }
      }
    },
    teahouse: {
      shopName: 'Dechang Teahouse',
      speaker: 'Teahouse Mistress',
      roleTag: 'Dechang Teahouse',
      farewell: 'The Mistress waves her sleeve warmly: "Stop by anytime—if anything stirs in the North Lane, I\'ll send word first."',
      greetDefault: {
        cue: 'Adjusting her silver hairpin, the Mistress greets you with lively eyes and guides you to a window table.',
        line: '"Rare to see Yong\'an\'s keeper steal a spare hour! Fresh **first-pick jasmine tea**—six coins to sit, hear street gossip, and chase off the chill?"'
      },
      chats: {
        gossip: {
          buttonTitle: '"What are the tea guests whispering about today?"',
          buttonDetail: 'Free gossip · Free',
          playerLine: 'You have the sharpest ears in town—what fresh rumor is humming across the tables today?',
          reply: {
            cue: 'She hides a smile behind a silk fan and nods subtly toward the window table.',
            line: '"Those dock merchants just left talking about it—mind your eyes and ears around the North Lane tonight, and keep your counter lamp steady."'
          }
        },
        empty_cup: {
          buttonTitle: '"Who is that untouched empty cup at the corner for?"',
          buttonDetail: 'Ask old custom · Free',
          playerLine: 'I\'ve noticed twice now—you leave an untouched cup in the dark corner of the counter. Old custom?',
          reply: {
            cue: 'Her smile fades a fraction as she gazes out toward the mist-bound arch of North Lane.',
            line: '"Everyone running a teahouse here knows: **leave half a breath of warmth for nameless passersby**, lest they knock for tea after midnight. Still, your twin red lanterns beat a hundred cups of mine."'
          }
        }
      }
    },
    bookstore: {
      shopName: 'Ink Fragrance Bookstore',
      speaker: 'Old Scholar',
      roleTag: 'Ink Fragrance Bookstore',
      farewell: 'The Scholar cups his hands: "Ink preserves true history; lanterns guard human hearts. Bring any old scraps you find to cross-check."',
      greetDefault: {
        cue: 'The Old Scholar lifts his head from stacks of thread-bound county gazetteers, kerosene light glinting off thick round lenses.',
        line: '"Ah, the new owner of Yong\'an! Just acquired a few **fragmentary Republican gazetteers** full of old town anomalies. Care to inspect them?"'
      },
      chats: {
        chronicle: {
          buttonTitle: '"How do the old gazetteers describe Yong\'an\'s origin?"',
          buttonDetail: 'Research history · Free',
          playerLine: 'You\'ve edited town records for years—how did late Qing and Republican maps record Yong\'an?',
          reply: {
            cue: 'Lowering his voice, a bony finger taps a yellowed map.',
            line: '"Terrifying, really—there was no \'Yong\'an Town\' on late Qing charts. This fog basin was originally called **\'Nether-Gate Mouth\'**. Only after the paper shop raised twin red lanterns did they rename it Eternal Peace."'
          }
        },
        ledger_lore: {
          buttonTitle: '"Does the paper shop really change keepers every few years?"',
          buttonDetail: 'Probe records · Free',
          playerLine: 'I spotted several different handwritings in the old ledger—has this shop always swapped keepers every few years?',
          reply: {
            cue: 'The Old Scholar sighs, taking off his glasses to polish the lenses slowly.',
            line: '"Dozen pages of household registers are simply missing. Every keeper wrote in a different hand, yet the cinnabar seal at each ledger\'s end is identical—**dig deeper into old files** rather than staying blind."'
          },
          replyLate: {
            cue: 'He replaces his glasses gently, voice dropping nearly flat.',
            line: '"Yes... yet not one removal record exists in the archive. Only remember: **before every fifteen-day final ledger**, an extra empty chair appears in the opera hall and shop alike. Watch yourself."'
          }
        }
      }
    },
    shrine: {
      shopName: 'City God Shrine',
      speaker: 'Shrine Pilgrim',
      roleTag: 'City God Shrine',
      farewell: 'The pilgrim bows to the City God: "May the gods watch over you, and keep those twin red lanterns burning forever!"',
      greetDefault: {
        cue: 'Blue incense curls steadily; the vow-keeping pilgrim steps aside politely as you cross the threshold.',
        line: '"Here to light incense too, keeper? This old iron censer answers prayers truly—whenever dread creeps in or a helper trembles, a curl of clean smoke settles the heart."'
      },
      greetHighYin: {
        cue: 'He steps back in alarm at the pale cast along your brow.',
        line: '"My word, such heavy cyan chill on your brow! Hurry and offer **three clean incense sticks** before the City God—iron-censer smoke drives out Yin cold best."'
      },
      chats: {
        vow: {
          buttonTitle: '"Do you really cross the mountains every year to repay a vow?"',
          buttonDetail: 'Share goodwill · Free',
          playerLine: 'Your bamboo hat looks road-worn—do you climb over the hills every fog season just to offer incense?',
          reply: {
            cue: 'He laughs sheepishly, eyes suddenly brimming warm.',
            line: '"Three years back my little boy wandered off near the dry well in the wild hills. At midnight a tattered red paper lantern bearing **the character \'Fire\'** drifted through the mist and guided him home. Elders said that was Yong\'an\'s mercy!"'
          }
        },
        incense_omen: {
          buttonTitle: '"Can this censer\'s smoke foretell tonight\'s omens?"',
          buttonDetail: 'Read the smoke · Free',
          playerLine: 'You spend hours here—what do those rising ribbons of blue smoke say today?',
          reply: {
            cue: 'He squints solemnly at the twisting threads above the iron basin.',
            line: '"Smoke rising straight to the beams means **Yang warmth shields the roof**! Keep the door rules and never blow out a lamp at night, and you\'ll hold steady."'
          }
        }
      }
    },
    alley: {
      shopName: 'Old Locust Alley',
      speaker: 'Ajie',
      roleTag: 'Old Locust Alley · Vlogger',
      farewell: 'Ajie flashes a grin: "Catch you later, keeper! Once the traditional-craft cut is done, you\'ll be first to review it!"',
      greetDefault: {
        cue: 'Ajie pans his gimbal continuously around the bluestone archway, hastily angling away as you approach.',
        line: '"Yo, the Yong\'an keeper exploring the deep alley too? Folks drop **old paper and stray coins** around the locust roots and shrine niches—wanna look around?"'
      },
      chats: {
        camera: {
          buttonTitle: '"What did your camera catch in Old Locust Alley?"',
          buttonDetail: 'Ask sightings · Free',
          playerLine: 'You roam this alley with a phone all day—ever actually catch something eerie behind the stone arch?',
          reply: {
            cue: 'Ajie leans in mysteriously, holding up his phone briefly before yanking it back.',
            line: '"Looks like a quiet old lane by day, but the second you step beneath the locust tree, signal drops to zero and battery drains like water—freaky magnetic field, I swear!"'
          },
          replyLate: {
            cue: 'He swallows hard, glancing sideways into the fog.',
            line: '"Don\'t even mention it! Reviewing last night\'s clip—nobody stood under the arch, yet half a sheet of **yellow square-hole spirit money** drifted across the bottom corner... killed my stream right then and there!"'
          }
        },
        tips: {
          buttonTitle: '"What usually turns up scavenging this alley?"',
          buttonDetail: 'Alley tips · Free',
          playerLine: 'You hang around the archway plenty—what kind of finds actually hide near those roots?',
          reply: {
            cue: 'Ajie grins conspiratorially and points toward the tiny earth-god niche in the brick wall.',
            line: '"All luck! Sometimes **unclaimed clean xuan paper** wrapped in oilcloth or old copper coins; on foggy days you can even take rubbings of **rare folklore sigils** for easy Merit!"'
          }
        }
      }
    }
  },

  systemSupplies: {
    sys_ration_1: {
      title: 'Redeem · Survival Ration ×1',
      shortTitle: 'Survival Ration ×1',
      detail: 'Consumed each dawn to prevent starvation weakness.',
      effectTags: ['Ration +1', 'Prevents Starve']
    },
    sys_ration_3: {
      title: 'Redeem · 3-Day Ration Pack ×3',
      shortTitle: '3-Day Ration Pack',
      detail: 'Stock three dawns at once and save 4 Merit.',
      effectTags: ['Ration +3', 'Save 4 Merit']
    },
    sys_clean_paper: {
      title: 'Redeem · Pure Xuan Paper Pack',
      shortTitle: 'Pure Paper Pack',
      detail: 'Bypasses town shortages and steadies Yin Qi.',
      effectTags: ['Paper +4', 'Yin −1']
    },
    sys_calm_pill: {
      title: 'Redeem · Mind-Clearing Pill',
      shortTitle: 'Mind-Clearing Pill',
      detail: "Calms shop Yin Qi and steadies Xiaoshuan's nerve.",
      effectTags: ['Yin −3', 'Nerve +2']
    },
    sys_talisman: {
      title: 'Redeem · Cinnabar Peace Talisman',
      shortTitle: 'Peace Talisman',
      detail: 'Use during a night rite to lower Pressure.',
      effectTags: ['Pressure −2', 'Night Rite']
    },
    sys_ward_doll: {
      title: 'Redeem · Substitute Paper Doll',
      shortTitle: 'Ward Paper Doll',
      detail: 'Pressure −3; burns itself to save you from lethal traps.',
      effectTags: ['Pressure −3', 'Cheat Death']
    },
    sys_spirit_dew: {
      title: 'Offer · Soul-Calming Dew',
      shortTitle: 'Soul-Calming Dew',
      detail: 'High-tier cleansing: Yin −4 and Favor +1.',
      effectTags: ['Yin −4', 'Favor +1']
    },
    sys_cash_ration: {
      title: 'Buy · Market Dry Ration ×1',
      shortTitle: 'Dry Ration (Cash)',
      detail: 'Spend surplus Cash for a ration to save Merit.',
      effectTags: ['Ration +1', 'Cash Buy']
    },
    sys_cash_incense: {
      title: 'Offer · Superior Vigil Incense',
      shortTitle: 'Vigil Incense',
      detail: 'Trade 36 Cash for +14 Merit and Yin −1.',
      effectTags: ['Merit +14', 'Yin −1']
    },
    sys_cash_cinnabar: {
      title: 'Buy · Cinnabar Charm Kit',
      shortTitle: 'Cinnabar Kit',
      detail: 'Trade 42 Cash for 1 Peace Talisman and +2 Paper.',
      effectTags: ['Talisman +1', 'Paper +2']
    },
    sys_extra_turn: {
      title: 'Redeem · Watch-Extension Charm',
      shortTitle: 'Extension Charm',
      detail: 'Endless only: +1 Turn and Pressure −1 (max 2).',
      effectTags: ['Turns +1', 'Pressure −1']
    },
    sys_merit_incense: {
      title: 'Offer · Eternal Watch Incense',
      shortTitle: 'Watch Incense',
      detail: 'Endless only: Yin −3, Leverage −1, Score +150.',
      effectTags: ['Yin −3', 'Leverage −1', 'Score +150']
    }
  },

  shopUpgrades: {
    copper_bell: {
      title: 'Lintel · Soul-Binding Bell',
      shortTitle: 'Soul-Binding Bell',
      detail: 'Hung beneath the lintel to daunt spirits at the door.',
      effectTags: ['Night Pressure −1', 'Visible']
    },
    tall_cabinet: {
      title: 'Build · Hundred-Drawer Cabinet',
      shortTitle: 'Tall Paper Cabinet',
      detail: 'Streamlines storage for +1 max daily Hours.',
      effectTags: ['Max Hours +1', 'More Shelves']
    },
    jade_censer: {
      title: 'Place · Tripod Agarwood Censer',
      shortTitle: 'Tripod Censer',
      detail: 'Automatically lowers Yin Qi by −2 each dawn.',
      effectTags: ['Daily Yin −2']
    },
    iron_bolt: {
      title: 'Reinforce · Black-Iron Door Bolt',
      shortTitle: 'Iron Door Bolt',
      detail: 'Sealing and bolting actions drop Pressure by an extra −1.',
      effectTags: ['Seal −1 Extra', 'Heavy Door']
    },
    cinnabar_inkstone: {
      title: 'Set · Cinnabar Pact Inkstone',
      shortTitle: 'Cinnabar Inkstone',
      detail: 'Night rites grant +5 Merit and dawn lowers Yin −1.',
      effectTags: ['Night +5 Merit', 'Dawn Yin −1']
    },
    beam_plaque: {
      title: 'Hang · Agarwood Rafter Plaque',
      shortTitle: 'Rafter Plaque',
      detail: 'Max Hours +1; Apex & Endless nights start −1 Pressure.',
      effectTags: ['Max Hours +1', 'Apex −1']
    }
  },

  systemLevels: {
    1: {
      title: 'Novice Pact-Keeper',
      summary: 'First link to the Paperfire Pact. Basic supplies and Peace Talismans unlocked.',
      facadeTitle: 'Worn Old Shop',
      facadeNote: 'Weathered wooden doors, low dusty shelves, and two plain red lanterns holding back the dark.',
      unlocks: ['Basic Exchange supplies (Rations / Paper / Pills)', 'Cinnabar Peace Talisman']
    },
    2: {
      title: 'Paper Apprentice',
      summary: 'Unlocks Substitute Paper Doll and the Skills tab.',
      facadeTitle: 'Stocked Shelves',
      facadeNote: 'Fresh white paper horses and bamboo frames line the shelves beside red-tasseled shears.',
      unlocks: ['Substitute Paper Doll (Pressure −3 · saves from lethal traps)', 'Unlocks Skills tab & basic folding']
    },
    3: {
      title: 'Bell & Lanterns',
      summary: 'Hang soul-binding bells and learn steady-flame wards.',
      facadeTitle: 'Belled Lintel',
      facadeNote: 'Bronze bells hang across the crossbeam above bright silk lanterns.',
      unlocks: ['Permanent upgrade: Soul-Binding Bell (Night Pressure −1)', 'Active ward skill: Steady Flame']
    }
  },

  scenarios: {
    d1_full: {
      title: 'Day 1 Full Run (D1–D15)',
      detail: 'Experience the full Paperfire opening, living orders, night rites, supplies, and 15-day finale.'
    },
    d2_story: {
      title: 'Day 2 · Borrowed Face',
      detail: "Secretary Wu's daytime cleansing order leads directly into the midnight mask caller."
    },
    d3_compare: {
      title: 'Day 3 · Third Lamp (Standard)',
      detail: '2 Hours left — ask about the paper strip taboo or finish the horse.'
    },
    d3_tight: {
      title: 'Day 3 · Third Lamp (High Pressure)',
      detail: 'Yin Qi 12 — practice using prepared strips and ward dolls.'
    },
    d4_empty: {
      title: 'Day 4 · Empty Till Recovery',
      detail: 'Zero cash and paper, Yin 13 — recover with BYO-paper commissions and rest.'
    },
    d5_pressure: {
      title: 'Day 5 · Old Ledger Bailiff',
      detail: 'Enter the 5-day audit night carrying Leverage and high Yin Qi.'
    },
    d6_peak: {
      title: 'Day 6 · Apex Night: Paper Bride',
      detail: '3-turn high-pressure rite against the Palanquin-less Paper Bride.'
    },
    d8_viral: {
      title: 'Day 8 · Folklore Special: Zodiac Goat',
      detail: 'Face the masked "Human Goat" and Broken-Thread Tailor.'
    },
    d10_temple: {
      title: 'Day 10 · Apex Night: Ghost Parade',
      detail: 'Dragon lantern commission by day; 3-turn parade procession by night.'
    },
    d15_final: {
      title: 'Day 15 · Final Judgment',
      detail: 'Jump straight to the Day 15 grand audit to test endings and upgrades.'
    },
    d16_endless: {
      title: 'D16+ Endless Night Watch',
      detail: 'Enter the endless tide directly with a fully equipped shop.'
    }
  },

  shopProps: {
    lantern_left: {
      labelDay: 'Dust left lantern',
      labelNight: 'Sway "Paper" lantern',
      titleDay: '"Paper" Lantern',
      titleNight: '"Paper" Lantern',
      whisperDay: ['The bamboo ribs creak softly as warm light sweeps the beams.', 'Old paste and faint sandalwood linger on the xuan paper shell.'],
      whisperNight: ['The red lantern sways thrice; blue mist retreats half a step.', 'Crimson glow ripples across damp stone outside the threshold.'],
      banterDay: ['Quit swinging the Paper lantern—I\'m the one who patches loose bamboo!', 'A gentle dusting is fine, Keeper. Save the theatrics.'],
      banterNight: ['Sway it too much and outsiders will think you\'re waving them in...', 'Careful, Keeper—flickering light draws stray shadows.']
    },
    lantern_right: {
      labelDay: 'Dust right lantern',
      labelNight: 'Sway "Fire" lantern',
      titleDay: '"Fire" Lantern',
      titleNight: '"Fire" Lantern',
      whisperDay: ['Both lanterns guard the threshold, lending mortal warmth to the lane.'],
      whisperNight: ['The wick tightens briefly before flaring back strong crimson.'],
      banterDay: ['Keep your hands off the Fire lantern—its ember wards the whole shop!'],
      banterNight: ['Careful! If that wick shrinks at midnight, even Aqi can\'t cover for you!']
    },
    window_left: {
      labelDay: 'Tap west lattice',
      labelNight: 'Peek at west alley',
      titleDay: 'West Window',
      titleNight: 'West Window',
      whisperDay: ['Thin window paper hums softly in the morning breeze.'],
      whisperNight: ['Fog presses tight against the lattice; something exhales just beyond.'],
      banterDay: ['Stop rapping the window—the neighbors don\'t owe us paper coin.'],
      banterNight: ['Don\'t press your face to the crack after midnight!']
    },
    window_right: {
      labelDay: 'Tap east lattice',
      labelNight: 'Peek at east alley',
      titleDay: 'East Window',
      titleNight: 'East Window',
      whisperDay: ['Voices drift in from the arcade market outside.'],
      whisperNight: ['Pale moonlight slices across the sill—no footsteps in sight.'],
      banterDay: ['Want fresh air? Just push open the front door and hit the street!'],
      banterNight: ['A thin shadow just slipped away. Stick to the ledger.']
    },
    incense_burner: {
      labelDay: 'Inspect bronze censer',
      labelNight: 'Tend calming incense',
      titleDay: 'Incense Burner',
      titleNight: 'Incense Burner',
      whisperDay: ['A straight curl of ash rises calmly—steady Yang aura today.'],
      whisperNight: ['Warm incense steadies the chill seeping beneath the door.'],
      banterDay: ['Wish you were this diligent sweeping the front steps.'],
      banterNight: ['Smart keeping extra sticks lit—Yin Qi makes even me shiver.']
    },
    candle_lamp: {
      labelDay: 'Trim lamp wick',
      labelNight: 'Light peace candle',
      titleDay: 'Peace Candle',
      titleNight: 'Peace Candle',
      whisperDay: ['Lamp oil warms quietly atop the old elm counter.'],
      whisperNight: ['The flame springs up cleanly, pinning shadows back to the walls.'],
      banterDay: ['Oil isn\'t free, Keeper—turning it up in broad daylight?'],
      banterNight: ['Nice and steady! While that flame burns, the old rules hold.']
    },
    paper_horse: {
      labelDay: 'Stroke paper horse',
      labelNight: 'Inspect paper horse',
      titleDay: 'White Paper Horse',
      titleNight: 'White Paper Horse',
      whisperDay: ['Crisp bamboo ribs beneath spotless white xuan paper.'],
      whisperNight: ['Don\'t paint its eyes... yet its head looks tilted half an inch.'],
      banterDay: ['Careful with those ears—never dot its eyes before a send-off!'],
      banterNight: ['Hands off! Touch it too much at night and it\'ll find its own road...']
    },
    paper_doll: {
      labelDay: 'Inspect corner effigy',
      labelNight: 'Inspect corner effigy',
      titleDay: 'Red-Robed Effigy',
      titleNight: 'Red-Robed Effigy',
      whisperDay: ['It sits rigidly on the bamboo stool, painted eyes unreadable.'],
      whisperNight: ['For a heartbeat, its paper cheeks look faintly flushed.'],
      banterDay: ['That old doll has been here far longer than you have.'],
      banterNight: ['Shh—never greet a paper doll after dusk, in case it answers!']
    },
    lintel_bells: {
      labelDay: 'Look at lintel plaque',
      labelNight: 'Ring bronze bells',
      titleDay: "Yong'an Plaque",
      titleNight: 'Lintel Bells',
      whisperDay: ['Two carved characters—"Yong\'an"—shine softly beneath dust.'],
      whisperNight: ['A clear bronze chime ripples through the shop, clearing damp air.'],
      banterDay: ['Ting-a-ling! You\'d think we sell wind chimes now.'],
      banterNight: ['One ring wards the door; three wakes the whole street!']
    },
    doorway: {
      labelDay: 'Peer into misty street',
      labelNight: 'Check the door bolt',
      titleDay: 'Front Doorway',
      titleNight: 'Front Door Bolt',
      whisperDay: ['Mist parts slowly over damp flagstones leading to the market.'],
      whisperNight: ['The heavy wood bolt sits solid and firm—nothing gets past.'],
      banterDay: ['Don\'t just stand there—step out onto the street!'],
      banterNight: ['Checking the bolt is smart. Just don\'t slide it open!']
    },
    counter_wood: {
      labelDay: 'Knock old elm counter',
      labelNight: 'Knock old elm counter',
      titleDay: 'Old Elm Counter',
      titleNight: 'Old Elm Counter',
      whisperDay: ['Smooth wood worn bright by decades of sleeves and copper coins.'],
      whisperNight: ['Three hollow taps echo back from underneath... damp timber, surely.'],
      banterDay: ['Easy—you\'ll scuff the elm and scare off paying clients.'],
      banterNight: ['Old timers say three taps at midnight calls back old patrons...']
    }
  },

  aqiPersonality: {
    1: {
      label: 'Eager Guide · Bound',
      mascotWhisper: '"Morning, Keeper! Earn Merit for Rations—Aqi will stay right with you! (S)"',
      panelBroadcast: 'Ding— Paperfire Pact active. Earn Merit to redeem rations, tools, and upgrades.'
    },
    2: {
      label: 'Clingy Whisper · Isolating',
      mascotWhisper: '"Townsfolk chatter too much. Keeping books beneath our lanterns is far safer."',
      panelBroadcast: 'Ding— Running smoothly. Mortals break promises; only the pact never fails you.'
    },
    3: {
      label: 'Wary Probing · Guarded',
      mascotWhisper: '"That old doll in the corner is rotten... stop digging through its dirty scraps."',
      panelBroadcast: 'Ding— Unauthorized reading of former owner notes detected. Focus on Merit instead.'
    },
    4: {
      label: 'Cold Enforcer · Possessive',
      mascotWhisper: '"Recognition is climbing. I patched you together from memories—still planning to leave?"',
      panelBroadcast: 'Ding— Stop chasing mortal favors. On Night 15, the corner bamboo stool is yours.'
    },
    5: {
      label: 'Pact Showdown · Final Vigil',
      mascotWhisper: '"...Fine. Let\'s see whether a century-old pact or mortal trust breaks first."',
      panelBroadcast: 'Ding— All five diary pages unsealed. Meet me by the bamboo stool at final judgment.'
    }
  },

  dailyQuestKinds: {
    day_order: 'Complete 1 living commission',
    street_action: 'Visit the street once',
    night_order: "Survive tonight's vigil"
  },

  endings: {
    true_ending: {
      seal: '真',
      badge: 'True Ending · 01 / 06',
      title: 'Two Realms at Peace · Eternal Flame',
      subtitle: 'Five pages burn a century-old pact; living flesh now holds both lanterns',
      story: 'At full pact rank, you spread out the five diary scraps left by the former owner. With the townsfolk\'s genuine trust and the goodwill of departed spirits, you shattered the remnant soul-binding pact. In the corner, the red-robed paper effigy bows with a faint smile and drifts into morning wind as pale smoke, while system recognition plunges to zero—no longer a substitute doll, you stand at the threshold between life and death as Yong\'an\'s true living keeper.'
    },
    street_patron: {
      seal: '煙',
      badge: 'Hearth Ending · 02 / 06',
      title: 'Old Street Lanterns · Anchored by Trust',
      subtitle: 'Neighborly warmth outshines talismans; twin lanterns guard mortal smoke',
      story: 'Over {day} days to full ascension, {echoCount} warm echoes forged with your neighbors condensed into unquenchable Yang fire. Auntie Chen, Dr. Lin, Master Liu, the old boatman, and Xiaoshuan stand beyond the twin red lanterns holding back the cold mist—human bond became the unbreakable anchor, keeping Yong\'an rooted forever in the living street.'
    },
    folklore_warden: {
      seal: '詭',
      badge: 'Folklore Ending · 03 / 06',
      title: 'Warden of Spirits · Keeper of Rules',
      subtitle: 'Relics chime across the dark; the ten-mile ghost market bows to one lamp',
      story: 'You gathered {tokenCount} relics across both realms and exposed {trapsCount} lethal lures—from the 4:44 AM courier to the Zodiac "Human Goat," every strange caller honored the rules you set. When your pact flame sealed at full rank, the ten-mile ghost market named you Warden of the Dual Lanterns: henceforth, every passing spirit bows before stepping past your threshold.'
    },
    steady_foot: {
      seal: '鎮',
      badge: 'Fated Ending · 04 / 06',
      title: 'Yong\'an Anchor · Century Cycle',
      subtitle: 'System recognition 100%, awaiting the next rainy midnight push of the door',
      story: 'The Paperfire ledger settled smoothly at full rank, yet you uncovered only {diaryCount}/{diaryTotal} diary scraps and never grasped the pact\'s true price. System recognition quietly climbed to 100%—you sealed the town\'s century-old formation with your own hands, while your shadow settled onto the corner bamboo stool. Years later on a cold rainy midnight, the wooden door creaks open, and you gently slide forward a brush heavy with cinnabar...'
    },
    barely_open: {
      seal: '破',
      badge: 'Defiance Ending · 05 / 06',
      title: 'Ashes of the Shop · Wandering Craft',
      subtitle: 'Never a caged stand-in effigy—one lone lantern rules the misty road',
      story: 'At full rank, refusing to remain locked inside Yong\'an\'s formation and cold statutes, you strike true willow fire to burn the dead contract to ash. Cinnabar flames light the rows of paper horses as you sling half a bundle of pure paper and one unextinguished red lantern into the night fog—from that night on, the eerie roads gain a wandering paper craftsman with no fixed door.'
    },
    debt_left: {
      seal: '冥',
      badge: 'Fallen Ending · 06 / 06',
      title: 'Claimed by the Veil · Ghost Market Outpost',
      subtitle: 'Twin lanterns turn cyan before dawn; paper horses march out to greet the dead',
      story: 'Balance failed at final settlement, letting Yin Qi drown the last Yang ember. Both "Paper" and "Fire" lanterns drain crimson into ghostly cyan. Paper horses trot off their shelves on their own as faceless figures in long robes file silently inside—stripped of its living anchor, Yong\'an slips from mortal warmth to become a new outpost of the ghost market.'
    },
    endless_retired: {
      seal: '長',
      badge: 'Endless Watch · Retired After Wave {wave}',
      title: 'Eternal Peace · {rank}',
      subtitle: 'Nether tides recede; the twin lanterns burn bright across a century',
      story: 'Through relentless edicts and apex tides, you held Yong\'an steady through Day {day} ({wave} waves cleared), earning an endless score of {score}. Now your cinnabar seal falls with honor—both living and dead across Yong\'an remember the keeper\'s name.'
    },
    bad_end_trap: {
      seal: '凶',
      badge: 'Omen · Lured & Slain',
      title: 'One Step Past the Bolt · Shattered Lantern',
      subtitle: 'Never trust familiar excuses after dark; beyond the twin lanterns lies no road home',
      story: 'You trusted a false caller\'s excuse and stepped one pace past the twin red lanterns. Behind you the heavy wooden door slammed shut; the lantern shattered across wet cobblestones as countless pale paper hands closed in from the fog.'
    },
    bad_end_collapse: {
      seal: '滅',
      badge: 'Ruined · Rules Claimed',
      title: 'Peace Candle Out · All Flame Dead',
      subtitle: 'Pale smoke curls upward as the red-robed effigy rises softly from its stool',
      story: 'Whether from empty rations or extinguished Yang fire, Yong\'an could not endure the night. Cold moonlight falls across an empty counter while the spent candle trails one last ribbon of pale smoke.'
    }
  }
};
