// 施設の種類（介護レセプトのサービス種類）と色
export const FAC = [
  { name: '介護老人福祉施設', color: '#2a78d6', plain: '特別養護老人ホーム。原則として要介護3以上の人が長く暮らす' },
  { name: '介護老人保健施設', color: '#1baf7a', plain: '老健。リハビリをして家に戻ることをめざす', dark: true },
  { name: '地域密着型介護老人福祉施設', color: '#eda100', plain: '定員29人以下の小さな特別養護老人ホーム', dark: true },
  { name: '介護医療院', color: '#008300', plain: '長く医療が必要な人の生活の場。2018年に始まった' },
  { name: '介護療養型医療施設', color: '#4a3aa7', plain: '医療の必要な人が長く入る病床。2023年度末で廃止' },
];

/** 年度ごとの利用者数（積み上げ棒の形） */
export const facCols = (fa, code, names = FAC.map((f) => f.name)) =>
  fa.years.map((y) => ({
    label: String(y),
    full: `${y}年度`,
    values: FAC.filter((f) => names.includes(f.name)).map((f) => fa.data[f.name][code]?.[y]?.総数 ?? 0),
  }));
