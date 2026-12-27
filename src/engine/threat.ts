import { getEndlessWave, hasEndlessBlessing, hasEndlessEdict } from '../data/endless';
import type { GameState, NightOrderDef } from '../data/types';
import { hasSkill, hasToken } from './stateHelpers';

export interface ThreatBreakdown {
  threat: number;
  parts: string[];
}

export function computeThreatBreakdown(state: GameState, order: NightOrderDef): ThreatBreakdown {
  // 对齐设计稿 4.4 节公式并兼顾中后期张力：普通夜上限 5，顶格/无尽夜上限 6；被动减压合计上限 2（专属信物可额外突破 1）
  const yinBonus = Math.min(2, Math.floor(state.h / 6));
  const proxyBonus = state.usedProxyToday ? 1 : 0;
  const strictBonus = state.difficulty === 'strict' && order.risk >= 2 ? 1 : 0;
  const secondOrderBonus = (state.completedNightOrderIdsTonight?.length ?? 0) >= 1 ? 1 : 0;
  const edictOmenBonus = hasEndlessEdict(state, 'heavy_omen') ? 1 : 0;
  const endlessWaveBonus = state.endless && (state.endlessWave ?? getEndlessWave(state.day)) >= 3 ? 1 : 0;
  const handleBonus = (order.id === 'n5_old_account' || order.id === 'n15_final_ledger') && state.handle > 0 ? 1 : 0;
  const bellBonus = state.upgrades.includes('copper_bell') ? 1 : 0;
  const plaqueBonus =
    state.upgrades.includes('beam_plaque') && (order.peak || Boolean(state.endless)) ? 1 : 0;
  const eyeBonus = hasSkill(state, 'sight_eye') ? 1 : 0;
  const truthBonus = hasSkill(state, 'sight_truth') && yinBonus > 0 ? 1 : 0;
  const maskBonus =
    order.id === 'n15_final_ledger' && state.tokens.some((t) => t.id === 'opera_mask_jade') ? 1 : 0;
  const oarBonus =
    (order.id === 'n12_drowned_ferry' || order.id === 'n_vir_drowned_student') &&
    hasToken(state, 'bridge_lantern_oar')
      ? 1
      : 0;
  const mirrorBonus =
    !order.isTrap && Boolean(state.inspectedNightOrderIds?.[order.id]?.includes('bronze_mirror')) ? 1 : 0;
  const emberLanternBonus = hasEndlessBlessing(state, 'blessing_ember_lantern') ? 1 : 0;
  const genericReduction = Math.min(2, bellBonus + plaqueBonus + eyeBonus + truthBonus);
  const totalReduction = genericReduction + maskBonus + oarBonus + mirrorBonus + emberLanternBonus;
  const maxThreat = order.peak || state.endless || secondOrderBonus > 0 ? 6 : 5;
  const threat = Math.max(
    1,
    Math.min(
      maxThreat,
      order.risk +
        yinBonus +
        proxyBonus +
        strictBonus +
        secondOrderBonus +
        edictOmenBonus +
        endlessWaveBonus +
        handleBonus -
        totalReduction
    )
  );

  const parts: string[] = [`基础 ${order.risk}`];
  if (yinBonus > 0) parts.push(`阴气 +${yinBonus}`);
  if (proxyBonus > 0) parts.push(`替代料 +${proxyBonus}`);
  if (strictBonus > 0) parts.push(`加严 +${strictBonus}`);
  if (secondOrderBonus > 0) parts.push(`连夜应门 +${secondOrderBonus}`);
  if (edictOmenBonus > 0) parts.push(`重煞律令 +${edictOmenBonus}`);
  if (endlessWaveBonus > 0) parts.push(`深旬潮汐 +${endlessWaveBonus}`);
  if (handleBonus > 0) parts.push(`把柄 +${handleBonus}`);
  if (bellBonus > 0) parts.push(`铜铃 −${bellBonus}`);
  if (plaqueBonus > 0) parts.push(`镇梁牌 −${plaqueBonus}`);
  if (eyeBonus > 0) parts.push(`法眼 −${eyeBonus}`);
  if (truthBonus > 0) parts.push(`照骨破妄 −${truthBonus}`);
  if (bellBonus + plaqueBonus + eyeBonus + truthBonus > 2) parts.push('减压上限 −2');
  if (maskBonus > 0) parts.push(`残玉 −${maskBonus}`);
  if (oarBonus > 0) parts.push(`船桨 −${oarBonus}`);
  if (mirrorBonus > 0) parts.push(`铜镜破执 −${mirrorBonus}`);
  if (emberLanternBonus > 0) parts.push(`长明灯芯 −${emberLanternBonus}`);

  return { threat, parts };
}

export function computeInitialThreat(state: GameState, order: NightOrderDef): number {
  return computeThreatBreakdown(state, order).threat;
}
