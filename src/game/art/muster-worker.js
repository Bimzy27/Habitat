/* Draws the fighters of a clan battle in a thread of its own, one after another. As in show-worker.js there is no page here, so the drawings get surfaces that work without one. */
self.document = { createElement: () => new OffscreenCanvas(1, 1) }
const ready = Promise.all([import('./muster.js'), import('./painted.js')]).then(([m, p]) => { p.THRIFT.on = p.THRIFT.soft = true; return m })
self.onmessage = async ({ data }) => { try { const { c, at, z } = await (await ready).muster(data), b = c.transferToImageBitmap(); self.postMessage({ c: b, at, z }, [b]) } catch (e) { self.postMessage({ error: String(e?.stack || e) }) } }
