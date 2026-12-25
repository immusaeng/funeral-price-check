# AI가 말한 장례식장, 빈소 값은 얼마일까

부고를 받은 가족이 AI가 말한 장례식장의 빈소 임대료를 정부 공개 가격으로 확인하는 웹페이지입니다.

- AI 답변: [GenRank.com](https://www.genrank.com) API (출처: GenRank.com)
- 시설·가격: 보건복지부 「전국 장사시설 및 장례용품 가격정보」 2026-11-17 ([data.go.kr 15178866](https://www.data.go.kr/data/15178866/fileData.do), 파일 내려받기)

## 실행

Node.js 24 이상. 설치할 패키지는 없습니다.

1. `.env.example`을 `.env`로 복사하고 GenRank API 키를 넣습니다.
2. `node web/import-data.mjs` : 공공데이터 파일을 `data/funeral`에 준비합니다.
3. `node collect.mjs` : GenRank 답변과 주간 기록을 `data`에 쌓습니다. 약 2분, 질문 읽기 약 100회.
4. `node web/build.mjs` : `web/site`에 지역별·장례식장별 정적 페이지와 공유 그림을 만듭니다(공유 그림은 Chrome이 있을 때). 배포 주소가 있으면 `SITE_URL` 환경변수로 넘깁니다.

`web/site` 폴더를 그대로 정적 호스팅에 올리면 됩니다. Windows에서는 `register.ps1`로 매주 월요일 자동 갱신을 등록합니다.

## 화면

- 첫 화면: 이름 검색, 내 위치에서 가까운 지역, 빈소 임대료 범위
- 지역·장례식장 페이지: 전화, 길찾기, 가족에게 보내기, 호실별 가격
- 새 자료를 받지 못하면 이전 화면을 유지하고 실패한 단계와 날짜를 알립니다

## 쓴 GenRank.com API 경로

- `GET /api/v2/regions`
- `GET /api/v2/questions/results`
- `GET /api/v2/questions/{slug}/history`

## 한계

- 가격 파일에 시설 주소가 없어 이름으로 연결합니다. 동명 시설의 가격은 보여 주지 않습니다.
- 임대료의 기간(하루·12시간·1시간)은 파일의 문구와 금액으로 추정합니다.
- 지역 밖에서 이름이 같은 곳은 화면에 표시합니다. 같은 곳인지 확인이 필요합니다.
- 총 장례비용은 계산하지 않습니다.

## 배포 (GitHub Pages)

1. 빈 공개 저장소를 만듭니다.
2. `.\publish.ps1 https://github.com/<계정>/<저장소>`
3. 저장소 Settings → Pages → Source 를 **GitHub Actions** 로 바꾼 뒤, Actions 탭에서 `pages` 를 실행합니다.
4. 주간 자동 갱신을 쓰려면 Settings → Secrets and variables → Actions 에 `GENRANK_API_KEY` 를 넣습니다.
