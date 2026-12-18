// 表の中の小さな推移グラフの色分け。最初の年と最後の年を比べて、上昇・下降・横ばいに分ける。
// 色だけに頼らないよう、矢印も一緒に出す（良い・悪いの意味は付けない）。
const TONES = {
  up: { color: '#257de0', mark: '↗', label: '上昇' },
  down: { color: '#f47230', mark: '↘', label: '下降' },
  flat: { color: '#8a93a3', mark: '→', label: '横ばい' },
};
/** 変化がこの割合より小さければ「横ばい」 */
export const FLAT = 0.05;

/** values: 年の順の数（無い年は null）。2つ以上の年が無ければ null */
export function trendTone(values) {
  const a = values.filter((v) => v != null);
  if (a.length < 2) return null;
  const [s, e] = [a[0], a[a.length - 1]];
  const d = s === 0 ? (e === 0 ? 0 : Math.sign(e)) : (e - s) / Math.abs(s);
  return TONES[d > FLAT ? 'up' : d < -FLAT ? 'down' : 'flat'];
}

/** 線の横に出す矢印 */
export const ToneMark = ({ tone }) => (tone ? <span className='st-tone' style={{ color: tone.color }} title={tone.label} aria-label={tone.label}>{tone.mark}</span> : null);

export const TONE_NOTE = `線の色と矢印は、最初の年度と最後の年度を比べたものです（青 ↗ 上昇、橙 ↘ 下降、灰 → 横ばい＝変化が${FLAT * 100}%未満）。`;
