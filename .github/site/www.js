export default { fetch(r) { const u = new URL(r.url); return Response.redirect('https://streakbound.com' + u.pathname + u.search, 301) } }
