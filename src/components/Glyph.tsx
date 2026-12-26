/** Chunky two-tone icons for the tabs and the food buttons. --g is the fill colour. */
const F = 'var(--g)', P: Record<string, string> = {
  today: `<path d="M2 21c0-8.500 4-14 10-14s10 5.500 10 14z" fill="${F}"/><path d="M9 21v-4a3 3 0 0 1 6 0v4"/><path d="M12 7c-.5-3.500 1.500-5 4.500-5 0 3.300-1.500 5-4.500 5z" fill="${F}"/>`,
  habits: `<ellipse cx="5" cy="10.500" rx="2.200" ry="2.900" fill="${F}"/><ellipse cx="9.500" cy="5.500" rx="2.200" ry="3" fill="${F}"/><ellipse cx="14.500" cy="5.500" rx="2.200" ry="3" fill="${F}"/><ellipse cx="19" cy="10.500" rx="2.200" ry="2.900" fill="${F}"/><path d="M12 11.500c3 0 6 3.500 6 6.500 0 2.200-1.600 3-3 3s-2-.6-3-.6-1.600.6-3 .6-3-.8-3-3c0-3 3-6.500 6-6.500z" fill="${F}"/>`,
  hero: `<path d="M21 3l-1 5L10.500 17.500 6.500 13.500 16 4z" fill="${F}"/><path d="M4 11.500 12.500 20M7.500 16.500 3 21M17.500 6.500 10 14"/>`,
  food: `<path d="M12 2c3 0 4.200 2.600 5 5.500.8 2.700 2.500 4.200 2.500 7.500 0 4.200-3.400 7-7.500 7s-7.500-2.800-7.500-7c0-3.300 1.700-4.800 2.500-7.500C7.800 4.600 9 2 12 2z" fill="${F}"/><circle cx="12" cy="15" r="3.200" fill="currentColor" stroke="none"/><path d="M11.500 5.500c-.9.600-1.300 1.600-1.600 2.800"/>`,
  body: `<path d="M8 10.500 7 6.500C6.500 4 8 2.500 10 2.500h4c2 0 3.500 1.500 3 4l-1 4"/><path d="M12 9c5 0 8 3 8 7 0 2.500-1 5.500-3 5.500H7c-2 0-3-3-3-5.500 0-4 3-7 8-7z" fill="${F}"/><path d="M12 18.500c-2-1.300-3-2.300-3-3.600 0-1.700 2-2.200 3-.8 1-1.400 3-.9 3 .8 0 1.300-1 2.300-3 3.600z" fill="currentColor" stroke="none"/>`,
  settings: `<path d="M12 2.500c1.700 0 2 1.700 2.600 2.500 1 .1 2.500-.7 3.700.500s.4 2.700.500 3.700c.8.600 2.500.9 2.500 2.600s-1.700 2-2.500 2.600c-.1 1 .7 2.500-.5 3.700s-2.700.4-3.700.5c-.6.8-.9 2.500-2.600 2.500s-2-1.700-2.600-2.500c-1-.1-2.500.7-3.700-.5s-.4-2.700-.5-3.700c-.8-.6-2.500-.9-2.500-2.600s1.700-2 2.500-2.600c.1-1-.7-2.500.5-3.700S8.400 5.100 9.400 5c.6-.8.9-2.500 2.600-2.500z" fill="${F}"/><circle cx="12" cy="11.800" r="3"/>`,
  photo: `<path d="M5 7h2.500L9 4.500h6L16.500 7H19a2.500 2.500 0 0 1 2.500 2.500v8A2.500 2.500 0 0 1 19 20H5a2.500 2.500 0 0 1-2.500-2.500v-8A2.500 2.500 0 0 1 5 7z" fill="${F}"/><circle cx="12" cy="13" r="4.200" fill="#fff"/><circle cx="12.300" cy="13.200" r="1.900" fill="currentColor" stroke="none"/>`,
  speak: `<rect x="8.500" y="2.500" width="7" height="11.500" rx="3.500" fill="${F}"/><path d="M5 11.500a7 7 0 0 0 14 0M12 18.500V22M8.500 22h7M12 6v0M12 9.500v0"/>`,
  type: `<path d="M5.500 3.500h13a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H12l-5 4.500v-4.500H5.500a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3z" fill="${F}"/><path d="M7.500 8.500h9M7.500 12h5.500"/>`,
  exact: `<path d="M3 4h18l-2 4.500H5z" fill="#fff"/><path d="M6 8.500h12l2 10a2 2 0 0 1-2 2.500H6a2 2 0 0 1-2-2.500z" fill="${F}"/><path d="M8 17.500a4 4 0 0 1 8 0zM12 17.500l1.500-2.500"/>`
}
export const Glyph = ({ name, size = 26 }: { name: string; size?: number }) => (
  <svg className="glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden dangerouslySetInnerHTML={{ __html: P[name] }} />
)
