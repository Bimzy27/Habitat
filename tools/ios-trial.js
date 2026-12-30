// Only for the trial build of iOS: opens the test lab, loads a hero and shows the fight, and writes what WebKit can do to the console.
(() => {
  const at = +(sessionStorage.trial || 0), log = (k, v) => console.log(`TRIAL ${k} ${typeof v === 'string' ? v : JSON.stringify(v)}`), wait = ms => new Promise(r => setTimeout(r, ms))
  const find = async f => { for (let i = 0; i < 120; i++) { const e = f(); if (e) return e; await wait(500) } log('missing', f.toString()) }
  addEventListener('error', e => log('error', String(e.message)))
  addEventListener('unhandledrejection', e => log('rejected', String(e.reason)))
  addEventListener('load', async () => {
    log('stage', at)
    if (at === 0) {
      log('can', { origin: location.origin, ua: navigator.userAgent, offscreen: 'transferControlToOffscreen' in HTMLCanvasElement.prototype, corner: CSS.supports('corner-shape', 'bevel'), capture: 'capture' in document.createElement('input'), files: !!navigator.canShare, speech: 'webkitSpeechRecognition' in window, insets: getComputedStyle(document.documentElement).paddingTop, height: innerHeight, width: innerWidth })
      await wait(14000); sessionStorage.trial = 1; sessionStorage['streakbound-lab'] = '1'; location.reload(); return
    }
    if (at === 1) {
      sessionStorage.trial = 2
      const b = await find(() => [...document.querySelectorAll('button')].find(x => /Load Second realm/.test(x.getAttribute('aria-label') || ''))); b?.click(); return
    }
    document.head.append(Object.assign(document.createElement('style'), { textContent: '.lab-dock{display:none!important}' }))
    await find(() => document.querySelector('nav button.side')); await wait(5000); log('today', 'shown')
    await wait(12000); document.querySelectorAll('nav button.side')[1]?.click(); await wait(6000)
    let n = 0, on = true; const t = performance.now(), tick = () => { n++; if (on) requestAnimationFrame(tick) }; tick(); await wait(10000); on = false
    log('fight', { pageFps: Math.round(n / (performance.now() - t) * 1000), canvases: document.querySelectorAll('canvas').length, freezes: Object.fromEntries(Object.entries(localStorage).filter(([k]) => /freez|slow|learnt|fight/.test(k))) })
  })
})()
