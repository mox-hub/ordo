/**
 * ProportionBar 适配器（affectui 批 5B 换芯，2026-12-26）：旧 @mox-hub/patterns proportion-bar
 * → aui o-meters ProportionBar（o- 自建件，D3：分段条 + 斜纹余量 + 四段式图例，--aui- token）。
 *
 * 旧 API 逐 props 同形（segments/total/formatValue/legend/legendColumns/empty/ariaLabel），
 * 缺省 formatValue=toLocaleString、空数据缺省 null 均与旧件一致；本文件为稳定 import 路径薄
 * 转发（消费方只改 import 行），实现唯一真相在 o-meters。
 */
export {
  ProportionBar,
  type ProportionBarProps,
  type ProportionBarSegment,
} from '@/components/aui/o-meters';
