import { getDayMeta } from '../data/night';
import { t } from '../i18n';
import { localizeDayMeta } from '../i18n/data';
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
  const rawMeta = getDayMeta(day);
  const rawLabel = rawMeta.weather;
  const label = localizeDayMeta(day, rawMeta).weather;

  if (day === 15 || rawLabel.includes('阴阳交昼')) {
    return {
      day,
      label,
      category: 'finale',
      shortRule: t('weather.short.finale'),
      detail: t('weather.detail.finale'),
      trapExposeBonusPts: 0,
      alleyBonusPts: 0,
      cleanShopBonusYin: 0,
      nightSuccessBonusCash: 0,
      nightSuccessBonusPts: 6,
      streetCalmBonusYin: 0,
      dayOrderBonusCash: 5
    };
  }

  if (rawLabel.includes('潮') || rawLabel.includes('雨')) {
    return {
      day,
      label,
      category: 'damp',
      shortRule: t('weather.short.damp'),
      detail: t('weather.detail.damp', { label }),
      trapExposeBonusPts: 0,
      alleyBonusPts: 0,
      cleanShopBonusYin: 1,
      nightSuccessBonusCash: 5,
      nightSuccessBonusPts: 0,
      streetCalmBonusYin: 0,
      dayOrderBonusCash: 0
    };
  }

  if (rawLabel.includes('雾')) {
    const trapBonus = day >= 3 ? 2 : 0;
    return {
      day,
      label,
      category: 'fog',
      shortRule: trapBonus ? t('weather.short.fogTrap') : t('weather.short.fog'),
      detail: trapBonus ? t('weather.detail.fogTrap', { label }) : t('weather.detail.fog', { label }),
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
    shortRule: t('weather.short.omen', { pts: nightPts }),
    detail: t('weather.detail.omen', { label, pts: nightPts }),
    trapExposeBonusPts: 0,
    alleyBonusPts: 0,
    cleanShopBonusYin: 0,
    nightSuccessBonusCash: 0,
    nightSuccessBonusPts: nightPts,
    streetCalmBonusYin: 1,
    dayOrderBonusCash: 0
  };
}
