declare const links: { fetch(r: Request, env: { CLOUD_URL: string; CLOUD_KEY: string }, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<Response> }
export default links
