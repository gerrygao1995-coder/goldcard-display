(function () {
  const P = window.GC_PRICES;
  const money = (n) => P.currency + n.toFixed(2);
  const img = (key, size) => {
    const [a, b, c] = key.split("/");
    return `https://i.etsystatic.com/67019203/r/il/${a}/${b}/il_${size}.${b}_${c}.jpg`;
  };

  const ONE_PIECE = /one piece|\b(OP|ST|EB|PRB)\d\d-|\bP-0\d\d/i;

  const products = window.GC_PRODUCTS.trim().split("\n").map((line) => {
    const [id, rawTitle, key] = line.split("|");
    const game = ONE_PIECE.test(rawTitle) ? "One Piece" : "Pokémon";
    const title = rawTitle.replace(/\s*One Piece\s*/i, " ").replace(/\s+/g, " ").trim();
    const words = title.split(" ");
    const i = words.findIndex((w) => /\d/.test(w));
    const name = i > 0 ? words.slice(0, i).join(" ") : title;
    const number = i > 0 ? words.slice(i).join(" ") : "";
    return { id, title, name, number, key, game, hay: (title + " " + game).toLowerCase() };
  });

  // ---------- Hero: card alone → with extended art ----------
  const hero = document.querySelector(".hero");
  const switches = hero.querySelectorAll(".switch button");
  function setHero(state) {
    hero.dataset.state = state;
    switches.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.set === state)));
  }
  switches.forEach((b) => b.addEventListener("click", () => setHero(b.dataset.set)));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) setHero("extended");
  else {
    const go = () => setTimeout(() => setHero("extended"), 900);
    const heroImg = document.getElementById("heroImg");
    if (heroImg.complete) go(); else { heroImg.addEventListener("load", go, { once: true }); heroImg.addEventListener("error", go, { once: true }); }
  }

  // ---------- Prices in the options section ----------
  document.querySelectorAll("[data-price]").forEach((el) => { el.textContent = money(P[el.dataset.price]); });

  // ---------- Catalogue ----------
  const wall = document.getElementById("wall");
  const q = document.getElementById("q");
  const chips = document.getElementById("chips");
  const more = document.getElementById("more");
  const empty = document.getElementById("empty");
  const emptyTitle = document.getElementById("emptyTitle");
  const countLine = document.getElementById("countLine");
  const PAGE = 24;
  let game = "All";
  let shown = PAGE;

  const games = ["All", "Pokémon", "One Piece"];
  games.forEach((g) => {
    const n = g === "All" ? products.length : products.filter((p) => p.game === g).length;
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.game = g;
    b.setAttribute("aria-pressed", String(g === game));
    b.innerHTML = `${g} <span>${n}</span>`;
    b.addEventListener("click", () => { game = g; shown = PAGE; render(); });
    chips.appendChild(b);
  });

  function matches() {
    const terms = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return products.filter((p) => (game === "All" || p.game === game) && terms.every((t) => p.hay.includes(t)));
  }

  function render() {
    const list = matches();
    chips.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.game === game)));
    wall.innerHTML = "";
    list.slice(0, shown).forEach((p) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <button type="button" class="piece" data-id="${p.id}">
          <span class="slab"><img loading="lazy" alt="" src="${img(p.key, "570xN")}"></span>
          <span class="placard">
            <span class="p-name">${p.name}</span>
            <span class="p-num">${p.number || p.game}</span>
            <span class="p-price">from ${money(P.artOnly)}</span>
          </span>
        </button>`;
      wall.appendChild(li);
    });
    const none = list.length === 0;
    empty.hidden = !none;
    if (none) emptyTitle.textContent = q.value.trim() ? `No case matches “${q.value.trim()}”.` : "No cases in this filter yet.";
    more.hidden = list.length <= shown;
    more.textContent = `Show more cases (${Math.max(0, list.length - shown)} left)`;
    countLine.textContent = q.value.trim() || game !== "All"
      ? `${list.length} of ${products.length} designs`
      : `${products.length} designs here, and more in the Etsy shop. Pick one to see it up close.`;
  }

  q.addEventListener("input", () => { shown = PAGE; render(); });
  more.addEventListener("click", () => { shown += PAGE; render(); });
  wall.addEventListener("click", (e) => {
    const b = e.target.closest(".piece");
    if (b) openSheet(products.find((p) => p.id === b.dataset.id));
  });

  // ---------- Product sheet ----------
  const sheet = document.getElementById("sheet");
  const $ = (id) => document.getElementById(id);
  function openSheet(p) {
    $("sheetImg").src = img(p.key, "794xN");
    $("sheetImg").alt = `${p.title} extended-art display case`;
    $("sheetGame").textContent = p.game;
    $("sheetTitle").textContent = p.name;
    $("sheetNumber").textContent = p.number;
    $("sheetNumber").hidden = !p.number;
    $("sheetPrices").innerHTML = [
      ["Art and magnetic case", P.magnetic],
      ["Art and stand case", P.stand],
      ["Art insert only", P.artOnly],
    ].map(([l, v]) => `<li><span>${l}</span><span>${money(v)}</span></li>`).join("");
    $("sheetBuy").href = `https://www.etsy.com/listing/${p.id}`;
    sheet.showModal();
  }
  sheet.querySelector(".close").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });

  render();
})();
