/* Runs in the page before the app: pretends to be the Android shell with the home screen widget placed. window.W is what the widget got,
   and W.show() puts its pictures together the way the phone does. */
(() => {
  const st = window.W = { open: null, queue: [], snap: null, scene: null, key: '', saved: [] }, L = {}; window.androidBridge = { postMessage() {} }; window.WEBVIEW_SERVER_URL = location.origin
  const M = (name, ...m) => ({ name, methods: m.map(x => ({ name: x, rtype: x === 'addListener' || x === 'removeListener' ? 'callback' : 'promise' })) })
  const H = ['Widget:info,take,save,scene,add,addListener,removeListener', 'AppUsage:hasAccess,isInstalled,openAccessSettings,openAppInfo,dailyMinutes,launch,listApps', 'App:addListener,removeListener,exitApp,getLaunchUrl', 'Browser:open,close,addListener,removeListener', 'GoogleAccount:choose', 'Rating:ask', 'SpeechRecognition:available,requestPermissions,removeAllListeners,addListener,start,stop', 'LocalNotifications:requestPermissions,getPending,checkPermissions,schedule,cancel', 'SystemBars:setStyle', 'Filesystem:writeFile', 'Share:share'].map(x => { const [a, b] = x.split(':'); return M(a, ...b.split(',')) })
  const R = {
    Widget: { info: () => ({ placed: 1, canAdd: true, width: 372, height: 124, density: 2.6, key: st.key }), take: () => { const o = st.open; st.open = null; return { queue: st.queue, ...(o ? { open: o } : {}) } }, save: o => { st.snap = JSON.parse(o.snap); st.saved.push(o.taken); st.queue = st.queue.filter(q => !o.taken.includes(q.n)) }, scene: o => { st.key = o.key; st.scene = { sheet: o.sheet, map: JSON.parse(o.map) }; st.scenes = (st.scenes || 0) + 1 }, add: () => ({ asked: true }) },
    Rating: { ask: () => { st.rated = (st.rated || 0) + 1 } },
    Browser: { open: o => { st.opened = o.url } }, Filesystem: { writeFile: o => { st.file = o; return { uri: 'file:///cache/' + o.path } } }, Share: { share: o => { st.shared = o; return {} } }, GoogleAccount: { choose: o => { st.asked = o; if (st.google === 'cancelled') { st.google = ''; throw Object.assign(new Error('No'), { code: 'cancelled' }) } if (!st.google) throw Object.assign(new Error('No'), { code: 'unavailable' }); return { token: st.google } } },
    AppUsage: { hasAccess: () => ({ granted: !!window.usage }), isInstalled: () => ({ installed: true }), listApps: () => ({ apps: [{ name: 'Bend', packageName: 'com.bowerydigital.bend' }, { name: 'Kindle', packageName: 'com.amazon.kindle' }] }), openAccessSettings: () => { window.usage ??= {}; document.dispatchEvent(new Event('visibilitychange')) }, dailyMinutes: o => ({ usage: Object.fromEntries(o.packageNames.map(p => [p, window.usage?.[p] ?? {}])) }) }, SpeechRecognition: { available: () => ({ available: false }) }, LocalNotifications: { getPending: () => ({ notifications: [] }), checkPermissions: () => ({ display: st.remind ? 'granted' : 'denied' }), requestPermissions: () => { st.remind = true; return { display: 'granted' } }, schedule: o => { st.booked = o.notifications; return o } }
  }
  window.Capacitor = { PluginHeaders: H, convertFileSrc: f => location.origin + '/_capacitor_file_' + f, nativePromise: async (p, m, o) => R[p]?.[m]?.(o) ?? {}, nativeCallback: (p, m, o, cb) => { (L[p + '.' + o?.eventName] ??= []).push(cb); return 'x' + Math.random() } }
  // Every picture of both fights: the backdrop with one cut-out on it, just as StreakWidget.java lays them.
  window.W.show = async () => {
    const { sheet, map: m } = st.scene, i = new Image(); i.src = 'data:image/jpeg;base64,' + sheet; await i.decode()
    const all = [...new Set([...m.normal, ...m.boss])], c = document.createElement('canvas'), g = c.getContext('2d'), across = 2; c.width = (m.w + 6) * across; c.height = (m.h + 6) * Math.ceil(all.length / across)
    all.forEach((n, j) => { const [sx, sy, w, h, x, y] = m.cuts[n], X = j % across * (m.w + 6), Y = (j / across | 0) * (m.h + 6); g.drawImage(i, 0, 0, m.w, m.h, X, Y, m.w, m.h); g.drawImage(i, sx, sy, w, h, X + x, Y + y, w, h) })
    c.id = 'w'; c.style.cssText = 'position:fixed;top:0;left:0;width:100%;z-index:99;background:#fff'; document.body.append(c)
    return { cuts: m.cuts.length, pixels: m.w * m.h + m.cuts.reduce((a, q) => a + q[2] * q[3], 0), bytes: Math.round(sheet.length * .75), steps: [m.normal.length, m.boss.length], inside: m.cuts.every(([sx, sy, w, h, x, y]) => sx >= 0 && sy >= 0 && sx + w <= i.width && sy + h <= i.height && x >= 0 && y >= 0 && x + w <= m.w && y + h <= m.h && w % 2 + h % 2 === 0) }
  }
  window.back = url => (L['App.appUrlOpen'] || []).forEach(f => f({ url }))
  window.wake = () => (L['Widget.wake'] || []).forEach(f => f({}))
})()
