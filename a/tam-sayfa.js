// Video ve PDF kılavuz, sayfanın üstünde tam sayfa açılır; "Sayfaya dön", ✕, Esc ve telefonun geri tuşu kapatır.
// Bütün sayfalar bu dosyayı kullanır. Yüklenemezse sayfalar eski davranışa döner (video tam ekran, PDF yeni sekme).
(function () {
  'use strict';
  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
  const en = document.documentElement.lang === 'en';
  const Y = en
    ? { don: 'Back to page', kapat: 'Close', indir: 'Download', bekle: 'Opening the guide…', hata: 'The guide could not be opened here.', ac: 'Open the PDF', video: 'Assembly video', pdf: 'Assembly guide', sayfa: 'Page' }
    : { don: 'Sayfaya dön', kapat: 'Kapat', indir: 'İndir', bekle: 'Kılavuz açılıyor…', hata: 'Kılavuz burada açılamadı.', ac: 'PDF’i aç', video: 'Montaj videosu', pdf: 'Montaj kılavuzu', sayfa: 'Sayfa' };
  // Telefonlar PDF'i sayfa içinde gösteremediği için sayfalar pdf.js ile çizilir; yalnızca kılavuz açılınca yüklenir
  const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/';
  const OZET = 'sha384-z/XbAtvhBXJoK+yvYimnFuTCF6/2wTCDSIFD09/HtIfwFtvDKOMdAe5Z3wOChkmW';

  const stil = document.createElement('style');
  stil.textContent = `
.ts{position:fixed;inset:0;display:flex;flex-direction:column;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#1a1a1a;color:#fff}
.ts-ust{flex:none;display:flex;align-items:center;gap:8px;padding:8px;padding-top:max(8px,env(safe-area-inset-top))}
.ts-ust button,.ts-ust a{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 18px;border:0;border-radius:8px;font:600 16px/1.2 Montserrat,Arial,sans-serif;text-decoration:none;cursor:pointer}
.ts-don{background:#fff;color:#1a1a1a}.ts-indir{margin-left:auto;background:none;color:#fff;text-decoration:underline!important}
.ts-ust .ts-x{width:46px;padding:0;background:none;color:#fff;font-size:22px}.ts-don+.ts-x{margin-left:auto}
.ts video{flex:1;width:100%;min-height:0;max-width:none;object-fit:contain;background:#1a1a1a}
.ts-belge{flex:1;min-height:0;overflow-y:auto;background:#e6e5e0;color:#1a1a1a}
.ts-belge canvas{display:block;width:100%;max-width:1000px;height:auto;margin:0 auto 8px;background:#fff}
.ts-belge p{padding:32px 20px;text-align:center}
.ts :focus-visible{outline:3px solid #6fb0ff;outline-offset:2px}`;
  document.head.appendChild(stil);

  let acik = null;
  // govde: gösterilecek öğe; kapaninca: pencere kapanınca çalışır
  function ac(ad, govde, kapaninca, indir) {
    if (acik) return;
    const d = document.createElement('dialog');
    d.className = 'ts';
    d.setAttribute('aria-label', ad);
    const ust = document.createElement('div');
    ust.className = 'ts-ust';
    const don = document.createElement('button');
    don.type = 'button'; don.className = 'ts-don'; don.textContent = `← ${Y.don}`;
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'ts-x'; x.textContent = '✕'; x.setAttribute('aria-label', Y.kapat);
    don.onclick = x.onclick = kapat;
    ust.append(don);
    if (indir) {
      const a = document.createElement('a');
      a.className = 'ts-indir'; a.href = indir; a.download = ''; a.textContent = Y.indir;
      ust.append(a);
    }
    ust.append(x);
    d.append(ust, govde);
    d.addEventListener('cancel', (e) => { e.preventDefault(); kapat(); });
    document.body.append(d);
    d.showModal();
    const tasma = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    acik = { d, bitir() { kapaninca(); d.remove(); document.documentElement.style.overflow = tasma; acik = null; } };
    history.pushState({ tamSayfa: 1 }, '');
  }
  // Düğmeler de telefonun geri tuşuyla aynı yoldan kapatır
  function kapat() { if (acik) history.back(); }
  addEventListener('popstate', () => { if (acik) acik.bitir(); });

  function video(m) {
    const yer = m.parentNode;
    ac(Y.video, m, () => { m.pause(); yer.append(m); });
  }

  let soz = null;
  function pdfjsYukle() {
    soz = soz || new Promise((tamam, hata) => {
      const s = document.createElement('script');
      s.type = 'module'; s.src = `${PDFJS}pdf.min.mjs`; s.integrity = OZET; s.crossOrigin = 'anonymous';
      s.onload = () => tamam(window.pdfjsLib);
      s.onerror = () => { soz = null; hata(new Error('pdf.js')); };
      document.head.append(s);
    });
    return soz;
  }
  function pdf(adres) {
    const kutu = document.createElement('div');
    kutu.className = 'ts-belge';
    const durum = document.createElement('p');
    durum.textContent = Y.bekle;
    kutu.append(durum);
    let bitti = false, belge = null;
    ac(Y.pdf, kutu, () => { bitti = true; if (belge) belge.destroy(); }, adres);
    (async () => {
      const L = await pdfjsYukle();
      L.GlobalWorkerOptions.workerSrc = `${PDFJS}pdf.worker.min.mjs`;
      belge = await L.getDocument({ url: adres, isEvalSupported: false }).promise;
      for (let no = 1; no <= belge.numPages && !bitti; no++) {
        const s = await belge.getPage(no);
        const en_ = Math.min(kutu.clientWidth, 1000) * Math.min(devicePixelRatio || 1, 2);
        const g = s.getViewport({ scale: en_ / s.getViewport({ scale: 1 }).width });
        const c = document.createElement('canvas');
        c.width = Math.round(g.width); c.height = Math.round(g.height);
        c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${Y.sayfa} ${no} / ${belge.numPages}`);
        if (bitti) return;
        durum.remove();
        kutu.append(c);
        await s.render({ canvasContext: c.getContext('2d'), viewport: g }).promise;
      }
    })().catch(() => {
      if (bitti) return;
      const a = document.createElement('a');
      a.href = adres; a.target = '_blank'; a.rel = 'noopener'; a.textContent = Y.ac; a.dataset.dogrudan = '1';
      durum.textContent = `${Y.hata} `;
      durum.append(a);
      kutu.replaceChildren(durum);
    });
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href$=".pdf"]');
    if (!a || a.hasAttribute('download') || a.dataset.dogrudan || a.origin !== location.origin) return;
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    pdf(a.href);
  });

  window.TamSayfa = { video, kapat };
})();
