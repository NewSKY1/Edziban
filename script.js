// ===== CONFIG =====
const API = window.location.origin + '/api';

function getToken() { return localStorage.getItem('foodieland-token'); }
function getUser() { return JSON.parse(localStorage.getItem('foodieland-user') || 'null'); }

// ===== MOBILE NAV =====
const hamburger = document.getElementById('hamburger');
const navLinks = document.querySelector('.nav-links');
let navOpen = false;

hamburger.addEventListener('click', () => {
  navOpen = !navOpen;
  navLinks.classList.toggle('open', navOpen);
});

navLinks.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => {
    if (window.innerWidth <= 900) {
      navLinks.classList.remove('open');
      navOpen = false;
    }
  });
});

document.querySelector('.logo').addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ===== LOGIN/ACCOUNT BUTTON =====
const btnAccount = document.getElementById('btn-account');
const accountText = document.getElementById('account-text');

function updateAccountUI() {
  const user = getUser();
  if (user) {
    accountText.textContent = user.name.split(' ')[0];
    btnAccount.classList.add('logged-in');
    btnAccount.href = '#';
    btnAccount.addEventListener('click', handleAccountClick);
  } else {
    accountText.textContent = 'Login';
    btnAccount.classList.remove('logged-in');
    btnAccount.href = '/login';
  }
}

function handleAccountClick(e) {
  const user = getUser();
  if (user) {
    e.preventDefault();
    if (confirm(`Logged in as ${user.name}\n\nDo you want to log out?`)) {
      localStorage.removeItem('foodieland-token');
      localStorage.removeItem('foodieland-user');
      updateAccountUI();
      showToast('Logged out successfully');
      updateCartUI();
    }
  }
}

updateAccountUI();

// ===== SCROLL REVEALS AND 3D MOTION =====
const motionTargets = document.querySelectorAll('.dish-card, .cat-item, .about-inner, .newsletter-inner');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduceMotion || !('IntersectionObserver' in window)) {
  motionTargets.forEach(target => target.classList.add('is-visible'));
} else {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  motionTargets.forEach((target, index) => {
    target.style.setProperty('--reveal-delay', `${(index % 6) * 70}ms`);
    revealObserver.observe(target);
  });
}

if (!reduceMotion) {
  const setTilt = (element, event, prefix, intensity) => {
    const bounds = element.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    element.style.setProperty(`--${prefix}-x`, `${(0.5 - y) * intensity}deg`);
    element.style.setProperty(`--${prefix}-y`, `${(x - 0.5) * intensity}deg`);
  };

  document.querySelectorAll('.dish-card').forEach(card => {
    card.addEventListener('pointermove', event => setTilt(card, event, 'tilt', 8));
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
    });
  });

  const heroVisual = document.querySelector('.hero-visual');
  const heroImage = document.querySelector('.hero-img-wrap');
  heroVisual.addEventListener('pointermove', event => {
    setTilt(heroImage, event, 'hero-tilt', 7);
    const x = (event.clientX / window.innerWidth - 0.5) * 18;
    const y = (event.clientY / window.innerHeight - 0.5) * 18;
    heroVisual.querySelectorAll('.floating-ingredient').forEach((ingredient, index) => {
      const depth = (index + 1) * 0.35;
      ingredient.style.setProperty('--parallax-x', `${x * depth}px`);
      ingredient.style.setProperty('--parallax-y', `${y * depth}px`);
    });
  });

  heroVisual.addEventListener('pointerleave', () => {
    heroImage.style.setProperty('--hero-tilt-x', '0deg');
    heroImage.style.setProperty('--hero-tilt-y', '0deg');
    heroVisual.querySelectorAll('.floating-ingredient').forEach(ingredient => {
      ingredient.style.setProperty('--parallax-x', '0px');
      ingredient.style.setProperty('--parallax-y', '0px');
    });
  });
}

// ===== ACTIVE NAV HIGHLIGHT =====
const sections = document.querySelectorAll('section[id], footer[id]');
const navAnchors = document.querySelectorAll('.nav-links a');

window.addEventListener('scroll', () => {
  let current = '';
  sections.forEach((sec) => {
    if (window.scrollY >= sec.offsetTop - 120) current = sec.id;
  });
  navAnchors.forEach((a) => {
    a.style.color = a.getAttribute('href') === `#${current}` ? '#ff6b35' : '';
    a.style.fontWeight = a.getAttribute('href') === `#${current}` ? '700' : '';
  });
});

// ===== SEE ALL BUTTONS =====
document.getElementById('btn-see-all-local').addEventListener('click', () => {
  document.getElementById('local').scrollIntoView({ behavior: 'smooth' });
  document.querySelectorAll('#local-grid .dish-card').forEach(c => c.classList.remove('hidden-card'));
  showToast('Showing all local dishes');
});

document.getElementById('btn-see-all-foreign').addEventListener('click', () => {
  document.getElementById('foreign').scrollIntoView({ behavior: 'smooth' });
  document.querySelectorAll('#foreign-grid .dish-card').forEach(c => c.classList.remove('hidden-card'));
  showToast('Showing all foreign dishes');
});

document.getElementById('btn-see-all-drinks').addEventListener('click', () => {
  document.getElementById('drinks').scrollIntoView({ behavior: 'smooth' });
  document.querySelectorAll('#drinks-grid .dish-card').forEach(c => c.classList.remove('hidden-card'));
  showToast('Showing all drinks');
});

// ===== NEWSLETTER =====
document.getElementById('nl-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = e.target.querySelector('input');
  if (!input.value) return;
  showToast(`Subscribed! Welcome, ${input.value.split('@')[0]}!`);
  input.value = '';
});

// ===== TOAST =====
function showToast(msg) {
  const existing = document.querySelector('.toast-msg');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast-msg';
  toast.textContent = msg;
  toast.style.cssText = `
    position: fixed; bottom: 2rem; left: 50%; transform: translateX(-50%);
    background: #1a1a2e; color: #fff;
    padding: .9rem 1.8rem; border-radius: 40px;
    font-size: .9rem; font-weight: 600;
    box-shadow: 0 8px 30px rgba(0,0,0,.25);
    z-index: 9999; opacity: 0;
    transition: opacity .3s ease; white-space: nowrap;
  `;
  document.body.appendChild(toast);
  requestAnimationFrame(() => { toast.style.opacity = '1'; });
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

// ===== OUT OF STOCK =====
async function loadStockStatus() {
  try {
    const res = await fetch(`${API}/menu/stock`);
    if (!res.ok) return;
    const items = await res.json();
    const outOfStock = {};
    items.forEach(i => { if (!i.in_stock) outOfStock[i.dish_name] = true; });

    document.querySelectorAll('.dish-card').forEach(card => {
      const name = card.querySelector('h3')?.textContent;
      if (name && outOfStock[name]) {
        card.classList.add('out-of-stock');
      } else {
        card.classList.remove('out-of-stock');
      }
    });
  } catch { /* offline — skip */ }
}

loadStockStatus();
// Refresh stock every 30 seconds
setInterval(loadStockStatus, 30000);

// ===== CART PANEL =====
const cartPanel = document.getElementById('cart-panel');
const cartOverlay = document.getElementById('cart-overlay');
const cartBtn = document.getElementById('btn-cart');
const cartClose = document.getElementById('cart-close');
const cartCountEl = document.getElementById('cart-count');

let orders = [];

function openCart() {
  loadOrdersFromServer();
  cartPanel.classList.add('open');
  cartOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeCart() {
  cartPanel.classList.remove('open');
  cartOverlay.classList.remove('open');
  document.body.style.overflow = '';
}

cartBtn.addEventListener('click', openCart);
cartClose.addEventListener('click', closeCart);
cartOverlay.addEventListener('click', closeCart);

// Load orders from backend
async function loadOrdersFromServer() {
  const token = getToken();
  if (!token) {
    orders = [];
    updateCartUI();
    return;
  }
  try {
    const res = await fetch(`${API}/orders/my`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) {
      const data = await res.json();
      orders = data.map(o => ({
        id: o.id,
        name: o.dish_name,
        imgSrc: o.dish_image || '',
        qty: o.quantity,
        total: o.total_price,
        date: new Date(o.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        status: o.status
      }));
    }
  } catch { /* offline fallback */ }
  updateCartUI();
}

function updateCartUI() {
  const currentContainer = document.getElementById('cart-current');
  const pastContainer = document.getElementById('cart-past');

  // Current = pending, confirmed, dispatched
  const currentOrders = orders.filter(o => ['pending', 'confirmed', 'dispatched'].includes(o.status));
  // Past = delivered (awaiting customer confirm) + received (confirmed)
  const pastOrders = orders.filter(o => ['delivered', 'received'].includes(o.status));

  cartCountEl.textContent = currentOrders.length;

  if (currentOrders.length === 0) {
    currentContainer.innerHTML = '<p class="cart-empty">No running orders</p>';
  } else {
    currentContainer.innerHTML = currentOrders.map(o => {
      const statusLabels = { pending: 'Pending', confirmed: 'Confirmed', dispatched: 'On the Way' };
      const statusClass = { pending: 'status-pending', confirmed: 'status-confirmed', dispatched: 'status-running' };
      return `
        <div class="cart-order-item">
          <img src="${o.imgSrc}" alt="${o.name}" class="cart-order-img" />
          <div class="cart-order-info">
            <h5>${o.name}</h5>
            <p>Qty: ${o.qty} &middot; ${o.date}</p>
            <span class="cart-order-status ${statusClass[o.status] || 'status-running'}">${statusLabels[o.status] || o.status}</span>
          </div>
          <span class="cart-order-price">GHS ${o.total}</span>
        </div>
      `;
    }).join('');
  }

  if (pastOrders.length === 0) {
    pastContainer.innerHTML = '<p class="cart-empty">No past orders yet</p>';
  } else {
    pastContainer.innerHTML = pastOrders.map(o => {
      const isDelivered = o.status === 'delivered';
      return `
        <div class="cart-order-item">
          <img src="${o.imgSrc}" alt="${o.name}" class="cart-order-img" />
          <div class="cart-order-info">
            <h5>${o.name}</h5>
            <p>Qty: ${o.qty} &middot; ${o.date}</p>
            <span class="cart-order-status ${isDelivered ? 'status-delivered' : 'status-received'}">${isDelivered ? 'Delivered' : 'Received ✓'}</span>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:.3rem;">
            <span class="cart-order-price">GHS ${o.total}</span>
            ${isDelivered ? `<button class="btn-confirm-receipt" onclick="confirmReceipt(${o.id})">Confirm Received</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  const totalSpent = orders.reduce((sum, o) => sum + o.total, 0);
  document.getElementById('cart-total-spent').textContent = `GHS ${totalSpent}`;
}

// Customer confirms they received the order
async function confirmReceipt(orderId) {
  const token = getToken();
  if (!token) return showToast('Please login first');
  try {
    const res = await fetch(`${API}/orders/${orderId}/confirm`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) {
      showToast('Order confirmed as received!');
      loadOrdersFromServer();
    } else {
      const data = await res.json();
      showToast(data.error || 'Could not confirm');
    }
  } catch { showToast('Connection error'); }
}

// Initial load
loadOrdersFromServer();

// ===== LOCATION DETECT =====
document.getElementById('btn-locate').addEventListener('click', () => {
  const gpsInput = document.getElementById('cust-gps');
  const addressInput = document.getElementById('cust-address');
  gpsInput.value = 'Detecting...';

  if (!navigator.geolocation) {
    gpsInput.value = 'Geolocation not supported';
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      gpsInput.value = `${latitude.toFixed(6)}, ${longitude.toFixed(6)} (±${Math.round(accuracy)}m)`;
      currentDish.lat = latitude;
      currentDish.lon = longitude;

      if (accuracy > 1000) {
        showToast(`Low accuracy (${Math.round(accuracy)}m). For best results, enable GPS and try outdoors.`);
      }

      // Reverse geocode via backend
      try {
        const res = await fetch(`${API}/location/reverse`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat: latitude, lon: longitude })
        });
        if (res.ok) {
          const data = await res.json();
          addressInput.value = data.address;
          if (accuracy <= 1000) showToast('Location detected!');
        }
      } catch {
        showToast('Location detected (coordinates only)');
      }
    },
    (err) => {
      gpsInput.value = 'Could not detect location';
      const msgs = {
        1: 'Location access denied. Allow it in your browser settings.',
        2: 'Location unavailable. Check your GPS/network.',
        3: 'Location request timed out. Try again.'
      };
      showToast(msgs[err.code] || 'Could not detect location');
    },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
  );
});

// ===== ORDER / PAYMENT MODAL =====
const modal = document.getElementById('modal-overlay');
const modalClose = document.getElementById('modal-close');
const stepOrder = document.getElementById('step-order');
const stepDetails = document.getElementById('step-details');
const stepPayment = document.getElementById('step-payment');
const stepConfirm = document.getElementById('step-confirm');

let currentDish = {};
let quantity = 1;

function showStep(step) {
  [stepOrder, stepDetails, stepPayment, stepConfirm].forEach(s => s.classList.add('hidden'));
  step.classList.remove('hidden');
}

function openModal(card) {
  if (card.classList.contains('out-of-stock')) {
    showToast('Sorry, this item is currently out of stock');
    return;
  }
  const name = card.querySelector('h3').textContent;
  const desc = card.querySelector('.card-body p').textContent;
  const price = parseInt(card.dataset.price);
  const imgSrc = card.querySelector('.card-photo').src;

  currentDish = { name, desc, price, imgSrc };
  quantity = 1;

  document.getElementById('modal-dish-name').textContent = name;
  document.getElementById('modal-dish-desc').textContent = desc;
  document.getElementById('modal-dish-img').innerHTML = `<img src="${imgSrc}" alt="${name}" />`;
  document.getElementById('qty-val').textContent = '1';
  document.getElementById('modal-total-price').textContent = price;

  document.getElementById('customer-form').reset();
  document.getElementById('txn-ref').value = '';
  document.getElementById('txn-sender').value = '';

  // Pre-fill customer details if logged in
  const user = getUser();
  if (user) {
    const nameInput = document.getElementById('cust-name');
    if (nameInput && user.name) nameInput.value = user.name;
  }

  showStep(stepOrder);
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modal.classList.remove('open');
  document.body.style.overflow = '';
}

modalClose.addEventListener('click', closeModal);
modal.addEventListener('click', (e) => {
  if (e.target === modal) closeModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeModal(); closeCart(); }
});

// Order buttons on cards
document.querySelectorAll('.btn-order').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    openModal(btn.closest('.dish-card'));
  });
});

document.querySelectorAll('.dish-card').forEach(card => {
  card.addEventListener('click', () => openModal(card));
});

// Quantity controls
document.getElementById('qty-minus').addEventListener('click', () => {
  if (quantity > 1) {
    quantity--;
    document.getElementById('qty-val').textContent = quantity;
    document.getElementById('modal-total-price').textContent = currentDish.price * quantity;
  }
});

document.getElementById('qty-plus').addEventListener('click', () => {
  if (quantity < 20) {
    quantity++;
    document.getElementById('qty-val').textContent = quantity;
    document.getElementById('modal-total-price').textContent = currentDish.price * quantity;
  }
});

// Step 1 -> Step 2
document.getElementById('btn-proceed-pay').addEventListener('click', () => {
  // Check if logged in
  if (!getToken()) {
    showToast('Please login to place an order');
    setTimeout(() => { window.location.href = '/login'; }, 1000);
    return;
  }
  showStep(stepDetails);
});

// Step 2 -> Step 3
document.getElementById('customer-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('cust-name').value.trim();
  const phone = document.getElementById('cust-phone').value.trim();
  const address = document.getElementById('cust-address').value.trim();

  if (!name || !phone || !address) {
    showToast('Please fill in all fields');
    return;
  }

  currentDish.custName = name;
  currentDish.custPhone = phone;
  currentDish.custAddress = address;

  document.getElementById('pay-amount').textContent = currentDish.price * quantity;
  showStep(stepPayment);
});

// Step 3 -> Step 4: Confirm & save to backend
document.getElementById('btn-confirm-order').addEventListener('click', async () => {
  const txnRef = document.getElementById('txn-ref').value.trim();
  const txnSender = document.getElementById('txn-sender').value.trim();

  if (!txnRef || !txnSender) {
    showToast('Please fill in the transaction details');
    return;
  }

  const total = currentDish.price * quantity;
  const token = getToken();

  // Save order to backend
  try {
    const res = await fetch(`${API}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({
        dishName: currentDish.name,
        dishImage: currentDish.imgSrc,
        quantity: quantity,
        totalPrice: total,
        deliveryLocation: currentDish.custAddress,
        latitude: currentDish.lat || null,
        longitude: currentDish.lon || null
      })
    });

    if (!res.ok) {
      const err = await res.json();
      showToast(err.error || 'Could not place order');
      return;
    }

    const order = await res.json();
    const orderId = 'FDL-' + order.id;

    // Refresh cart
    loadOrdersFromServer();

    document.getElementById('confirm-name').textContent = currentDish.custName;
    document.getElementById('confirm-dish').textContent = currentDish.name;
    document.getElementById('confirm-phone').textContent = currentDish.custPhone;
    document.getElementById('confirm-order-id').textContent = orderId;

    document.getElementById('confirm-summary').innerHTML = `
      <strong>Order Summary:</strong><br>
      Dish: ${currentDish.name}<br>
      Quantity: ${quantity}<br>
      Total: GHS ${total}<br>
      Delivery to: ${currentDish.custAddress}<br>
      Transaction Ref: ${txnRef}<br>
      Sender: ${txnSender}<br>
      <br>
      <em>We'll contact you at ${currentDish.custPhone} to confirm.</em>
    `;

    showStep(stepConfirm);
    showToast('Order placed successfully!');
  } catch {
    showToast('Connection error. Please try again.');
  }
});

// Close from confirmation
document.getElementById('btn-close-confirm').addEventListener('click', closeModal);
