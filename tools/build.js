// Lee4Family 게임 소개 사이트 만들기 — data/games.json · data/studio.json → index.html(영어) · ko/index.html(한국어) · test/ · assets/
// 쓰는 법(이 저장소 루트에서): node tools/build.js
//   그림 다시 뽑기: SHARP_DIR=<sharp 를 설치한 폴더> node tools/build.js --art
//   한 게임만: --art=floor-zero,characters (characters = 캐릭터 그림, brand = 로고)
//   (--art 가 없으면 assets/ 에 이미 있는 그림을 그대로 쓴다)
"use strict";
const fs = require("fs");
const path = require("path");

const SITE = path.resolve(__dirname, "..");
const ROOT = process.env.PROJECTS_ROOT || path.resolve(SITE, ".."); // 프로젝트 루트 — 게임 저장소들이 나란히 있는 폴더(이 PC 에 없는 저장소를 임시로 받았으면 PROJECTS_ROOT)
const POLICY_BASE = "https://jeddli.github.io/lee4family-policies/";
const SUPPORT = "leefourfamily.support@gmail.com";
const DOMAIN = "https://lee4family.com/";
const STORES = { play: "Google Play", stove: "STOVE", steam: "Steam" };

const data = JSON.parse(fs.readFileSync(path.join(SITE, "data", "games.json"), "utf8"));
const games = data.games.filter((g) => g.status !== "shelved");
const shelved = data.games.filter((g) => g.status === "shelved"); // 보류 — 메인 · 목록 · games.json 에서 빠지고 test/<slug>/ 만 "테스트를 마쳤어요"로 남는다

// ---------- 그림 ----------
async function buildArt() {
  // sharp 찾기: SHARP_DIR → 이 저장소 → 게임 저장소들의 Tools/Art(키트 그림 도구가 깔아 둔 것)
  const tries = [];
  if (process.env.SHARP_DIR) tries.push(path.join(process.env.SHARP_DIR, "node_modules", "sharp"));
  tries.push("sharp");
  for (const d of fs.readdirSync(ROOT)) tries.push(path.join(ROOT, d, "Tools", "Art", "node_modules", "sharp"));
  let sharp;
  for (const t of tries) {
    try { sharp = require(t); break; } catch (e) { /* 다음 후보 */ }
  }
  if (!sharp) {
    console.error("sharp 를 못 찾음 — SHARP_DIR 을 sharp 설치 폴더로 주거나 --art 없이 돌린다");
    process.exit(1);
  }
  const artArg = process.argv.find((a) => a.startsWith("--art")) || "";
  const only = artArg.includes("=") ? artArg.split("=")[1].split(",") : null;
  const want = (k) => !only || only.includes(k);
  for (const g of games) {
    if (!want(g.slug)) continue;
    const out = path.join(SITE, "assets", g.slug);
    fs.mkdirSync(out, { recursive: true });
    const jobs = g.art.icon ? [["icon", g.art.icon, 256]] : [];
    for (const [lang, src] of Object.entries(g.art.feature || {})) jobs.push([`feature-${lang}`, src, 1024]);
    (g.art.shots || []).forEach((src, i) => jobs.push([`shot-${i + 1}`, src, 540]));
    for (const [lang, list] of Object.entries(g.art.phones || {})) list.forEach((src, i) => jobs.push([`phone-${lang}-${i + 1}`, src, 540]));
    for (const [name, rel, width] of jobs) {
      const src = path.join(ROOT, rel);
      if (!fs.existsSync(src)) { console.warn(`없음: ${rel}`); continue; }
      const dst = path.join(out, `${name}.webp`);
      await sharp(src).resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(dst);
      console.log(`${g.slug}/${name}.webp  ${(fs.statSync(dst).size / 1024).toFixed(0)} KB`);
    }
    await buildWide(sharp, g, out);
    // 앱 교차 홍보용 아이콘 — 게임(UE ImageWrapper)이 webp 를 못 읽어 png 로 따로
    if (g.art.icon && fs.existsSync(path.join(ROOT, g.art.icon))) {
      const dst = path.join(out, "icon.png");
      await sharp(path.join(ROOT, g.art.icon)).resize({ width: 192, withoutEnlargement: true }).png({ compressionLevel: 9, palette: true }).toFile(dst);
      console.log(`${g.slug}/icon.png  ${(fs.statSync(dst).size / 1024).toFixed(0)} KB`);
    }
  }
  // 캐릭터 그림 (data/studio.json) — 흰 배경은 바깥쪽만 지워 투명하게(cutWhite)
  const studioData = JSON.parse(fs.readFileSync(path.join(SITE, "data", "studio.json"), "utf8"));
  fs.mkdirSync(path.join(SITE, "assets", "characters"), { recursive: true });
  for (const c of want("characters") ? studioData.characters : []) {
    const src = path.join(ROOT, c.art);
    if (!fs.existsSync(src)) { console.warn(`없음: ${c.art}`); continue; }
    const dst = path.join(SITE, "assets", "characters", `${c.id}.webp`);
    await (await cutWhite(sharp, src)).resize({ width: 900, withoutEnlargement: true }).webp({ quality: 88 }).toFile(dst);
    console.log(`characters/${c.id}.webp  ${(fs.statSync(dst).size / 1024).toFixed(0)} KB`);
  }
  if (!want("brand")) return;
  const logo = path.join(ROOT, "JProject-HQ", "Brand", "logo");
  fs.mkdirSync(path.join(SITE, "assets", "brand"), { recursive: true });
  for (const f of ["lee4family-horizontal.svg", "lee4family-horizontal-dark.svg", "lee4family-symbol.svg"]) {
    fs.copyFileSync(path.join(logo, f), path.join(SITE, "assets", "brand", f));
  }
  await sharp(path.join(logo, "lee4family-symbol-cream_512.png")).resize(180).png().toFile(path.join(SITE, "assets", "brand", "apple-touch-icon.png"));
  // 첫 화면 배너 · 링크 미리보기 그림 = 유튜브 채널 배너와 같은 그림(HQ T864) — 넓은 화면용 띠, 폰용 정사각, 제목이 든 og
  const banner = path.join(ROOT, "JProject-HQ", "Brand", "youtube", "drafts2", "real_three.jpg");
  const bannerTitled = path.join(ROOT, "JProject-HQ", "Brand", "youtube", "lee4family-youtube-banner-v2_2560x1440.jpg");
  const brandOut = (f) => path.join(SITE, "assets", "brand", f);
  await sharp(banner).extract({ left: 0, top: 290, width: 2560, height: 800 }).webp({ quality: 82 }).toFile(brandOut("banner.webp"));
  await sharp(banner).extract({ left: 1010, top: 290, width: 1100, height: 1150 }).webp({ quality: 80 }).toFile(brandOut("banner-s.webp"));
  await sharp(bannerTitled).extract({ left: 507, top: 314, width: 1546, height: 812 }).resize(1200, 630).jpeg({ quality: 86 }).toFile(brandOut("og.jpg"));
}

// 카드(4:5) · 자세한 소개 그림 — 넓은 바탕 그림 두 크기 + 폰용 자른 그림, 가로 스크린샷, 무음 반복 영상
async function buildWide(sharp, g, out) {
  const a = g.art;
  const src = (rel) => { const p = path.join(ROOT, rel); if (fs.existsSync(p)) return p; console.warn(`없음: ${rel}`); return ""; };
  const save = async (img, name, quality = 80) => {
    const dst = path.join(out, `${name}.webp`);
    await img.webp({ quality }).toFile(dst);
    console.log(`${g.slug}/${name}.webp  ${(fs.statSync(dst).size / 1024).toFixed(0)} KB`);
  };
  const face = a.card && src(a.card);
  if (face) await save(sharp(face).resize({ width: 640, height: 800, fit: "cover", position: "centre" }), "card", 84);
  const hero = a.hero && src(a.hero);
  if (hero) {
    await save(sharp(hero).resize({ width: 2880 }), "hero");
    await save(sharp(hero).resize({ width: 1920 }), "hero-m");
    const [left, top, width, height] = a.heroCrop;
    await save(sharp(hero).extract({ left, top, width, height }).resize({ width: 1080 }), "hero-s");
  }
  let i = 0;
  for (const rel of a.screens || []) { i += 1; const p = src(rel); if (p) await save(sharp(p).resize({ width: 1280 }), `screen-${i}`, 78); }
  const clip = a.clip && src(a.clip.src);
  if (clip) {
    const dst = path.join(out, "clip.mp4");
    const r = require("child_process").spawnSync("ffmpeg", ["-v", "error", "-y", "-i", clip, "-t", String(a.clip.dur), "-an", "-vf", `crop=${a.clip.crop},scale=720:-2`, "-c:v", "libx264", "-crf", "27", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", dst], { stdio: "inherit" });
    if (r.status !== 0) throw new Error(`ffmpeg 실패: ${a.clip.src}`);
    console.log(`${g.slug}/clip.mp4  ${(fs.statSync(dst).size / 1024).toFixed(0)} KB`);
  }
}

// 흰 배경 지우기 — 가장자리에서 이어진 흰색만(몸 안쪽 흰색은 남는다), 경계는 밝기만큼 부드럽게
async function cutWhite(sharp, src) {
  const { data: px, info } = await sharp(src).removeAlpha().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const low = (p) => Math.min(px[p * 4], px[p * 4 + 1], px[p * 4 + 2]);
  const bg = new Uint8Array(w * h);
  const stack = [];
  const push = (p) => { if (!bg[p] && low(p) > 238) { bg[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (stack.length) {
    const p = stack.pop(), x = p % w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (bg[p]) { px[p * 4 + 3] = 0; continue; }
    let edge = false;
    for (let dy = -2; dy <= 2 && !edge; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < w && Y < h && bg[Y * w + X]) { edge = true; break; }
    }
    if (!edge) continue;
    const a = (255 - low(p)) / 255; // 흰 바탕 위에 섞인 만큼을 되돌린다
    for (let c = 0; c < 3; c++) px[p * 4 + c] = Math.max(0, Math.min(255, Math.round((px[p * 4 + c] - 255 * (1 - a)) / Math.max(a, 0.01))));
    px[p * 4 + 3] = Math.round(a * 255);
  }
  return sharp(await sharp(px, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer()).trim();
}

// ---------- 메인 페이지 (index.html 영어 · ko/index.html 한국어) ----------
// 구성: 첫 화면 = 카테고리 + 게임 카드 · 캐릭터 · 스튜디오 · 소식 · 테스터 띠 · 바닥, 카드를 누르면 자세한 소개(dialog). 스타일 = assets/home.css, 움직임 = assets/home.js
// 정본: data/games.json(게임) · data/studio.json(캐릭터 · 소식)
const studio = JSON.parse(fs.readFileSync(path.join(SITE, "data", "studio.json"), "utf8"));

const T = {
  en: {
    lang: "en", title: "Lee4Family — One dev. Too many monsters.",
    desc: "Lee4Family is a one-person indie game studio making games for PC and mobile.",
    nav: { games: "Games", characters: "Characters", studio: "Studio", news: "News" },
    eyebrow: "Lee4Family Game Studio",
    hero: "One dev.<br>Too many monsters.",
    heroSub: "I make action roguelites, deckbuilders and puzzles on my own. The monsters keep multiplying.",
    seeGames: "See our games", newTag: "NEW",
    games: "Our games", gamesSub: "PC action, mobile roguelikes and quick puzzles — pick one and play.",
    groups: { pc: ["PC games", "Action and roguelikes on STOVE and Steam."], mobile: ["Mobile games", "RPGs and roguelikes for your phone."], puzzle: ["Puzzle games", "Quick puzzles for a short break — with Hwani and Nyamo."] },
    status: { live: "Out now", soon: "Coming soon", testing: "Closed test", dev: "In development" },
    getIt: (s) => (s === "play" ? "Get it on Google Play" : `View on ${STORES[s]}`), soonBtn: (s) => `Coming soon to ${STORES[s]}`,
    soonLink: (s) => (s === "steam" ? "Wishlist on Steam" : `View on ${STORES[s]}`),
    joinTest: "Become a tester", privacy: "Privacy policy", guide: "How to play",
    testerSubject: (n) => `[Tester] ${n}`,
    testerBody: (n) => `Hi Lee4Family,\n\nI'd like to test ${n}.\nGoogle account (Android): \n\n`,
    characters: "Meet the characters", charactersSub: "Friendly faces you'll meet across our games.", appearsIn: "Appears in",
    cats: { all: "All", pc: "PC", mobile: "Mobile", puzzle: "Puzzle" }, prev: "Previous game", next: "Next game", close: "Close", others: "More games",
    studio: "A small studio, made at home",
    studioText: "Lee4Family is a one-person game studio. I make the games I would love to play myself, and every one is played by friends and testers before it ships.",
    stats: { live: "Out now", testing: "In testing & review", dev: "In development" },
    pillars: [
      ["Quick to pick up", "Short sessions with real depth — for the bus ride or a whole evening."],
      ["Starring Hwani", "Our dog Hwani is the main character. Really."],
      ["Played before it ships", "Every game goes through closed testing with real players first."],
    ],
    news: "News",
    band: "Want to play before everyone else?",
    bandSub: "Join a closed test on Google Play — send us the Google account you use on your Android phone.",
    bandBtn: "Email us to join", bandHref: () => `mailto:${SUPPORT}?subject=${encodeURIComponent("[Tester] Lee4Family")}`,
    contact: "Contact", policies: "Privacy policies", other: "한국어", otherShort: "KO",
    dateFmt: (d) => new Date(`${d}T00:00:00`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
  },
  ko: {
    lang: "ko", title: "Lee4Family — 개발자 한 명, 몬스터는 산더미.",
    desc: "Lee4Family 는 PC · 모바일 게임을 만드는 1인 인디 게임 스튜디오예요.",
    nav: { games: "게임", characters: "캐릭터", studio: "스튜디오", news: "소식" },
    eyebrow: "Lee4Family 게임 스튜디오",
    hero: "개발자 한 명,<br>몬스터는 산더미.",
    heroSub: "액션 로그라이트, 덱빌더, 퍼즐을 혼자 만들어요. 몬스터는 계속 늘어나는 중이에요.",
    seeGames: "게임 보기", newTag: "NEW",
    games: "우리 게임", gamesSub: "PC 액션, 모바일 로그라이크, 짧게 즐기는 퍼즐까지 — 골라서 해 보세요.",
    groups: { pc: ["PC 게임", "STOVE · Steam 에서 만나는 액션 · 로그라이크."], mobile: ["모바일 게임", "폰으로 즐기는 RPG · 로그라이크."], puzzle: ["퍼즐 게임", "짧게 쉬어 가는 퍼즐 — 화니와 냐모가 나와요."] },
    status: { live: "출시", soon: "곧 출시", testing: "비공개 테스트", dev: "개발 중" },
    getIt: (s) => (s === "play" ? "Google Play 에서 받기" : `${STORES[s]} 에서 보기`), soonBtn: (s) => `${STORES[s]} 곧 출시`,
    soonLink: (s) => (s === "steam" ? "Steam 에서 찜하기" : `${STORES[s]} 에서 보기`),
    joinTest: "테스트 참여", privacy: "개인정보처리방침", guide: "플레이 안내",
    characters: "캐릭터 소개", charactersSub: "우리 게임 곳곳에서 만나는 친구들이에요.", appearsIn: "나오는 게임",
    cats: { all: "전체", pc: "PC", mobile: "모바일", puzzle: "퍼즐" }, prev: "이전 게임", next: "다음 게임", close: "닫기", others: "다른 게임",
    studio: "집에서 만드는 작은 스튜디오",
    studioText: "Lee4Family 는 한 사람이 만드는 1인 게임 스튜디오예요. 직접 하고 싶은 게임을 만들고, 모든 게임은 출시 전에 지인과 테스터가 먼저 해 봐요.",
    stats: { live: "출시", testing: "테스트 · 심의 중", dev: "만드는 중" },
    pillars: [
      ["쉽게 시작", "짧게 해도 재밌고, 오래 하면 깊어지는 게임."],
      ["화니가 주인공", "우리 집 강아지 화니가 메인 캐릭터예요. 진짜로요."],
      ["먼저 해 보고 출시", "모든 게임은 비공개 테스트에서 실제 플레이어가 먼저 해 봐요."],
    ],
    news: "소식",
    band: "누구보다 먼저 해 보고 싶다면",
    bandSub: "Google Play 비공개 테스트에 참여해 주세요. 게임을 고르고 안내대로 하면 돼요.",
    bandBtn: "테스트 게임 보기", bandHref: (pre) => `${pre}test/`,
    contact: "문의", policies: "개인정보처리방침", other: "English", otherShort: "EN",
    dateFmt: (d) => d.replace(/-/g, ". ").replace(/^(\d+)\. (\d+)\. (\d+)$/, (m, y, mo, da) => `${y}. ${Number(mo)}. ${Number(da)}.`),
  },
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const exists = (p) => fs.existsSync(path.join(SITE, p));
const ageFill = (html, born) => (born ? html.replace("{age}", `<span data-born="${born}">${new Date().getFullYear() - born}</span>`) : html);
const bySlug = Object.fromEntries(games.map((g) => [g.slug, g]));
// 메인 페이지 묶음 = PC 게임 → 모바일 게임 → 퍼즐 게임(genre "puzzle", 맨 아래 — 사용자 2026-12-05)
const GROUPS = ["pc", "mobile", "puzzle"];
const groupKey = (g) => (g.platform === "PC" ? "pc" : g.genre === "puzzle" ? "puzzle" : "mobile");
const featOf = (g, lang) => {
  for (const l of [lang, "en", "ko"]) if (exists(`assets/${g.slug}/feature-${l}.webp`)) return `assets/${g.slug}/feature-${l}.webp`;
  return "";
};

function storeHref(g, lang) {
  const kind = (g.store && g.store.kind) || "play";
  return (g.store && g.store.url) || (kind === "play" ? `https://play.google.com/store/apps/details?id=${g.package}&hl=${lang}` : "");
}

// 스토어 이름 — 다른 스토어(store.also)까지 "STOVE · Steam" 처럼
const storeNames = (g) => [(g.store && g.store.kind) || "play", ...((g.store && g.store.also) || []).map((s) => s.kind)].map((k) => STORES[k]).join(" · ");

// 다른 스토어 버튼(store.also) — 그 스토어의 상태로: live = 보기 · soon = 찜하기
const alsoActions = (g, t) => ((g.store && g.store.also) || []).filter((s) => s.url)
  .map((s) => `<a class="btn second" href="${s.url}" rel="noopener">${s.status === "live" ? t.getIt(s.kind) : t.soonLink(s.kind)}</a>`).join("");

function action(g, t, pre) {
  const kind = (g.store && g.store.kind) || "play";
  const name = g.name[t.lang] || g.name.en;
  if (g.status === "live" && storeHref(g, t.lang)) return `<a class="btn primary" href="${storeHref(g, t.lang)}" rel="noopener">${t.getIt(kind)}</a>`;
  if (g.status === "soon" && g.store && g.store.url) return `<a class="btn primary" href="${g.store.url}" rel="noopener">${t.soonLink(kind)}</a>`; // 출시 예정 페이지가 열렸으면(Steam 찜)
  if (g.status === "soon") return `<span class="btn ghost" aria-disabled="true">${t.soonBtn(kind)}</span>`;
  if (g.status === "testing" && kind === "play") {
    if (t.lang === "ko") return `<a class="btn primary" href="${pre}test/${g.slug}/">${t.joinTest}</a>`;
    const href = `mailto:${SUPPORT}?subject=${encodeURIComponent(t.testerSubject(g.name.en))}&body=${encodeURIComponent(t.testerBody(name))}`;
    return `<a class="btn primary" href="${href}">${t.joinTest}</a>`;
  }
  return "";
}

const FONT_CSS = "https://cdn.jsdelivr.net/gh/wanteddev/wanted-sans@v1.0.3/packages/wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.min.css";
const nameOf = (g, t) => g.name[t.lang] || g.name.en;
const pitchOf = (g, t) => g.pitch[t.lang] || g.pitch.en;
const genreOf = (g, t) => (g.about && (g.about.genre[t.lang] || g.about.genre.en)) || t.cats[groupKey(g)];
const colorOf = (g) => g.color || { tone: "#3a2f4a", ground: "#f1eef3", dark: false };

// "STOVE 출시 · Steam 곧 출시" — 스토어마다 상태가 다르면 하나씩
const storeStates = (g, t) => [{ kind: (g.store && g.store.kind) || "play", status: g.status }, ...((g.store && g.store.also) || [])]
  .map((s) => ({ status: s.status, text: t.lang === "en" ? `${t.status[s.status]} on ${STORES[s.kind]}` : `${STORES[s.kind]} ${t.status[s.status]}` }));
const storeLine = (g, t) => storeStates(g, t).map((s) => s.text).join(" · ");
// 카드의 출시 상태 — 스토어마다 한 줄, 아직 스토어에 없으면 상태만
const badges = (g, t) => (["live", "soon"].includes(g.status) ? storeStates(g, t) : [{ status: g.status, text: t.status[g.status] }])
  .map((s) => `<span class="badge ${s.status}">${s.text}</span>`).join("");

function links(g, t) {
  const out = [];
  if (g.links && g.links.guide) out.push(`<a href="${POLICY_BASE}${g.links.guide[t.lang] || g.links.guide.en}">${t.guide}</a>`);
  if (g.links && g.links.privacy) out.push(`<a href="${POLICY_BASE}${g.links.privacy}">${t.privacy}</a>`);
  return out.length ? `<p class="links">${out.join("")}</p>` : "";
}

const faceOf = (g) => (exists(`assets/${g.slug}/card.webp`) ? `assets/${g.slug}/card.webp` : `assets/${g.slug}/icon.webp`);

// 카드 = 그림 + 이름 + 장르 + 출시 상태만(출시 · 곧 출시는 스토어 이름까지). 누르면 주소가 #<slug> 로 바뀌고 자세한 소개(dialog)가 열린다
const card = (g, t, pre) => `
        <a class="card" href="#${g.slug}" data-cat="${groupKey(g)}" data-slug="${g.slug}" style="--tone:${colorOf(g).tone}">
          <span class="face"><img src="${pre}${faceOf(g)}" alt="" width="640" height="800"></span>
          <b>${esc(nameOf(g, t))}</b>
          <small>${esc(genreOf(g, t))}</small>
          ${badges(g, t)}
        </a>`;

// 자세한 소개 — 카드 그림이 그대로 커지며 이어진다(view transition). 그림 · 영상은 열 때 받는다
function detail(g, t, pre, all) {
  const i = all.indexOf(g);
  const prev = all[(i + all.length - 1) % all.length], next = all[(i + 1) % all.length];
  const c = colorOf(g);
  const wide = exists(`assets/${g.slug}/hero.webp`);
  const nums = [1, 2, 3, 4, 5, 6];
  const screens = nums.map((n) => `assets/${g.slug}/screen-${n}.webp`).filter(exists);
  const phones = nums.map((n) => `assets/${g.slug}/phone-${t.lang}-${n}.webp`).filter(exists);
  const clip = `assets/${g.slug}/clip.mp4`;
  const points = ((g.about && g.about.points) || []).map((p) => p[t.lang] || p.en);
  return `
  <dialog class="detail${c.dark ? " dark" : ""}" data-slug="${g.slug}" aria-label="${esc(nameOf(g, t))}" style="--ground:${c.ground};--tone:${c.tone}">
    <div class="bar">
      <a class="step" href="#${prev.slug}" data-step="-1" aria-label="${t.prev}: ${esc(nameOf(prev, t))}"><i aria-hidden="true">←</i><span>${esc(nameOf(prev, t))}</span></a>
      <a class="step" href="#${next.slug}" data-step="1" aria-label="${t.next}: ${esc(nameOf(next, t))}"><span>${esc(nameOf(next, t))}</span><i aria-hidden="true">→</i></a>
      <button class="close" type="button" aria-label="${t.close}"><i aria-hidden="true">✕</i></button>
    </div>${wide ? `
    <picture class="backdrop">
      <source media="(max-width: 700px)" srcset="${pre}assets/${g.slug}/hero-s.webp">
      <img src="${pre}assets/${g.slug}/hero-m.webp" srcset="${pre}assets/${g.slug}/hero-m.webp 1920w, ${pre}assets/${g.slug}/hero.webp 2880w" sizes="130vw" alt="" loading="lazy">
    </picture>` : ""}
    <div class="wrap top">
      <div class="face"><img src="${pre}${faceOf(g)}" alt="" width="640" height="800" loading="lazy"></div>
      <div class="info">
        <p class="where">${esc(genreOf(g, t))} · ${esc(g.platform)}</p>
        <h2>${esc(nameOf(g, t))}</h2>
        <p class="pitch">${esc(pitchOf(g, t))}</p>
        <div class="actions">${action(g, t, pre)}${alsoActions(g, t)}</div>
        <p class="state">${storeLine(g, t)}</p>
      </div>
    </div>
    <div class="wrap">
      <ul class="points">${points.map(([h, p]) => `
        <li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join("")}
      </ul>${screens.length ? `
      <div class="screens">${exists(clip) ? `
        <video src="${pre}${clip}" muted loop playsinline preload="none" width="720" height="720" aria-label="${esc(nameOf(g, t))}"></video>` : ""}${screens.map((s) => `
        <img src="${pre}${s}" alt="" width="1280" height="720" loading="lazy">`).join("")}
      </div>` : ""}${phones.length ? `
      <div class="phones">${phones.map((s) => `
        <img src="${pre}${s}" alt="" width="540" height="960" loading="lazy">`).join("")}
      </div>` : ""}${!screens.length && !phones.length && !wide && featOf(g, t.lang) ? `
      <img class="feature" src="${pre}${featOf(g, t.lang)}" alt="" width="1024" height="500" loading="lazy">` : ""}
      ${links(g, t)}
    </div>
    <nav class="others" aria-label="${t.others}">
      <div class="wrap">
        <p>${t.others}</p>
        <div>${all.map((o) => `<a href="#${o.slug}"${o === g ? ` aria-current="true"` : ""} title="${esc(nameOf(o, t))}"><img src="${pre}assets/${o.slug}/icon.webp" alt="${esc(nameOf(o, t))}" width="256" height="256" loading="lazy"></a>`).join("")}</div>
      </div>
    </nav>
  </dialog>`;
}

function page(t, pre, selfUrl, otherHref) {
  const lang = t.lang;
  const order = { live: 0, soon: 1, testing: 2, dev: 3 };
  const sorted = [...games].sort((a, b) => GROUPS.indexOf(groupKey(a)) - GROUPS.indexOf(groupKey(b)) || order[a.status] - order[b.status]);
  const count = (s) => games.filter((g) => s.includes(g.status)).length;
  const news = studio.news.slice(0, 4);
  const gName = (slug) => nameOf(bySlug[slug], t);
  const nav = Object.entries(t.nav).map(([k, v]) => `<a href="#${k}">${v}</a>`).join("");
  const cats = ["all", ...GROUPS.filter((k) => sorted.some((g) => groupKey(g) === k))];
  const inCat = (k) => sorted.filter((g) => k === "all" || groupKey(g) === k).length;

  const chars = studio.characters.map((c) => `
    <article class="char ${c.id}">
      <img src="${pre}assets/characters/${c.id}.webp" alt="${esc(c.name[lang])}" loading="lazy">
      <div>
        <h3>${esc(c.name[lang])}</h3>
        <p class="role">${esc(c.role[lang])}</p>
        <p>${ageFill(esc(c.bio[lang]), c.born)}</p>
        <p class="appears">${t.appearsIn} ${c.games.filter((s) => bySlug[s]).map((s) => `<a href="#${s}">${esc(gName(s))}</a>`).join(" ")}</p>
      </div>
    </article>`).join("");

  const newsItems = news.map((n) => `
        <li>
          ${exists(`assets/${n.game}/icon.webp`) ? `<img src="${pre}assets/${n.game}/icon.webp" alt="" width="72" height="72" loading="lazy">` : "<span></span>"}
          <div>
            <h3>${bySlug[n.game] ? `<a href="#${n.game}">${esc(n.title[lang])}</a>` : esc(n.title[lang])}</h3>
            <p>${esc(n.text[lang])}</p>
          </div>
          <time datetime="${n.date}">${t.dateFmt(n.date)}</time>
        </li>`).join("");

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t.title}</title>
<meta name="description" content="${esc(t.desc)}">
<meta name="theme-color" content="#17121f">
<link rel="canonical" href="${selfUrl}">
<link rel="alternate" hreflang="en" href="${DOMAIN}">
<link rel="alternate" hreflang="ko" href="${DOMAIN}ko/">
<link rel="alternate" hreflang="x-default" href="${DOMAIN}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.desc)}">
<meta property="og:image" content="${DOMAIN}assets/brand/og.jpg">
<meta property="og:url" content="${selfUrl}">
<link rel="icon" href="${pre}assets/brand/lee4family-symbol.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${pre}assets/brand/apple-touch-icon.png">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="${FONT_CSS}">
<link rel="stylesheet" href="${pre}assets/home.css">
</head>
<body>
  <header class="nav">
    <a href="${pre || "./"}" class="logo"><picture><source media="(max-width: 700px)" srcset="${pre}assets/brand/lee4family-symbol.svg"><img src="${pre}assets/brand/lee4family-horizontal-dark.svg" alt="Lee4Family"></picture></a>
    <nav aria-label="main">${nav}</nav>
    <a class="lang" href="${otherHref}" hreflang="${lang === "en" ? "ko" : "en"}" title="${t.other}">${t.otherShort}</a>
  </header>

  <main>
  <section class="banner">
    <picture><source media="(max-width: 700px)" srcset="${pre}assets/brand/banner-s.webp"><img src="${pre}assets/brand/banner.webp" width="2560" height="800" alt="" fetchpriority="high"></picture>
    <div class="wrap">
      <h1>${t.hero}</h1>
      <p>${t.heroSub}</p>
    </div>
  </section>

  <section class="shelf" id="games">
    <div class="wrap">
      <div class="cats" role="group" aria-label="${t.games}">${cats.map((k) => `
        <button type="button" data-cat="${k}" aria-pressed="${k === "all"}">${t.cats[k]} <span>${inCat(k)}</span></button>`).join("")}
      </div>
      <div class="cards">${GROUPS.map((k) => `
        <div class="tile" data-tile="${k}" hidden><h2>${t.groups[k][0]}</h2><p>${t.groups[k][1]}</p></div>`).join("")}${sorted.map((g) => card(g, t, pre)).join("")}
      </div>
    </div>
  </section>

  <section class="chars" id="characters" aria-label="${t.characters}">${chars}
  </section>

  <section class="studio" id="studio">
    <div class="wrap">
      <h2>${t.studio}</h2>
      <p class="lead">${t.studioText}</p>
      <dl class="stats">
        <div><dt>${t.stats.live}</dt><dd>${count(["live"])}</dd></div>
        <div><dt>${t.stats.testing}</dt><dd>${count(["testing", "soon"])}</dd></div>
        <div><dt>${t.stats.dev}</dt><dd>${count(["dev"])}</dd></div>
      </dl>
      <ul class="pillars">${t.pillars.map(([h, p]) => `
        <li><h3>${h}</h3><p>${p}</p></li>`).join("")}
      </ul>
    </div>
  </section>

  <section class="news" id="news">
    <div class="wrap">
      <h2>${t.news}</h2>
      <ul>${newsItems}
      </ul>
    </div>
  </section>

  <section class="band">
    <div class="wrap">
      <div><h2>${t.band}</h2><p>${t.bandSub}</p></div>
      <a class="btn primary" href="${t.bandHref(pre)}">${t.bandBtn}</a>
    </div>
  </section>
  </main>

  <footer>
    <div class="wrap">
      <div>
        <img src="${pre}assets/brand/lee4family-horizontal-dark.svg" alt="Lee4Family" width="170" height="40">
        <p>${t.desc}</p>
      </div>
      <div>
        <a href="mailto:${SUPPORT}">${SUPPORT}</a>
        <a href="${POLICY_BASE}">${t.policies}</a>
        <a href="${otherHref}" hreflang="${lang === "en" ? "ko" : "en"}">${t.other}</a>
      </div>
      <p class="copy">© ${new Date().getFullYear()} Lee4Family</p>
    </div>
  </footer>
${sorted.map((g) => detail(g, t, pre, sorted)).join("")}
<script src="${pre}assets/home.js"></script>
</body>
</html>
`;
}

// ---------- 비공개 테스트 안내 (지인용, 한국어) ----------
// test/        = 테스트 중 게임 모음 — 카톡으로 이 주소 하나. 한 게임만 가리키려면 test/#<slug>.
// test/<slug>/ = 게임 하나만의 테스트 요청 페이지 — 새 게임 첫 비공개 테스트 때 보낸다(HQ 스킬 tester-page).
//                status testing 이면 요청 페이지, live 가 되면 같은 주소가 "출시했어요" 로 바뀐다(예전 카톡 링크가 살아 있게).
// 큰 버튼 = 스토어 링크(폰에서 Play 앱이 열리고 "테스터 되기"가 보인다), 작은 링크 = 웹 참여(안 열릴 때 · PC).
const storeUrl = (g) => `https://play.google.com/store/apps/details?id=${g.package}`;
const optInUrl = (g) => `https://play.google.com/apps/testing/${g.package}`;
const koName = (g) => g.name.ko || g.name.en;
const koPitch = (g) => g.pitch.ko || g.pitch.en;
const featureFile = (g) => {
  for (const l of ["ko", "en"]) if (exists(`assets/${g.slug}/feature-${l}.webp`)) return `assets/${g.slug}/feature-${l}.webp`;
  return "";
};

function tlHead(pre, { title, desc, url, image }) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="robots" content="noindex">
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${image}">
<meta property="og:url" content="${url}">
<link rel="icon" href="${pre}assets/brand/lee4family-symbol.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${pre}assets/brand/apple-touch-icon.png">
<meta name="theme-color" content="#17121f">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="${FONT_CSS}">
<link rel="stylesheet" href="${pre}assets/site.css">
</head>
<body class="tl">
  <header class="top">
    <a href="${pre}ko/" class="logo"><img src="${pre}assets/brand/lee4family-horizontal-dark.svg" alt="Lee4Family" height="36"></a>
  </header>
  <main>`;
}

function tlFoot(pre, extra, live) {
  return `
    <div class="faq">
      ${live ? "" : `<p><b>"앱을 찾을 수 없음"이 떠요</b> — 아직 명단에 안 들어간 거예요. 카톡으로 알려 주세요.</p>`}
      <p><b>카톡 안에서 안 열려요</b> — 오른쪽 위 ⋮ → "다른 브라우저로 열기"(크롬).</p>
      <p><b>불편한 점 · 버그</b> — 카톡이나 <a href="mailto:${SUPPORT}">${SUPPORT}</a> 로 아무 때나.</p>
    </div>
  </main>
  <footer>
    <p>${extra ? `${extra} · ` : ""}<a href="${pre}ko/">Lee4Family 게임 전체 보기</a> · <a href="${POLICY_BASE}">개인정보처리방침</a></p>
  </footer>
</body>
</html>
`;
}

const STEPS = `
    <ol class="steps">
      <li><b>구글 계정 알려 주기</b> — 폰 플레이 스토어에 쓰는 Gmail 주소를 카톡으로. 명단에 넣어야 열려요(한 번이면 돼요).</li>
      <li><b>플레이 스토어에서 열기</b> → <b>테스터 되기</b> → <b>설치</b></li>
      <li><b>14일 동안 지우지 말기</b> — 구글 출시 조건이 "테스터 12명 · 14일"이에요. 가끔 켜 주면 더 좋아요.</li>
    </ol>`;

const testButtons = (g) => `<a class="btn primary wide" href="${storeUrl(g)}" rel="noopener">플레이 스토어에서 열기</a>
        <p class="small">안 열리면 → <a href="${optInUrl(g)}" rel="noopener">웹에서 테스터 되기</a></p>`;
const liveButton = (g) => `<a class="btn wide outline" href="${storeUrl(g)}" rel="noopener">설치하고 별점 남기기</a>`;

function testPage(testing, live) {
  const pre = "../";
  const icon = (g) => (exists(`assets/${g.slug}/icon.webp`) ? `<img class="icon" src="${pre}assets/${g.slug}/icon.webp" alt="" width="56" height="56">` : `<span class="icon"></span>`);
  const row = (g, buttons) => `
      <li class="game" id="${g.slug}">
        <div class="head">${icon(g)}<div><h3>${esc(koName(g))}</h3><p>${esc(koPitch(g))}</p></div></div>
        ${buttons}
      </li>`;
  return `${tlHead(pre, {
    title: "Lee4Family 비공개 테스트",
    desc: testing.length ? `게임 ${testing.length}개 테스트 중 — 폰에서 열고 "테스터 되기"만 누르면 돼요.` : "지금은 테스트 중인 게임이 없어요. 출시한 게임을 만나 보세요.",
    url: `${DOMAIN}test/`, image: `${DOMAIN}assets/brand/og.jpg`,
  })}
    <h1>비공개 테스트</h1>
    <p class="lead">Lee4Family 의 새 게임을 먼저 해 보고 의견을 들려주세요. 고마워요!</p>${testing.length ? `${STEPS}
    <h2>테스트 중</h2>
    <ul class="games">${testing.map((g) => row(g, testButtons(g))).join("")}
    </ul>` : `
    <p class="notice"><b>지금은 테스트 중인 게임이 없어요.</b> 새 게임이 준비되면 여기에 올라와요.</p>`}
    ${live.length ? `<h2>출시했어요</h2>
    <p class="sub">테스트해 주신 덕분이에요. 별점 · 리뷰 하나가 큰 힘이 돼요.</p>
    <ul class="games">${live.map((g) => row(g, liveButton(g))).join("")}
    </ul>
    <p class="notice"><b>출시한 게임은 테스트 앱을 지우셔도 돼요.</b> 계속 하실 분은 그대로 두면 정식판으로 업데이트돼요.${testing.length ? ` 위 "테스트 중" 게임은 아직 14일 동안 지우지 말아 주세요.` : ""}</p>` : ""}${tlFoot(pre, "", !testing.length)}`;
}

// 출시한 게임 페이지에 붙는 것 — games.json 선택 칸 `launch`: { "since", "note": { "ko" } } · `art.shots`(스크린샷 → assets/<slug>/shot-N.webp)
function launchBlock(g, pre, testing) {
  const note = g.launch && g.launch.note && (g.launch.note.ko || g.launch.note.en);
  const shots = (g.art.shots || []).map((_, i) => `assets/${g.slug}/shot-${i + 1}.webp`).filter(exists);
  const others = testing.filter((t) => t.slug !== g.slug);
  return `${note ? `
    <h2>이렇게 바뀌었어요</h2>
    <p class="lead">${esc(note)}</p>` : ""}${shots.length ? `
    <div class="shots">${shots.map((s) => `<img src="${pre}${s}" alt="" width="540" height="960" loading="lazy">`).join("")}</div>` : ""}
    ${liveButton(g)}
    <p class="notice"><b>테스트 앱은 이제 지우셔도 돼요.</b> ${esc(koName(g))} 테스트는 끝났어요 — 계속 하실 분은 그대로 두면 정식판으로 업데이트돼요.${others.length ? `<br><b>아직 테스트 중인 게임은 지우지 말아 주세요:</b> ${others.map((t) => `<a href="${pre}test/#${t.slug}">${esc(koName(t))}</a>`).join(" · ")} — 14일 동안 깔려 있어야 출시할 수 있어요.` : ""}</p>`;
}

// 보류한 게임 — 예전에 카톡으로 보낸 요청 링크가 살아 있게 "마쳤어요" 한 장만
function shelvedTestPage(g) {
  const pre = "../../";
  const name = koName(g);
  return `${tlHead(pre, {
    title: `${name} 테스트를 마쳤어요 — Lee4Family`,
    desc: "테스트해 주셔서 고마워요.",
    url: `${DOMAIN}test/${g.slug}/`, image: `${DOMAIN}assets/brand/og.jpg`,
  })}
    <h1>${esc(name)}</h1>
    <p class="lead"><b>테스트를 마쳤어요.</b> 해 봐 주셔서 정말 고마워요. 이 게임은 출시를 잠시 미루기로 했어요.</p>
    <p class="notice"><b>테스트 앱은 이제 지우셔도 돼요.</b></p>${tlFoot(pre, `<a href="${pre}test/">출시한 게임 보기</a>`, true)}`;
}

// 게임 하나 — games.json 의 선택 칸 `test`: { "since": "YYYY-MM-DD", "focus": { "ko": ["봐 줬으면 하는 것", …] } }
function gameTestPage(g, testing = []) {
  const pre = "../../";
  const feat = featureFile(g);
  const isLive = g.status === "live";
  const focus = (g.test && g.test.focus && (g.test.focus.ko || g.test.focus.en)) || [];
  const guide = g.links.guide ? `${POLICY_BASE}${g.links.guide.ko || g.links.guide.en}` : "";
  const name = koName(g);
  const body = isLive
    ? `
    <p class="lead"><b>출시했어요!</b> 테스트해 주셔서 정말 고마워요. 덕분에 이제 누구나 받을 수 있어요 — 별점 · 리뷰 하나가 큰 힘이 돼요.</p>${launchBlock(g, pre, testing)}`
    : `
    <p class="lead">새 게임을 만들었어요. 출시 전에 먼저 해 보고 의견을 들려주세요!</p>${STEPS}
    <div class="cta">${testButtons(g)}</div>
    ${focus.length ? `<h2>이번에 봐 줬으면 하는 것</h2>
    <ul class="focus">${focus.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}`;
  return `${tlHead(pre, {
    title: isLive ? `${name} — 출시했어요 · Lee4Family` : `${name} 비공개 테스트 — Lee4Family`,
    desc: isLive ? koPitch(g) : `${koPitch(g)} 출시 전에 먼저 해 봐 주세요!`,
    url: `${DOMAIN}test/${g.slug}/`, image: feat ? `${DOMAIN}${feat}` : `${DOMAIN}assets/brand/og.jpg`,
  })}
    <article class="hero-game">
      ${feat ? `<img class="feature" src="${pre}${feat}" alt="" width="1024" height="500">` : ""}
      <div class="head">
        ${exists(`assets/${g.slug}/icon.webp`) ? `<img class="icon" src="${pre}assets/${g.slug}/icon.webp" alt="" width="64" height="64">` : ""}
        <div>
          <h1>${esc(name)}</h1>
          <span class="chip ${g.status}">${isLive ? "출시" : "비공개 테스트"} · ${esc(g.platform)}</span>
        </div>
      </div>
      <p class="pitch">${esc(koPitch(g))}</p>
    </article>${body}${tlFoot(pre, [
      guide ? `<a href="${guide}">플레이 안내</a>` : "",
      `<a href="${pre}test/">다른 테스트 게임</a>`,
    ].filter(Boolean).join(" · "), isLive)}`;
}

function buildTestPages() {
  const play = (g) => g.package && (!g.store || g.store.kind === "play");
  const testing = games.filter((g) => g.status === "testing" && play(g));
  const live = games.filter((g) => g.status === "live" && play(g));
  fs.mkdirSync(path.join(SITE, "test"), { recursive: true });
  fs.writeFileSync(path.join(SITE, "test", "index.html"), testPage(testing, live));
  const made = [];
  for (const g of [...testing, ...live]) {
    fs.mkdirSync(path.join(SITE, "test", g.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE, "test", g.slug, "index.html"), gameTestPage(g, testing));
    made.push(g.slug);
  }
  for (const g of shelved) {
    fs.mkdirSync(path.join(SITE, "test", g.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE, "test", g.slug, "index.html"), shelvedTestPage(g));
    made.push(`${g.slug}(보류)`);
  }
  return made;
}

// ---------- 앱이 받아 가는 공개 목록 (games.json → https://lee4family.com/games.json) ----------
// 게임 안 "다른 게임" 칸(JReleaseKit 교차 홍보 위젯)이 받아 간다 — 새 게임이 출시되면 이미 깔린 게임들도 업데이트 없이 보인다.
// 넣는 것: status live + 공개 스토어 링크가 하나라도 있는 게임만(비공개 테스트 · 심의 중 링크는 넣지 않는다).
// 스토어 링크: store.play(없으면 kind play + package 로 만든다) · store.appstore(iOS 앱 링크, 직접 적는다).
// 모양을 바꾸면 version 을 올린다 — 이미 깔린 게임은 모르는 version 이면 빌드에 넣은 목록을 쓴다.
const FEED_VERSION = 1;

function feedLinks(g) {
  const s = g.store || {};
  const out = {};
  const play = s.play || ((s.kind || "play") === "play" && g.package ? `https://play.google.com/store/apps/details?id=${g.package}` : "");
  if (play) out.play = play;
  if (s.appstore) out.appstore = s.appstore;
  return out;
}

function buildFeed() {
  const list = [];
  for (const g of games) {
    if (g.status !== "live") continue;
    const store = feedLinks(g);
    if (!Object.keys(store).length) continue;
    const iconPng = `assets/${g.slug}/icon.png`;
    if (!exists(iconPng)) console.warn(`games.json: ${g.slug} 의 ${iconPng} 없음 — node tools/build.js --art 로 만든다`);
    // 등급(콘텐츠 등급의 최소 나이) — 전체이용가보다 높은 게임만 data/games.json 에 적는다, 없으면 3(전체이용가).
    // 앱은 자기 등급보다 높은 게임을 숨긴다(홍보 게임 등급이 앱 등급에 맞아야, Play 광고 정책)
    list.push({
      id: g.slug,
      rating: typeof g.rating === "number" ? g.rating : 3,
      status: g.status,
      package: g.package || "",
      name: { en: g.name.en, ko: g.name.ko || g.name.en },
      pitch: { en: g.pitch.en, ko: g.pitch.ko || g.pitch.en },
      icon: exists(iconPng) ? `${DOMAIN}${iconPng}` : "",
      store,
    });
  }
  const feed = { version: FEED_VERSION, studio: "Lee4Family", games: list };
  const file = path.join(SITE, "games.json");
  const text = JSON.stringify(feed, null, 2) + "\n";
  // 내용이 같으면 쓰지 않는다(빌드만 돌려도 diff 가 생기지 않게)
  if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== text) fs.writeFileSync(file, text);
  return list.map((g) => g.id);
}

(async () => {
  if (process.argv.some((a) => a === "--art" || a.startsWith("--art="))) await buildArt();
  const feed = buildFeed();
  console.log(`games.json(앱 교차 홍보) — ${feed.length ? feed.join(" · ") : "없음"}`);
  fs.writeFileSync(path.join(SITE, "index.html"), page(T.en, "", DOMAIN, "ko/"));
  fs.mkdirSync(path.join(SITE, "ko"), { recursive: true });
  fs.writeFileSync(path.join(SITE, "ko", "index.html"), page(T.ko, "../", `${DOMAIN}ko/`, "../"));
  const made = buildTestPages();
  console.log(`index.html · ko/index.html · test/index.html — 게임 ${games.length}개`);
  console.log(`test/<slug>/ — ${made.join(" · ")}`);
})();
