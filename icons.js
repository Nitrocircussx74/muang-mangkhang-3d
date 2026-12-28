/* ไอคอนทั้งเกม: เส้น SVG สำหรับปุ่มและป้ายเล็ก · ภาพ 3D จาก icons.webp ที่สร้างด้วย tools/icons.html */
(function () {
  "use strict";

  const LINES = {
    alert: '<path d="M12 3.5 22 20.5H2Z"/><path d="M12 10v5M12 17.8v.2"/>',
    bag: '<path d="M5 20V11a7 7 0 0 1 14 0v9ZM9 6V4a3 3 0 0 1 6 0v2M5 14h14M10 14v3h4v-3"/>',
    bank: '<path d="M3 9 12 3l9 6ZM5 9v9M10 9v9M14 9v9M19 9v9M3 21h18"/>',
    bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4ZM10 21.5h4M12 5V2.5"/>',
    bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9.5 13v1.5M14.5 13v1.5M9 17.5h6M1.5 12.5v4M22.5 12.5v4"/><circle cx="12" cy="3" r="1"/>',
    camera: '<rect x="2" y="7" width="13" height="11" rx="2.5"/><path d="m15 11 7-4v11l-7-4"/>',
    chat: '<path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9l-5 4.5V17H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 9h10M7 12.5h6"/>',
    check: '<path d="m4 12.5 5.5 5.5L20 6.5"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    crack: '<path d="M3 5h18v14H3ZM13 5l-3 5 4 2.5-3 6.5M10 10 3 12M14 12.5l7 2.5"/>',
    eye: '<path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    fast: '<path d="m3 5 9 7-9 7ZM12 5l9 7-9 7Z"/>',
    hourglass: '<path d="M5 3h14M5 21h14M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
    log: '<path d="M6 3h12v18H6ZM9.5 8h5M9.5 12h5M9.5 16h3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    mic: '<rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3M8.5 21.5h7"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    muted: '<path d="M3 9.5v5h4l5 4.5V5L7 9.5ZM16 9.5l5 5M21 9.5l-5 5"/>',
    pin: '<path d="M12 21.5S4.5 14.5 4.5 9.5a7.5 7.5 0 0 1 15 0c0 5-7.5 12-7.5 12Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    play: '<path d="m6 4 14 8-14 8Z"/>',
    plus: '<path d="M12 4v16M4 12h16"/>',
    question: '<path d="M8 8.5a4 4 0 1 1 6 3.4c-1.3.8-2 1.5-2 3.1M12 19v.3"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-3.5L3 10M3 4.5V10h5.5M4 13a8 8 0 0 0 14.5 3.5L21 14M21 19.5V14h-5.5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 6 6"/>',
    sign: '<path d="M4 4h16v10H4ZM12 14v8M8 7l4 4M12 7l-4 4M15 7.5h2.5L15 11h2.5"/>',
    snow: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5"/>',
    speaker: '<path d="M3 9.5v5h4l5 4.5V5L7 9.5ZM15.5 9a4.5 4.5 0 0 1 0 6M18.5 6a9 9 0 0 1 0 12"/>',
    tree: '<path d="m12 2 5 6h-2.5l4 5H16l4 5H4l4-5H5.5l4-5H7ZM12 18v4"/>',
    unlock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.7-1.5M12 14v3"/>',
    wave: '<path d="M2 8c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1M2 14c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1M2 20c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/>',
  };
  const ART = [
    "deer", "snowman", "sled", "cookie", "penguin", "santa", "train",
    "bulb", "gift", "stocking", "logs", "cloud", "cocoa", "tornado",
    "signpost", "gate", "wolf", "chest", "ice", "pine", "candy",
    "receipt", "moneybag", "fire", "scarf", "snowflake", "shield", "die",
    "toll", "snowball", "trophy", "house", "hotel", "bank", "broke",
    "village", "dice", "shop", "laugh", "cry", "clap", "angry",
    "gold", "silver", "bronze",
  ];
  const COLUMNS = 7, CELL = 192, ROWS = Math.ceil(ART.length / COLUMNS);
  const CHARACTERS = ART.slice(0, 6);
  const FACES = { laugh: "หัวเราะ", cry: "ร้องไห้", clap: "ปรบมือ", angry: "โกรธ" };
  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

  const atlas = new Image();
  atlas.src = "icons.webp";

  const known = (list, name) => {
    if (!list.includes(name)) throw new Error("ไม่มีไอคอน " + name);
  };
  function line(name) {
    known(Object.keys(LINES), name);
    return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${LINES[name]}</svg>`;
  }
  function art(name, label = "") {
    known(ART, name);
    const i = ART.indexOf(name), x = ((i % COLUMNS) * 100) / (COLUMNS - 1), y = (Math.floor(i / COLUMNS) * 100) / (ROWS - 1);
    return `<i class="art" style="background-position:${x.toFixed(2)}% ${y.toFixed(2)}%" ${label ? `role="img" aria-label="${label}" title="${label}"` : 'aria-hidden="true"'}></i>`;
  }
  const face = (n) => `<svg class="ico pips" viewBox="0 0 24 24" role="img" aria-label="${n}"><rect x="2" y="2" width="20" height="20" rx="4.5"/>${
    PIPS[n].map((p) => `<circle cx="${6.5 + (p % 3) * 5.5}" cy="${6.5 + Math.floor(p / 3) * 5.5}" r="1.9"/>`).join("")}</svg>`;
  /** เปลี่ยนรหัสอย่าง :laugh: ในข้อความที่ escape แล้วให้เป็นภาพ */
  const faces = (html) => html.replace(/:(laugh|cry|clap|angry):/g, (_, name) => art(name, FACES[name]));
  /** วาดภาพ 3D ลง canvas โดยมีจุดกึ่งกลางที่ x, y · done ทำงานเมื่อภาพโหลดช้ากว่าการวาด */
  function draw(ctx, name, x, y, size, done) {
    known(ART, name);
    const i = ART.indexOf(name);
    const stamp = () => ctx.drawImage(atlas, (i % COLUMNS) * CELL, Math.floor(i / COLUMNS) * CELL, CELL, CELL, x - size / 2, y - size / 2, size, size);
    if (atlas.complete && atlas.naturalWidth) return stamp();
    atlas.addEventListener("load", () => { stamp(); done(); }, { once: true });
  }

  window.Icons = { ART, CHARACTERS, FACES, COLUMNS, ROWS, CELL, line, art, face, faces, draw };
  document.querySelectorAll("[data-ico]").forEach((el) => { el.outerHTML = line(el.dataset.ico); });
  document.querySelectorAll("[data-art]").forEach((el) => { el.outerHTML = art(el.dataset.art); });
})();
