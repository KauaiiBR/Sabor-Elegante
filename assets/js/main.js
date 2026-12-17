const money = (cents) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
const page = document.body.dataset.page;
const storeKey = 'sabor-elegante-cart-v2';
const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
let catalog = [];
let cart = {};
try {
  const saved = JSON.parse(localStorage.getItem(storeKey) || '{}');
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) cart = saved;
} catch { cart = {}; }

function renderShell() {
  const links = [['index.html', 'Início'], ['sobre.html', 'Nossa essência'], ['cardapio.html', 'Cardápio'], ['reservas.html', 'Reservas'], ['contato.html', 'Contato']];
  const footer = document.querySelector('#site-footer');
  if (footer) footer.innerHTML = `<footer class="site-footer"><div class="container"><div class="footer-top"><div><a class="brand footer-brand" href="index.html"><span class="brand-mark">se</span><span>Sabor<br>Elegante<small>Gastronomia & encontros</small></span></a><p>Uma experiência para saborear, compartilhar e lembrar. A melhor parte é estar junto.</p></div><div><div class="footer-label">EXPLORE</div><nav class="footer-nav" aria-label="Navegação do rodapé">${links.map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}</nav></div><div><div class="footer-label">FAÇA PARTE</div><p>Sua próxima boa memória começa com uma mesa.</p><a class="footer-cta" href="reservas.html">Solicitar reserva <span aria-hidden="true">↗</span></a></div></div><div class="footer-bottom"><span>© ${new Date().getFullYear()} SABOR ELEGANTE. TODOS OS DIREITOS RESERVADOS.</span><span>PROJETO DEMONSTRATIVO · FOTOS ILUSTRATIVAS</span></div></div></footer>`;
  const toggle = document.querySelector('#menu-toggle');
  const closeMenu = () => {
    toggle?.setAttribute('aria-expanded', 'false');
    toggle?.setAttribute('aria-label', 'Abrir menu');
    if (toggle) toggle.textContent = '☰';
    document.querySelector('#header')?.classList.remove('menu-open');
  };
  toggle?.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    toggle.textContent = open ? '✕' : '☰';
    document.querySelector('#header').classList.toggle('menu-open', open);
  });
  document.querySelector('#nav-links')?.addEventListener('click', (event) => {
    if (event.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMenu(); });
  window.addEventListener('resize', () => { if (innerWidth > 1150) closeMenu(); });
  document.addEventListener('scroll', () => document.querySelector('#header')?.classList.toggle('scrolled', scrollY > 30), { passive: true });
  if (page === 'cardapio') document.querySelector('#header-cart')?.addEventListener('click', (event) => {
    event.preventDefault();
    openCart();
  });
  updateCount();
}

function reveal() {
  const items = document.querySelectorAll('.reveal:not(.visible)');
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach((item) => item.classList.add('visible'));
    return;
  }
  const observer = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (isIntersecting) { target.classList.add('visible'); observer.unobserve(target); }
  }), { threshold: 0.1, rootMargin: '0px 0px 40px 0px' });
  items.forEach((item) => observer.observe(item));
}

function tilt() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || matchMedia('(pointer: coarse)').matches) return;
  document.querySelectorAll('.tilt-card').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width - .5) * 8;
      const y = ((event.clientY - rect.top) / rect.height - .5) * -8;
      card.style.transform = `perspective(1100px) rotateX(${y}deg) rotateY(${x}deg) translateY(-5px)`;
    });
    card.addEventListener('pointerleave', () => card.style.transform = '');
  });
}

function updateCount() {
  const count = Object.values(cart).reduce((sum, number) => sum + (Number.isInteger(number) && number > 0 ? number : 0), 0);
  const badge = document.querySelector('#header-count');
  if (badge) badge.textContent = String(count);
  localStorage.setItem(storeKey, JSON.stringify(cart));
}

async function request(path, data, method = 'POST', token) {
  const response = await fetch(path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: data === undefined ? undefined : JSON.stringify(data) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Não foi possível concluir. Tente novamente.');
  return result;
}

function status(element, message, error = false) {
  element.textContent = message;
  element.classList.toggle('error', error);
}

function renderMenu(filter = 'Todos') {
  const shown = catalog.filter((product) => filter === 'Todos' || product.category === filter);
  document.querySelector('#menu-count').textContent = `${shown.length} ${shown.length === 1 ? 'ITEM' : 'ITENS'}`;
  document.querySelector('#menu-grid').innerHTML = shown.map((product) => `<article class="dish-card reveal"><div class="dish-image"><img src="https://images.unsplash.com/${encodeURIComponent(product.image)}?auto=format&fit=crop&w=900&q=80" loading="lazy" alt="${escapeHTML(product.name)}">${product.tag ? `<span class="dish-tag">${escapeHTML(product.tag)}</span>` : ''}</div><div class="dish-info"><span class="dish-category">${escapeHTML(product.category)}</span><h3>${escapeHTML(product.name)}</h3><p>${escapeHTML(product.description)}</p><div class="dish-foot"><strong>${money(product.price)}</strong><button class="add-button" data-add="${escapeHTML(product.id)}" aria-label="Adicionar ${escapeHTML(product.name)} ao pedido">Adicionar <span aria-hidden="true">＋</span></button></div></div></article>`).join('');
  reveal();
}

let lastFocus;
function openCart() {
  const drawer = document.querySelector('#cart-drawer');
  if (!drawer) return;
  lastFocus = document.activeElement;
  renderCart();
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  document.querySelector('#cart-backdrop').hidden = false;
  document.body.classList.add('no-scroll');
  document.querySelector('#cart-close').focus();
}
function closeCart() {
  const drawer = document.querySelector('#cart-drawer');
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  document.querySelector('#cart-backdrop').hidden = true;
  document.body.classList.remove('no-scroll');
  lastFocus?.focus();
}
function renderCart() {
  const entries = Object.entries(cart).filter(([id, quantity]) => catalog.some((item) => item.id === id) && Number.isInteger(quantity) && quantity > 0);
  const total = entries.reduce((sum, [id, quantity]) => sum + catalog.find((item) => item.id === id).price * quantity, 0);
  document.querySelector('#cart-items').innerHTML = entries.length ? entries.map(([id, quantity]) => {
    const item = catalog.find((product) => product.id === id);
    return `<div class="cart-item"><div><h3>${escapeHTML(item.name)}</h3><small>${money(item.price)} cada</small></div><div class="quantity-controls"><button data-qty="${id}" data-change="-1" aria-label="Diminuir ${escapeHTML(item.name)}">−</button><span>${quantity}</span><button data-qty="${id}" data-change="1" aria-label="Aumentar ${escapeHTML(item.name)}">+</button><button class="remove-item" data-remove="${id}" aria-label="Remover ${escapeHTML(item.name)}">✕</button></div></div>`;
  }).join('') : '<p class="fine-print">Seu pedido está vazio. Escolha algo delicioso no cardápio.</p>';
  document.querySelector('#cart-total').textContent = money(total);
  document.querySelector('#checkout-start').disabled = !entries.length;
  if (!entries.length) document.querySelector('#checkout-form').hidden = true;
  updateCount();
}

async function initMenu() {
  if (page !== 'cardapio') return;
  try {
    const response = await fetch('/api/menu');
    if (!response.ok) throw new Error('Servidor indisponível.');
    catalog = await response.json();
    renderMenu();
  } catch {
    document.querySelector('#menu-grid').innerHTML = '<p>Não foi possível carregar o cardápio. Inicie o site com <code>npm start</code> e tente novamente.</p>';
  }
  document.querySelector('#menu-filters').addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    document.querySelectorAll('[data-filter]').forEach((filter) => {
      filter.classList.toggle('active', filter === button);
      filter.setAttribute('aria-pressed', String(filter === button));
    });
    renderMenu(button.dataset.filter);
  });
  document.querySelector('#menu-grid').addEventListener('click', (event) => {
    const button = event.target.closest('[data-add]');
    if (!button) return;
    const id = button.dataset.add;
    if (!catalog.some((item) => item.id === id)) return;
    cart[id] = Math.min(30, (Number.isInteger(cart[id]) ? cart[id] : 0) + 1);
    renderCart();
    button.textContent = 'Adicionado ✓';
    setTimeout(() => { if (button.isConnected) button.innerHTML = 'Adicionar <span aria-hidden="true">＋</span>'; }, 1200);
    openCart();
  });
  document.querySelector('#cart-items').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const id = button.dataset.qty || button.dataset.remove;
    if (!id || !catalog.some((item) => item.id === id)) return;
    if (button.dataset.remove) delete cart[id];
    else {
      cart[id] = Math.max(0, Math.min(30, cart[id] + Number(button.dataset.change)));
      if (!cart[id]) delete cart[id];
    }
    renderCart();
  });
  document.querySelector('#cart-close').addEventListener('click', closeCart);
  document.querySelector('#cart-backdrop').addEventListener('click', closeCart);
  document.addEventListener('keydown', (event) => {
    if (!document.querySelector('#cart-drawer').classList.contains('open')) return;
    if (event.key === 'Escape') closeCart();
    if (event.key === 'Tab') {
      const focusable = [...document.querySelector('#cart-drawer').querySelectorAll('button:not(:disabled),input:not([hidden]),textarea')].filter((item) => item.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  document.querySelector('#checkout-start').addEventListener('click', () => {
    document.querySelector('#checkout-form').hidden = false;
    document.querySelector('#checkout-start').hidden = true;
    document.querySelector('#order-name').focus();
  });
  document.querySelector('#checkout-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget, button = form.querySelector('button[type=submit]'), message = document.querySelector('#order-message');
    button.disabled = true;
    try {
      const values = Object.fromEntries(new FormData(form));
      const result = await request('/api/orders', { ...values, items: Object.entries(cart).map(([id, quantity]) => ({ id, quantity })) });
      cart = {}; renderCart(); form.reset(); form.hidden = true;
      document.querySelector('#checkout-start').hidden = false;
      status(message, `Pedido registrado! Protocolo: ${result.code}. Nossa equipe entrará em contato para confirmar disponibilidade e pagamento.`);
    } catch (error) { status(message, error.message, true); }
    finally { button.disabled = false; }
  });
  renderCart();
  if (location.hash === '#pedido') openCart();
}

function initForm(id, endpoint, messageId, transform, success) {
  const form = document.querySelector(id);
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type=submit]'), message = document.querySelector(messageId);
    if (!form.reportValidity()) return;
    button.disabled = true;
    status(message, 'Enviando...');
    try {
      const result = await request(endpoint, transform(Object.fromEntries(new FormData(form))));
      form.reset();
      success(result, message);
    } catch (error) { status(message, error.message, true); }
    finally { button.disabled = false; }
  });
}

function initForms() {
  const date = document.querySelector('#reservation-date');
  if (date) {
    const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const later = new Date(today); later.setDate(later.getDate() + 90);
    const localDate = (value) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
    date.min = localDate(today); date.max = localDate(later);
  }
  initForm('#reservation-form', '/api/reservations', '#reservation-message', (data) => ({ ...data, guests: Number(data.guests) }), (result, message) => status(message, `Solicitação recebida! Protocolo: ${result.code}. Sua mesa ainda não está confirmada; aguarde o contato da equipe.`));
  initForm('#contact-form', '/api/messages', '#contact-message', (data) => data, (result, message) => status(message, `Mensagem recebida! Protocolo: ${result.code}. Obrigado pelo contato.`));
}

function initAdmin() {
  const form = document.querySelector('#admin-login');
  if (!form) return;
  let token = '', active = 'orders';
  const load = async () => {
    const list = document.querySelector('#admin-list'), message = document.querySelector('#admin-message');
    list.textContent = 'Carregando...';
    try {
      const rows = await request(`/api/admin/${active}`, undefined, 'GET', token);
      list.innerHTML = rows.length ? rows.map((row) => `<article class="admin-record"><strong>${escapeHTML(row.code)}</strong> · ${escapeHTML(row.created_at)}<p>${escapeHTML(row.customer || row.name)} ${row.phone ? `· ${escapeHTML(row.phone)}` : ''} ${row.email ? `· ${escapeHTML(row.email)}` : ''}</p>${row.items ? `<p>${row.items.map((item) => `${escapeHTML(item.name)} × ${item.quantity}`).join(' · ')} · ${money(row.total)}</p>` : ''}${row.date ? `<p>${escapeHTML(row.date)} às ${escapeHTML(row.time)} · ${row.guests} pessoa(s)</p>` : ''}${row.message ? `<p>${escapeHTML(row.message)}</p>` : ''}${row.notes ? `<p>Obs.: ${escapeHTML(row.notes)}</p>` : ''}${row.status ? `<label>Status: <select data-record="${row.code}">${(active === 'orders' ? ['recebido','confirmado','concluido','cancelado'] : ['pendente','confirmada','cancelada']).map((s) => `<option value="${s}" ${row.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>` : ''}</article>`).join('') : '<p>Nenhum registro encontrado.</p>';
      status(message, '');
    } catch (error) { list.textContent = ''; status(message, error.message, true); }
  };
  form.addEventListener('submit', (event) => { event.preventDefault(); token = form.elements.token.value.trim(); load(); });
  document.querySelectorAll('[data-admin-tab]').forEach((button) => button.addEventListener('click', () => {
    active = button.dataset.adminTab;
    document.querySelectorAll('[data-admin-tab]').forEach((item) => item.classList.toggle('active', item === button));
    if (token) load();
  }));
  document.querySelector('#admin-list').addEventListener('change', async (event) => {
    const field = event.target.closest('[data-record]');
    if (!field) return;
    try { await request(`/api/admin/${active}/${field.dataset.record}`, { status: field.value }, 'PATCH', token); status(document.querySelector('#admin-message'), 'Status atualizado.'); }
    catch (error) { status(document.querySelector('#admin-message'), error.message, true); load(); }
  });
}

renderShell();
reveal();
tilt();
initMenu();
initForms();
initAdmin();
