// 모든 화면 공용: 수집 실패 안내, 가족에게 보내기, 첫 화면의 검색·내 위치
const $ = id => document.getElementById(id);
const root = document.body.dataset.root || '';

fetch(root + 'status.json', { cache: 'no-store' }).then(r => r.json()).then(s => {
  if (s.ok || !$('fail')) return;
  $('fail').textContent = `${s.date}에 ${s.reason}에 실패했습니다. 지금 보이는 것은 이전에 받은 자료입니다. 측정 주를 확인하고 전화로 다시 확인하세요.`;
  $('fail').hidden = false;
}).catch(() => {});

document.addEventListener('click', async e => {
  const b = e.target.closest('button[data-share]');
  if (!b) return;
  const url = new URL(b.dataset.url, location.href).href, text = b.dataset.share;
  try {
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(text + '\n' + url); b.textContent = '복사했습니다'; }
  } catch (err) {
    if (err.name !== 'AbortError') prompt('아래 내용을 복사해 보내세요', text + ' ' + url);
  }
});

if (document.body.dataset.region) try { localStorage.setItem('region', document.body.dataset.region); } catch {}

if ($('q')) {
  const data = JSON.parse($('data').textContent);
  const link = (href, text) => { const a = document.createElement('a'); a.href = href; a.textContent = text; return a; };
  const show = r => {
    $('gap').replaceChildren(`${r.name} 빈소 하루 임대료 `, Object.assign(document.createElement('strong'), { textContent: r.range }), ' ', link(r.slug + '.html', `${r.name} 장례식장 보기`));
  };
  $('q').addEventListener('input', () => {
    const v = $('q').value.replace(/\s/g, '');
    const hit = v ? [...data.regions.filter(r => r.name.replace(/\s/g, '').includes(v)).map(r => link(r.slug + '.html', r.name + ' 지역')),
      ...data.homes.filter(h => (h[0] + h[2]).replace(/\s/g, '').includes(v)).map(h => link('h/' + h[1] + '.html', h[0]))].slice(0, 8) : [];
    $('hits').replaceChildren(...(v && !hit.length ? [Object.assign(document.createElement('p'), { className: 'none', textContent: '맞는 지역이나 장례식장이 없습니다. 아래 전체 지역에서 골라 주세요.' })] : hit));
  });
  $('near').addEventListener('click', () => {
    const fail = () => { $('gap').textContent = '위치를 읽지 못했습니다. 지역 이름을 검색해 주세요.'; };
    if (!navigator.geolocation) return fail();
    $('gap').textContent = '위치를 확인하는 중입니다.';
    navigator.geolocation.getCurrentPosition(p => {
      const d = r => (r.lat - p.coords.latitude) ** 2 + ((r.lon - p.coords.longitude) * .8) ** 2;
      show(data.regions.filter(r => r.lat).sort((a, b) => d(a) - d(b))[0]);
    }, fail, { timeout: 8000 });
  });
  let last; try { last = data.regions.find(r => r.slug === localStorage.getItem('region')); } catch {}
  if (last) { $('last').replaceChildren('지난번에 본 곳: ', link(last.slug + '.html', last.name)); $('last').hidden = false; }
}
