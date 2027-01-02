// 페이지마다 다른 제목, 설명, 공유 그림(og:image)을 정하는 곳. build.mjs가 1,179쪽을 만들 때 쪽마다 한 번씩 부른다
// 겹치는 제목이나 같은 공유 그림이 하나라도 있으면 verify.mjs가 실패한다
import { esc } from './compare.mjs';

// 화면 종류마다 [제목, 설명, 공유 그림]
export const META = {
  // 첫 화면 /
  home: ({ n, pub }) => [
    '모실 곳: 고인 주소로 확인하는 봉안당과 수목장',
    `AI가 권한 봉안당과 수목장 ${n}곳이 새로 모실 수 있는 곳인지 고인 주소로 확인합니다. 공설 ${pub}곳의 사는 곳 조건과 사용료, 화장 요금을 함께 봅니다.`,
    'og/index.jpg'],
  // 빈소 비교 /binso.html
  binso: ({ known }) => [
    '빈소 정하기: 장례식장 세 곳을 나란히, 가족이 함께',
    `장례식장 세 곳의 빈소 비용과 조문객 주차, AI가 한 말을 나란히 놓고, 가족이 한 곳씩 나눠 전화해 들은 답을 함께 봅니다. 전국에서 ${known}입니다.`,
    'og/binso.jpg'],
  // AI 답과 정부 자료 /check.html
  check: ({ lead, odd }) => [
    'AI 답과 정부 자료를 나란히: 장례식장과 모실 곳',
    `${lead}. AI가 말한 빈소료와 주차 숫자는 ${odd}이 정부 자료와 다릅니다.`,
    'og/check.jpg'],
  // 지역 비교 /{지역}.html
  region: ({ slug, name, count, models }) => [
    `${name} 장례식장 비교: 빈소 비용, AI가 한 말, 주차`,
    `${name} 장례식장 ${count}곳의 빈소 비용, AI가 한 말, 주차와 편의시설을 나란히 비교합니다. AI ${models}개의 답과 보건복지부 공개 가격을 함께 봅니다.`,
    `og/${slug}.jpg`],
  // 질문 하나에 AI마다 한 답 /q/{지역}.html
  question: ({ slug, asked, models, count, week }) => [
    `“${asked}” AI ${models}개가 말한 장례식장`,
    `“${asked}”에 AI ${models}개가 ${count} ${week} 주 측정.`,
    `og/q-${slug}.jpg`],
  // AI가 권한 봉안당·수목장 한 곳 /p/{열쇠}.html
  place: ({ key, name, area, state, c }) => [
    `${name}: 새로 모실 수 있나, 전화로 물을 말`,
    `${name}(${area}). ${state}. 최근 4주 AI 답 ${c}개가 꼽은 곳입니다. 고인 주소로 되는지, 값과 전화번호, AI가 한 말을 봅니다.`,
    `og/p-${key}.jpg`],
  // 장례식장 한 곳 /h/{번호}.html
  hall: ({ key, name, addr, money, park }) => [
    `${name} ${money || '빈소 정보'}, 주차, AI가 한 말`,
    `${addr}. ${money || '빈소 하루 요금은 공개 자료에서 확인하지 못했습니다'}. ${park}. 보건복지부 2026-11-17 자료.`,
    `og/${key}.jpg`],
};

// <head> 한 벌. up: 하위 폴더의 화면이면 '../'
export const head = ({ site, file, up, title, desc, image }) => {
  const url = `${site}/${file === 'index.html' ? '' : file}`;
  return `<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="모실 곳">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${site}/${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${url}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8'%3E%3Cpath d='M2.6.6h2.8v6.8H2.6z' fill='%231a1613'/%3E%3Crect x='1.5' y='1.3' width='5' height='5.4' rx='1.7' fill='%23e9a23b'/%3E%3C/svg%3E">
<link rel="preload" href="${up}look/pretendard.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${up}look/hahmlet.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}style.css">
<link rel="stylesheet" href="${up}phone.css" media="(max-width:759px)">
</head>`;
};
