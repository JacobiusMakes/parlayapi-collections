/* MIT · ParlayAPI. Input is one validated two-way moneyline per book
   for ONE event and ONE set of market rules. See the NBA adapter in view.js. */
'use strict';
const compareBooks = (() => {
  function implied(price) {
    if (!Number.isInteger(price) || Math.abs(price) < 100 || Math.abs(price) > 5000)
      throw new TypeError('Expected whole American odds with magnitude 100–5000');
    return price > 0 ? 100 / (price + 100) : -price / (100 - price);
  }
  function median(values) {
    values.sort((a,b) => a-b);
    const mid = Math.floor(values.length / 2);
    return values.length % 2 ? values[mid] : (values[mid-1] + values[mid]) / 2;
  }
  function compare(rows) {
    if (!Array.isArray(rows) || rows.length < 3) throw new Error('Need at least three distinct books');
    const seen = new Set();
    const paired = Array.from(rows, row => {
      const {book, away, home, updated} = row;
      if (typeof book !== 'string' || !book.trim() || seen.has(book.trim().toLowerCase()))
        throw new Error('Missing or repeated book');
      seen.add(book.trim().toLowerCase());
      const a = implied(away), h = implied(home);
      return {book, away, home, updated, awayPct:100*a/(a+h)};
    });
    return paired.map((row,i) => {
      const otherPct = median(paired.filter((_,j) => i !== j).map(r => r.awayPct));
      return {...row, otherPct, gapPoints:row.awayPct - otherPct};
    }).sort((a,b) => Math.abs(b.gapPoints) - Math.abs(a.gapPoints));
  }
  return compare;
})();
if (typeof module !== 'undefined' && module.exports) module.exports = compareBooks;
