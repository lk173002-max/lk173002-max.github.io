// 샷시 자평(tot) → 금액. js/app.js 의 calcEst 와 같은 식입니다. 하나를 고치면 다른 하나도 고치세요.
// 자평 tierFrom(300) 까지: 자 × unit + 부대비(extra)
// 그보다 크면: 구간 단가(tiers). 구간이 바뀌어도 앞 구간의 최고 금액보다 싸지지 않게 합니다.
function tierPrice(tot, tiers) {
  let floor = 0;
  for (const [max, rate] of tiers) {
    if (max === null || tot <= max) return Math.max(tot * rate, floor);
    floor = Math.max(floor, max * rate);
  }
}
function price(tot, E) {
  const big = !!E.tiers && tot > E.tierFrom;
  const add = big ? 0 : tot >= E.extra[0][0] ? E.extra[1][1] : E.extra[0][1];
  const prod = Math.round(big ? tierPrice(tot, E.tiers) : tot * E.unit);
  return { tot, prod, add, est: prod + add, vat: Math.round((prod + add) * (1 + E.vat)) };
}
const totalOf = (wins, E) => Math.round(wins.reduce((s, w) => s + (w.w * w.h) / E.div, 0) * 10) / 10;
module.exports = { price, totalOf };
