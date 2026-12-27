/* Runs in the page before the app: pretends to be the Android shell with the home screen widget placed. window.W is what the widget got. */
(() => {
  const st = window.W = { open: null, queue: [], snap: null, frames: null, key: '', saved: [] }, L = {}; window.androidBridge = { postMessage() {} }; window.WEBVIEW_SERVER_URL = location.origin
  const M = (name, ...m) => ({ name, methods: m.map(x => ({ name: x, rtype: x === 'addListener' || x === 'removeListener' ? 'callback' : 'promise' })) })
  const H = ['Widget:info,take,save,frames,add,addListener,removeListener', 'AppUsage:hasAccess,isInstalled,openAccessSettings,openAppInfo,dailyMinutes,launch,listApps', 'App:addListener,removeListener,exitApp', 'SpeechRecognition:available,requestPermissions,removeAllListeners,addListener,start,stop', 'LocalNotifications:getPending,checkPermissions,schedule,cancel', 'SystemBars:setStyle'].map(x => { const [a, b] = x.split(':'); return M(a, ...b.split(',')) })
  const R = {
    Widget: { info: () => ({ placed: 1, canAdd: true, width: 372, height: 124, density: 2.6, key: st.key }), take: () => { const o = st.open; st.open = null; return { queue: st.queue, ...(o ? { open: o } : {}) } }, save: o => { st.snap = JSON.parse(o.snap); st.saved.push(o.taken); st.queue = st.queue.filter(q => !o.taken.includes(q.n)) }, frames: o => { st.key = o.key; st.frames = [o.normal, o.boss] }, add: () => ({ asked: true }) },
    AppUsage: { hasAccess: () => ({ granted: false }), isInstalled: () => ({ installed: true }) }, SpeechRecognition: { available: () => ({ available: false }) }, LocalNotifications: { getPending: () => ({ notifications: [] }), checkPermissions: () => ({ display: 'denied' }) }
  }
  window.Capacitor = { PluginHeaders: H, convertFileSrc: f => location.origin + '/_capacitor_file_' + f, nativePromise: async (p, m, o) => R[p]?.[m]?.(o) ?? {}, nativeCallback: (p, m, o, cb) => { (L[p + '.' + o?.eventName] ??= []).push(cb); return 'x' + Math.random() } }
  window.wake = () => (L['Widget.wake'] || []).forEach(f => f({}))
})()
