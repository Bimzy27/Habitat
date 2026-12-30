import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { isAndroid } from './native'

const asFile = (b: Blob, name: string) => new File([b], name, { type: b.type })
/** Whether this device can hand a picture to other apps. Otherwise it can only be saved. */
export const canShare = (b: Blob) => isAndroid || !!navigator.canShare?.({ files: [asFile(b, 'a.jpg')] })
const base64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(b) })
/** Opens the phone's own list of apps with a picture and a few words. Whoever closes that list has done nothing wrong, so it says nothing. */
export async function sharePicture(b: Blob, name: string, text: string) {
  try {
    if (!isAndroid) return await navigator.share({ files: [asFile(b, name)], text })
    const { uri } = await Filesystem.writeFile({ path: name, data: await base64(b), directory: Directory.Cache }); await Share.share({ text, files: [uri] })
  } catch (e) { if ((e as Error)?.name !== 'AbortError' && !/cancel/i.test(String(e))) throw e }
}
export function savePicture(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000) }
