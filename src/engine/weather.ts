import { getDayMeta } from '../data/night';
import { isEndlessPeakDay } from './endless';

export type WeatherCategory = 'fog' | 'damp' | 'omen' | 'finale';

export interface WeatherEffect {
  day: number;
  label: string;
  category: WeatherCategory;
  shortRule: string;
  detail: string;
  /** 雾天（D3 起）识破诱杀额外功德 */
  trapExposeBonusPts: number;
  /** 雾天后街老槐巷拾遗额外功德 */
  alleyBonusPts: number;
  /** 返潮/细雨天收尾净铺额外降阴气 */
  cleanShopBonusYin: number;
  /** 返潮/细雨天夜履约成功额外现金 */
  nightSuccessBonusCash: number;
  /** 煞风/血月/阴市/终审夜履约成功额外功德 */
  nightSuccessBonusPts: number;
  /** 煞风/血月天去茶楼或城隍堂额外降阴气 */
  streetCalmBonusYin: number;
  /** 终审大日白天活人单额外现金 */
  dayOrderBonusCash: number;
}

export function getWeatherEffect(day: number): WeatherEffect {
  const meta = getDayMeta(day);
  const label = meta.weather;

  if (day === 15 || label.includes('阴阳交昼')) {
    return {
      day,
      label,
      category: 'finale',
      shortRule: '白单现+5 · 夜胜功德+6',
      detail: '【天象·阴阳交昼】终审大日：白天活人单现钱回款 +5，今夜履约成功功德额外 +6。',
      trapExposeBonusPts: 0,
      alleyBonusPts: 0,
      cleanShopBonusYin: 0,
      nightSuccessBonusCash: 0,
      nightSuccessBonusPts: 6,
      streetCalmBonusYin: 0,
      dayOrderBonusCash: 5
    };
  }

  if (label.includes('潮') || label.includes('雨')) {
    return {
      day,
      label,
      category: 'damp',
      shortRule: '净铺阴气−1 · 夜胜现+5',
      detail: `【天象·${label}】湿气重：收尾「扫灰焚香净铺」额外降阴气 −1；今夜履约成功额外加酬 +5 现金。`,
      trapExposeBonusPts: 0,
      alleyBonusPts: 0,
      cleanShopBonusYin: 1,
      nightSuccessBonusCash: 5,
      nightSuccessBonusPts: 0,
      streetCalmBonusYin: 0,
      dayOrderBonusCash: 0
    };
  }

  if (label.includes('雾')) {
    const trapBonus = day >= 3 ? 2 : 0;
    return {
      day,
      label,
      category: 'fog',
      shortRule: trapBonus ? '识破诱杀功德+2 · 拾遗功德+2' : '老槐巷拾遗功德+2',
      detail: trapBonus
        ? `【天象·${label}】迷雾藏真：入夜识破诱杀诡额外 +2 功德，白天后街老槐巷拾遗额外 +2 功德。`
        : `【天象·${label}】初雾笼街：白天去后街老槐巷拾遗可额外收获 +2 功德。`,
      trapExposeBonusPts: trapBonus,
      alleyBonusPts: 2,
      cleanShopBonusYin: 0,
      nightSuccessBonusCash: 0,
      nightSuccessBonusPts: 0,
      streetCalmBonusYin: 0,
      dayOrderBonusCash: 0
    };
  }

  // 阴风 / 玄云 / 血月 / 十里阴市 / 残月戏风
  const isPeakDay = day === 6 || day === 10 || day === 13 || isEndlessPeakDay(day);
  const nightPts = isPeakDay ? 6 : 4;
  return {
    day,
    label,
    category: 'omen',
    shortRule: `夜胜功德+${nightPts} · 茶楼/香火堂阴−1`,
    detail: `【天象·${label}】诡气压境、险中求赏：今夜履约成功额外 +${nightPts} 功德；白天去后街茶楼或城隍香火堂额外降阴气 −1。`,
    trapExposeBonusPts: 0,
    alleyBonusPts: 0,
    cleanShopBonusYin: 0,
    nightSuccessBonusCash: 0,
    nightSuccessBonusPts: nightPts,
    streetCalmBonusYin: 1,
    dayOrderBonusCash: 0
  };
}
