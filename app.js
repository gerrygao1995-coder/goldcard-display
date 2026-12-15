(function () {
  const P = window.GC_PRICES;
  const money = (n) => P.currency + n.toFixed(2);
  const was = (k) => (P.was ? `<s><span class="visually-hidden">was </span>${money(P.was[k])}</s>` : "");
  const offTag = P.off ? `<em class="off-tag">${P.off}% off</em>` : "";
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
      if (!el.classList.contains("cf")) {
        el.style.setProperty("--ry", ((x - 0.5) * 2 * max).toFixed(2) + "deg");
        el.style.setProperty("--rx", ((0.5 - y) * 2 * max).toFixed(2) + "deg");
      }
      el.style.setProperty("--px", (x * 100).toFixed(1) + "%");
      el.style.setProperty("--py", (y * 100).toFixed(1) + "%");
    });
    document.addEventListener("pointerout", (e) => {
      const el = e.target.closest("[data-tilt]");
      if (el && !el.classList.contains("cf") && !el.contains(e.relatedTarget)) { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); }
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
  document.querySelectorAll("[data-price]").forEach((el) => { el.innerHTML = money(P[el.dataset.price]) + was(el.dataset.price) + offTag; });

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
          ${offTag}
        </span>
        <span class="p-name">${p.name}</span>
        <span class="p-meta"><span class="p-num">${p.number || p.game}</span><span class="p-price">from ${money(P.artOnly)}${was("artOnly")}</span></span>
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
  const STYLES = { magnetic: "Art and magnetic case", stand: "Art and stand case", artOnly: "Art insert only" };
  const GRADERS = ["PSA", "BGS", "CGC", "TAG"];
  const sheet = $("sheet"), form = $("sheetForm");
  let current = null, qty = 1;

  function sheetTotal() {
    const style = form.elements.style.value;
    $("sheetAdd").textContent = `Add to cart, ${money(P[style] * qty)}`;
    $("sheetQty").textContent = qty;
  }
  function openSheet(p) {
    current = p; qty = 1;
    $("sheetShot").innerHTML = `<span class="sheet-tilt" data-tilt="14">${slab(p, "794xN", true)}</span>`;
    $("sheetShot").querySelector("img").alt = `${p.title} extended-art display case`;
    $("sheetAmb").style.backgroundImage = `url(${img(p.key, "340x270")})`;
    $("sheetGame").innerHTML = p.game + offTag;
    $("sheetTitle").textContent = p.name;
    $("sheetNumber").textContent = p.number;
    $("sheetNumber").hidden = !p.number;
    $("pickStyle").innerHTML = Object.entries(STYLES).map(([k, l], i) =>
      `<label class="opt"><input type="radio" name="style" value="${k}" ${i === 0 ? "checked" : ""}><span>${l}</span><b>${was(k)}${money(P[k])}</b></label>`).join("");
    $("pickGrader").innerHTML = GRADERS.map((g, i) =>
      `<label class="chip"><input type="radio" name="grader" value="${g}" ${i === 0 ? "checked" : ""}><span>${g}</span></label>`).join("");
    $("sheetBuy").href = `https://www.etsy.com/listing/${p.id}`;
    sheetTotal();
    if (!sheet.open) sheet.showModal();
    history.replaceState(null, "", "#case-" + p.id);
  }
  form.addEventListener("change", sheetTotal);
  form.querySelector(".qty").addEventListener("click", (e) => {
    const b = e.target.closest("[data-q]");
    if (!b) return;
    qty = Math.min(20, Math.max(1, qty + Number(b.dataset.q)));
    sheetTotal();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    addToCart(current.id, form.elements.style.value, form.elements.grader.value, qty);
    sheet.close();
    openCart();
  });
  sheet.querySelector(".close").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
  sheet.addEventListener("close", () => { if (location.hash.startsWith("#case-")) history.replaceState(null, "", location.pathname + location.search); });
  const linked = byId[location.hash.replace("#case-", "")];
  if (linked) openSheet(linked);

  // ---------- Cart ----------
  const cartEl = $("cart");
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem("gc_cart") || "[]").filter((l) => byId[l.id] && STYLES[l.style]); } catch (e) { cart = []; }

  function saveCart() { try { localStorage.setItem("gc_cart", JSON.stringify(cart)); } catch (e) {} renderCart(); }
  function addToCart(id, style, grader, n) {
    const line = cart.find((l) => l.id === id && l.style === style && l.grader === grader);
    if (line) line.qty = Math.min(20, line.qty + n); else cart.push({ id, style, grader, qty: n });
    saveCart();
    const c = $("cartBtn"); c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");
  }
  function renderCart() {
    const count = cart.reduce((n, l) => n + l.qty, 0);
    $("cartCount").textContent = count;
    $("cartBtn").setAttribute("aria-label", `Open cart, ${count} item${count === 1 ? "" : "s"}`);
    $("cartLines").innerHTML = cart.map((l, i) => {
      const p = byId[l.id];
      return `<li>
        <span class="cart-thumb">${slab(p, "300x300", true)}</span>
        <div class="cart-info">
          <p class="cart-name">${p.name}</p>
          <p class="cart-opts">${STYLES[l.style]}, ${l.grader} slab</p>
          <div class="qty small"><button type="button" data-i="${i}" data-q="-1" aria-label="One fewer ${p.name}">−</button><output>${l.qty}</output><button type="button" data-i="${i}" data-q="1" aria-label="One more ${p.name}">+</button></div>
        </div>
        <div class="cart-side"><strong>${money(P[l.style] * l.qty)}</strong><button type="button" class="cart-remove" data-i="${i}" data-q="0">Remove</button></div>
      </li>`;
    }).join("");
    $("cartEmpty").hidden = cart.length > 0;
    $("cartFoot").hidden = cart.length === 0;
    $("cartTotal").textContent = money(cart.reduce((n, l) => n + P[l.style] * l.qty, 0));
    $("cartEtsyList").innerHTML = cart.map((l) => {
      const p = byId[l.id];
      return `<li><a href="https://www.etsy.com/listing/${p.id}" target="_blank" rel="noopener">${p.title}</a><span>${l.qty} × ${STYLES[l.style]}, ${l.grader}</span></li>`;
    }).join("");
  }
  function openCart() { $("cartEtsy").hidden = true; if (!cartEl.open) cartEl.showModal(); }
  $("cartBtn").addEventListener("click", openCart);
  $("cartLines").addEventListener("click", (e) => {
    const b = e.target.closest("[data-i]");
    if (!b) return;
    const l = cart[Number(b.dataset.i)], d = Number(b.dataset.q);
    if (d === 0 || l.qty + d < 1) cart.splice(Number(b.dataset.i), 1); else l.qty = Math.min(20, l.qty + d);
    saveCart();
  });
  $("cartCheckout").addEventListener("click", () => { $("cartEtsy").hidden = !$("cartEtsy").hidden; });
  $("cartBrowse").addEventListener("click", () => cartEl.close());
  cartEl.querySelector(".close").addEventListener("click", () => cartEl.close());
  cartEl.addEventListener("click", (e) => { if (e.target === cartEl) cartEl.close(); });
  renderCart();

  // ---------- Opening sequence ----------
  const t0 = performance.now();
  const ready = () => setTimeout(() => {
    document.body.classList.add("ready");
    setTimeout(() => heroEl.classList.remove("intro"), 2200);
  }, reduce ? 0 : Math.max(0, 950 - (performance.now() - t0)));
  heroEl.classList.add("intro");
  const first = stage.querySelector("img");
  if (first.complete) ready(); else { first.addEventListener("load", ready, { once: true }); first.addEventListener("error", ready, { once: true }); setTimeout(ready, 2600); }

  // ---------- Hero: the case under the pointer leans after it, on a spring ----------
  if (finePointer && !reduce) {
    const st = items.map(() => ({ tx: 0, ty: 0, x: 0, y: 0, vx: 0, vy: 0 }));
    let live = false;
    const step = () => {
      live = false;
      items.forEach((el, i) => {
        const k = st[i];
        k.vx = (k.vx + (k.tx - k.x) * 0.09) * 0.8; k.vy = (k.vy + (k.ty - k.y) * 0.09) * 0.8;
        k.x += k.vx; k.y += k.vy;
        if (Math.abs(k.vx) + Math.abs(k.vy) + Math.abs(k.tx - k.x) + Math.abs(k.ty - k.y) > 0.002) live = true; else { k.x = k.tx; k.y = k.ty; }
        el.style.setProperty("--ry", (k.x * 24).toFixed(2) + "deg");
        el.style.setProperty("--rx", (-k.y * 18).toFixed(2) + "deg");
        el.style.setProperty("--lift", Math.min(1, Math.hypot(k.x, k.y) * 1.4).toFixed(3));
      });
      if (live) requestAnimationFrame(step);
    };
    const kick = () => { if (!live) { live = true; requestAnimationFrame(step); } };
    stage.addEventListener("pointermove", (e) => {
      const el = e.target.closest(".cf");
      items.forEach((it, i) => {
        if (it === el) {
          const r = it.getBoundingClientRect();
          st[i].tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
          st[i].ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
        } else { st[i].tx = 0; st[i].ty = 0; }
      });
      kick();
    });
    stage.addEventListener("pointerleave", () => { st.forEach((k) => { k.tx = 0; k.ty = 0; }); kick(); });
  }

  // ---------- Foil dust drifting through the hero ----------
  const dust = $("dust");
  if (!reduce && dust.getContext) {
    const ctx = dust.getContext("2d");
    let W = 0, H = 0, parts = [], running = false, raf = 0;
    const size = () => {
      const r = heroEl.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height; dust.width = W * dpr; dust.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(90, W / 16));
      parts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + 0.4, v: Math.random() * 0.25 + 0.06, s: Math.random() * 6.28, h: Math.random() < 0.7 ? "255,214,130" : "255,255,255" }));
    };
    const tick = (t) => {
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      for (const p of parts) {
        p.y -= p.v; p.x += Math.sin(t / 2200 + p.s) * 0.18;
        if (p.y < -6) { p.y = H + 6; p.x = Math.random() * W; }
        const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t / 700 + p.s * 3));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
        g.addColorStop(0, `rgba(${p.h},${a})`); g.addColorStop(1, `rgba(${p.h},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4, 0, 6.29); ctx.fill();
      }
      if (running) raf = requestAnimationFrame(tick);
    };
    size(); addEventListener("resize", size);
    new IntersectionObserver(([en]) => {
      running = en.isIntersecting; cancelAnimationFrame(raf);
      if (running) raf = requestAnimationFrame(tick);
    }).observe(heroEl);
  }

  // ---------- Things rise into place as they scroll into view ----------
  if (!reduce && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -8% 0px" });
    const mark = (el, i) => { el.classList.add("rv"); el.style.transitionDelay = (i * 70) + "ms"; io.observe(el); };
    document.querySelectorAll("main h2, .trust li, .option, .lead-quote, .score, .quotes figure, .facts div, .graders li, .faq details, .about p").forEach((el) => {
      mark(el, [...el.parentElement.children].indexOf(el) % 6);
    });
    const markGrid = () => grid.querySelectorAll("li:not(.rv)").forEach((li, i) => mark(li, i % 5));
    new MutationObserver(markGrid).observe(grid, { childList: true });
    markGrid();
  }

  // ---------- The shelf speeds up with the scroll ----------
  if (!reduce) {
    const track = $("shelf");
    let lastY = scrollY, boost = 0, anim = null;
    const pump = () => {
      const y = scrollY; boost = Math.min(7, boost * 0.9 + Math.abs(y - lastY) * 0.03); lastY = y;
      anim = anim || (track.getAnimations && track.getAnimations()[0]);
      if (anim) anim.playbackRate = 1 + boost;
      requestAnimationFrame(pump);
    };
    requestAnimationFrame(pump);
  }

  // ---------- A small "View" tag that follows the pointer over cases ----------
  if (finePointer && !reduce) {
    const cur = $("cursor");
    document.addEventListener("pointermove", (e) => {
      cur.style.translate = `${e.clientX}px ${e.clientY}px`;
      cur.classList.toggle("on", !!e.target.closest(".piece, .cf.is-active"));
    });
    document.addEventListener("pointerleave", () => cur.classList.remove("on"));
  }

  // ---------- Nav gets a backdrop once you leave the top ----------
  const nav = document.querySelector(".nav");
  const onScroll = () => nav.classList.toggle("stuck", scrollY > 40);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  render();
})();
