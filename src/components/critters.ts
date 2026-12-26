// The animals that stand for habits. Hand-drawn for Habitat on a 48 px grid, as plain SVG markup.
const K = '#22303c'
const eye = (x: number, y: number, r = 2.3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${K}"/><circle cx="${x + r * 0.32}" cy="${y - r * 0.36}" r="${r * 0.36}" fill="#fff"/>`
const eyes = (x1: number, x2: number, y: number, r?: number) => eye(x1, y, r) + eye(x2, y, r)
const shut = (x: number, y: number, w = 2.8) => `<path d="M${x - w} ${y}q${w} ${w * 1.1} ${w * 2} 0" fill="none" stroke="${K}" stroke-width="1.8" stroke-linecap="round"/>`
const smile = (x: number, y: number, w = 2.6) => `<path d="M${x - w} ${y}q${w} ${w * 1.2} ${w * 2} 0" fill="none" stroke="${K}" stroke-width="1.7" stroke-linecap="round"/>`
const blush = (x1: number, x2: number, y: number, c = '#ff7d8c') => `<ellipse cx="${x1}" cy="${y}" rx="2.6" ry="1.7" fill="${c}" opacity=".7"/><ellipse cx="${x2}" cy="${y}" rx="2.6" ry="1.7" fill="${c}" opacity=".7"/>`

export const CRITTERS: Record<string, { name: string; art: string }> = {
  stretch: { name: 'Stretching cat', art: `
    <path d="M36 19C35 10 42 11 41 5" fill="none" stroke="#f58220" stroke-width="4" stroke-linecap="round"/>
    <path d="M3 41.500a3 3 0 0 1 3-3h8C20 34 21 17 33 16c7-.5 10.500 5 10.500 11v12a3.500 3.500 0 0 1-7 0v-7c-7 0-10 5-15 9.500-1.500 2-3 3-5 3H6a3 3 0 0 1-3-3z" fill="#ff9d3c"/>
    <path d="M28 17.500l2 6M33 16l.8 6M38 17.500l-.6 5" stroke="#f0761a" stroke-width="2.400" stroke-linecap="round"/>
    <path d="M7 24l1-8 6 4h4l6-4 1 8z" fill="#ff9d3c"/><ellipse cx="16" cy="27" rx="10" ry="8.500" fill="#ff9d3c"/>
    <ellipse cx="16" cy="30.500" rx="5" ry="3.600" fill="#fff1dc"/>${shut(11.5, 26, 2.2)}${shut(20.5, 26, 2.2)}<path d="M14.700 28.700h2.600l-1.300 1.500z" fill="#e2485c"/>${smile(16, 30.6, 1.5)}` },
  gym: { name: 'Lifting bear', art: `
    <circle cx="12" cy="11" r="5.500" fill="#a45f2f"/><circle cx="36" cy="11" r="5.500" fill="#a45f2f"/><circle cx="12" cy="11" r="2.600" fill="#f2b98a"/><circle cx="36" cy="11" r="2.600" fill="#f2b98a"/>
    <ellipse cx="24" cy="22" rx="16" ry="15" fill="#bf7440"/><path d="M8.600 16.500C14 11.500 34 11.500 39.400 16.500l.6 4.500C33 16.500 15 16.500 8 21z" fill="#ff3d5a"/>
    <ellipse cx="24" cy="28" rx="7" ry="5.200" fill="#f7d3ae"/>${eyes(17, 31, 23)}<ellipse cx="24" cy="25.800" rx="2.700" ry="1.900" fill="${K}"/>${smile(24, 28.6, 2.2)}
    <rect x="8" y="38.500" width="32" height="3.600" rx="1.800" fill="#8b99a8"/><rect x="3" y="33.500" width="6.500" height="13.500" rx="2.500" fill="#3d4d63"/><rect x="38.500" y="33.500" width="6.500" height="13.500" rx="2.500" fill="#3d4d63"/>
    <circle cx="16" cy="40.300" r="4" fill="#a45f2f"/><circle cx="32" cy="40.300" r="4" fill="#a45f2f"/>` },
  food: { name: 'Snacking hamster', art: `
    <circle cx="11.500" cy="11.500" r="5.500" fill="#f0a04b"/><circle cx="36.500" cy="11.500" r="5.500" fill="#f0a04b"/><circle cx="11.500" cy="11.500" r="2.700" fill="#ffc2b8"/><circle cx="36.500" cy="11.500" r="2.700" fill="#ffc2b8"/>
    <path d="M24 6c11 0 20 9 20 21 0 10-9 17-20 17S4 37 4 27C4 15 13 6 24 6z" fill="#ffb961"/>
    <path d="M24 16c2 6 6 7 11 7 6 0 9 4 9 6-1 9-10 15-20 15S5 38 4 29c0-2 3-6 9-6 5 0 9-1 11-7z" fill="#fff6e8"/>
    ${eyes(16, 32, 21.500, 2.600)}${blush(10, 38, 28.500)}<path d="M22.300 25h3.400L24 27z" fill="#e2485c"/>
    <circle cx="24" cy="36" r="6.500" fill="#d98a3d"/><circle cx="22" cy="34" r="1.200" fill="#6b3a17"/><circle cx="26.500" cy="35.500" r="1.200" fill="#6b3a17"/><circle cx="23" cy="38.500" r="1.200" fill="#6b3a17"/>
    <circle cx="16.500" cy="36.500" r="3" fill="#ffb961"/><circle cx="31.500" cy="36.500" r="3" fill="#ffb961"/>` },
  water: { name: 'Splashing whale', art: `
    <path d="M19 13c0-5-6-6-7-2M19 13c0-5 6-6 7-2" fill="none" stroke="#5cc8ff" stroke-width="3" stroke-linecap="round"/><circle cx="19" cy="4.500" r="1.900" fill="#5cc8ff"/>
    <path d="M3 29C3 20 10 16 19 16c11 0 14 9 21 6 1-3-3-4-3-8 3 0 5 1 6 3 1-2 2-3 4-3 0 5-2 7-3 10-1 11-9 18-22 18C10 42 3 37 3 29z" fill="#2f8cff"/>
    <path d="M4 33c8 3 20 3 30-1-2 6-8 10-16 10C10 42 5 38 4 33z" fill="#d8efff"/><path d="M10 36.500l.5 3.500M16 37.300l.2 4M22 37l-.3 4" stroke="#9fd0f5" stroke-width="1.500" stroke-linecap="round"/>
    ${eye(12, 26, 2.500)}${blush(8, 17, 30)}<path d="M25 30c3 0 6 2 6 6-4 0-7-2-6-6z" fill="#1a6fdb"/>` },
  steps: { name: 'Wandering tortoise', art: `
    <rect x="9" y="33" width="7" height="9" rx="3" fill="#7fc14e"/><rect x="24" y="33" width="7" height="9" rx="3" fill="#7fc14e"/><path d="M5 33l-4 3 5 1z" fill="#7fc14e"/>
    <path d="M30 34c4 0 4-5 4-8a6.500 6.500 0 0 1 13 0c0 6-5 10-12 10z" fill="#93d65c"/>
    <path d="M4 33C4 19 11 12 19.500 12S35 19 35 33a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="#0f8f6a"/><rect x="2.500" y="31" width="34" height="5" rx="2.500" fill="#ffc83d"/>
    <path d="M19.500 16l5 3.500v5.500l-5 3.500-5-3.500v-5.500z" fill="#35c98f"/><path d="M8 28l3-5M31 28l-3-5" stroke="#35c98f" stroke-width="3" stroke-linecap="round"/>
    ${eye(41.500, 24.500, 2.200)}<path d="M40 30q2.500 1.500 4.500-.5" fill="none" stroke="${K}" stroke-width="1.600" stroke-linecap="round"/>` },
  book: { name: 'Reading owl', art: `
    <path d="M8 5l9 4h14l9-4-1 12H9z" fill="#7646e8"/><path d="M24 7c10 0 16 7 16 17s-6 18-16 18S8 34 8 24 14 7 24 7z" fill="#8f5cff"/>
    <ellipse cx="24" cy="33" rx="9.500" ry="9" fill="#e4d6ff"/><circle cx="16.500" cy="20" r="7.500" fill="#fff"/><circle cx="31.500" cy="20" r="7.500" fill="#fff"/>
    <g fill="none" stroke="#ffc83d" stroke-width="2"><circle cx="16.500" cy="20" r="7.500"/><circle cx="31.500" cy="20" r="7.500"/></g>${eyes(17.500, 30.500, 20.500, 3)}<path d="M21.500 24.500h5L24 29z" fill="#ff8a1f"/>
    <path d="M24 35.500c-5-3-11-3-16-1.500v10c5-1.500 11-1.500 16 1 5-2.500 11-2.500 16-1V34c-5-1.500-11-1.500-16 1.500z" fill="#ff4f6d"/><path d="M24 37c-4-2-9-2.300-13.500-1.300V42c4.500-.8 9.500-.6 13.500 1.500 4-2.100 9-2.300 13.500-1.500v-6.300C33 34.700 28 35 24 37z" fill="#fffaf0"/><path d="M24 37v6.500" stroke="#d9c9a8" stroke-width="1.300"/>` },
  moon: { name: 'Sleepy koala', art: `
    <circle cx="9.500" cy="18" r="8" fill="#8e9fb5"/><circle cx="38.500" cy="18" r="8" fill="#8e9fb5"/><circle cx="9.500" cy="18.500" r="4.600" fill="#ffd0d8"/><circle cx="38.500" cy="18.500" r="4.600" fill="#ffd0d8"/>
    <ellipse cx="24" cy="27" rx="16.500" ry="15.500" fill="#a9b9cd"/><path d="M13 14C20 6 36 5 41 3c0 5-2 9-6 11-6-3-15-3-22 0z" fill="#4d5bff"/><path d="M11.500 15.500c7-4 18-4 25 0" fill="none" stroke="#fff" stroke-width="3.600" stroke-linecap="round"/><circle cx="41" cy="4" r="3" fill="#ffd84a"/>
    ${shut(15.500, 26, 3)}${shut(32.500, 26, 3)}<rect x="20.500" y="23.500" width="7" height="10.500" rx="3.500" fill="${K}"/><ellipse cx="22.800" cy="26" rx="1" ry="1.600" fill="#fff" opacity=".5"/>${smile(24, 36.500, 2.200)}${blush(12.500, 35.500, 31.500)}` },
  calm: { name: 'Meditating frog', art: `
    <ellipse cx="24" cy="41" rx="21" ry="5.500" fill="#0f9e6e"/><path d="M24 41l12 4.500-1-6z" fill="#0b7a57"/>
    <circle cx="13.500" cy="13.500" r="7" fill="#5ed24a"/><circle cx="34.500" cy="13.500" r="7" fill="#5ed24a"/><ellipse cx="24" cy="25.500" rx="18" ry="14.500" fill="#6fe05a"/>
    <ellipse cx="24" cy="33" rx="11" ry="6.500" fill="#d9ffc7"/>${shut(13.500, 12.500, 3.200)}${shut(34.500, 12.500, 3.200)}<path d="M15 24q9 7 18 0" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round"/>${blush(10.500, 37.500, 23.500)}
    <path d="M24 9c-3-3-2-6 0-8 2 2 3 5 0 8zM24 9c-4 .5-6-1.500-6.500-4C20.500 4 23 5.500 24 9zM24 9c4 .5 6-1.500 6.500-4C27.500 4 25 5.500 24 9z" fill="#ff7ac0"/>
    <circle cx="16" cy="38" r="3.300" fill="#5ed24a"/><circle cx="32" cy="38" r="3.300" fill="#5ed24a"/>` },
  heart: { name: 'Ladybird', art: `
    <path d="M17 10C15 6 12 5 10 5M31 10c2-4 5-5 7-5" fill="none" stroke="${K}" stroke-width="2.200" stroke-linecap="round"/><circle cx="9.500" cy="5" r="2.200" fill="${K}"/><circle cx="38.500" cy="5" r="2.200" fill="${K}"/>
    <ellipse cx="24" cy="15" rx="11.500" ry="8.500" fill="${K}"/><path d="M24 46C12 38 4 31 4 23c0-6 4-9.500 9.500-9.500 4.500 0 8 2 10.500 5.500 2.500-3.500 6-5.500 10.500-5.500C40 13.500 44 17 44 23c0 8-8 15-20 23z" fill="#ff3352"/>
    <path d="M24 19v26" stroke="#c4143a" stroke-width="2"/><circle cx="13" cy="23" r="3.300" fill="${K}"/><circle cx="35" cy="23" r="3.300" fill="${K}"/><circle cx="17.500" cy="32.500" r="2.900" fill="${K}"/><circle cx="30.500" cy="32.500" r="2.900" fill="${K}"/>
    <circle cx="19.500" cy="12" r="3" fill="#fff"/><circle cx="28.500" cy="12" r="3" fill="#fff"/>${eyes(20, 28, 12.300, 1.600)}` },
  pill: { name: 'Capsule beetle', art: `
    <path d="M9 21l-5-3M8.500 28H3M9 34l-5 3M39 21l5-3M39.500 28H45M39 34l5 3" stroke="${K}" stroke-width="2.600" stroke-linecap="round"/><path d="M18 8c-1-4-4-5-6-4M30 8c1-4 4-5 6-4" fill="none" stroke="${K}" stroke-width="2.200" stroke-linecap="round"/>
    <path d="M9 20a15 15 0 0 1 30 0v7H9z" fill="#ffd23f"/><path d="M9 26h30v5a15 15 0 0 1-30 0z" fill="#12b5a6"/><rect x="9" y="25" width="30" height="3" fill="#fff"/><path d="M14 19c0-5 3-8 6-9" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" opacity=".8"/>
    ${eyes(18.500, 29.500, 19, 2.500)}${smile(24, 21, 2)}<path d="M24 29v16" stroke="#0b8a80" stroke-width="2"/><circle cx="17" cy="35" r="2.300" fill="#0b8a80"/><circle cx="31" cy="35" r="2.300" fill="#0b8a80"/>` },
  sun: { name: 'Sunny lion', art: `
    <g fill="#ff8a1f">${Array.from({ length: 10 }, (_, i) => `<ellipse cx="24" cy="7.500" rx="6" ry="7" transform="rotate(${i * 36} 24 24)"/>`).join('')}</g><circle cx="24" cy="24" r="16" fill="#ffab2e"/>
    <circle cx="13" cy="14.500" r="3.600" fill="#ffd45e"/><circle cx="35" cy="14.500" r="3.600" fill="#ffd45e"/><circle cx="24" cy="25" r="12.800" fill="#ffd45e"/><ellipse cx="24" cy="30" rx="6" ry="4.500" fill="#fff6dc"/>
    ${eyes(18.500, 29.500, 23.500)}<path d="M21.300 26.500h5.400L24 29.300z" fill="#c8502b"/>${smile(24, 30.500, 2.400)}${blush(14.500, 33.500, 28.500)}` },
  pen: { name: 'Inky squid', art: `
    <g fill="none" stroke="#e0449a" stroke-width="4" stroke-linecap="round"><path d="M14 32c0 5-5 5-5 10M20 34c0 4-2 6-1 10M28 34c0 4 2 6 1 10M34 32c0 5 5 5 5 10"/></g>
    <path d="M24 2l9 11c5 1 8 4 9 8-3 1-6 1-8 0l2 11c0 4-6 5-12 5s-12-1-12-5l2-11c-2 1-5 1-8 0 1-4 4-7 9-8z" fill="#ff6fb8"/><path d="M24 2l5.500 6.700h-11z" fill="${K}"/><path d="M19.500 12.500h9" stroke="#ffc0e0" stroke-width="2.200" stroke-linecap="round"/>
    ${eyes(18.500, 29.500, 25, 3.200)}${smile(24, 29, 2.200)}${blush(15, 33, 30.500, '#e02f7f')}` },
  music: { name: 'Songbird', art: `
    <path d="M34 34l11 6-2-9z" fill="#ffb300"/><ellipse cx="22" cy="28" rx="16.500" ry="15.500" fill="#ffd23f"/><path d="M18 13c-2-4 0-7 3-8 0 2 1 3 3 3 0 2-1 4-3 5z" fill="#ff8a1f"/>
    <path d="M24 27c6-3 13 0 14 6-4 5-13 4-14-6z" fill="#ffb300"/><ellipse cx="17" cy="36" rx="8" ry="5.500" fill="#fff3bf"/>${eyes(12.500, 23, 23.500)}<path d="M14.500 26.500h6.500L17.800 32z" fill="#ff6a2b"/>${blush(8.800, 26.500, 28.500)}
    <path d="M35 17V6l9-2.500v11" fill="none" stroke="#7a45f0" stroke-width="2.600" stroke-linejoin="round"/><ellipse cx="32.800" cy="17.300" rx="3.200" ry="2.600" fill="#7a45f0"/><ellipse cx="41.800" cy="14.800" rx="3.200" ry="2.600" fill="#7a45f0"/><path d="M17 43v3M26 43v3" stroke="#ff8a1f" stroke-width="2.400" stroke-linecap="round"/>` },
  code: { name: 'Web spider', art: `
    <path d="M24 0v12" stroke="#9aa8ba" stroke-width="1.800"/><g fill="none" stroke="#3b2f7a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M13 22L6 15l-3 5M11 28l-7-1-1 6M12 33l-6 5 1 5M35 22l7-7 3 5M37 28l7-1 1 6M36 33l6 5-1 5"/></g>
    <circle cx="24" cy="27" r="15" fill="#5b48c9"/><path d="M15 18c2-3 5-4.500 9-4.500" fill="none" stroke="#9c8cff" stroke-width="2.600" stroke-linecap="round"/><circle cx="18" cy="25" r="5" fill="#fff"/><circle cx="30" cy="25" r="5" fill="#fff"/>${eyes(19, 29, 25.500, 2.600)}
    <path d="M18 34.500l-3 2.500 3 2.500M30 34.500l3 2.500-3 2.500M25.500 34l-3 6" fill="none" stroke="#5dffc0" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round"/>` },
  leaf: { name: 'Caterpillar on a leaf', art: `
    <path d="M3 41C4 24 18 16 46 17c-1 17-13 28-30 27-5 0-9-1-13-3z" fill="#19b36b"/><path d="M4 41c10-4 20-10 33-18" stroke="#0c8a50" stroke-width="2.200" stroke-linecap="round" fill="none"/>
    <circle cx="38" cy="23" r="5" fill="#c6f04a"/><circle cx="32.500" cy="19" r="5.700" fill="#a8dc2d"/><circle cx="25.500" cy="21.500" r="6.300" fill="#c6f04a"/>
    <path d="M12 9C11 5 9 3 7 3M18 8c0-3 2-5 4-6" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round"/><circle cx="7" cy="3" r="1.900" fill="#ff5a4f"/><circle cx="22.300" cy="2.500" r="1.900" fill="#ff5a4f"/><circle cx="15" cy="17" r="10" fill="#d6fa5c"/>${eyes(11.500, 19, 16)}${smile(15.200, 19.500, 2)}${blush(8.500, 22, 20)}` },
  bike: { name: 'Speedy hare', art: `
    <path d="M15 16C9 9 9 1 13 1s7 7 7 14zM33 16c6-7 6-15 2-15s-7 7-7 14z" fill="#d9c7b8"/><path d="M15 13c-3-4-3-9-1.500-9S17 9 17.500 13zM33 13c3-4 3-9 1.500-9S31 9 30.500 13z" fill="#ffb3bd"/>
    <ellipse cx="24" cy="30" rx="15.500" ry="14.500" fill="#efe2d6"/><path d="M8 26c0-9 7-14 16-14s16 5 16 14c-5-2-10-3-16-3s-11 1-16 3z" fill="#ff5a36"/><path d="M17 14.500v8M24 13v9M31 14.500v8" stroke="#ffd23f" stroke-width="2.600" stroke-linecap="round"/>
    ${eyes(17.500, 30.500, 30, 2.500)}${blush(13, 35, 34.500)}<path d="M22 33h4l-2 2.300z" fill="#e2485c"/>${smile(24, 36, 2)}<rect x="22.200" y="38.300" width="3.600" height="3.300" rx=".8" fill="#fff"/>` },
  brush: { name: 'Colourful toucan', art: `
    <path d="M9 47C5 34 6 9 21 7c11-1 13 9 11 17-2 9-4 14-3 23z" fill="#2b3450"/><path d="M13 27c0-9 4-15 10-15 6 0 8 5 6 11-2 7-7 11-11 11-3 0-5-3-5-7z" fill="#fff8ea"/>
    <path d="M25 14c9-3 20 2 20 13 0 3-1 6-2 7-3-7-9-9-19-9z" fill="#ff8a1f"/><path d="M34 14.700c7 2 11 6 11 12.300 0 3-1 6-2 7-1-2.500-2.500-4.300-4.500-5.600z" fill="#ff3d5a"/><path d="M25 14c3-1 6-1 9 .7l1.500 11.600C32.500 25.300 29 25 24 25z" fill="#ffd23f"/><path d="M24.500 21c7-1 14 1 19.500 7" fill="none" stroke="${K}" stroke-width="1.500" stroke-linecap="round"/>
    <circle cx="20.500" cy="18.500" r="4" fill="#35b9ff"/>${eye(20.800, 18.500, 2.400)}<path d="M9 34c3 2 6 7 6 13H9C8 43 8 38 9 34z" fill="#4657a0"/>` },
  star: { name: 'Lucky starfish', art: `
    <path d="M24 3c2.500 0 4 3 5.500 7 1.200 3.200 2.500 4.500 6 4.800 5 .4 9 .8 9.700 3.200.8 2.500-2 4.700-5.800 7.700-2.800 2.200-3.200 3.800-2.300 7.300 1.200 4.700 2 8.500-.1 10-2.100 1.500-5.400-.6-9.400-3.200-2.700-1.700-4.500-1.700-7.200 0-4 2.600-7.300 4.700-9.400 3.200s-1.300-5.300-.1-10c.9-3.500.5-5.100-2.300-7.300C4.800 22.700 2 20.500 2.800 18c.7-2.400 4.700-2.800 9.700-3.200 3.500-.3 4.800-1.600 6-4.800C20 6 21.500 3 24 3z" fill="#ff6a4d"/>
    <g fill="#ffb199"><circle cx="24" cy="9" r="1.700"/><circle cx="9" cy="19" r="1.700"/><circle cx="39" cy="19" r="1.700"/><circle cx="14.500" cy="38" r="1.700"/><circle cx="33.500" cy="38" r="1.700"/><circle cx="24" cy="14" r="1.200"/></g>${eyes(19, 29, 22.500, 2.600)}${smile(24, 26, 3)}${blush(14.500, 33.500, 27, '#e02f4f')}` }
}
