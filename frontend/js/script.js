/* GAMEZONE — JavaScript Vanilla compartido entre cinco páginas. */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  configurarTema();
  configurarMenu();
  configurarGaleria();
  configurarNoticias();
  configurarFormulario();
  document.querySelectorAll('.current-year').forEach(elemento => {
    elemento.textContent = new Date().getFullYear();
  });
});

// Conserva la preferencia entre páginas. Si no es posible acceder a localStorage,
// mantiene el cambio de tema durante la página actual.
function configurarTema() {
  const boton = document.querySelector('.theme-toggle');
  if (!boton) return;
  let temaGuardado = null;
  try { temaGuardado = localStorage.getItem('gamezone-theme'); } catch (_) {}
  aplicarTema(temaGuardado === 'light' ? 'light' : 'dark', boton);
  boton.addEventListener('click', () => {
    const nuevo = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    aplicarTema(nuevo, boton);
    try { localStorage.setItem('gamezone-theme', nuevo); } catch (_) {}
  });
}
function aplicarTema(tema, boton) {
  document.documentElement.dataset.theme = tema;
  const claro = tema === 'light';
  boton.setAttribute('aria-pressed', String(claro));
  boton.setAttribute('aria-label', claro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
  boton.setAttribute('title', claro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
  const icono = boton.querySelector('.theme-icon');
  if (icono) icono.textContent = claro ? '☾' : '☀';
}

function configurarMenu() {
  const boton = document.querySelector('.menu-toggle');
  const menu = document.querySelector('#nav-principal');
  if (!boton || !menu) return;
  const cerrar = () => {
    menu.classList.remove('is-open');
    boton.setAttribute('aria-expanded', 'false');
    boton.setAttribute('aria-label', 'Abrir menú');
    boton.querySelector('span').textContent = '☰';
  };
  boton.addEventListener('click', () => {
    const abierto = menu.classList.toggle('is-open');
    boton.setAttribute('aria-expanded', String(abierto));
    boton.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
    boton.querySelector('span').textContent = abierto ? '✕' : '☰';
  });
  menu.querySelectorAll('a').forEach(enlace => enlace.addEventListener('click', cerrar));
  document.addEventListener('keydown', evento => {
    if (evento.key === 'Escape' && menu.classList.contains('is-open')) {
      cerrar(); boton.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth >= 768) cerrar();
  });
}

function configurarGaleria() {
  const botones = document.querySelectorAll('.filter-btn');
  const juegos = document.querySelectorAll('.game-item');
  const contador = document.querySelector('#gallery-count');
  if (!botones.length || !juegos.length) return;
  botones.forEach(boton => boton.addEventListener('click', () => {
    const filtro = boton.dataset.filter;
    let visibles = 0;
    juegos.forEach(item => {
      const tarjeta = item.querySelector('[data-category]');
      const mostrar = filtro === 'Todos' || tarjeta?.dataset.category === filtro;
      item.hidden = !mostrar;
      if (mostrar) visibles++;
    });
    botones.forEach(opcion => {
      const activo = opcion === boton;
      opcion.classList.toggle('active', activo);
      opcion.setAttribute('aria-pressed', String(activo));
    });
    if (contador) contador.textContent = `${visibles} ${visibles === 1 ? 'videojuego' : 'videojuegos'}`;
    const sinResultados = document.querySelector('#gallery-empty');
    if (sinResultados) sinResultados.hidden = visibles !== 0;
  }));
}

function configurarNoticias() {
  document.querySelectorAll('.read-more').forEach(boton => {
    const detalle = document.getElementById(boton.getAttribute('aria-controls'));
    if (!detalle) return;
    boton.addEventListener('click', () => {
      const expandir = detalle.hidden;
      detalle.hidden = !expandir;
      boton.setAttribute('aria-expanded', String(expandir));
      boton.textContent = expandir ? 'Leer menos ↑' : 'Leer más ↓';
    });
  });
}

function configurarFormulario() {
  const formulario = document.querySelector('#contact-form');
  if (!formulario) return;
  const campos = ['nombre', 'email', 'asunto', 'mensaje', 'condiciones'];
  const obtener = id => formulario.elements.namedItem(id);
  function error(id, mensaje) {
    const elemento = obtener(id);
    const aviso = document.getElementById(`error-${id}`);
    if (aviso) aviso.textContent = mensaje;
    if (elemento) {
      elemento.classList.toggle('invalid', Boolean(mensaje));
      if (mensaje) elemento.setAttribute('aria-invalid', 'true');
      else elemento.removeAttribute('aria-invalid');
    }
  }
  function validar(id) {
    const campo = obtener(id);
    if (!campo) return true;
    const valor = id === 'condiciones' ? '' : campo.value.trim();
    let mensaje = '';
    if (id === 'nombre' && valor.length < 3) mensaje = 'Escribe un nombre de al menos 3 caracteres.';
    if (id === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)) mensaje = 'Escribe un correo electrónico válido.';
    if (id === 'asunto' && !valor) mensaje = 'Indica el asunto de tu mensaje.';
    if (id === 'mensaje' && valor.length < 10) mensaje = 'El mensaje debe contener al menos 10 caracteres.';
    if (id === 'condiciones' && !campo.checked) mensaje = 'Debes aceptar las condiciones de uso.';
    error(id, mensaje);
    return !mensaje;
  }
  campos.forEach(id => {
    const campo = obtener(id);
    if (!campo) return;
    campo.addEventListener(id === 'condiciones' ? 'change' : 'input', () => {
      if (campo.classList.contains('invalid')) validar(id);
      const feedback = document.querySelector('#form-feedback');
      if (feedback?.classList.contains('success')) { feedback.textContent = ''; feedback.className = 'form-feedback'; }
    });
  });
  formulario.addEventListener('submit', async evento => {
    evento.preventDefault();
    const resultados = campos.map(validar);
    const feedback = document.querySelector('#form-feedback');
    if (!feedback) return;
    if (resultados.every(Boolean)) {
      const submit=formulario.querySelector('button[type=submit]'); submit.disabled=true;
      feedback.textContent='Enviando mensaje…';
      try { const body=Object.fromEntries(new FormData(formulario)); body.condiciones=obtener('condiciones').checked;
        await api('/contacto',{method:'POST',body}); feedback.textContent='Mensaje guardado correctamente en GameZone.'; feedback.className='form-feedback success'; formulario.reset(); campos.forEach(id=>error(id,''));
      } catch(e){feedback.textContent=e.message;feedback.className='form-feedback error';} finally{submit.disabled=false;}
    } else {
      feedback.textContent = 'Revisa los campos señalados antes de continuar.';
      feedback.className = 'form-feedback error';
      const primero = campos.find((id, i) => !resultados[i]);
      if (primero) obtener(primero).focus();
    }
  });
}


/* Filtros exclusivos de gallery.html. No modifica la navegación ni el tema global. */
document.addEventListener("DOMContentLoaded", () => {
  const gallery = document.querySelector(".gallery-page");
  if (!gallery) return;

  const filterButtons = gallery.querySelectorAll(".filter-button");
  const gameCards = gallery.querySelectorAll(".gallery-card");
  const resultsNumber = gallery.querySelector("#results-number");
  const emptyState = gallery.querySelector("#empty-state");

  const applyFilter = (filter) => {
    let count = 0;

    gameCards.forEach((card) => {
      const visible = filter === "all" || card.dataset.category === filter;
      card.hidden = !visible;
      if (visible) count++;
    });

    filterButtons.forEach((button) => {
      const active = button.dataset.filter === filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    if (resultsNumber) resultsNumber.textContent = String(count);
    if (emptyState) emptyState.hidden = count !== 0;
  };

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => applyFilter(button.dataset.filter || "all"));
  });

  applyFilter("all");
});


/* ==========================================
   GAMEZONE - MODAL DE VIDEOJUEGOS
   Complemento para script.js original
========================================== */

document.addEventListener("DOMContentLoaded", () => {

    const modal = document.getElementById("game-modal");

    // Si la página no tiene modal, no hacer nada.
    if (!modal) return;

    const modalImage = document.getElementById("modal-image");
    const modalTitle = document.getElementById("modal-title");
    const modalCategory = document.getElementById("modal-category");
    const modalDescription = document.getElementById("modal-description");
    const modalNewsButton = document.getElementById("modal-news-button");
    const closeButton = modal.querySelector(".game-modal-close");

    if (
        !modalImage ||
        !modalTitle ||
        !modalCategory ||
        !modalDescription ||
        !modalNewsButton ||
        !closeButton
    ) return;

    let ultimoBoton = null;

    // Información personalizada de videojuegos
    const gameDetails = {

        minecraft: {
            title: "Minecraft",
            category: "AVENTURA · CONSTRUCCIÓN",
            description:
                "Explora mundos infinitos, construye estructuras y descubre nuevas aventuras.",
            image: "img/img_minecraft.jpg"
        },

        fortnite: {
            title: "Fortnite",
            category: "ACCIÓN · BATTLE ROYALE",
            description:
                "Compite en emocionantes partidas, construye y disfruta de eventos especiales.",
            image: "img/img_fortnite.jpeg"
        },

        valorant: {
            title: "Valorant",
            category: "ACCIÓN · TÁCTICO",
            description:
                "Un videojuego donde la precisión y el trabajo en equipo son fundamentales.",
            image: "img/img_valorant.jpg"
        },

        zelda: {
            title: "The Legend of Zelda",
            category: "AVENTURA · FANTASÍA",
            description:
                "Explora tierras misteriosas, resuelve acertijos y descubre secretos.",
            image: "img/img_loz.jpg"
        },

        godofwar: {
            title: "God of War",
            category: "ACCIÓN · AVENTURA",
            description:
                "Una aventura épica con combates intensos y criaturas mitológicas.",
            image: "img/img_gow.jpg"
        },

        rocketleague: {
            title: "Rocket League",
            category: "DEPORTES · COMPETICIÓN",
            description:
                "Combina fútbol y vehículos en partidos de velocidad y acrobacias.",
            image: "img/img_rocket.jpg"
        },

        fc: {
            title: "EA SPORTS FC",
            category: "DEPORTES · FÚTBOL",
            description:
                "Forma tu equipo y vive la emoción del fútbol competitivo.",
            image: "img/img_eafc.jpg"
        },

        civilization: {
            title: "Civilization VI",
            category: "ESTRATEGIA · HISTORIA",
            description:
                "Construye una civilización y desarrolla tu propio imperio.",
            image: "img/img_civi.jpg"
        },

        stardew: {
            title: "Stardew Valley",
            category: "SIMULACIÓN · AVENTURA",
            description:
                "Cultiva tu granja, pesca, explora y conoce una comunidad llena de vida.",
            image: "img/img_stardew.jpg"
        },

        hollow: {
            title: "Hollow Knight",
            category: "AVENTURA · EXPLORACIÓN",
            description:
                "Descubre un reino subterráneo lleno de misterios y desafíos.",
            image: "img/img_hollow.jpg"
        },

        aoe: {
            title: "Age of Empires II",
            category: "ESTRATEGIA · HISTORIA",
            description:
                "Reúne recursos, construye ciudades y dirige ejércitos.",
            image: "img/img_age.jpg"
        },

        forza: {
            title: "Forza Horizon",
            category: "CARRERAS · DEPORTES",
            description:
                "Explora paisajes y participa en emocionantes carreras.",
            image: "img/img_forza.jpg"
        }
    };

    // ABRIR MODAL
    function abrirModal(item, boton) {

        const card = item.querySelector(".game-card");
        if (!card) return;

        const title = card.querySelector("h3");
        const description = card.querySelector(".card-content p");
        const image = card.querySelector(".card-image img");
        const category = card.querySelector(".card-badge");

        const custom = gameDetails[item.id] || {};

        ultimoBoton = boton;

        modalTitle.textContent =
            custom.title || title?.textContent || "Videojuego";

        modalCategory.textContent =
            custom.category || category?.textContent || "Videojuego";

        modalDescription.textContent =
            custom.description || description?.textContent || "";

        modalImage.src =
            custom.image || image?.getAttribute("src") || "";

        modalImage.alt =
            "Imagen de " + modalTitle.textContent;

        modalNewsButton.textContent =
            "Explorar noticias gamer";

        modalNewsButton.href = "news.html";

        modal.classList.add("is-open");
        modal.setAttribute("aria-hidden", "false");

        document.body.classList.add("modal-abierto");

        closeButton.focus();
    }

    // CERRAR MODAL
    function cerrarModal() {

        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");

        document.body.classList.remove("modal-abierto");

        if (ultimoBoton) {
            ultimoBoton.focus();
        }
    }

    // BOTONES EXPLORAR JUEGO
    document.querySelectorAll(
        ".game-item .text-link"
    ).forEach(boton => {

        boton.addEventListener("click", evento => {

            const item = boton.closest(".game-item");

            if (!item) return;

            evento.preventDefault();

            abrirModal(item, boton);
        });
    });

    // CERRAR CON LA X O FONDO
    modal.querySelectorAll(
        "[data-close-modal]"
    ).forEach(elemento => {

        elemento.addEventListener(
            "click",
            cerrarModal
        );
    });

    // CERRAR CON ESCAPE
    document.addEventListener("keydown", evento => {

        if (
            evento.key === "Escape" &&
            modal.classList.contains("is-open")
        ) {
            cerrarModal();
        }
    });

});

/* FIN DEL COMPLEMENTO */
