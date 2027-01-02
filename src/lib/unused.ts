/**
 * Stands in for two parts of Supabase, live channels and file storage, which its client always makes but this app never uses (vite.config.ts puts this in their place).
 * They would be a good part of what a slow phone has to fetch before the first page. Whoever wants to use one of them takes its line out of `resolve` there.
 */
const off = (what: string) => { throw new Error(`${what} is left out of this app, see src/lib/unused.ts`) }
export class RealtimeClient { /** The client tells it about every new sign-in. */ async setAuth() {} channel() { return off('Realtime') } getChannels() { return [] } async removeChannel() { return 'ok' } async removeAllChannels() { return [] } }
export class StorageClient { from() { return off('Storage') } }
export class StorageApiError extends Error {}
