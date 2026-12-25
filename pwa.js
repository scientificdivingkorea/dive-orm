// 웹앱 기능: 자동 업데이트 · 오프라인 · 전체 백업/불러오기 · 설치 안내
(function () {
  'use strict';
  var PENDING = 'dive-all:pending';

  // ── 1) 불러오기 예약분 적용 (앱 본문이 저장소를 읽기 전에 실행) ─────────────
  function safeParse(t, d) { try { var v = JSON.parse(t); return v == null ? d : v; } catch (e) { return d; } }
  function mergeAll(data) {
    var n = { orm: 0, log: 0, pay: 0 };
    Object.keys(data || {}).forEach(function (k) {
      var v = data[k];
      if (typeof v !== 'string') return;
      if (k.indexOf('dive-orm:') === 0 && k !== 'dive-orm:last' && k !== 'dive-orm:open') {
        if (localStorage.getItem(k) == null) {
          // backups made before 저장하기 existed have no done flag: a filled-in record counts as saved
          var x = safeParse(v, null);
          if (x && x.id && !x.done && ((x.gar && Object.keys(x.gar).length) || (x.meta && (x.meta.site || x.meta.project)) || x.memo || x.signer)) { x.done = x.u || Date.now(); v = JSON.stringify(x); }
          localStorage.setItem(k, v); n.orm++;
        }
      } else if (k === 'dive-log:v1') {
        var cur = safeParse(localStorage.getItem(k), { logs: [], cur: null });
        var inc = safeParse(v, { logs: [] });
        cur.logs = cur.logs || [];
        var ids = {};
        cur.logs.forEach(function (l) { ids[l.id] = 1; });
        (inc.logs || []).forEach(function (l) {
          if (!l || !l.id || ids[l.id]) return;
          if (!l.done && (l.tin || l.tout || l.diver || l.buddy || l.maxd || l.site || l.sigD || l.sigB || (Array.isArray(l.ex) && l.ex.length))) l.done = l.u || Date.now();
          cur.logs.push(l); ids[l.id] = 1; n.log++;
        });
        localStorage.setItem(k, JSON.stringify(cur));
      } else if (k === 'dive-pay:v1') {
        var cp = safeParse(localStorage.getItem(k), { rates: {}, items: {} });
        var ip = safeParse(v, {});
        ['rates', 'items', 'sales', 'orgs'].forEach(function (f) {
          cp[f] = cp[f] || {};
          Object.keys(ip[f] || {}).forEach(function (id) { if (!(id in cp[f])) { cp[f][id] = ip[f][id]; if (f === 'items') n.pay++; } });
        });
        localStorage.setItem(k, JSON.stringify(cp));
      }
    });
    return n;
  }
  try {
    var pend = sessionStorage.getItem(PENDING);
    if (pend) {
      sessionStorage.removeItem(PENDING);
      var r = mergeAll(safeParse(pend, {}));
      sessionStorage.setItem('dive-all:done', '전체 백업을 합쳤습니다 · 위험 관리 ' + r.orm + '건 · 로그 ' + r.log + '건 · 급여 ' + r.pay + '건 추가');
    }
  } catch (e) {}

  // ── 2) 서비스 워커 (오프라인 + 항상 최신) ───────────────────────────────
  var inClaude = /claude\.ai$|claudeusercontent/.test(location.hostname);
  if ('serviceWorker' in navigator && !inClaude && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      setInterval(function () { reg.update(); }, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) { shown = Date.now(); reg.update(); } });
    }).catch(function () {});
    var hadCtl = !!navigator.serviceWorker.controller, shown = Date.now();
    // reload into the new version, keeping the form that is open now (the app reads dive-orm:open at start)
    var apply = function () {
      try { var last = localStorage.getItem('dive-orm:last'); if (last && !sessionStorage.getItem('dive-orm:open')) sessionStorage.setItem('dive-orm:open', last); } catch (e) {}
      setTimeout(function () { location.reload(); }, 400);
    };
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadCtl) { hadCtl = true; return; }
      // just opened or brought back to the screen: switch to the new version right away
      if (Date.now() - shown < 20000 && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { note('새 버전으로 바꾸는 중…'); apply(); }
      else note('새 버전이 있습니다.', '지금 적용', apply);
    });
  }

  // ── 3) 화면 요소 ──────────────────────────────────────────────────────
  function note(msg, btn, fn, keep) {
    var b = document.createElement('div');
    b.setAttribute('role', 'status');
    b.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top,0px));z-index:50;background:#0b1d2b;color:#fff;border-radius:14px;padding:12px 14px;font:15px/1.45 "Noto Sans KR",system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.3);display:flex;gap:10px;align-items:center;max-width:600px;margin:0 auto';
    var t = document.createElement('div'); t.style.flex = '1'; t.textContent = msg; b.appendChild(t);
    if (btn) {
      var a = document.createElement('button'); a.type = 'button'; a.textContent = btn;
      a.style.cssText = 'font:inherit;font-weight:700;min-height:40px;padding:0 12px;border-radius:10px;border:0;background:#fee500;color:#191919;flex:none';
      a.onclick = function () { b.remove(); fn && fn(); }; b.appendChild(a);
    }
    var x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', '닫기');
    x.style.cssText = 'font:inherit;min-height:40px;min-width:40px;border:0;background:none;color:#fff;flex:none';
    x.onclick = function () { b.remove(); }; b.appendChild(x);
    document.body.appendChild(b);
    if (!keep) setTimeout(function () { b.remove(); }, 6000);
    return b;
  }

  function stamp() { var d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }

  function exportAll() {
    var data = {};
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf('dive-') === 0) data[k] = localStorage.getItem(k);
    }
    var blob = new Blob([JSON.stringify({ type: 'dive-all', v: 1, at: new Date().toISOString(), data: data })], { type: 'application/json' });
    var name = '잠수_전체백업_' + stamp() + '.json';
    var file;
    try { file = new File([blob], name, { type: 'application/json' }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: '잠수 전체 백업' }).catch(function () {});
    } else {
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
  }

  function importAll(fileObj) {
    var fr = new FileReader();
    fr.onload = function () {
      var j = safeParse(fr.result, null);
      if (!j || j.type !== 'dive-all' || !j.data) { note('전체 백업 파일이 아닙니다. (로그북·급여 백업은 각 탭의 "백업 불러오기"를 쓰세요)'); return; }
      if (!confirm('이 휴대폰의 기록에 백업 내용을 합칩니다.\n이미 있는 기록은 그대로 두고, 없는 기록만 추가합니다.\n계속할까요?')) return;
      try { sessionStorage.setItem(PENDING, JSON.stringify(j.data)); } catch (e) { note('불러오기에 실패했습니다.'); return; }
      location.reload();
    };
    fr.readAsText(fileObj);
  }

  function addBackupButtons() {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json'; inp.hidden = true; inp.id = 'all-file';
    inp.addEventListener('change', function () { if (inp.files[0]) importAll(inp.files[0]); inp.value = ''; });
    document.body.appendChild(inp);
    ['dlg', 'dlg2'].forEach(function (id) {
      var d = document.getElementById(id); if (!d) return;
      var close = d.querySelector('#o-close, #lo-close');
      var b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'opt';
      b1.innerHTML = '<b>📦 전체 백업 보내기</b><small>위험 관리 · 로그북 · 급여 기록을 파일 하나로 — 새 휴대폰으로 옮기거나 보관할 때</small>';
      b1.onclick = function () { if (d.close) d.close(); exportAll(); };
      var b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'opt';
      b2.innerHTML = '<b>📥 전체 백업 불러오기</b><small>받은 전체 백업 파일(.json)을 이 휴대폰 기록에 합치기</small>';
      b2.onclick = function () { if (d.close) d.close(); inp.click(); };
      d.insertBefore(b2, close); d.insertBefore(b1, b2);
    });
  }

  function installHint() {
    var ua = navigator.userAgent || '';
    var standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (standalone || inClaude) return;
    var seen = false; try { seen = localStorage.getItem('dive-pwa:hint') === '1'; } catch (e) {}
    if (/KAKAOTALK/i.test(ua)) {
      note('카카오톡 안에서 열었습니다. 여기서 쓴 기록은 따로 저장됩니다. 오른쪽 아래 ⋯ → "다른 브라우저로 열기"로 Safari에서 열고 홈 화면에 추가해 주세요.', null, null, true);
      return;
    }
    if (seen) return;
    var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var msg = ios ? '앱처럼 쓰려면: 아래 공유 버튼 → "홈 화면에 추가". 앞으로는 홈 화면 아이콘으로만 여세요.'
                  : '앱처럼 쓰려면: 브라우저 메뉴 → "홈 화면에 추가" 또는 "앱 설치". 앞으로는 그 아이콘으로만 여세요.';
    note(msg, '알겠어요', function () { try { localStorage.setItem('dive-pwa:hint', '1'); } catch (e) {} }, true);
  }

  function ready() {
    addBackupButtons();
    var done = null; try { done = sessionStorage.getItem('dive-all:done'); sessionStorage.removeItem('dive-all:done'); } catch (e) {}
    if (done) note(done); else installHint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
