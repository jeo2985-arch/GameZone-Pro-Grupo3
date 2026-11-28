(() => {
  'use strict';
  document.querySelectorAll('.password-field').forEach(field => {
    const input = field.querySelector('input');
    const button = field.querySelector('button.password-eye');
    if (!input || !button) return;
    const update = visible => {
      input.type = visible ? 'text' : 'password';
      const label = visible ? 'Ocultar contraseña' : 'Mostrar contraseña';
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(visible));
      button.title = label;
      button.classList.toggle('is-visible', visible);
    };
    button.addEventListener('click', () => update(input.type === 'password'));
    if (input.form) input.form.addEventListener('reset', () => update(false));
    update(false);
  });
})();
