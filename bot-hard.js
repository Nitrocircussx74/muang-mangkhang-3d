/* บอทระดับเก่ง · ใช้ action ชุดเดียวกับคน และเห็นเท่าที่คนเห็น (ไม่ดูลำดับการ์ด) */
(function (root) {
  "use strict";

  const Game = typeof module !== "undefined" ? require("./game-logic.js") : root.Game;
  const TUNING = { buyReserve: 0, houseReserve: 60, buildReserve: 60, takeoverReserve: 300, takeoverYield: 0.5, bidLimit: 1.5, shieldDanger: 400, redeemReserve: 100, loanBelow: 200, signReserve: 500 };

  const best = (list, score) => list.reduce((a, b) => (a === undefined || score(b) > score(a) ? b : a), undefined);
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const chanceOf = (total) => (6 - Math.abs(7 - total)) / 36;

  const groupOf = (s, pos) => {
    const board = Game.boardOf(s), t = board[pos];
    return board.map((_, at) => at).filter((at) => !Game.isSunk(s, at)).filter((at) => (t.type === "street" ? board[at].type === "street" && board[at].group === t.group : board[at].type === t.type));
  };
  /** ได้ช่องนี้แล้วครบชุด หรือกันไม่ให้คนอื่นครบชุด */
  function finishesSet(s, id, pos) {
    const others = groupOf(s, pos).filter((at) => at !== pos).map((at) => s.owner[at]);
    return others.length > 0 && others[0] !== undefined && others.every((o) => o === others[0]);
  }

  const rentFor = (s, id, pos) => (s.owner[pos] === undefined || s.owner[pos] === id ? 0 : Game.rent(s, pos, 7));
  const reachable = (s, p) => range(2, 12).map((total) => ({ total, pos: Game.ahead(s, p.pos, total) }));
  const worstAhead = (s, p) => Math.max(0, ...reachable(s, p).map(({ pos }) => rentFor(s, p.id, pos)));
  const expectedAhead = (s, p) => reachable(s, p).reduce((sum, { total, pos }) => sum + chanceOf(total) * rentFor(s, p.id, pos), 0);

  function payDebt(s, id, mine) {
    if (Game.can(s, id, { type: "bankrupt" })) return { type: "bankrupt" };
    const short = s.debts[0].amount - s.players[id].cash, board = Game.boardOf(s);
    const options = mine.flatMap((pos) => ["mortgage", "sell"].map((type) => ({ type, pos }))).filter((a) => Game.can(s, id, a)).map((action) => {
      const t = board[action.pos], lv = Game.level(s, action.pos);
      const cash = action.type === "sell" ? Game.GROUPS[t.group].cost / 2 : t.price / 2;
      const lost = action.type === "sell" ? t.rents[lv] - t.rents[lv - 1] : Game.rent(s, action.pos, 7) / Game.tollRate(s);
      return { action, cash, lost };
    });
    return best(options, ({ cash, lost }) => Math.min(cash, short) / (lost + 1)).action;
  }

  function bid(s, id, p, tuning) {
    if (Game.isCracked(s, s.auction.pos)) return { type: "pass" };
    const { pos, bid: now } = s.auction, price = Game.boardOf(s)[pos].price, amount = now + 10;
    const limit = price * (finishesSet(s, id, pos) ? tuning.bidLimit * 1.5 : tuning.bidLimit);
    return amount <= Math.min(limit, p.cash - 50) ? { type: "bid", amount } : { type: "pass" };
  }

  function takeover(s, id, p, tuning) {
    if (Game.isCracked(s, s.offer)) return { type: "skip" };
    const price = Game.takeoverPrice(s, s.offer), left = p.cash - price;
    const worth = Game.rent(s, s.offer, 7) / price >= tuning.takeoverYield || finishesSet(s, id, s.offer);
    return worth && left >= tuning.takeoverReserve ? { type: "takeover" } : { type: "skip" };
  }

  function buy(s, id, p, tuning) {
    if (Game.isCracked(s, p.pos)) return { type: "decline" };
    const house = { type: "buy", house: true };
    if (Game.can(s, id, house) && p.cash - Game.priceWithHouse(s, p.pos) >= tuning.houseReserve) return house;
    return Game.can(s, id, { type: "buy" }) && p.cash - Game.boardOf(s)[p.pos].price >= tuning.buyReserve ? { type: "buy" } : { type: "decline" };
  }

  function useItem(s, id, p, mine) {
    const can = (a) => Game.can(s, id, a);
    const rival = best(s.players.filter((o) => can({ type: "useSnow", target: o.id })), (o) => Game.netWorth(s, o.id));
    if (rival) return { type: "useSnow", target: rival.id };
    const sign = best(mine.filter((pos) => can({ type: "useSign", pos })), (pos) => Game.rent(s, pos, 7));
    if (sign !== undefined) return { type: "useSign", pos: sign };
    if (!can({ type: "useDice", total: 2 })) return null;
    const gain = ({ pos }) => {
      const t = Game.boardOf(s)[pos];
      if (!t.price || Game.isCracked(s, pos)) return 0;
      if (s.owner[pos] === undefined) return p.cash >= t.price ? t.price * (finishesSet(s, id, pos) ? 2 : 1) : 0;
      return s.owner[pos] === id && t.type === "street" && Game.level(s, pos) < Game.HOTEL ? t.price / 2 : -rentFor(s, id, pos);
    };
    const target = best(reachable(s, p), gain);
    return gain(target) > 0 ? { type: "useDice", total: target.total } : null;
  }

  function shop(s, id, p, mine, tuning) {
    const danger = worstAhead(s, p), after = (item) => p.cash - Game.itemPrice(s, item);
    const has = Game.itemsOf(p);
    const wishes = [
      !has.includes("shield") && danger >= tuning.shieldDanger && expectedAhead(s, p) * 6 >= Game.itemPrice(s, "shield") && after("shield") >= 100 && "shield",
      !has.includes("sign") && mine.some((pos) => Game.level(s, pos) > 0 && !Game.hasSign(s, pos)) && after("sign") >= tuning.signReserve && "sign",
      !has.includes("dice") && after("dice") >= 600 && "dice",
    ];
    return wishes.filter(Boolean).map((item) => ({ type: "shop", item })).find((a) => Game.can(s, id, a));
  }

  function action(s, tuning = TUNING) {
    const id = Game.actor(s);
    if (id === null) return null;
    const p = s.players[id], mine = Game.owned(s, id), can = (a) => a && Game.can(s, id, a);
    switch (s.phase) {
      case "debt": return payDebt(s, id, mine);
      case "auction": return bid(s, id, p, tuning);
      case "takeover": return takeover(s, id, p, tuning);
      case "buy": return buy(s, id, p, tuning);
      case "gift":
      case "fork": return Game.botAction(s);
    }
    const build = { type: "build", pos: p.pos };
    if (can(build) && !Game.isCracked(s, p.pos) && p.cash - Game.GROUPS[Game.boardOf(s)[p.pos].group].cost >= tuning.buildReserve) return build;
    const safe = mine.filter((pos) => !Game.isCracked(s, pos));
    const redeem = best(safe.filter((pos) => can({ type: "redeem", pos }) && p.cash - Game.redeemCost(s, pos) >= tuning.redeemReserve), (pos) => Game.boardOf(s)[pos].price);
    if (redeem !== undefined) return { type: "redeem", pos: redeem };
    if (s.phase === "end") return { type: "endTurn" };
    const item = useItem(s, id, p, safe);
    if (item) return item;
    const money = [
      p.loan && (p.loan.left <= 1 || p.cash - p.loan.due >= 800) && { type: "repay" },
      p.cash < tuning.loanBelow && { type: "borrow", amount: 500 },
      shop(s, id, p, safe, tuning),
    ].find(can);
    return money || (p.inJail ? Game.leaveStorm(s) : { type: "roll" });
  }

  const BotHard = { action, TUNING };
  if (typeof module !== "undefined") module.exports = BotHard;
  else root.BotHard = BotHard;
})(typeof window !== "undefined" ? window : globalThis);
