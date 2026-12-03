// Guía de instalación (guia/, guide/): botón para copiar la Redirect URI (el texto del <code>, sin los <wbr>). Sin
// módulos ni dependencias.
const LABELS = document.documentElement.lang === 'en' ? { copied: 'Copied', selected: 'Selected' } : { copied: 'Copiada', selected: 'Seleccionada' };

for (const btn of document.querySelectorAll('button[data-copy]')) {
  const field = document.getElementById(btn.dataset.copy);
  const label = btn.textContent;
  // El aviso va en una región aparte: el texto de un botón que cambia no siempre se anuncia.
  const note = Object.assign(document.createElement('span'), { className: 'visually-hidden' });
  note.setAttribute('role', 'status');
  btn.after(note);
  let timer = null;
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(field.textContent);
      btn.textContent = LABELS.copied;
    } catch {
      getSelection().selectAllChildren(field);
      btn.textContent = LABELS.selected;
    }
    note.textContent = btn.textContent;
    clearTimeout(timer);
    timer = setTimeout(() => { btn.textContent = label; note.textContent = ''; }, 1800);
  });
}
