/* กติกาล้วน: ไม่แตะ DOM หรือเครือข่าย · state เป็น JSON ล้วน · เปลี่ยนได้ผ่าน apply() เท่านั้น */
(function rules(root) {
  "use strict";

  const GO_SALARY = 200, LAP_BONUS = 100, MAX_SALARY = 600, START_CASH = 1500, JAIL_FINE = 50, HOTEL = 4, FOREST_BUDGET = 400;

  // ---------- กระดาน 40 ช่อง ----------
  const GROUPS = [
    { color: "#8d5a3b", cost: 50 }, { color: "#6ec6ea", cost: 50 },
    { color: "#d5559b", cost: 100 }, { color: "#ef8c2f", cost: 100 },
    { color: "#d93a3a", cost: 150 }, { color: "#efd23c", cost: 150 },
    { color: "#2f9e5b", cost: 200 }, { color: "#2c4ea8", cost: 200 },
    { color: "#5c3d99", cost: 150 },
  ];
  const round5 = (n) => Math.max(2, Math.round(n / 5) * 5);
  const street = (name, group, price, extra) => ({
    type: "street", name, group, price, ...extra,
    rents: [0.07, 0.4, 1.1, 2.8, 4.8].map((m) => round5(price * m)),
  });
  const station = (name) => ({ type: "station", name, price: 200 });
  const utility = (name) => ({ type: "utility", name, price: 150 });
  const tile = (type, name, extra) => Object.assign({ type, name }, extra);
  const chance = () => tile("chance", "ถุงของขวัญ");
  const fund = () => tile("fund", "ถุงเท้าซานต้า");

  const BOARD = [
    tile("go", "บ้านซานต้า"), street("ซอยคุกกี้", 0, 60), fund(), street("ตลาดโกโก้", 0, 70),
    tile("tax", "ค่าฟืนหน้าหนาว", { amount: 200 }), station("สถานีขั้วโลกเหนือ"),
    street("ลานน้ำแข็ง", 1, 100), chance(), street("สะพานเกล็ดหิมะ", 1, 100), street("ทะเลสาบเยือกแข็ง", 1, 120),
    tile("jail", "พายุหิมะ / แวะผิง"), street("ถนนลูกกวาด", 2, 140), utility("โรงไฟประดับ"),
    street("สวนอมยิ้ม", 2, 140), street("ลานช็อกโกแลต", 2, 160), station("สถานีแสงเหนือ"),
    street("ย่านเตาผิง", 3, 180), fund(), street("ตรอกอบเชย", 3, 180), street("เวิ้งกระดิ่งทอง", 3, 200),
    tile("park", "พักจิบโกโก้"), street("ถนนพวงหรีด", 4, 220), chance(), street("จัตุรัสฮอลลี่", 4, 220),
    street("หอระฆังแดง", 4, 240), station("สถานีดาวตก"),
    street("ทุ่งดาวทอง", 5, 260), street("เนินเทียนไข", 5, 260), utility("โรงหิมะละลาย"),
    street("โรงงานของเล่น", 5, 280), tile("gotojail", "ติดพายุหิมะ"),
    street("ป่าสนคริสต์มาส", 6, 300), street("อุทยานมิสเซิลโท", 6, 300), fund(), street("หุบเขากวางเรนเดียร์", 6, 320),
    station("สถานีขั้วโลกใต้"), chance(), street("วังน้ำแข็ง", 7, 350),
    tile("tax", "ค่าห่อของขวัญ", { amount: 100 }), street("ยอดเขาดาวเหนือ", 7, 400),
  ];
  // ---------- กระดานหมู่บ้าน 28 ช่อง ----------
  const SMALL = [
    tile("go", "บ้านซานต้า"), street("ซอยคุกกี้", 0, 60), chance(), street("ตลาดโกโก้", 0, 80),
    station("สถานีขั้วโลกเหนือ"), street("ลานน้ำแข็ง", 1, 100), street("สะพานเกล็ดหิมะ", 1, 120),
    tile("jail", "พายุหิมะ / แวะผิง"), street("ถนนลูกกวาด", 2, 140), utility("โรงไฟประดับ"), street("สวนอมยิ้ม", 2, 160),
    chance(), street("ย่านเตาผิง", 3, 180), street("ตรอกขนมอบ", 3, 200),
    tile("park", "พักจิบโกโก้"), street("ถนนหอระฆัง", 4, 220), fund(), street("ลานกระดิ่ง", 4, 240),
    station("สถานีแสงเหนือ"), street("เนินเทียนไข", 5, 260), street("ทุ่งดาวทอง", 5, 280),
    tile("gotojail", "ติดพายุหิมะ"), street("ป่าสนคริสต์มาส", 6, 300), chance(), street("อุทยานมิสเซิลโท", 6, 320),
    tile("tax", "ค่าฟืนหน้าหนาว", { amount: 150 }), street("วังน้ำแข็ง", 7, 350), street("หอดาวเหนือ", 7, 400),
  ];
  const FORK = 12, EXIT = 28, FOREST_START = 32;
  const FOREST = [
    tile("go", "บ้านซานต้า"), street("ซอยคุกกี้", 0, 60), chance(), street("ตลาดโกโก้", 0, 80),
    station("สถานีขั้วโลกเหนือ"), street("ลานน้ำแข็ง", 1, 100), fund(), street("สะพานเกล็ดหิมะ", 1, 120),
    tile("jail", "พายุหิมะ / แวะผิง"), street("ถนนลูกกวาด", 2, 140), utility("โรงไฟประดับ"), street("สวนอมยิ้ม", 2, 160),
    tile("fork", "ทางแยก", { paths: [FORK + 1, FOREST_START] }), street("ย่านเตาผิง", 3, 180), chance(), street("ตรอกขนมอบ", 3, 200),
    tile("park", "พักจิบโกโก้"), street("ถนนหอระฆัง", 4, 220), fund(), street("ลานกระดิ่ง", 4, 240),
    station("สถานีแสงเหนือ"), street("เนินเทียนไข", 5, 260), tile("tax", "ค่าฟืนหน้าหนาว", { amount: 150 }), street("ทุ่งดาวทอง", 5, 280),
    tile("gotojail", "ติดพายุหิมะ"), street("ป่าสนคริสต์มาส", 6, 300), chance(), street("อุทยานมิสเซิลโท", 6, 320),
    tile("exit", "ทางออกป่า"), street("วังน้ำแข็ง", 7, 350), tile("tax", "ค่าห่อของขวัญ", { amount: 100 }),
    street("หอดาวเหนือ", 7, 400, { next: 0 }),
    tile("wolf", "หมาป่าขวางทาง", { amount: 100 }), chance(), street("กระท่อมนายพราน", 8, 200),
    tile("chest", "หีบสมบัติ", { gain: 150 }), tile("ice", "น้ำแข็งแตก", { slip: FORK }),
    street("กระท่อมแม่มดหิมะ", 8, 220), tile("lost", "หลงในป่า", { next: EXIT }),
  ];
  const LAKE = [
    tile("go", "บ้านซานต้า"), street("ซุ้มโกโก้", 0, 60), chance(), street("ร้านเช่าสเก็ต", 0, 80),
    station("ท่าเรือตัดน้ำแข็งเหนือ"), street("สะพานไม้สน", 1, 100), fund(), street("อ่าวเพนกวิน", 1, 120),
    tile("jail", "พายุหิมะ / แวะผิง"), street("โพรงแมวน้ำ", 2, 140), utility("โรงต้มน้ำร้อน"), street("กระท่อมตกปลา", 2, 160),
    station("ท่าเรือตัดน้ำแข็งตะวันตก"), street("หมู่บ้านอิกลู", 3, 180), chance(), street("ลานฮอกกี้", 3, 200),
    tile("park", "พักจิบโกโก้"), street("ประภาคารแดง", 4, 220), tile("tax", "ค่าซ่อมสเก็ต", { amount: 100 }), street("เวิ้งวาฬขาว", 4, 240),
    station("ท่าเรือตัดน้ำแข็งใต้"), street("ถ้ำแสงเหนือ", 5, 260), utility("โรงไฟประดับ"), street("อ่าวดาวตก", 5, 280),
    tile("gotojail", "ติดพายุหิมะ"), street("สวนน้ำแข็งแกะสลัก", 6, 300), fund(), street("ธารคริสตัล", 6, 320),
    chance(), street("ปราสาทน้ำแข็ง", 7, 350), tile("tax", "ค่าเชือกช่วยชีวิต", { amount: 150 }), street("เกาะดาวเหนือ", 7, 400),
  ];
  const MELT = { from: 8, every: 2, each: 2, warn: 2, keep: 14, fine: 50 };

  const BOARDS = { large: BOARD, small: SMALL, forest: FOREST, lake: LAKE };
  const boardOf = (s) => BOARDS[s.size] || BOARD;
  const isSunk = (s, pos) => !!s.sunk?.includes(pos);
  const isCracked = (s, pos) => !!s.cracked?.includes(pos);
  const isDeed = (s, pos) => Number.isInteger(pos) && boardOf(s)[pos]?.price !== undefined && !isSunk(s, pos);
  const groupTiles = (s, g) => boardOf(s).map((t, i) => (t.group === g ? i : -1)).filter((i) => i >= 0 && !isSunk(s, i));
  function stepFrom(s, pos) {
    const board = boardOf(s);
    let to = pos;
    do to = board[to].next ?? (to + 1) % board.length; while (isSunk(s, to));
    return to;
  }
  function ahead(s, pos, steps) {
    if (!s.sunk?.length) return (pos + steps) % boardOf(s).length;
    return Array.from({ length: steps }).reduce((at) => stepFrom(s, at), pos);
  }

  // ---------- กล่องของขวัญและการ์ดถุงเท้า ----------
  const GIFTS = [
    { icon: "candy", label: "รับ ฿50", gain: 50 },
    { icon: "receipt", label: "ปรับ ฿50", pay: 50 },
    { icon: "gift", label: "รับ ฿100", gain: 100 },
    { icon: "ice", label: "ปรับ ฿100", pay: 100 },
    { icon: "moneybag", label: "รับ ฿200", gain: 200 },
    { icon: "fire", label: "ปรับ ฿150", pay: 150 },
    { icon: "scarf", label: "ผ้าห่มวิเศษ", jailCard: true },
    { icon: "snowflake", label: "ปรับ ฿200", pay: 200 },
  ];
  const FUND = [
    { text: "ชนะประกวดแต่งบ้านคริสต์มาส รับ 100", gain: 100 },
    { text: "ซานต้าแจกอั่งเปา รับ 200", gain: 200 },
    { text: "เป็นหวัดหน้าหนาว จ่าย 100", pay: 100 },
    { text: "บริจาคโรงเรียน จ่าย 50", pay: 50 },
    { text: "จับของขวัญ ทุกคนให้คุณคนละ 10", collectEach: 10 },
    { text: "ได้เงินคืนภาษี รับ 20", gain: 20 },
    { text: "ขายของเก่า รับ 45", gain: 45 },
    { text: "ปรับปรุงทางเท้า บ้านหลังละ 40 โรงแรมหลังละ 115", repair: [40, 115] },
    { text: "กลับไปบ้านซานต้า", move: 0 },
    { text: "หิมะถล่ม ติดพายุ", jail: true },
    { text: "ได้ผ้าห่มวิเศษ เก็บไว้ออกจากพายุ", jailCard: true },
  ];

  const LOANS = [200, 500], LOAN_RATE = 0.2, LOAN_TURNS = 8;
  const MAX_ITEMS = 3, SHIELD_FROM = 100;
  const ITEMS = {
    shield: { icon: "shield", name: "บัตรฟรีค่าผ่านทาง", price: 150, followsToll: true, note: `ใช้เองเมื่อเจอค่าผ่านทาง ฿${SHIELD_FROM} ขึ้นไป 1 ครั้ง · ราคาขึ้นตามตัวคูณค่าผ่านทาง` },
    dice: { icon: "die", name: "ลูกเต๋าวิเศษ", price: 200, note: "เลือกแต้มเอง 2–12 แทนการทอย ไม่นับเป็นเบิ้ล" },
    sign: { icon: "toll", name: "ป้ายค่าผ่านทาง x2", price: 150, note: "ติดที่ดินของคุณ คนถัดไปที่ตกจ่าย 2 เท่า 1 ครั้ง" },
    snow: { icon: "snowball", name: "ลูกหิมะ", price: 100, note: "ปาใส่คู่แข่งให้หยุด 1 ตา คนที่เพิ่งโดนต้องได้เล่นก่อนถึงโดนซ้ำ" },
  };

  function shuffle(n, rng) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const CHARACTERS = 6;
  /** คืนตัวละครของแต่ละที่นั่ง: ใช้ตัวที่เลือกถ้าถูกต้องและยังว่าง ที่เหลือเติมตัวว่างตามลำดับ */
  function assignCharacters(picks, count) {
    const taken = new Set();
    const chosen = Array.from({ length: count }, (_, i) => {
      const c = picks[i];
      if (!Number.isInteger(c) || c < 0 || c >= CHARACTERS || taken.has(c)) return null;
      taken.add(c);
      return c;
    });
    const free = Array.from({ length: CHARACTERS }, (_, c) => c).filter((c) => !taken.has(c));
    return chosen.map((c) => (c === null ? free.shift() : c));
  }

  function createGame(names, opts = {}, rng = Math.random) {
    if (names.length < 2 || names.length > 6) throw new Error("ต้องมีผู้เล่น 2-6 คน");
    const characters = assignCharacters(opts.characters || [], names.length);
    return {
      players: names.map((name, id) => ({
        id, name, character: characters[id], cash: START_CASH, pos: 0, inJail: false, jailCards: 0, bankrupt: false, laps: 0, skip: 0, shortcut: false,
        loan: null, items: [], snowed: false,
      })),
      owner: {}, houses: {}, mortgaged: {}, houseBank: 32, hotelBank: 12,
      turn: 0, round: 1, maxRounds: opts.maxRounds || 0,
      phase: "roll", dice: [1, 1], rollSeq: 0, doubles: 0, again: false,
      debts: [], auction: null, winner: null, version: 0, built: false, landed: false, events: [],
      shopped: false, signs: {}, magic: false,
      gift: null, offer: null, size: BOARDS[opts.size] ? opts.size : "large", steps: 0, walk: null, sunk: [], cracked: [],
      decks: { fund: shuffle(FUND.length, rng) },
      log: ["เริ่มเกม ตาของ " + names[0]],
    };
  }

  // ---------- ตัวช่วยอ่าน state ----------
  const alive = (s) => s.players.filter((p) => !p.bankrupt);
  const owned = (s, id) => Object.keys(s.owner).map(Number).filter((pos) => s.owner[pos] === id);
  const level = (s, pos) => Math.min(HOTEL, s.houses[pos] || 0); // ห้องที่เซฟไว้ก่อนลดขั้นอาจมีค่าเกิน
  const hasGroup = (s, id, g) => groupTiles(s, g).every((pos) => s.owner[pos] === id);
  const redeemCost = (s, pos) => Math.ceil((boardOf(s)[pos].price / 2) * 1.1);
  const takeoverPrice = (s, pos) => {
    const t = boardOf(s)[pos];
    return 2 * (t.price + (t.type === "street" ? level(s, pos) * GROUPS[t.group].cost : 0));
  };
  const tollRate = (s) => Math.min(8, 2 ** Math.floor((s.round - 1) / 2));

  const hasSign = (s, pos) => !!s.signs?.[pos];
  const rent = (s, pos, diceSum) => baseRent(s, pos, diceSum) * tollRate(s) * (hasSign(s, pos) ? 2 : 1);

  const itemsOf = (p) => p.items ?? [];
  const loanDue = (amount) => Math.round(amount * (1 + LOAN_RATE));
  const beforeFirstRoll = (s) => s.phase === "roll" && !s.landed && s.doubles === 0;

  function baseRent(s, pos, diceSum) {
    const t = boardOf(s)[pos], o = s.owner[pos];
    if (o === undefined || s.mortgaged[pos]) return 0;
    if (t.type === "street") {
      const lv = level(s, pos);
      return lv ? t.rents[lv] : t.rents[0] * (hasGroup(s, o, t.group) ? 2 : 1);
    }
    const count = owned(s, o).filter((p) => boardOf(s)[p].type === t.type).length;
    return t.type === "station" ? 25 * 2 ** (count - 1) : diceSum * (count === 2 ? 10 : 4);
  }

  /** เงินสดสูงสุดที่หาได้ = เงินสด + ขายสิ่งปลูกสร้างครึ่งราคา + จำนอง */
  function raisable(s, id) {
    return owned(s, id).reduce((sum, pos) => {
      const t = boardOf(s)[pos];
      const build = t.type === "street" ? (level(s, pos) * GROUPS[t.group].cost) / 2 : 0;
      return sum + build + (s.mortgaged[pos] ? 0 : t.price / 2);
    }, s.players[id].cash);
  }
  const netWorth = (s, id) =>
    owned(s, id).reduce((sum, pos) => {
      const t = boardOf(s)[pos];
      const build = t.type === "street" ? level(s, pos) * GROUPS[t.group].cost : 0;
      return sum + build + (s.mortgaged[pos] ? t.price / 2 : t.price);
    }, s.players[id].cash - (s.players[id].loan?.due ?? 0));

  /** คนที่ต้องกดตอนนี้ (อาจไม่ใช่เจ้าของเทิร์น ตอนประมูลหรือติดหนี้) */
  function actor(s) {
    if (s.phase === "over") return null;
    if (s.phase === "auction") return s.auction.bidders[s.auction.index];
    if (s.phase === "debt") return s.debts[0].from;
    return s.turn;
  }

  // ---------- เงื่อนไขของแต่ละ action ----------
  function canBuild(s, id, pos) {
    const t = boardOf(s)[pos];
    if (s.built || !s.landed || s.players[id].pos !== pos || !["roll", "end"].includes(s.phase) || !t || t.type !== "street" || s.owner[pos] !== id || s.mortgaged[pos]) return false;
    const lv = level(s, pos);
    if (lv >= HOTEL || s.players[id].cash < GROUPS[t.group].cost) return false;
    return lv === HOTEL - 1 ? s.hotelBank > 0 : s.houseBank > 0;
  }
  const priceWithHouse = (s, pos) => boardOf(s)[pos].price + (GROUPS[boardOf(s)[pos].group]?.cost ?? 0);
  function canBuy(s, p, house) {
    if (s.phase !== "buy" || !isDeed(s, p.pos)) return false;
    if (!house) return p.cash >= boardOf(s)[p.pos].price;
    return boardOf(s)[p.pos].type === "street" && !s.built && s.houseBank > 0 && p.cash >= priceWithHouse(s, p.pos);
  }
  function canSell(s, id, pos) {
    const t = boardOf(s)[pos];
    return ["roll", "end", "debt"].includes(s.phase) && !!t && t.type === "street" && s.owner[pos] === id && level(s, pos) > 0;
  }
  function canMortgage(s, id, pos) {
    if (!["roll", "end", "debt"].includes(s.phase) || !isDeed(s, pos) || s.owner[pos] !== id || s.mortgaged[pos]) return false;
    return level(s, pos) === 0;
  }
  function canRedeem(s, id, pos) {
    return ["roll", "end"].includes(s.phase) && isDeed(s, pos) && s.owner[pos] === id && !!s.mortgaged[pos] &&
      s.players[id].cash >= redeemCost(s, pos);
  }

  const itemPrice = (s, item) => ITEMS[item].price * (ITEMS[item].followsToll ? tollRate(s) : 1);
  const canShop = (s, p, item) => beforeFirstRoll(s) && Object.hasOwn(ITEMS, item) && !s.shopped &&
    itemsOf(p).length < MAX_ITEMS && p.cash >= itemPrice(s, item);
  const holds = (s, p, item) => s.phase === "roll" && itemsOf(p).includes(item);
  const canSign = (s, p, pos) => holds(s, p, "sign") && isDeed(s, pos) && s.owner[pos] === p.id && !s.mortgaged[pos] && !hasSign(s, pos);
  function canSnow(s, p, target) {
    const t = Number.isInteger(target) ? s.players[target] : null;
    return holds(s, p, "snow") && !!t && t !== p && !t.bankrupt && !t.skip && !t.snowed;
  }

  /** ตรวจว่าคนนี้กด action นี้ได้ไหม · ใช้ทั้งบน host (บังคับ) และ UI (เปิด/ปิดปุ่ม) */
  function can(s, id, a) {
    if (!a || actor(s) !== id) return false;
    const p = s.players[id];
    switch (a.type) {
      case "roll": return s.phase === "roll" && !p.inJail;
      case "payJail": return s.phase === "roll" && p.inJail;
      case "spin": return s.phase === "gift";
      case "takeover": return s.phase === "takeover" && p.cash >= takeoverPrice(s, s.offer);
      case "skip": return s.phase === "takeover";
      case "path": return s.phase === "fork" && boardOf(s)[p.pos].paths.includes(a.to);
      case "useCard": return s.phase === "roll" && p.inJail && p.jailCards > 0;
      case "buy": return canBuy(s, p, a.house);
      case "decline": return s.phase === "buy";
      case "bid": return s.phase === "auction" && Number.isInteger(a.amount) && a.amount > s.auction.bid && a.amount <= p.cash;
      case "pass": return s.phase === "auction";
      case "build": return canBuild(s, id, a.pos);
      case "sell": return canSell(s, id, a.pos);
      case "mortgage": return canMortgage(s, id, a.pos);
      case "redeem": return canRedeem(s, id, a.pos);
      case "borrow": return beforeFirstRoll(s) && !p.loan && LOANS.includes(a.amount);
      case "repay": return beforeFirstRoll(s) && !!p.loan && p.cash >= p.loan.due;
      case "shop": return canShop(s, p, a.item);
      case "useDice": return holds(s, p, "dice") && !p.inJail && Number.isInteger(a.total) && a.total >= 2 && a.total <= 12;
      case "useSign": return canSign(s, p, a.pos);
      case "useSnow": return canSnow(s, p, a.target);
      case "endTurn": return s.phase === "end";
      case "bankrupt": return s.phase === "debt" && raisable(s, id) < s.debts[0].amount;
      default: return false;
    }
  }

  // ---------- ตัวเปลี่ยน state (ทำบนสำเนาเท่านั้น) ----------
  const say = (s, msg) => { s.log = [...s.log, msg].slice(-80); };
  const announce = (s, kind, text, detail = {}) => { s.events.push({ kind, text, ...detail }); };
  const afterMove = (s) => {
    const p = s.players[s.turn];
    s.phase = s.again && !p.inJail && !p.bankrupt ? "roll" : "end";
  };

  function goToJail(s, p) {
    p.pos = boardOf(s).findIndex((t) => t.type === "jail"); p.inJail = true; s.again = false;
    say(s, p.name + " ติดพายุหิมะ");
    announce(s, "jail", p.name + " ติดพายุหิมะ");
  }

  /** ตั้งรายการจ่าย (to = null คือธนาคาร) · จ่ายจริงใน settle() เงินจึงไม่มีวันติดลบ */
  const charge = (s, from, to, amount, reason) => {
    if (amount > 0) s.debts.push({ from, to, amount, reason });
  };

  function settle(s, rng) {
    while (s.debts.length) {
      const d = s.debts[0], p = s.players[d.from];
      if (p.cash < d.amount) {
        if (s.phase !== "debt") say(s, p.name + " เงินไม่พอจ่าย " + d.amount + " (" + d.reason + ")");
        s.phase = "debt";
        return;
      }
      p.cash -= d.amount;
      if (d.to !== null) s.players[d.to].cash += d.amount;
      const paid = p.name + " จ่าย " + d.amount + (d.to === null ? "" : " ให้ " + s.players[d.to].name) + " (" + d.reason + ")";
      say(s, paid);
      announce(s, "pay", paid);
      s.debts.shift();
    }
    if (s.phase === "debt") {
      if (s.landed) afterMove(s);
      else s.phase = "roll"; // หนี้ก่อนทอย (เงินกู้ ค่าปรับพายุ) จ่ายแล้วยังได้เล่นตานี้
    }
    offerTakeover(s);
  }

  /** จ่ายค่าผ่านทางแล้วยังมีเงินพอ = ถามว่าจะซื้อต่อไหม ยกเว้นช่องที่มีโรงแรม */
  function offerTakeover(s) {
    const pos = s.offer, p = s.players[s.turn];
    if (pos == null) return;
    const open = !p.bankrupt && s.owner[pos] !== undefined && s.owner[pos] !== p.id && !s.mortgaged[pos] &&
      level(s, pos) < HOTEL && p.cash >= takeoverPrice(s, pos);
    if (open) s.phase = "takeover";
    else s.offer = null;
  }

  const salaryFor = (laps) => Math.min(MAX_SALARY, GO_SALARY + LAP_BONUS * (laps || 0));

  // ลัดป่ารับครึ่งเดียว ไม่งั้นคนเข้าป่าได้เงินครบรอบถี่จนชนะเกือบทุกเกม
  const nextSalary = (p) => salaryFor(p.laps) / (p.shortcut ? 2 : 1);

  function paySalary(s, p) {
    const salary = nextSalary(p), via = p.shortcut ? " (ลัดป่า ได้ครึ่งเดียว)" : "";
    p.cash += salary; p.shortcut = false;
    p.laps = (p.laps || 0) + 1;
    const text = p.name + " ครบรอบที่ " + p.laps + " รับ ฿" + salary + via + " · รอบหน้ารับ ฿" + salaryFor(p.laps);
    say(s, text);
    announce(s, "gain", text);
  }

  function moveBy(s, p, steps, rng, firstTo) {
    const board = boardOf(s), path = [];
    let to = firstTo, left = steps;
    while (left > 0) {
      if (board[p.pos].paths && to === undefined) break;
      p.pos = to ?? stepFrom(s, p.pos);
      to = undefined;
      left -= 1;
      path.push(p.pos);
      if (board[p.pos].type === "wolf") p.shortcut = true;
      if (p.pos === 0) paySalary(s, p);
    }
    s.steps = left;
    s.walk = { seq: (s.walk?.seq || 0) + 1, by: p.id, path };
    if (left > 0) {
      s.phase = "fork";
      say(s, p.name + " ถึงทางแยก เหลืออีก " + left + " ก้าว");
    } else land(s, p, rng);
  }

  function land(s, p, rng) {
    const t = boardOf(s)[p.pos];
    say(s, p.name + " ตกช่อง " + t.name);
    s.landed = true;
    afterMove(s);
    if (isDeed(s, p.pos)) {
      const o = s.owner[p.pos];
      if (o === undefined && p.cash >= t.price) s.phase = "buy";
      else if (o === undefined) {
        const text = p.name + " เงินไม่พอซื้อ " + t.name + " ราคา ฿" + t.price;
        say(s, text); announce(s, "nocash", text);
      }
      else if (o !== p.id && !s.mortgaged[p.pos]) {
        collectRent(s, p, o, t);
        s.offer = p.pos;
      }
    } else if (t.type === "tax" || t.type === "wolf") charge(s, p.id, null, t.amount, t.name);
    else if (t.type === "gotojail") { goToJail(s, p); afterMove(s); }
    else if (t.type === "chest") {
      p.cash += t.gain;
      const text = p.name + " เจอหีบสมบัติ รับ ฿" + t.gain;
      say(s, text); announce(s, "gain", text);
    } else if (t.type === "ice") {
      p.pos = t.slip; p.shortcut = false;
      const text = p.name + " ตกน้ำแข็งแตก ไหลกลับไปทางแยก";
      say(s, text); announce(s, "slip", text);
    } else if (t.type === "lost") {
      p.skip = 1; s.again = false;
      const text = p.name + " หลงในป่า หยุดพัก 1 ตา";
      say(s, text); announce(s, "lost", text);
      afterMove(s);
    }
    else if (t.type === "chance") s.phase = "gift";
    else if (t.type === "fund") drawCard(s, p, rng);
    settle(s, rng);
  }

  function collectRent(s, p, owner, t) {
    const amount = rent(s, p.pos, s.dice[0] + s.dice[1]), signed = hasSign(s, p.pos);
    if (signed) delete s.signs[p.pos];
    if (amount >= SHIELD_FROM && itemsOf(p).includes("shield")) {
      dropItem(p, "shield");
      const text = p.name + " ใช้บัตรฟรีค่าผ่านทาง ไม่ต้องจ่าย ฿" + amount;
      say(s, text); announce(s, "shield", text);
      return;
    }
    charge(s, p.id, owner, amount, "ค่าเช่า " + t.name + (tollRate(s) > 1 ? " x" + tollRate(s) : "") + (signed ? " ติดป้าย x2" : ""));
  }

  function dropItem(p, item) {
    const at = p.items.indexOf(item);
    p.items = p.items.filter((_, i) => i !== at);
  }

  function useDice(s, p, total, rng) {
    const first = Math.min(6, total - 1);
    dropItem(p, "dice");
    s.dice = [first, total - first]; s.rollSeq += 1; s.again = false; s.magic = true;
    const text = p.name + " ใช้ลูกเต๋าวิเศษ เดิน " + total + " ก้าว";
    say(s, text); announce(s, "item", text);
    moveBy(s, p, total, rng);
  }

  function drawCard(s, p, rng) {
    const deck = s.decks.fund, i = deck.shift();
    deck.push(i);
    const c = FUND[i];
    announce(s, "card", p.name + " จับการ์ด: " + c.text);
    say(s, "การ์ด: " + c.text);
    if (c.gain) p.cash += c.gain;
    if (c.pay) charge(s, p.id, null, c.pay, "การ์ด");
    if (c.collectEach) alive(s).filter((o) => o.id !== p.id).forEach((o) => charge(s, o.id, p.id, c.collectEach, "การ์ด"));
    if (c.repair) {
      const cost = owned(s, p.id).reduce((n, pos) =>
        n + (level(s, pos) === HOTEL ? c.repair[1] : level(s, pos) * c.repair[0]), 0);
      charge(s, p.id, null, cost, "ค่าซ่อม");
    }
    if (c.jailCard) p.jailCards += 1;
    if (c.jail) { goToJail(s, p); afterMove(s); }
    if (c.move !== undefined) { p.pos = c.move; paySalary(s, p); land(s, p, rng); }
  }

  function spin(s, p, rng) {
    const index = Math.floor(rng() * GIFTS.length), g = GIFTS[index];
    s.gift = { seq: (s.gift?.seq || 0) + 1, index, by: p.id };
    const text = p.name + " เปิดกล่องของขวัญ: " + g.label;
    say(s, text);
    announce(s, "card", text);
    afterMove(s);
    if (g.gain) p.cash += g.gain;
    if (g.pay) charge(s, p.id, null, g.pay, "กล่องของขวัญ");
    if (g.jailCard) p.jailCards += 1;
    settle(s, rng);
  }

  function roll(s, rng) {
    const p = s.players[s.turn];
    const d = [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)];
    const double = d[0] === d[1], sum = d[0] + d[1];
    s.dice = d; s.rollSeq += 1; s.magic = false;
    say(s, p.name + " ทอยได้ " + d[0] + " + " + d[1]);
    s.doubles = double ? s.doubles + 1 : 0;
    s.again = double;
    if (s.doubles === 3) { say(s, "ทอยเบิ้ล 3 ครั้งติด"); goToJail(s, p); s.phase = "end"; return; }
    moveBy(s, p, sum, rng);
  }

  function startAuction(s) {
    const n = s.players.length;
    const bidders = Array.from({ length: n }, (_, i) => (s.turn + i) % n).filter((id) => !s.players[id].bankrupt);
    s.auction = { pos: s.players[s.turn].pos, bid: 0, leader: null, bidders, index: 0 };
    s.phase = "auction";
    say(s, "เปิดประมูล " + boardOf(s)[s.auction.pos].name);
  }
  function finishAuctionIfDone(s) {
    const a = s.auction;
    const sold = a.leader !== null && a.bidders.length === 1;
    if (!sold && a.bidders.length > 0) return;
    if (sold) {
      s.players[a.leader].cash -= a.bid;
      s.owner[a.pos] = a.leader;
      announce(s, "buy", s.players[a.leader].name + " ประมูลได้ " + boardOf(s)[a.pos].name + " ราคา " + a.bid);
      say(s, s.players[a.leader].name + " ประมูลได้ " + boardOf(s)[a.pos].name + " ราคา " + a.bid);
    } else say(s, "ไม่มีผู้ประมูล " + boardOf(s)[a.pos].name);
    s.auction = null;
    afterMove(s);
  }

  function buy(s, p, house) {
    p.cash -= house ? priceWithHouse(s, p.pos) : boardOf(s)[p.pos].price;
    s.owner[p.pos] = p.id;
    if (house) { s.houses[p.pos] = 1; s.houseBank -= 1; s.built = true; }
    const text = p.name + " ซื้อ " + boardOf(s)[p.pos].name + (house ? " พร้อมบ้าน 1 หลัง" : "");
    say(s, text); announce(s, house ? "build" : "buy", text);
  }

  function sellBuilding(s, id, pos) {
    const g = boardOf(s)[pos].group, half = GROUPS[g].cost / 2;
    const lv = level(s, pos);
    if (lv === HOTEL && s.houseBank < HOTEL - 1) { // บ้านในธนาคารไม่พอคืนโรงแรมเป็นบ้าน → ขายทั้งโรงแรม
      s.hotelBank += 1;
      s.players[id].cash += lv * half;
      delete s.houses[pos];
    } else {
      s.houses[pos] = lv - 1;
      if (lv === HOTEL) { s.hotelBank += 1; s.houseBank -= HOTEL - 1; } else s.houseBank += 1;
      s.players[id].cash += half;
    }
    say(s, s.players[id].name + " ขายสิ่งปลูกสร้างที่ " + boardOf(s)[pos].name);
  }

  function bankrupt(s, id, rng) {
    const p = s.players[id], { to, amount, reason } = s.debts[0];
    announce(s, "bankrupt", p.name + " ล้มละลาย", { by: id, to, amount, reason, raised: raisable(s, id) });
    const heir = to === null ? null : s.players[to];
    owned(s, id).forEach((pos) => {
      const n = level(s, pos);
      if (n) {
        if (n === HOTEL) s.hotelBank += 1; else s.houseBank += n;
        p.cash += n * (GROUPS[boardOf(s)[pos].group].cost / 2);
        delete s.houses[pos];
      }
      if (heir) s.owner[pos] = heir.id;
      else { delete s.owner[pos]; delete s.mortgaged[pos]; delete s.signs?.[pos]; }
    });
    if (heir) { heir.cash += p.cash; heir.jailCards += p.jailCards; }
    p.cash = 0; p.jailCards = 0; p.loan = null; p.items = []; p.bankrupt = true; p.inJail = false;
    p.out = s.players.filter((q) => q.bankrupt).length;
    s.debts = s.debts.filter((d) => d.from !== id && d.to !== id);
    say(s, p.name + " ล้มละลาย" + (heir ? " ทรัพย์สินตกเป็นของ " + heir.name : " ทรัพย์สินคืนธนาคาร"));
    if (checkWinner(s)) return;
    if (id === s.turn) {
      s.again = false;
    }
    settle(s, rng);
    if (id === s.turn && s.phase !== "debt") nextTurn(s, rng);
  }

  const ranking = (s) => s.players.map((p) => ({ id: p.id, worth: p.bankrupt ? 0 : netWorth(s, p.id), out: p.bankrupt ? p.out || 0 : Infinity }))
    .sort((a, b) => (b.out === a.out ? b.worth - a.worth : b.out - a.out))
    .map(({ id, worth }) => ({ id, worth }));
  function declareWinner(s, id, why) {
    s.winner = id; s.phase = "over"; s.debts = []; s.auction = null;
    say(s, s.players[id].name + " ชนะ" + why);
    announce(s, "win", s.players[id].name + " ชนะ" + why, { by: id, why: alive(s).length === 1 ? "last" : "worth", ranking: ranking(s) });
  }
  function checkWinner(s) {
    const left = alive(s);
    if (left.length === 1) declareWinner(s, left[0].id, "");
    return left.length === 1;
  }

  const sunkBy = (s, round) => {
    const waves = Math.floor((round - MELT.from) / MELT.every) + 1;
    return Math.min(boardOf(s).length - MELT.keep, Math.max(0, waves) * MELT.each);
  };
  const sinkRound = (s) => (s.round < MELT.from ? MELT.from : s.round + MELT.every - ((s.round - MELT.from) % MELT.every));
  function crackMore(s, rng) {
    const goal = sunkBy(s, s.round + MELT.warn) - s.sunk.length;
    while (s.cracked.length < goal) {
      const solid = boardOf(s).map((_, pos) => pos)
        .filter((pos) => !["go", "jail"].includes(boardOf(s)[pos].type) && !isSunk(s, pos) && !isCracked(s, pos));
      s.cracked = [...s.cracked, solid[Math.floor(rng() * solid.length)]];
    }
  }
  function refundSunk(s, pos) {
    const t = boardOf(s)[pos], owner = s.owner[pos], lv = level(s, pos);
    const pledged = s.mortgaged[pos];
    [s.owner, s.houses, s.mortgaged, s.signs].forEach((held) => { delete held[pos]; });
    if (owner === undefined) return;
    const back = (pledged ? t.price / 2 : t.price) + (lv ? (lv * GROUPS[t.group].cost) / 2 : 0);
    if (lv === HOTEL) s.hotelBank += 1; else s.houseBank += lv;
    s.players[owner].cash += back;
    const text = t.name + " จม คืนเงิน " + s.players[owner].name + " ฿" + back;
    say(s, text); announce(s, "refund", text);
  }
  function splash(s, p) {
    const to = stepFrom(s, p.pos), lapped = to < p.pos;
    const text = p.name + " ตกน้ำ จ่าย ฿" + MELT.fine + " แล้วปีนขึ้น" + boardOf(s)[to].name;
    p.pos = to;
    say(s, text); announce(s, "splash", text);
    if (lapped) paySalary(s, p);
    charge(s, p.id, null, MELT.fine, "ตกน้ำ");
  }
  function melt(s, rng) {
    if (s.size !== "lake") return;
    const count = sunkBy(s, s.round) - s.sunk.length, known = s.cracked;
    if (count > 0) {
      crackMore(s, rng);
      const sinking = s.cracked.slice(0, count);
      s.sunk = [...s.sunk, ...sinking];
      s.cracked = s.cracked.slice(count);
      const text = "น้ำแข็งละลาย จม: " + sinking.map((pos) => boardOf(s)[pos].name).join(", ");
      say(s, text); announce(s, "melt", text);
      sinking.forEach((pos) => refundSunk(s, pos));
      const seat = (p) => (p.id === s.turn ? 1 : 0);
      alive(s).filter((p) => isSunk(s, p.pos)).sort((a, b) => seat(a) - seat(b)).forEach((p) => splash(s, p));
    }
    crackMore(s, rng);
    const fresh = s.cracked.filter((pos) => !known.includes(pos));
    if (fresh.length) {
      const text = "น้ำแข็งร้าว อีก " + MELT.warn + " รอบจะจม: " + fresh.map((pos) => boardOf(s)[pos].name).join(", ");
      say(s, text); announce(s, "crack", text);
    }
    settle(s, rng);
  }

  function nextTurn(s, rng) {
    let next = s.turn, resting = false;
    do {
      next = (next + 1) % s.players.length;
      if (next === 0) s.round += 1;
      const p = s.players[next];
      resting = !p.bankrupt && p.skip > 0;
      if (resting) {
        p.skip -= 1;
        const text = p.name + (p.snowed ? " โดนลูกหิมะ ข้ามตานี้" : " ยังหลงในป่า ข้ามตานี้");
        say(s, text); announce(s, p.snowed ? "snow" : "lost", text);
      }
    } while (s.players[next].bankrupt || resting);
    if (s.maxRounds && s.round > s.maxRounds) {
      const best = alive(s).reduce((a, b) => (netWorth(s, b.id) > netWorth(s, a.id) ? b : a));
      return declareWinner(s, best.id, " ด้วยทรัพย์สินรวมสูงสุดเมื่อครบ " + s.maxRounds + " รอบ");
    }
    s.turn = next; s.offer = null; s.built = false; s.shopped = false; s.landed = false; s.doubles = 0; s.again = false; s.phase = "roll";
    say(s, "— ตาของ " + s.players[next].name);
    s.players[next].snowed = false;
    melt(s, rng);
    collectLoan(s, s.players[next]);
  }

  function collectLoan(s, p) {
    if (!p.loan) return;
    p.loan.left -= 1;
    if (p.loan.left > 0) return;
    charge(s, p.id, null, p.loan.due, "ครบกำหนดคืนเงินกู้");
    p.loan = null;
    settle(s);
  }

  /** จุดเดียวที่เปลี่ยนเกม: คืน state ใหม่ ถ้า action ไม่ถูกต้องคืน ok:false และ state เดิม */
  function apply(state, id, action, rng = Math.random) {
    if (!can(state, id, action)) return { ok: false, state };
    const s = JSON.parse(JSON.stringify(state));
    s.events = [];
    const p = s.players[id], pos = action.pos;
    switch (action.type) {
      case "roll": roll(s, rng); break;
      case "spin": spin(s, p, rng); break;
      case "path":
        say(s, p.name + (action.to >= FOREST_START ? " เข้าป่า" : " ไปทางหมู่บ้าน"));
        moveBy(s, p, s.steps, rng, action.to); break;
      case "takeover": {
        const at = s.offer, price = takeoverPrice(s, at), seller = s.players[s.owner[at]];
        p.cash -= price; seller.cash += price; s.owner[at] = id; s.offer = null;
        const text = p.name + " ซื้อต่อ " + boardOf(s)[at].name + " จาก " + seller.name + " ราคา " + price;
        say(s, text); announce(s, "buy", text);
        afterMove(s);
        if (s.phase === "end") nextTurn(s, rng);
        break;
      }
      case "skip": s.offer = null; afterMove(s); break;
      case "payJail": p.inJail = false; charge(s, p.id, null, JAIL_FINE, "ค่าปรับพ้นพายุหิมะ"); settle(s, rng); break;
      case "useCard": p.jailCards -= 1; p.inJail = false; say(s, p.name + " ใช้ผ้าห่มวิเศษ"); break;
      case "buy":
        buy(s, p, !!action.house);
        afterMove(s);
        if (s.phase === "end") nextTurn(s, rng); // ซื้อเสร็จส่งตาต่อเลย ยกเว้นทอยเบิ้ล
        break;
      case "decline": startAuction(s); break;
      case "bid": {
        const a = s.auction;
        a.bid = action.amount; a.leader = id;
        say(s, p.name + " เสนอ " + action.amount);
        a.index = (a.index + 1) % a.bidders.length;
        finishAuctionIfDone(s); break;
      }
      case "pass": {
        const a = s.auction;
        a.bidders.splice(a.index, 1);
        a.index = a.bidders.length ? a.index % a.bidders.length : 0;
        say(s, p.name + " ขอผ่าน");
        finishAuctionIfDone(s); break;
      }
      case "build": {
        const lv = level(s, pos);
        p.cash -= GROUPS[boardOf(s)[pos].group].cost;
        s.houses[pos] = lv + 1;
        s.built = true;
        if (lv === HOTEL - 1) { s.hotelBank -= 1; s.houseBank += HOTEL - 1; } else s.houseBank -= 1;
        const made = p.name + " สร้าง" + (lv === HOTEL - 1 ? "โรงแรม" : "บ้านขนมปังขิง") + "ที่ " + boardOf(s)[pos].name;
        say(s, made); announce(s, "build", made); break;
      }
      case "sell": sellBuilding(s, id, pos); settle(s, rng); break;
      case "mortgage":
        s.mortgaged[pos] = true; p.cash += boardOf(s)[pos].price / 2;
        say(s, p.name + " จำนอง " + boardOf(s)[pos].name); settle(s, rng); break;
      case "redeem":
        p.cash -= redeemCost(s, pos); delete s.mortgaged[pos];
        say(s, p.name + " ซื้อคืน " + boardOf(s)[pos].name);
        announce(s, "buy", p.name + " ซื้อคืน " + boardOf(s)[pos].name); break;
      case "borrow": {
        p.cash += action.amount; p.loan = { due: loanDue(action.amount), left: LOAN_TURNS };
        const text = p.name + " กู้ธนาคาร ฿" + action.amount + " ต้องคืน ฿" + p.loan.due + " ภายใน " + LOAN_TURNS + " ตา";
        say(s, text); announce(s, "loan", text); break;
      }
      case "repay": {
        p.cash -= p.loan.due;
        const text = p.name + " คืนเงินกู้ ฿" + p.loan.due;
        p.loan = null;
        say(s, text); announce(s, "loan", text); break;
      }
      case "shop": {
        const item = ITEMS[action.item], text = p.name + " ซื้อ" + item.name;
        p.cash -= itemPrice(s, action.item); p.items = [...itemsOf(p), action.item]; s.shopped = true;
        say(s, text); announce(s, "item", text); break;
      }
      case "useDice": useDice(s, p, action.total, rng); break;
      case "useSign": {
        dropItem(p, "sign"); s.signs = { ...s.signs, [pos]: true };
        const text = p.name + " ติดป้าย x2 ที่ " + boardOf(s)[pos].name;
        say(s, text); announce(s, "item", text); break;
      }
      case "useSnow": {
        const target = s.players[action.target], text = p.name + " ปาลูกหิมะใส่ " + target.name + " ต้องหยุด 1 ตา";
        dropItem(p, "snow"); target.skip = 1; target.snowed = true;
        say(s, text); announce(s, "snow", text); break;
      }
      case "endTurn": nextTurn(s, rng); break;
      case "bankrupt": bankrupt(s, id, rng); break;
    }
    // ขายและจำนองหมดแล้วยังไม่พอจ่าย = ล้มละลายทันที
    while (s.phase === "debt" && raisable(s, s.debts[0].from) < s.debts[0].amount) bankrupt(s, s.debts[0].from, rng);
    if (s.phase === "end" && !canBuild(s, s.turn, s.players[s.turn].pos)) nextTurn(s, rng);
    s.version += 1;
    return { ok: true, state: s };
  }

  // ---------- บอท (เล่นแทนคนที่หลุด) ใช้ action ชุดเดียวกับคน ----------
  function botAction(s) {
    const id = actor(s);
    if (id === null) return null;
    const p = s.players[id], mine = owned(s, id);
    const safe = mine.filter((pos) => !isCracked(s, pos));
    const first = (type, list = mine) => list.map((pos) => ({ type, pos })).find((a) => can(s, id, a));
    const pick = (...list) => list.find((a) => a && can(s, id, a));
    if (s.phase === "debt") return pick({ type: "bankrupt" }) || first("mortgage") || first("sell");
    if (s.phase === "gift") return { type: "spin" };
    if (s.phase === "fork") return { type: "path", to: boardOf(s)[p.pos].paths[p.cash >= FOREST_BUDGET ? 1 : 0] };
    const risky = (pos) => isCracked(s, pos);
    if (s.phase === "takeover" && risky(s.offer)) return { type: "skip" };
    if (s.phase === "takeover") return p.cash - takeoverPrice(s, s.offer) >= 500 ? { type: "takeover" } : { type: "skip" };
    if (s.phase === "auction" && risky(s.auction.pos)) return { type: "pass" };
    if (s.phase === "buy" && risky(p.pos)) return { type: "decline" };
    if (s.phase === "auction") {
      const price = boardOf(s)[s.auction.pos].price;
      const amount = s.auction.bid + 10;
      return amount <= Math.min(price, p.cash - 100) ? { type: "bid", amount } : { type: "pass" };
    }
    if (s.phase === "buy" && canBuy(s, p, true) && p.cash - priceWithHouse(s, p.pos) >= 400) return { type: "buy", house: true };
    if (s.phase === "buy") return p.cash - boardOf(s)[p.pos].price >= 100 ? { type: "buy" } : { type: "decline" };
    const item = botItem(s, p, safe);
    if (item) return item;
    const improve = (p.cash > 600 && first("redeem", safe)) || (p.cash > 400 && first("build", safe));
    if (improve) return improve;
    if (s.phase === "end") return { type: "endTurn" };
    const wish = { type: "shop", item: Object.keys(ITEMS)[(s.round + id) % 4] };
    const extra = pick(p.loan && p.cash - p.loan.due >= 300 && { type: "repay" }, p.cash < 120 && mine.length > 2 && { type: "borrow", amount: 200 },
      p.cash - itemPrice(s, wish.item) >= 500 && !itemsOf(p).includes(wish.item) && wish);
    if (extra) return extra;
    return p.inJail ? leaveStorm(s) : { type: "roll" };
  }

  const canRaise = (s, id, amount) => raisable(s, id) >= amount;
  /** ใช้ผ้าห่มก่อน จ่ายเงิน และกู้เฉพาะเมื่อขายหรือจำนองแล้วยังไม่พอ */
  function leaveStorm(s) {
    const id = actor(s), borrow = { type: "borrow", amount: LOANS[0] };
    if (can(s, id, { type: "useCard" })) return { type: "useCard" };
    return !canRaise(s, id, JAIL_FINE) && can(s, id, borrow) ? borrow : { type: "payJail" };
  }

  function botItem(s, p, mine) {
    if (s.phase !== "roll") return null;
    const best = (list, score) => list.reduce((a, b) => (a === undefined || score(b) > score(a) ? b : a), undefined);
    const rival = best(s.players.filter((o) => canSnow(s, p, o.id)), (o) => netWorth(s, o.id));
    if (rival) return { type: "useSnow", target: rival.id };
    const pos = best(mine.filter((at) => canSign(s, p, at)), (at) => rent(s, at, 7));
    if (pos !== undefined) return { type: "useSign", pos };
    if (!can(s, p.id, { type: "useDice", total: 2 })) return null;
    const wanted = (n) => {
      const at = ahead(s, p.pos, n), t = at > p.pos ? boardOf(s)[at] : null;
      return t?.price && !isCracked(s, at) && s.owner[at] === undefined && p.cash - t.price >= 100 ? t.price : 0;
    };
    const total = best(Array.from({ length: 11 }, (_, i) => i + 2), wanted);
    return wanted(total) ? { type: "useDice", total } : null;
  }

  /** สิ่งที่ Host กดแทนเมื่อหมดเวลา: เลือกทางที่ไม่ใช้เงินเพิ่ม */
  function timeoutAction(s) {
    if (s.phase === "debt") return botAction(s);
    if (s.phase === "fork") return { type: "path", to: boardOf(s)[s.players[s.turn].pos].paths[0] };
    if (s.phase === "roll" && s.players[s.turn].inJail) return leaveStorm(s);
    const type = { roll: "roll", gift: "spin", takeover: "skip", buy: "decline", auction: "pass", end: "endTurn" }[s.phase];
    return type ? { type } : null;
  }

  const Game = {
    source: () => String(rules),
    BOARD, BOARDS, LAKE, boardOf, sinkRound, isSunk, isCracked, ahead, MELT, HOTEL, GROUPS, GIFTS, JAIL_FINE, salaryFor, nextSalary, assignCharacters, createGame, apply, can, actor, botAction, timeoutAction, leaveStorm, canRaise,
    rent, tollRate, owned, level, netWorth, raisable, redeemCost, takeoverPrice, priceWithHouse, isDeed,
    ITEMS, itemPrice, MAX_ITEMS, LOANS, LOAN_TURNS, loanDue, itemsOf, hasSign, beforeFirstRoll,
  };
  if (typeof module !== "undefined") module.exports = Game;
  else root.Game = Game;
})(typeof window !== "undefined" ? window : globalThis);
