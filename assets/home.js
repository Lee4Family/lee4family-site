// Lee4Family 메인 페이지 움직임 — 카테고리로 카드 고르기 · 자세한 소개 열고 닫기 · 카드 기울임.
// 소개의 주소 = #<slug> (뒤로 가기로 닫히고, 링크로 바로 열 수 있다). #games-pc 처럼 카테고리로도 들어온다.
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const shelf = $(".shelf"), box = $(".cards"), cards = $$(".card"), details = $$(".detail");
  const find = (slug) => details.find((d) => d.dataset.slug === slug);
  const cardOf = (slug) => cards.find((c) => c.dataset.slug === slug);
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
  // 화면 바꿈 — 지원하지 않는 브라우저 · 움직임을 줄인 기기에서는 바로 바뀐다
  const animate = (fn, after) => {
    if (!document.startViewTransition || calm.matches) { fn(); after(); return; }
    const t = document.startViewTransition(fn);
    t.ready.catch(() => {});
    t.finished.then(after, after);
  };

  $$("[data-born]").forEach((e) => { e.textContent = new Date().getFullYear() - Number(e.dataset.born); });

  // ---- 바탕색 = 가리킨 카드의 게임 색 ----
  let cat = "all";
  function tone(card) {
    const c = card || (cat === "all" ? null : cards.find((x) => !x.hidden));
    if (c) shelf.style.setProperty("--now", c.style.getPropertyValue("--tone")); else shelf.style.removeProperty("--now");
  }

  // ---- 카테고리 ----
  // 칸 수: 전체 = 5, 묶음 = 3(둘까지) · 4. 설명 칸(tile)이 남는 칸을 채워 줄이 딱 맞는다
  function layout() {
    const shown = cards.filter((c) => !c.hidden).length;
    const cols = cat === "all" ? 5 : shown < 3 ? 3 : 4;
    box.classList.toggle("few", cat !== "all" && shown < 3);
    box.style.setProperty("--cols", cols);
    box.style.setProperty("--rest", (cols - (shown % cols)) % cols || cols);
  }
  function setCat(next) {
    if (next === cat) return;
    cards.forEach((c) => { c.style.viewTransitionName = `card-${c.dataset.slug}`; });
    animate(() => {
      cat = next;
      cards.forEach((c) => { c.hidden = cat !== "all" && c.dataset.cat !== cat; });
      $$(".tile").forEach((e) => { e.hidden = e.dataset.tile !== cat; });
      $$(".cats button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cat === cat)));
      tone(null);
      layout();
    }, () => cards.forEach((c) => { c.style.viewTransitionName = ""; }));
  }
  $$(".cats button").forEach((b) => b.addEventListener("click", () => setCat(b.dataset.cat)));

  cards.forEach((c) => {
    c.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") tone(c); });
    c.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || calm.matches) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty("--ry", `${(x - 0.5) * 16}deg`);
      c.style.setProperty("--rx", `${(0.5 - y) * 12}deg`);
      c.style.setProperty("--sx", `${x * 100}%`);
      c.style.setProperty("--sy", `${y * 100}%`);
    });
    c.addEventListener("pointerleave", () => ["--rx", "--ry"].forEach((p) => c.style.removeProperty(p)));
  });
  box.addEventListener("pointerleave", () => tone(null));

  // ---- 자세한 소개 ----
  let open = null, stacked = false; // stacked = 이 페이지 안에서 열어 뒤로 가기 한 칸이 쌓였다
  function swap(next) {
    if (open) { const old = open, v = $("video", old); if (v) v.pause(); open = null; old.close(); }
    if (!next) return;
    open = next;
    next.showModal();
    next.scrollTop = 0;
    const here = $(".others [aria-current]", next), row = here && here.parentElement;
    if (row) row.scrollLeft = here.offsetLeft - row.clientWidth / 2 + here.clientWidth / 2;
    const v = $("video", next);
    if (v) { if (calm.matches) v.controls = true; else v.play().catch((e) => { if (e.name === "NotAllowedError") v.controls = true; }); }
  }
  function show(next) {
    if (next === open) return;
    // 카드 그림 ↔ 소개 그림을 같은 것으로 이어 준다(화면에 보일 때만)
    const face = (el) => (el && !el.hidden ? $(".face", el) : null);
    const from = open ? face(open) : face(cardOf(next.dataset.slug));
    const back = open && !next ? cardOf(open.dataset.slug) : null;
    const named = [];
    const name = (el) => { if (el && seen(el)) { el.style.viewTransitionName = "face"; named.push(el); } };
    const wipe = () => named.splice(0).forEach((el) => { el.style.viewTransitionName = ""; });
    name(from);
    animate(() => { wipe(); swap(next); name(next ? face(next) : face(back)); }, wipe);
  }
  function route() {
    const key = decodeURIComponent(location.hash.slice(1));
    const next = find(key) || null;
    if (!next) stacked = false;
    const m = /^games-(\w+)$/.exec(key);
    if (m && $(`.cats [data-cat="${m[1]}"]`)) { setCat(m[1]); shelf.scrollIntoView(); }
    show(next);
  }
  function close() {
    if (stacked) history.back();
    else { history.replaceState(null, "", location.pathname + location.search); route(); }
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    const slug = a && a.getAttribute("href").slice(1);
    if (!slug || !find(slug) || e.metaKey || e.ctrlKey || e.shiftKey) return;
    // 소개 안에서 다른 게임으로 = 주소만 바꿔 끼운다(뒤로 가기 한 번이면 목록으로)
    if (open) { e.preventDefault(); history.replaceState(null, "", `#${slug}`); route(); } else stacked = true;
  });
  addEventListener("hashchange", route);
  details.forEach((d) => {
    const step = (n) => $(`[data-step="${n}"]`, d).click();
    $(".close", d).addEventListener("click", close);
    d.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
    d.addEventListener("close", () => { if (open === d) { open = null; close(); } }); // 브라우저가 스스로 닫은 때
    d.addEventListener("keydown", (e) => {
      if (e.target.closest("video")) return;
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    });
    // 폰 — 옆으로 밀면 이전 · 다음 게임(가로로 미는 그림 줄 위에서는 아님)
    let x = 0, y = 0, ok = false;
    d.addEventListener("touchstart", (e) => { ok = e.touches.length === 1 && !e.target.closest(".phones, .others, video"); x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    d.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      if (ok && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) step(dx < 0 ? 1 : -1);
    }, { passive: true });
  });

  layout();
  if (location.hash) route();
}
