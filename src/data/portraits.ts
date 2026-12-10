import type { CharacterCamp } from './types';
import type { GuestVariant } from '../scene/comic2d/characters';

export interface PortraitAsset {
  src: string;
  objectPosition?: string;
  aura: 'warm' | 'eerie' | 'trap' | 'peak';
}

export const PORTRAIT_BY_VARIANT: Record<GuestVariant, PortraitAsset> = {
  merchant_woman: { src: './portraits/01-liu-tailor.jpg', objectPosition: '50% 16%', aura: 'warm' },
  paper_bride: { src: './portraits/02-paper-bride.jpg', objectPosition: '50% 14%', aura: 'peak' },
  zodiac_goat: { src: './portraits/03-zodiac-goat.jpg', objectPosition: '50% 14%', aura: 'eerie' },
  zuowang_jester: { src: './portraits/04-zuowang-jester.jpg', objectPosition: '50% 14%', aura: 'eerie' },
  day_villager: { src: './portraits/05-helper-xiaoshuan.jpg', objectPosition: '50% 16%', aura: 'warm' },
  paper_boy: { src: './portraits/06-paper-boy.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  wu_day: { src: './portraits/10-wu-day.jpg', objectPosition: '50% 16%', aura: 'warm' },
  wu_night: { src: './portraits/11-masked-wu.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  masked_wu: { src: './portraits/11-masked-wu.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  ajie_day: { src: './portraits/12-ajie-day.jpg', objectPosition: '50% 16%', aura: 'warm' },
  ajie_night: { src: './portraits/12-ajie-day.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  temple_deity: { src: './portraits/13-temple-deity.jpg', objectPosition: '50% 14%', aura: 'peak' },
  opera_ghost: { src: './portraits/14-opera-ghost.jpg', objectPosition: '50% 14%', aura: 'peak' },
  old_accountant: { src: './portraits/15-old-accountant.jpg', objectPosition: '50% 16%', aura: 'peak' },
  midnight_courier: { src: './portraits/16-midnight-courier.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  smiling_surgeon: { src: './portraits/17-smiling-surgeon.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  crimson_senior: { src: './portraits/18-crimson-senior.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  puppet_twins: { src: './portraits/19-puppet-twins.jpg', objectPosition: '50% 18%', aura: 'eerie' },
  drowned_student: { src: './portraits/20-drowned-student.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  chen_auntie: { src: './portraits/21-chen-auntie.jpg', objectPosition: '50% 16%', aura: 'warm' },
  doctor_lin: { src: './portraits/22-doctor-lin.jpg', objectPosition: '50% 16%', aura: 'warm' },
  elder_scholar: { src: './portraits/23-elder-scholar.jpg', objectPosition: '50% 16%', aura: 'warm' },
  boatman_day: { src: './portraits/24-boatman-day.jpg', objectPosition: '50% 16%', aura: 'warm' },
  night_auntie: { src: './portraits/25-night-auntie.jpg', objectPosition: '50% 16%', aura: 'trap' },
  umbrella: { src: './portraits/26-umbrella-guest.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  mirror_guest: { src: './portraits/27-mirror-guest.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  tailor_ghost: { src: './portraits/28-tailor-ghost.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  lantern_child: { src: './portraits/29-lantern-child.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  ash_collector: { src: './portraits/30-ash-collector.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  ferry_ghost: { src: './portraits/31-ferry-ghost.jpg', objectPosition: '50% 16%', aura: 'eerie' }
};

export const SPECIAL_PORTRAITS = {
  paperDoll: './portraits/07-paper-doll.jpg',
  paperHorse: './portraits/08-paper-horse.jpg',
  systemMascot: './portraits/09-system-mascot.jpg'
} as const;

/** 按角色 ID 精准绑定的专属立绘表（与 PORTRAIT_BY_VARIANT 共同保证全 58 角色零重复） */
export const PORTRAIT_BY_CHARACTER_ID: Record<string, PortraitAsset> = {
  // 白天活人街坊与委托方（13 名新增专属立绘）
  li_householder: { src: './portraits/32-li-householder.jpg', objectPosition: '50% 16%', aura: 'warm' },
  neighbor_clerk: { src: './portraits/33-neighbor-clerk.jpg', objectPosition: '50% 16%', aura: 'warm' },
  west_resident: { src: './portraits/34-west-resident.jpg', objectPosition: '50% 16%', aura: 'warm' },
  grocer_zhou: { src: './portraits/35-grocer-zhou.jpg', objectPosition: '50% 16%', aura: 'warm' },
  incense_rival: { src: './portraits/36-incense-rival.jpg', objectPosition: '50% 16%', aura: 'warm' },
  old_zhang: { src: './portraits/37-old-zhang.jpg', objectPosition: '50% 16%', aura: 'warm' },
  opera_master: { src: './portraits/38-opera-master.jpg', objectPosition: '50% 16%', aura: 'warm' },
  fair_leader: { src: './portraits/39-fair-leader.jpg', objectPosition: '50% 16%', aura: 'warm' },
  school_gatekeeper: { src: './portraits/40-school-gatekeeper.jpg', objectPosition: '50% 16%', aura: 'warm' },
  teahouse_mistress: { src: './portraits/41-teahouse-mistress.jpg', objectPosition: '50% 16%', aura: 'warm' },
  tailor_apprentice: { src: './portraits/42-tailor-apprentice.jpg', objectPosition: '50% 16%', aura: 'warm' },
  council_steward: { src: './portraits/43-council-steward.jpg', objectPosition: '50% 16%', aura: 'warm' },
  pilgrim_day: { src: './portraits/44-pilgrim-day.jpg', objectPosition: '50% 16%', aura: 'warm' },

  // 夜里正规诡客与终审双人像（3 名新增专属立绘）
  watched_door_ghost: { src: './portraits/45-watched-door-ghost.jpg', objectPosition: '50% 18%', aura: 'eerie' },
  d3_ajie_doll: { src: './portraits/46-ajie-night-doll.jpg', objectPosition: '50% 16%', aura: 'eerie' },
  final_auditor: { src: './portraits/47-final-auditor.jpg', objectPosition: '50% 16%', aura: 'peak' },

  // 门外诱杀伪装诡（14 名新增专属立绘，全部独立不与正规夜客重脸）
  trap_d2_clerk: { src: './portraits/48-trap-d2-clerk.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d3_cameraman: { src: './portraits/49-trap-d3-cameraman.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d4_ferryman: { src: './portraits/50-trap-d4-ferryman.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d5_messenger: { src: './portraits/51-trap-d5-messenger.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d6_matchmaker: { src: './portraits/52-trap-d6-matchmaker.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d7_stagehand: { src: './portraits/53-trap-d7-stagehand.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d8_seamstress: { src: './portraits/54-trap-d8-seamstress.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d9_watchman: { src: './portraits/55-trap-d9-watchman.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d10_drummer: { src: './portraits/56-trap-d10-drummer.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d11_sweeper: { src: './portraits/57-trap-d11-sweeper.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d12_boatman: { src: './portraits/58-trap-d12-boatman.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d13_usher: { src: './portraits/59-trap-d13-usher.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d14_system_mimic: { src: './portraits/60-trap-d14-system-mimic.jpg', objectPosition: '50% 16%', aura: 'trap' },
  trap_d15_old_keeper: { src: './portraits/61-trap-d15-old-keeper.jpg', objectPosition: '50% 16%', aura: 'trap' }
};

export function getPortraitForVariant(variant: GuestVariant | null | undefined, camp?: CharacterCamp): PortraitAsset | null {
  if (!variant) return null;
  const base = PORTRAIT_BY_VARIANT[variant];
  if (!base) return null;
  if (camp === 'trap') {
    return { ...base, aura: 'trap' };
  }
  return base;
}

export function getPortraitForCharacter(
  characterId: string | null | undefined,
  fallbackVariant: GuestVariant | null | undefined,
  camp?: CharacterCamp
): PortraitAsset | null {
  if (characterId && PORTRAIT_BY_CHARACTER_ID[characterId]) {
    const direct = PORTRAIT_BY_CHARACTER_ID[characterId];
    return camp === 'trap' ? { ...direct, aura: 'trap' } : direct;
  }
  return getPortraitForVariant(fallbackVariant, camp);
}
