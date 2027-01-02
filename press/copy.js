for (const b of document.querySelectorAll('[data-copy]')) b.onclick = async () => {
  const words = document.getElementById(b.dataset.copy)
  try { await navigator.clipboard.writeText(words.innerText.trim()); b.textContent = 'Copied' } catch { getSelection().selectAllChildren(words); b.textContent = 'Selected, now copy it' }
  setTimeout(() => { b.textContent = 'Copy' }, 2500)
}
