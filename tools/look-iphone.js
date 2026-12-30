// Only for the look at a simulated iPhone in ios.yml, never in a release: opens the test lab, loads a hero and shows the fight, and writes what WebKit can do to the console.
(() => {
  const at = +(sessionStorage.look || 0), log = (k, v) => console.log(`LOOK ${k} ${typeof v === 'string' ? v : JSON.stringify(v)}`), wait = ms => new Promise(r => setTimeout(r, ms))
  const find = async f => { for (let i = 0; i < 120; i++) { const e = f(); if (e) return e; await wait(500) } log('missing', f.toString()) }
  addEventListener('error', e => log('error', String(e.message)))
  addEventListener('unhandledrejection', e => log('rejected', String(e.reason)))
  addEventListener('load', async () => {
    log('stage', at)
    if (at === 0) {
      log('can', { origin: location.origin, ua: navigator.userAgent, offscreen: 'transferControlToOffscreen' in HTMLCanvasElement.prototype, corner: CSS.supports('corner-shape', 'bevel'), capture: 'capture' in document.createElement('input'), files: !!navigator.canShare, speech: 'webkitSpeechRecognition' in window, insets: getComputedStyle(document.documentElement).paddingTop, height: innerHeight, width: innerWidth })
      const C = window.Capacitor, F = (m, o) => C.nativePromise('Filesystem', m, { path: 'look.txt', directory: 'LIBRARY_NO_CLOUD', encoding: 'utf8', ...o })
      for (const p of ['AppleAccount', 'Rating', 'App', 'Browser', 'Filesystem', 'LocalNotifications', 'Share', 'SpeechRecognition', 'SystemBars']) if (!C.PluginHeaders.some(h => h.name === p)) log('no plugin', p)
      try { await F('writeFile', { data: 'kept', recursive: true }); if ((await F('readFile')).data !== 'kept') log('error', 'A file did not come back'); await F('deleteFile') } catch (e) { log('error', 'Files: ' + e.message) }
      await wait(8000); log('see', 'first'); await wait(45000); localStorage['streakbound-flags'] = 'none'; sessionStorage.look = 1; sessionStorage['streakbound-lab'] = '1'; location.reload(); return
    }
    if (at === 1) {
      sessionStorage.look = 2
      const b = await find(() => [...document.querySelectorAll('button')].find(x => /Load Second realm/.test(x.getAttribute('aria-label') || ''))); b?.click(); return
    }
    document.head.append(Object.assign(document.createElement('style'), { textContent: '.lab-dock{display:none!important}' }))
    await find(() => document.querySelector('nav button.side')); await wait(5000); log('see', 'today')
    await wait(45000); document.querySelectorAll('nav button.side')[1]?.click(); await wait(6000); log('see', 'game'); await wait(45000)
    let n = 0, on = true; const t = performance.now(), tick = () => { n++; if (on) requestAnimationFrame(tick) }; tick(); await wait(10000); on = false
    log('fight', { pageFps: Math.round(n / (performance.now() - t) * 1000), canvases: document.querySelectorAll('canvas').length, freezes: Object.fromEntries(Object.entries(localStorage).filter(([k]) => /freez|slow|learnt|fight/.test(k))) })
  })
})()
