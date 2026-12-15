(function () {
  const P = window.GC_PRICES;
  const money = (n) => P.currency + n.toFixed(2);
  const img = (key, size) => {
    const [a, b, c] = key.split("/");
    return `https://i.etsystatic.com/67019203/r/il/${a}/${b}/il_${size}.${b}_${c}.jpg`;
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (id) => document.getElementById(id);

  const ONE_PIECE = /one piece|\b(OP|ST|EB|PRB)\d\d-|\bP-0\d\d/i;
  const products = window.GC_PRODUCTS.trim().split("\n").map((line) => {
    const [id, rawTitle, key] = line.split("|");
    const game = ONE_PIECE.test(rawTitle) ? "One Piece" : "Pokémon";
    const wide = /-Card Case/.test(rawTitle);
    const title = rawTitle.replace(/\s*One Piece\s*/i, " ").replace(/\s+/g, " ").trim();
    const words = title.split(" ");
    const i = words.findIndex((w) => /\d/.test(w));
    const name = i > 0 ? words.slice(0, i).join(" ") : title;
    const number = i > 0 ? words.slice(i).join(" ") : "";
    return { id, title, name, number, key, game, wide, hay: (title + " " + game).toLowerCase() };
  });
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));

  // A slab: the listing photo cropped to the case itself, with a foil layer on top.
  const slab = (p, size, eager) =>
    `<span class="slab${p.wide ? " wide" : ""}"><img ${eager ? "" : 'loading="lazy"'} draggable="false" alt="" src="${img(p.key, size)}"><i class="holo"></i></span>`;

  // ---------- Tilt + foil, driven by the pointer ----------
  if (finePointer && !reduce) {
    document.addEventListener("pointermove", (e) => {
      const el = e.target.closest("[data-tilt]");
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const max = Number(el.dataset.tilt) || 12;
      el.style.setProperty("--ry", ((x - 0.5) * 2 * max).toFixed(2) + "deg");
      el.style.setProperty("--rx", ((0.5 - y) * 2 * max).toFixed(2) + "deg");
      el.style.setProperty("--px", (x * 100).toFixed(1) + "%");
      el.style.setProperty("--py", (y * 100).toFixed(1) + "%");
    });
    document.addEventListener("pointerout", (e) => {
      const el = e.target.closest("[data-tilt]");
      if (el && !el.contains(e.relatedTarget)) { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); }
    });
  }

  // ---------- Hero: the stage ----------
  const FEATURED = ["4541961208", "4549557996", "4603360616", "4552590511", "4635788484", "4640750003", "4640752631"].map((id) => byId[id]).filter(Boolean);
  const stage = $("stage");
  const amb = [$("ambA"), $("ambB")];
  let active = 0, ambTurn = 0, timer = null;

  stage.innerHTML = FEATURED.map((p, i) =>
    `<button type="button" class="cf" data-i="${i}" data-tilt="14" aria-label="${p.title}">${slab(p, "794xN", true)}</button>`).join("");
  const items = [...stage.children];

  function show(i) {
    const n = FEATURED.length;
    active = (i + n) % n;
    items.forEach((el, j) => {
      let d = j - active;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      el.style.setProperty("--d", d);
      el.style.setProperty("--a", Math.abs(d));
      el.classList.toggle("is-active", d === 0);
      el.classList.toggle("off", Math.abs(d) > 2);
      el.tabIndex = Math.abs(d) <= 2 ? 0 : -1;
      if (d !== 0) { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); }
    });
    const p = FEATURED[active];
    $("nowName").textContent = p.name;
    $("nowNum").textContent = p.number;
    $("nowCount").textContent = `${active + 1} / ${n}`;
    ambTurn ^= 1;
    amb[ambTurn].style.backgroundImage = `url(${img(p.key, "340x270")})`;
    amb[ambTurn].classList.add("on");
    amb[ambTurn ^ 1].classList.remove("on");
  }
  function auto() {
    clearInterval(timer);
    if (!reduce) timer = setInterval(() => { if (!document.hidden) show(active + 1); }, 4200);
  }
  stage.addEventListener("click", (e) => {
    const el = e.target.closest(".cf");
    if (!el) return;
    const i = Number(el.dataset.i);
    if (i === active) openSheet(FEATURED[i]); else { show(i); auto(); }
  });
  $("prev").addEventListener("click", () => { show(active - 1); auto(); });
  $("next").addEventListener("click", () => { show(active + 1); auto(); });
  const heroEl = document.querySelector(".hero");
  heroEl.addEventListener("pointerenter", () => clearInterval(timer));
  heroEl.addEventListener("pointerleave", auto);
  heroEl.addEventListener("focusin", () => clearInterval(timer));
  heroEl.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { show(active - 1); } else if (e.key === "ArrowRight") { show(active + 1); }
  });
  let sx = null;
  stage.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 40) { show(active + (dx < 0 ? 1 : -1)); auto(); }
  });
  show(0); auto();

  // ---------- Scroll scene: the art leaves the card ----------
  const reveal = $("reveal");
  if (reduce) reveal.style.setProperty("--p", 1);
  else {
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = reveal.getBoundingClientRect();
      const span = r.height - innerHeight;
      const raw = Math.min(1, Math.max(0, -r.top / span));
      const t = Math.min(1, Math.max(0, (raw - 0.08) / 0.72));
      const p = t * t * (3 - 2 * t);
      reveal.style.setProperty("--p", p.toFixed(4));
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener("resize", update);
    update();
  }

  // ---------- Shelf: a moving row of cases ----------
  const shelfPicks = products.filter((p) => !p.wide).filter((_, i) => i % 9 === 3).slice(0, 14);
  $("shelf").innerHTML = [...shelfPicks, ...shelfPicks].map((p) => slab(p, "570xN")).join("");

  // ---------- Prices ----------
  document.querySelectorAll("[data-price]").forEach((el) => { el.textContent = money(P[el.dataset.price]); });

  // ---------- Catalogue ----------
  const grid = $("grid"), q = $("q"), chips = $("chips"), more = $("more"), empty = $("empty");
  const PAGE = 20;
  let game = "All", shown = PAGE;

  ["All", "Pokémon", "One Piece"].forEach((g) => {
    const n = g === "All" ? products.length : products.filter((p) => p.game === g).length;
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.game = g;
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
    grid.innerHTML = list.slice(0, shown).map((p) => `
      <li><button type="button" class="piece" data-id="${p.id}">
        <span class="piece-art" data-tilt="11">
          <span class="glow" style="background-image:url(${img(p.key, "340x270")})"></span>
          ${slab(p, "570xN")}
        </span>
        <span class="p-name">${p.name}</span>
        <span class="p-meta"><span class="p-num">${p.number || p.game}</span><span class="p-price">from ${money(P.artOnly)}</span></span>
      </button></li>`).join("");
    const none = list.length === 0;
    empty.hidden = !none;
    if (none) $("emptyTitle").textContent = q.value.trim() ? `No case matches “${q.value.trim()}”.` : "No cases in this filter yet.";
    more.hidden = list.length <= shown;
    more.textContent = `Show more cases (${Math.max(0, list.length - shown)} left)`;
    $("countLine").textContent = q.value.trim() || game !== "All"
      ? `${list.length} of ${products.length} designs`
      : `${products.length} designs here, and more in the Etsy shop. Pick one to see it up close.`;
  }
  q.addEventListener("input", () => { shown = PAGE; render(); });
  more.addEventListener("click", () => { shown += PAGE; render(); });
  grid.addEventListener("click", (e) => {
    const b = e.target.closest(".piece");
    if (b) openSheet(byId[b.dataset.id]);
  });

  // ---------- Product sheet ----------
  const sheet = $("sheet");
  function openSheet(p) {
    $("sheetShot").innerHTML = `<span class="sheet-tilt" data-tilt="14">${slab(p, "794xN", true)}</span>`;
    $("sheetShot").querySelector("img").alt = `${p.title} extended-art display case`;
    $("sheetAmb").style.backgroundImage = `url(${img(p.key, "340x270")})`;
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

  // ---------- Nav gets a backdrop once you leave the top ----------
  const nav = document.querySelector(".nav");
  const onScroll = () => nav.classList.toggle("stuck", scrollY > 40);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  render();
})();
