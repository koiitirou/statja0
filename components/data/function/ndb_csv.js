// 処方薬ページの CSV の中身を作る。値はページの JSON のまま（丸めや単位の変換はしない）。

const SRC = '出典：厚生労働省 NDBオープンデータを加工して作成（統計リアル https://statja.com）';
const NOTE = '売上は処方数×薬価の推計。元の表で伏せられた小さな数は含まれず、0 と出ることがある';
// 末尾に出典を付ける（先頭に置くと表計算ソフトで見出し行がずれるため）
const withSource = (rows) => [...rows, [], [SRC], [NOTE]];
const asc = (a) => [...(a || [])].filter((x) => x && x.val).sort((x, y) => x.yrs - y.yrs);
const ratio = (a, b) => (b > 0 && a != null ? ((a / b) * 100).toFixed(2) : '');

/** 成分・商品ページ：年度ごとの推移 */
export function drugYearRows(res2) {
  const { def } = res2;
  const ind = def.ei2 === 'ind';
  return withSource([
    [
      '薬名', '年度', '単位', '処方数', '処方数_男性', '処方数_女性', '処方数_外来院外', '処方数_外来院内', '処方数_入院',
      '売上_円', '売上_外来院外_円', '売上_外来院内_円', '売上_入院_円',
      ...(ind ? ['薬価_円'] : ['処方数_先発品', '処方数_後発品', '後発品の割合_%', '売上_先発品_円', '売上_後発品_円']),
    ],
    ...asc(res2.dat).map(({ yrs, val: v }) => [
      def.dn2, yrs, def.unt, v.pp, v.ms, v.fs, v.ou, v.nn, v.ad, v.sl, v.so, v.si, v.sa,
      ...(ind ? [v.dp] : [v.gn, v.gy, ratio(v.gy, v.pp), v.sn, v.sy]),
    ]),
  ]);
}

/** 成分・商品ページ：年齢・男女別（全年度） */
export function drugAgeRows(res2) {
  const { def } = res2;
  const rows = [['薬名', '年度', '年齢', '単位', '処方数_男性', '処方数_女性']];
  asc(res2.dat).forEach(({ yrs, val }) =>
    // 元の並びは高齢が先なので、若い順にする。表計算ソフトが日付に変えないよう「歳」を付ける
    [...(val.dt || [])].reverse().forEach((x) => rows.push([def.dn2, yrs, x.l.replace(/\+$/, '歳以上').replace(/(\d)$/, '$1歳'), def.unt, x.m, x.f])),
  );
  return withSource(rows);
}

/** 成分・商品ページ：都道府県別（全年度） */
export function drugPrefRows(res2) {
  const { def, ref = {} } = res2;
  const rows = [['薬名', '年度', '都道府県コード', '都道府県', '単位', '処方数']];
  asc(res2.pre).forEach(({ yrs, val }) =>
    (val.dt || []).forEach((x) => rows.push([def.dn2, yrs, x.l.replace('s', ''), ref[x.l] ? ref[x.l].td_name : x.l, def.unt, x.m])),
  );
  return withSource(rows);
}

/** 薬効分類ページ：順位表の全年度。int: *_ind_int.json（商品名）か *_gen_int.json（一般名） */
export function rankingRows(int, def, kind) {
  const ind = kind === 'ind';
  const rows = [
    ['薬効分類', '区分', '年度', '順位', ind ? '商品名' : '一般名', '処方数', '処方数の前年比_%', '売上_円', ...(ind ? ['薬価_円', '後発', '一般名'] : ['後発率_%'])],
  ];
  Object.keys(int.tab)
    .sort()
    .forEach((y) =>
      (int.tab[y].data || []).forEach((r) =>
        rows.push([
          def.enm, def.kbd, y, r.rnk, r.dnm[0], r.sum[0], r.dpf ? r.dpf[0] : '', r.sls,
          ...(ind ? [r.dp2, r.gn2 ? r.gn2[0] : '', r.dng ? r.dng[0] : ''] : [r.gum]),
        ]),
      ),
    );
  return withSource(rows);
}
