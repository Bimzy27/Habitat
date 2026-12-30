/* Runs in the page before the app: pretends to be the iPhone app. window.P is what the phone got. Its files outlive the page, as on a real one. */
(() => {
  const P = window.P = { apple: '', booked: [], card: 0 }, L = {}, KEEP = 'pretend-files:', gone = code => { throw Object.assign(new Error('No'), { code }) }
  window.webkit = { messageHandlers: { bridge: { postMessage() {} } } }; window.WEBVIEW_SERVER_URL = location.origin
  const R = {
    AppleAccount: { choose: o => { P.asked = o; if (P.apple === 'cancelled') gone('cancelled'); if (!P.apple) gone('unavailable'); return { token: P.apple } } },
    Rating: { ask: () => { P.card++ } },
    App: { exitApp: 0, getLaunchUrl: () => undefined }, Browser: { open: o => { P.opened = o.url }, close: () => {} },
    SpeechRecognition: { available: () => ({ available: true }), requestPermissions: () => ({ speechRecognition: P.deaf ? 'denied' : 'granted' }), removeAllListeners: () => {}, start: o => { P.heard = o; setTimeout(() => { say('SpeechRecognition.partialResults', { matches: ['two eggs on toast'] }); say('SpeechRecognition.listeningState', { status: 'stopped' }) }, 200); return {} }, stop: () => {} },
    LocalNotifications: { getPending: () => ({ notifications: P.booked }), requestPermissions: () => ({ display: P.asks = 'granted' }), checkPermissions: () => ({ display: P.asks || 'prompt' }), schedule: o => { P.booked = o.notifications; return o }, cancel: () => { P.booked = [] } },
    SystemBars: { setStyle: () => {} },
    Filesystem: { writeFile: o => { if (o.directory === 'CACHE') P.file = o; else if (!o.recursive) throw new Error('Missing parent directory'); else localStorage.setItem(KEEP + o.directory + '/' + o.path, o.data); return { uri: 'file:///' + o.path } }, readFile: o => { const data = localStorage.getItem(KEEP + o.directory + '/' + o.path); if (data === null) throw new Error('File does not exist'); return { data } } },
    Share: { share: o => { P.shared = o; return {} } }
  }
  const say = (k, d) => (L[k] || []).forEach(f => f(d))
  window.Capacitor = {
    PluginHeaders: Object.entries(R).map(([name, m]) => ({ name, methods: [...Object.keys(m).map(x => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'callback' }] })),
    convertFileSrc: f => location.origin + '/_capacitor_file_' + f, nativePromise: async (p, m, o) => R[p]?.[m]?.(o) ?? {}, nativeCallback: (p, m, o, cb) => { (L[p + '.' + o?.eventName] ??= []).push(cb); return 'x' + Math.random() }
  }
  window.back = url => say('App.appUrlOpen', { url })
})()
