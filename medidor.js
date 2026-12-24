(() => {
  try {
    const tag = document.currentScript;
    const site = tag.dataset.site;
    // data-destino: https address of /visita. Absent or not https: the address comes from the script src, as before
    let url = new URL('visita', tag.src).href;
    try { const d = new URL(tag.getAttribute('data-destino') || ''); if (d.protocol === 'https:') url = d.href; } catch (e) {}
    const ler = (n, k) => { try { return window[n].getItem(k); } catch (e) { return null; } };
    const lerJSON = (n, k) => { try { return JSON.parse(ler(n, k)); } catch (e) { return null; } };
    const gravar = (n, k, v) => { try { window[n].setItem(k, v); } catch (e) {} };
    const apagar = (n, k) => { try { window[n].removeItem(k); } catch (e) {} };
    const cortar = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const seguro = (f, d = '') => { try { return f() || d; } catch (e) { return d; } };
    if (location.hash === '#nao-contar') gravar('localStorage', 'nao-contar', '1');
    if (location.hash === '#contar') apagar('localStorage', 'nao-contar');
    // visitaRedir: the page is already leaving for its version in another language, which counts the visit itself
    if (ler('localStorage', 'nao-contar') === '1' || navigator.webdriver || window.visitaRedir) return;
    const comecar = () => {
      const chave = 'visita:' + site;
      const q = new URLSearchParams(location.search);
      const src = q.get('src') || q.get('utm_source') || '';
      let ref = document.referrer;
      if (ref.startsWith(location.origin)) ref = ler('sessionStorage', 'visita-ref') || '';
      else if (ref) gravar('sessionStorage', 'visita-ref', ref);
      let st = lerJSON('sessionStorage', chave);
      // state saved by an older version of this script has no events list: start again
      if (!st || !st.ev) {
        // only a counter and a date are kept per site, never an id
        const antes = lerJSON('localStorage', 'visita-vez:' + site) || {};
        const vez = (antes.n || 0) + 1;
        const dias = antes.t ? Math.floor((Date.now() - antes.t) / 86400000) : -1;
        gravar('localStorage', 'visita-vez:' + site, JSON.stringify({ n: vez, t: Date.now() }));
        const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
        st = { id, s: 0, rol: 0, sec: [], ev: [], clicou: 0, foi: 0, vez, dias };
      }
      const salvar = () => gravar('sessionStorage', chave, JSON.stringify(st));
      const fixa = (el) => { for (let x = el; x; x = x.parentElement) if (getComputedStyle(x).position === 'fixed') return true; return false; };
      const rotulo = (el) => cortar(el.innerText) || cortar(el.getAttribute('aria-label')) || cortar(el.title);
      const els = [...document.querySelectorAll('h1,h2')].filter((h) => h.offsetParent !== null).map((h) => ({ h, y: h.getBoundingClientRect().top + scrollY })).sort((a, b) => a.y - b.y).slice(0, 20).map((x) => x.h);
      if (st.sec.length !== els.length) st.sec = els.map((h) => [cortar(h.textContent), -1]);
      const onde = (el) => {
        if (!el || !el.getBoundingClientRect) return '';
        if (fixa(el)) return 'Barra fixa';
        const y = el.getBoundingClientRect().top;
        let t = '';
        els.forEach((h) => { if (h.getBoundingClientRect().top <= y) t = cortar(h.textContent); });
        return t;
      };
      const evento = (tipo, texto, el) => {
        if (st.ev.length >= 40) st.ev.shift();
        st.ev.push([Math.round(st.s), tipo, cortar(texto), onde(el)]);
        salvar();
      };
      const voltou = () => { if (st.foi) { st.foi = 0; evento('v', '', null); } };
      const fcp = () => { const p = performance.getEntriesByName('first-contentful-paint')[0]; return p ? Math.min(60000, Math.round(p.startTime)) : 0; };
      const hi = { modelo: '', versao: '' };
      const uad = seguro(() => navigator.userAgentData, null);
      seguro(() => uad.getHighEntropyValues(['model', 'platformVersion']).then((v) => {
        const n = parseInt(v.platformVersion, 10);
        hi.modelo = cortar(v.model);
        hi.versao = isNaN(n) ? '' : /Windows/.test(uad.platform) ? (n >= 13 ? '11' : '10') : String(n);
      }).catch(() => {}), null);
      const CLID = { gclid: 'google', gbraid: 'google', wbraid: 'google', fbclid: 'meta', ttclid: 'tiktok', msclkid: 'bing' };
      const clidChave = Object.keys(CLID).find((k) => q.has(k));
      const dev = {
        midia: q.get('utm_medium') || '', campanha: q.get('utm_campaign') || '', anuncio: q.get('utm_content') || q.get('utm_term') || '',
        clid: clidChave ? CLID[clidChave] : '', tela: innerWidth + 'x' + innerHeight, idioma: seguro(() => navigator.language),
        conexao: seguro(() => navigator.connection.effectiveType),
        maquina: seguro(() => [navigator.deviceMemory && navigator.deviceMemory + ' GB', navigator.hardwareConcurrency && navigator.hardwareConcurrency + ' núcleos'].filter(Boolean).join(' · ')),
      };
      const montar = () => JSON.stringify({ id: st.id, site, pagina: location.pathname, src, ref, seg: Math.round(st.s), clicou: st.clicou, rolagem: Math.round(st.rol), carga: fcp(), vez: st.vez, dias: st.dias, secoes: st.sec.map((x) => [x[0], Math.round(x[1])]), eventos: st.ev, ...dev, ...hi });
      let enviado = -1;
      const enviar = () => {
        let corpo = montar();
        while (corpo.length > 7600 && st.ev.length) { st.ev.shift(); corpo = montar(); }
        let ok = false;
        try { ok = navigator.sendBeacon(url, corpo); } catch (e) {}
        if (!ok) try { fetch(url, { method: 'POST', body: corpo, keepalive: true, mode: 'no-cors' }).catch(() => {}); } catch (e) {}
        enviado = Math.round(st.s);
        salvar();
      };
      const sair = () => { if (Math.round(st.s) !== enviado) enviar(); };
      const marcos = [5, 15, 30, 60, 120, 240, 480, 900, 1800, 3600];
      let ultimo = performance.now(), atividade = ultimo;
      const tique = () => {
        const agora = performance.now(), passo = Math.min(agora - ultimo, 2000) / 1000, antes = st.s;
        ultimo = agora;
        st.rol = Math.max(st.rol, Math.min(100, (scrollY + innerHeight) / (document.documentElement.scrollHeight || 1) * 100));
        if (!document.hidden && agora - atividade < 120000) {
          st.s += passo;
          let atual = -1;
          // at the very end of the page the last title may never climb to the middle of the window
          const linha = scrollY + innerHeight >= document.documentElement.scrollHeight - 2 ? innerHeight : innerHeight / 2;
          els.forEach((h, i) => { if (h.getBoundingClientRect().top < linha) atual = i; });
          if (atual >= 0) {
            if (st.sec[atual][1] < 0) { st.sec[atual][1] = 0; if (atual > 0) evento('s', st.sec[atual][0], null); }
            st.sec[atual][1] += passo;
          }
        }
        salvar();
        if (marcos.some((m) => antes < m && st.s >= m)) enviar();
      };
      const marca = () => { atividade = performance.now(); };
      ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach((t) => addEventListener(t, marca, { passive: true, capture: true }));
      const clique = (e) => {
        const el = e.target;
        // auxclick also fires for the right button, which only opens the menu
        if (e.button === 2 || !el.closest) return;
        const compra = el.closest('a[href*="pay.kiwify.com.br"]'), pergunta = el.closest('summary'), alvo = el.closest('a,button,[role=button]');
        if (compra) { st.clicou = 1; st.foi = 1; evento('c', rotulo(compra), compra); enviar(); }
        else if (pergunta && pergunta.parentElement && pergunta.parentElement.tagName === 'DETAILS' && !pergunta.parentElement.open) evento('f', pergunta.textContent, pergunta);
        else if (alvo && rotulo(alvo)) evento('l', rotulo(alvo), alvo);
      };
      document.addEventListener('click', clique, true);
      document.addEventListener('auxclick', clique, true);
      document.addEventListener('copy', () => { const sel = getSelection(); if (sel.toString().trim()) evento('t', String(sel), sel.anchorNode && sel.anchorNode.parentElement); });
      document.addEventListener('visibilitychange', () => { if (document.hidden) sair(); else voltou(); });
      addEventListener('pagehide', sair);
      addEventListener('pageshow', (e) => { if (e.persisted) voltou(); });
      document.querySelectorAll('a[href*="pay.kiwify.com.br"]').forEach((a) => { try { const u = new URL(a.href); ['sck', 'src', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach((k) => { const v = k === 'sck' ? st.id : q.get(k); if (v && !u.searchParams.has(k)) u.searchParams.set(k, v); }); a.href = u.href; } catch (e) {} });
      if (st.foi) voltou();
      enviar();
      setInterval(tique, 1000);
    };
    const quando = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', quando); comecar(); } };
    if (document.hidden) document.addEventListener('visibilitychange', quando);
    else comecar();
  } catch (e) {}
})();
