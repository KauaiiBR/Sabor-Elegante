const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function setActiveNav() {
  const current = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('[data-nav]').forEach((link) => {
    if (link.getAttribute('href') === current) link.classList.add('active');
  });
}

function initAboutToggle() {
  const button = document.querySelector('[data-toggle-about]');
  const content = document.querySelector('[data-about-content]');
  if (!button || !content) return;

  button.addEventListener('click', () => {
    const isHidden = content.hasAttribute('hidden');
    content.toggleAttribute('hidden');
    button.textContent = isHidden ? 'Mostrar Menos' : 'Mostrar Mais';
  });
}

function initReservationForm() {
  const form = document.querySelector('[data-reservation-form]');
  if (!form) return;

  const success = document.querySelector('[data-reservation-success]');
  const phone = form.querySelector('#telefone');

  if (phone) {
    phone.addEventListener('input', () => {
      let value = phone.value.replace(/\D/g, '').slice(0, 11);
      if (value.length > 6) value = value.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
      else if (value.length > 2) value = value.replace(/(\d{2})(\d{0,5})/, '($1) $2');
      else if (value.length > 0) value = value.replace(/(\d{0,2})/, '($1');
      phone.value = value;
    });
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    let valid = true;

    form.querySelectorAll('[data-required]').forEach((field) => {
      const error = form.querySelector(`[data-error-for="${field.id}"]`);
      const isEmail = field.type === 'email';
      const emailOk = !isEmail || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value);
      const phoneOk = field.id !== 'telefone' || field.value.replace(/\D/g, '').length >= 10;
      const fieldValid = Boolean(field.value.trim()) && emailOk && phoneOk;
      if (error) error.style.display = fieldValid ? 'none' : 'block';
      if (!fieldValid) valid = false;
    });

    if (!valid) return;
    form.reset();
    if (success) {
      success.hidden = false;
      setTimeout(() => success.hidden = true, 5000);
    }
  });
}

function initGallery() {
  const modalImage = document.querySelector('#modal-imagem');
  const galleryModal = document.querySelector('#galeriaModal');
  if (!modalImage || !galleryModal) return;

  galleryModal.addEventListener('show.bs.modal', (event) => {
    const trigger = event.relatedTarget;
    modalImage.src = trigger?.dataset.image || '';
    modalImage.alt = trigger?.dataset.alt || 'Imagem ampliada do restaurante';
  });
}

function initMenu() {
  const buttons = document.querySelectorAll('[data-filter]');
  const categories = document.querySelectorAll('[data-category-section]');
  if (!buttons.length) return;

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      const filter = button.dataset.filter;
      buttons.forEach((item) => item.classList.remove('active'));
      button.classList.add('active');
      categories.forEach((section) => {
        section.hidden = filter !== 'all' && section.dataset.categorySection !== filter;
      });
    });
  });
}

function initCart() {
  const cartButton = document.querySelector('#cart-button');
  const cartSidebar = document.querySelector('#cart-sidebar');
  const cartOverlay = document.querySelector('#cart-overlay');
  const closeCart = document.querySelector('#close-cart');
  const itemsContainer = document.querySelector('#cart-items');
  const count = document.querySelector('#cart-count');
  const subtotalEl = document.querySelector('#cart-subtotal');
  const serviceEl = document.querySelector('#cart-service');
  const totalEl = document.querySelector('#cart-total');
  const checkout = document.querySelector('#checkout-btn');
  if (!cartButton || !cartSidebar) return;

  let cart = [];

  const openCart = () => {
    cartSidebar.classList.add('open');
    cartOverlay.classList.add('open');
  };

  const closeCartPanel = () => {
    cartSidebar.classList.remove('open');
    cartOverlay.classList.remove('open');
  };

  const updateCart = () => {
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const service = subtotal * 0.1;
    const total = subtotal + service;

    count.textContent = totalItems;
    subtotalEl.textContent = currency.format(subtotal);
    serviceEl.textContent = currency.format(service);
    totalEl.textContent = currency.format(total);

    itemsContainer.innerHTML = cart.length
      ? cart.map((item) => `
        <div class="d-flex justify-content-between gap-3 border-bottom py-3" data-cart-item="${item.name}">
          <div>
            <strong>${item.name}</strong>
            <div class="text-muted small">${currency.format(item.price)}</div>
          </div>
          <div class="d-flex align-items-center gap-2">
            <button class="btn btn-sm btn-outline-secondary" data-decrease="${item.name}">-</button>
            <span>${item.quantity}</span>
            <button class="btn btn-sm btn-outline-secondary" data-increase="${item.name}">+</button>
            <button class="btn btn-sm btn-danger" data-remove="${item.name}">x</button>
          </div>
        </div>`).join('')
      : '<p class="text-center text-muted">Seu carrinho está vazio.</p>';
  };

  document.querySelectorAll('[data-add-cart]').forEach((button) => {
    button.addEventListener('click', () => {
      const name = button.dataset.name;
      const price = Number(button.dataset.price);
      const item = cart.find((entry) => entry.name === name);
      if (item) item.quantity += 1;
      else cart.push({ name, price, quantity: 1 });
      updateCart();
      button.textContent = 'Adicionado!';
      setTimeout(() => button.textContent = 'Adicionar', 1200);
    });
  });

  itemsContainer.addEventListener('click', (event) => {
    const target = event.target;
    const inc = target.dataset.increase;
    const dec = target.dataset.decrease;
    const rem = target.dataset.remove;
    if (inc) cart.find((item) => item.name === inc).quantity += 1;
    if (dec) {
      const item = cart.find((entry) => entry.name === dec);
      item.quantity -= 1;
      if (item.quantity <= 0) cart = cart.filter((entry) => entry.name !== dec);
    }
    if (rem) cart = cart.filter((entry) => entry.name !== rem);
    updateCart();
  });

  checkout.addEventListener('click', () => {
    if (!cart.length) return alert('Seu carrinho está vazio.');
    alert('Pedido finalizado com sucesso! Obrigado pela preferência.');
    cart = [];
    updateCart();
    closeCartPanel();
  });

  cartButton.addEventListener('click', (event) => {
    event.preventDefault();
    openCart();
  });
  closeCart.addEventListener('click', closeCartPanel);
  cartOverlay.addEventListener('click', closeCartPanel);
  updateCart();
}

document.addEventListener('DOMContentLoaded', () => {
  setActiveNav();
  initAboutToggle();
  initReservationForm();
  initGallery();
  initMenu();
  initCart();
});
