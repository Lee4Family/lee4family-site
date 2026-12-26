# lee4family-site

Lee4Family 게임 소개 사이트 — https://lee4family.com (GitHub Pages, 공개 저장소).

- 정본 = `data/games.json` (게임 이름 · 한 줄 소개 · 상태 · 그림 경로 · 링크). 고친 뒤 `node tools/build.js` → `index.html`(영어) · `ko/index.html`(한국어) · `test/`(아래).
- 메인 페이지(스타일 `assets/home.css` · 움직임 `assets/home.js`, 글꼴 Wanted Sans) = 게임 카드 진열장(카테고리 전체 · PC · 모바일 · 퍼즐, 순서도 **PC → 모바일 → 퍼즐** — 사용자 2026-12-05 "퍼즐이 앞에 있으면 양산형 퍼즐 스튜디오 같다", 퍼즐 = `genre: "puzzle"`) — **카드에는 그림 · 이름 · 장르 · 출시 상태만, 자세한 소개는 눌러야 열린다**(사용자 2026-12-15 "한 게임의 정보를 펼치지 말고 카드로"). 소개 주소 = `#<slug>`(카톡으로 바로 열 수 있다), 카테고리 = `#games-pc` 꼴. 카드 · 소개 칸의 뜻 = `data/games.json` `_note` · 캐릭터 · 스튜디오(숫자는 games.json 상태에서 셈) · 소식 · 테스터 띠 · 바닥. 캐릭터 · 소식 정본 = `data/studio.json` — **소식은 사실만**(날짜 = HQ `Projects/README.md` 기록), 최근 것이 위, 메인에는 4개. 한국어판 "테스트 참여" = `test/<slug>/`, 영어판 = 메일 신청.
- 그림을 다시 뽑을 때만 `node tools/build.js --art`(한 게임만 = `--art=<slug>,…`, 캐릭터 = `characters`, 로고 = `brand`. 영상은 ffmpeg 필요) — 프로젝트 루트(이 저장소의 부모 폴더)의 게임 저장소에서 스토어 그림을 읽어 `assets/<slug>/*.webp`(+ 앱용 `icon.png`) 로 줄인다. 로고는 `JProject-HQ/Brand/logo`. sharp 는 `SHARP_DIR` → 이 저장소 → 게임 저장소들의 `Tools/Art/node_modules` 순으로 찾는다. `--art` 는 `assets/brand/*.png` 도 다시 만들어 sharp 판에 따라 바이트만 바뀔 수 있다 — 로고를 안 바꿨으면 그 둘은 `git checkout` 으로 되돌린다.
- 상태(`status`): `live` = Google Play 링크 · `soon` = 출시 예정(심의 중 · Steam "출시 예정" 페이지 — `store.url` 이 있으면 "Steam 에서 찜하기" 버튼) · `testing` = 비공개 테스트(테스터 신청 메일 버튼) · `dev` = 개발 중 · `shelved` = 보류(메인 · 테스트 목록 · 앱 교차 홍보에서 빠지고 `test/<slug>/` 만 "테스트를 마쳤어요"로 남는다 — `studio.json` 의 캐릭터 `games` · 소식에서도 뺀다). 스토어마다 상태가 다르면 `store.also: [{ kind, url, status }]` — 버튼이 하나씩 더 붙는다(예: STOVE 출시 + Steam 찜하기). 상태가 바뀌면 HQ 가 이 파일을 고치고 빌드해 커밋한다.
- **비공개 테스트 안내(지인용, 한국어, `noindex`)**:
  - `test/` = 테스트 중 게임 모음(`status: testing`) + 출시작 별점 부탁. 한 게임 강조 = `test/#<slug>`.
  - `test/<slug>/` = 게임 하나만의 테스트 요청 페이지 — 새 게임 첫 비공개 테스트 때 카톡으로 보낸다(HQ 스킬 `tester-page`). 카톡 미리보기 그림 = 그 게임 피처 그래픽. 그 게임이 `live` 가 되면 같은 주소가 "출시했어요 · 별점 부탁"으로 바뀐다(예전 링크가 살아 있게).
  - 선택 칸 `test`: `{ "since": "YYYY-MM-DD", "focus": { "ko": ["이번에 봐 줬으면 하는 것", …] } }` — 요청 페이지에 목록으로 나온다.
- **`games.json`(루트, 빌드가 만든다) = 게임 안 "다른 게임" 칸이 받아 가는 공개 목록** — https://lee4family.com/games.json. `status: live` 이고 스토어 링크가 있는 게임만(id · `rating`(콘텐츠 등급의 최소 나이 — 기본 3 = 전체이용가, **전체이용가보다 높은 게임만 `data/games.json` 에 적는다**(지금 legion-hand 10). 앱은 자기 등급보다 높은 게임을 숨긴다. 타깃 연령 13세 이상과는 다른 값) · package · 이름 · 한 줄 · `icon`(png 192, `assets/<slug>/icon.png` — 게임이 webp 를 못 읽는다) · `store.play` · `store.appstore`). 게임을 `live` 로 바꾸고 빌드하면 이미 깔린 게임들에도 뜬다. 모양을 바꾸면 `build.js` 의 `FEED_VERSION` 을 올린다(깔린 게임은 모르는 판이면 빌드에 넣은 목록을 쓴다). iOS 링크는 `data/games.json` 의 `store.appstore` 에 직접.
- `app-ads.txt` = AdMob 앱 확인 파일(도메인 루트여야 한다). `CNAME` = 사용자 도메인.
- 처리방침 · 플레이 안내는 여기 말고 `lee4family-policies` 저장소(`jeddli.github.io/lee4family-policies/`).
- 관리 = JProject-HQ (`Stores/README.md` "웹사이트").
