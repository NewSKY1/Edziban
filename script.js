// ===== CONFIG =====
const API = window.location.origin + '/api';
function getToken() { return localStorage.getItem('edziban-token') || localStorage.getItem('foodieland-token'); }
function getUser()  { return JSON.parse(localStorage.getItem('edziban-user') || localStorage.getItem('foodieland-user') || 'null'); }

// ===== ANNOUNCEMENT BAR =====
document.getElementById('announce-close')?.addEventListener('click', () => {
  const bar = document.getElementById('announce-bar');
  bar.style.transition = 'max-height .3s, opacity .3s, padding .3s';
  bar.style.maxHeight = '0'; bar.style.opacity = '0'; bar.style.padding = '0';
  setTimeout(() => bar.remove(), 350);
});

// ===== NAVBAR SCROLL =====
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 40);
  document.getElementById('scroll-top').classList.toggle('visible', window.scrollY > 300);
});

// ===== SCROLL TO TOP =====
document.getElementById('scroll-top')?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// ===== MOBILE NAV =====
const hamburger = document.getElementById('hamburger');
const navLinks  = document.querySelector('.nav-links');
let navOpen = false;
hamburger.addEventListener('click', () => {
  navOpen = !navOpen;
  navLinks.classList.toggle('open', navOpen);
});
navLinks.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => {
    if (window.innerWidth <= 900) { navLinks.classList.remove('open'); navOpen = false; }
  });
});
document.querySelector('.logo').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// ===== ACTIVE NAV HIGHLIGHT =====
const sections   = document.querySelectorAll('section[id], footer[id]');
const navAnchors = document.querySelectorAll('.nav-links a');
const PRIMARY    = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#FF5A1F';

window.addEventListener('scroll', () => {
  let current = '';
  sections.forEach(sec => { if (window.scrollY >= sec.offsetTop - 130) current = sec.id; });
  navAnchors.forEach(a => {
    const isActive = a.getAttribute('href') === `#${current}`;
    a.classList.toggle('active', isActive);
  });
});

// ===== LOGIN/ACCOUNT BUTTON =====
const btnAccount  = document.getElementById('btn-account');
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
      localStorage.removeItem('edziban-token');
      localStorage.removeItem('edziban-user');
      localStorage.removeItem('foodieland-token');
      localStorage.removeItem('foodieland-user');
      updateAccountUI();
      showToast('Logged out successfully');
      updateCartUI();
    }
  }
}
updateAccountUI();

// ===== SEARCH =====
const searchInput    = document.getElementById('search-input');
const searchDropdown = document.getElementById('search-dropdown');
const allCards = () => Array.from(document.querySelectorAll('.dish-card'));

searchInput?.addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  if (!q) { searchDropdown.classList.remove('open'); return; }

  const matches = allCards().filter(card => {
    const name = card.querySelector('h3')?.textContent.toLowerCase() || '';
    const cat  = (card.dataset.category || '').toLowerCase();
    return name.includes(q) || cat.includes(q);
  }).slice(0, 6);

  if (!matches.length) {
    searchDropdown.innerHTML = `<p class="search-no-result">No dishes found for "${e.target.value}"</p>`;
  } else {
    searchDropdown.innerHTML = matches.map(card => {
      const name  = card.querySelector('h3')?.textContent || '';
      const desc  = card.querySelector('.card-body p')?.textContent || '';
      const price = card.dataset.price;
      const img   = card.querySelector('.card-photo')?.src || '';
      return `
        <div class="search-result-item" data-name="${name}">
          <img src="${img}" alt="${name}" />
          <div>
            <h5>${name}</h5>
            <p>${desc.substring(0,60)}…</p>
          </div>
          <span class="sr-price">GHS ${price}</span>
        </div>`;
    }).join('');

    searchDropdown.querySelectorAll('.search-result-item').forEach(item => {
      item.addEventListener('click', () => {
        const name = item.dataset.name;
        const card = allCards().find(c => c.querySelector('h3')?.textContent === name);
        if (card) {
          searchDropdown.classList.remove('open');
          searchInput.value = '';
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.style.outline = `3px solid var(--primary)`;
          card.style.borderRadius = '20px';
          setTimeout(() => { card.style.outline = ''; }, 2000);
        }
      });
    });
  }
  searchDropdown.classList.add('open');
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.nav-search-wrap') && !e.target.closest('.search-dropdown')) {
    searchDropdown.classList.remove('open');
  }
});
searchInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { searchDropdown.classList.remove('open'); searchInput.blur(); }
});

// ===== SCROLL REVEAL =====
const revealTargets = document.querySelectorAll('.reveal, .dish-card, .cat-item, .about-inner, .newsletter-inner');
const reduceMotion  = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduceMotion || !('IntersectionObserver' in window)) {
  revealTargets.forEach(t => t.classList.add('is-visible'));
} else {
  const revealObs = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  revealTargets.forEach((t, i) => {
    if (!t.style.getPropertyValue('--delay')) {
      t.style.setProperty('--delay', `${(i % 6) * 70}ms`);
    }
    revealObs.observe(t);
  });
}

// ===== 3D TILT =====
if (!reduceMotion) {
  const setTilt = (el, e, prefix, strength) => {
    const b = el.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width;
    const y = (e.clientY - b.top)  / b.height;
    el.style.setProperty(`--${prefix}-x`, `${(0.5 - y) * strength}deg`);
    el.style.setProperty(`--${prefix}-y`, `${(x - 0.5) * strength}deg`);
  };

  document.querySelectorAll('.dish-card').forEach(card => {
    card.addEventListener('pointermove', e => setTilt(card, e, 'tilt', 7));
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
    });
  });

  const heroVisual = document.querySelector('.hero-visual');
  const heroImage  = document.querySelector('.hero-img-wrap');
  if (heroVisual && heroImage) {
    heroVisual.addEventListener('pointermove', e => {
      setTilt(heroImage, e, 'hero-tilt', 7);
      const x = (e.clientX / window.innerWidth  - 0.5) * 18;
      const y = (e.clientY / window.innerHeight - 0.5) * 18;
      heroVisual.querySelectorAll('.floating-ingredient').forEach((ing, i) => {
        const d = (i + 1) * 0.3;
        ing.style.setProperty('--parallax-x', `${x * d}px`);
        ing.style.setProperty('--parallax-y', `${y * d}px`);
      });
    });
    heroVisual.addEventListener('pointerleave', () => {
      heroImage.style.setProperty('--hero-tilt-x', '0deg');
      heroImage.style.setProperty('--hero-tilt-y', '0deg');
      heroVisual.querySelectorAll('.floating-ingredient').forEach(ing => {
        ing.style.setProperty('--parallax-x', '0px');
        ing.style.setProperty('--parallax-y', '0px');
      });
    });
  }
}

// ===== COUNTER ANIMATION =====
const counters = document.querySelectorAll('.counter');
const counterObs = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const el     = entry.target;
    const target = parseInt(el.dataset.target);
    const dur    = 1600;
    const step   = target / (dur / 16);
    let current  = 0;
    const timer  = setInterval(() => {
      current += step;
      if (current >= target) { current = target; clearInterval(timer); }
      el.textContent = Math.floor(current).toLocaleString();
    }, 16);
    counterObs.unobserve(el);
  });
}, { threshold: 0.5 });
counters.forEach(c => counterObs.observe(c));

// ===== SEE ALL BUTTONS =====
document.getElementById('btn-see-all-local')?.addEventListener('click', () => {
  document.querySelectorAll('#local-grid .dish-card').forEach(c => c.classList.remove('hidden-card'));
  showToast('Showing all local dishes');
});
document.getElementById('btn-see-all-foreign')?.addEventListener('click', () => {
  document.querySelectorAll('#foreign-grid .dish-card').forEach(c => c.classList.remove('hidden-card'));
  showToast('Showing all foreign dishes');
});
document.getElementById('btn-see-all-drinks')?.addEventListener('click', () => {
  document.querySelectorAll('#drinks-grid .dish-card').forEach(c => c.classList.remove('hidden-card'));
  showToast('Showing all drinks');
});

// ===== NEWSLETTER =====
document.getElementById('nl-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = e.target.querySelector('input');
  if (!input.value) return;
  showToast(`🎉 Subscribed! Welcome, ${input.value.split('@')[0]}!`);
  input.value = '';
});

// ===== TOAST =====
function showToast(msg, type = 'default') {
  const existing = document.querySelector('.toast-msg');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = 'toast-msg';
  const bg = type === 'success' ? '#059669' : type === 'error' ? '#DC2626' : '#FF5A1F';
  toast.style.cssText = `
    position:fixed; bottom:2rem; left:50%; transform:translateX(-50%) translateY(10px);
    background:${bg}; color:#fff; padding:.85rem 1.8rem; border-radius:40px;
    font-size:.88rem; font-weight:700; box-shadow:0 10px 32px rgba(0,0,0,.22);
    z-index:9999; opacity:0; white-space:nowrap;
    transition:opacity .3s ease, transform .3s ease;
  `;
  toast.textContent = msg;
  document.body.appendChild(toast);
  requestAnimationFrame(() => { toast.style.opacity = '1'; toast.style.transform = 'translateX(-50%) translateY(0)'; });
  setTimeout(() => {
    toast.style.opacity = '0'; toast.style.transform = 'translateX(-50%) translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 2800);
}

// ===== FAVORITE BUTTONS =====
document.querySelectorAll('.card-fav').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    btn.classList.toggle('active');
    const name = btn.closest('.dish-card')?.querySelector('h3')?.textContent || 'Item';
    showToast(btn.classList.contains('active') ? `❤️ Added "${name}" to favourites` : `💔 Removed from favourites`);
  });
});

// ===== STOCK STATUS =====
async function loadStockStatus() {
  try {
    const res = await fetch(`${API}/menu/stock`);
    if (!res.ok) return;
    const items = await res.json();
    const oos = {};
    items.forEach(i => { if (!i.in_stock) oos[i.dish_name] = true; });
    document.querySelectorAll('.dish-card').forEach(card => {
      const name = card.querySelector('h3')?.textContent;
      card.classList.toggle('out-of-stock', !!(name && oos[name]));
    });
  } catch { /* offline */ }
}
loadStockStatus();
setInterval(loadStockStatus, 30000);

// ===== CART PANEL =====
const cartPanel   = document.getElementById('cart-panel');
const cartOverlay = document.getElementById('cart-overlay');
const cartBtn     = document.getElementById('btn-cart');
const cartClose   = document.getElementById('cart-close');
const cartCountEl = document.getElementById('cart-count');
let orders = [];

function openCart()  { loadOrdersFromServer(); cartPanel.classList.add('open'); cartOverlay.classList.add('open'); document.body.style.overflow = 'hidden'; }
function closeCart() { cartPanel.classList.remove('open'); cartOverlay.classList.remove('open'); document.body.style.overflow = ''; }
cartBtn.addEventListener('click', openCart);
cartClose.addEventListener('click', closeCart);
cartOverlay.addEventListener('click', closeCart);

async function loadOrdersFromServer() {
  const token = getToken();
  if (!token) { orders = []; updateCartUI(); return; }
  try {
    const res = await fetch(`${API}/orders/my`, { headers: { 'Authorization': `Bearer ${token}` } });
    if (res.ok) {
      const data = await res.json();
      orders = data.map(o => ({
        id: o.id, name: o.dish_name, imgSrc: o.dish_image || '',
        qty: o.quantity, total: o.total_price,
        date: new Date(o.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}),
        status: o.status
      }));
    }
  } catch { /* offline */ }
  updateCartUI();
}

function updateCartUI() {
  const curContainer  = document.getElementById('cart-current');
  const pastContainer = document.getElementById('cart-past');
  const curOrders  = orders.filter(o => ['pending','confirmed','dispatched'].includes(o.status));
  const pastOrders = orders.filter(o => ['delivered','received'].includes(o.status));
  cartCountEl.textContent = curOrders.length;

  curContainer.innerHTML = curOrders.length ? curOrders.map(o => {
    const lbl = {pending:'Pending',confirmed:'Confirmed',dispatched:'On the Way'};
    const cls = {pending:'status-pending',confirmed:'status-confirmed',dispatched:'status-running'};
    return `<div class="cart-order-item">
      <img src="${o.imgSrc}" alt="${o.name}" class="cart-order-img" />
      <div class="cart-order-info"><h5>${o.name}</h5><p>Qty: ${o.qty} · ${o.date}</p>
      <span class="cart-order-status ${cls[o.status]||'status-running'}">${lbl[o.status]||o.status}</span></div>
      <span class="cart-order-price">GHS ${o.total}</span></div>`;
  }).join('') : '<p class="cart-empty">No running orders</p>';

  pastContainer.innerHTML = pastOrders.length ? pastOrders.map(o => {
    const delivered = o.status === 'delivered';
    return `<div class="cart-order-item">
      <img src="${o.imgSrc}" alt="${o.name}" class="cart-order-img" />
      <div class="cart-order-info"><h5>${o.name}</h5><p>Qty: ${o.qty} · ${o.date}</p>
      <span class="cart-order-status ${delivered?'status-delivered':'status-received'}">${delivered?'Delivered':'Received ✓'}</span></div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:.3rem;">
        <span class="cart-order-price">GHS ${o.total}</span>
        ${delivered?`<button class="btn-confirm-receipt" onclick="confirmReceipt(${o.id})">Confirm Received</button>`:''}
      </div></div>`;
  }).join('') : '<p class="cart-empty">No past orders yet</p>';

  const totalSpent = orders.reduce((s, o) => s + o.total, 0);
  document.getElementById('cart-total-spent').textContent = `GHS ${totalSpent}`;
}

async function confirmReceipt(orderId) {
  const token = getToken();
  if (!token) return showToast('Please login first');
  try {
    const res = await fetch(`${API}/orders/${orderId}/confirm`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) { showToast('Order confirmed as received!', 'success'); loadOrdersFromServer(); }
    else { const d = await res.json(); showToast(d.error || 'Could not confirm', 'error'); }
  } catch { showToast('Connection error', 'error'); }
}
loadOrdersFromServer();

// ===== LOCATION DETECT =====
document.getElementById('btn-locate')?.addEventListener('click', () => {
  const gpsInput  = document.getElementById('cust-gps');
  const addrInput = document.getElementById('cust-address');
  gpsInput.value  = 'Detecting…';
  if (!navigator.geolocation) { gpsInput.value = 'Geolocation not supported'; return; }
  navigator.geolocation.getCurrentPosition(
    async ({ coords: { latitude, longitude, accuracy } }) => {
      gpsInput.value = `${latitude.toFixed(6)}, ${longitude.toFixed(6)} (±${Math.round(accuracy)}m)`;
      currentDish.lat = latitude; currentDish.lon = longitude;
      if (accuracy > 1000) showToast(`Low accuracy (${Math.round(accuracy)}m). Try outdoors.`);
      try {
        const res = await fetch(`${API}/location/reverse`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat: latitude, lon: longitude })
        });
        if (res.ok) { const d = await res.json(); addrInput.value = d.address; if (accuracy <= 1000) showToast('📍 Location detected!', 'success'); }
      } catch { showToast('📍 Location detected (coordinates only)', 'success'); }
    },
    (err) => {
      gpsInput.value = 'Could not detect location';
      const msgs = { 1:'Location access denied. Allow it in settings.', 2:'Location unavailable.', 3:'Request timed out.' };
      showToast(msgs[err.code] || 'Could not detect location', 'error');
    },
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
  );
});

// ===== ORDER / PAYMENT MODAL =====
const modal       = document.getElementById('modal-overlay');
const modalClose  = document.getElementById('modal-close');
const stepOrder   = document.getElementById('step-order');
const stepDetails = document.getElementById('step-details');
const stepPayment = document.getElementById('step-payment');
const stepConfirm = document.getElementById('step-confirm');
let currentDish = {}, quantity = 1;

function showStep(step) {
  [stepOrder, stepDetails, stepPayment, stepConfirm].forEach(s => s.classList.add('hidden'));
  step.classList.remove('hidden');
}

function openModal(card) {
  if (card.classList.contains('out-of-stock')) { showToast('Sorry, this item is out of stock', 'error'); return; }
  const name   = card.querySelector('h3').textContent;
  const desc   = card.querySelector('.card-body p').textContent;
  const price  = parseInt(card.dataset.price);
  const imgSrc = card.querySelector('.card-photo').src;
  currentDish = { name, desc, price, imgSrc };
  quantity = 1;
  document.getElementById('modal-dish-name').textContent  = name;
  document.getElementById('modal-dish-desc').textContent  = desc;
  document.getElementById('modal-dish-img').innerHTML     = `<img src="${imgSrc}" alt="${name}" />`;
  document.getElementById('qty-val').textContent          = '1';
  document.getElementById('modal-total-price').textContent = price;
  document.getElementById('customer-form').reset();
  document.getElementById('txn-ref').value    = '';
  document.getElementById('txn-sender').value = '';
  const user = getUser();
  if (user) { const ni = document.getElementById('cust-name'); if (ni && user.name) ni.value = user.name; }
  showStep(stepOrder);
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() { modal.classList.remove('open'); document.body.style.overflow = ''; }
modalClose.addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeCart(); } });

document.querySelectorAll('.btn-order').forEach(btn => {
  btn.addEventListener('click', e => { e.stopPropagation(); openModal(btn.closest('.dish-card')); });
});
document.querySelectorAll('.dish-card').forEach(card => card.addEventListener('click', () => openModal(card)));

document.getElementById('qty-minus').addEventListener('click', () => {
  if (quantity > 1) { quantity--; document.getElementById('qty-val').textContent = quantity; document.getElementById('modal-total-price').textContent = currentDish.price * quantity; }
});
document.getElementById('qty-plus').addEventListener('click', () => {
  if (quantity < 20) { quantity++; document.getElementById('qty-val').textContent = quantity; document.getElementById('modal-total-price').textContent = currentDish.price * quantity; }
});

document.getElementById('btn-proceed-pay').addEventListener('click', () => {
  if (!getToken()) { showToast('Please login to place an order'); setTimeout(() => { window.location.href = '/login'; }, 1200); return; }
  showStep(stepDetails);
});

document.getElementById('customer-form').addEventListener('submit', e => {
  e.preventDefault();
  const name    = document.getElementById('cust-name').value.trim();
  const phone   = document.getElementById('cust-phone').value.trim();
  const address = document.getElementById('cust-address').value.trim();
  if (!name || !phone || !address) { showToast('Please fill in all fields', 'error'); return; }
  currentDish.custName = name; currentDish.custPhone = phone; currentDish.custAddress = address;
  document.getElementById('pay-amount').textContent = currentDish.price * quantity;
  showStep(stepPayment);
});

document.getElementById('btn-confirm-order').addEventListener('click', async () => {
  const txnRef    = document.getElementById('txn-ref').value.trim();
  const txnSender = document.getElementById('txn-sender').value.trim();
  if (!txnRef || !txnSender) { showToast('Please fill in transaction details', 'error'); return; }
  const total = currentDish.price * quantity;
  const token = getToken();
  try {
    const res = await fetch(`${API}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({
        dishName: currentDish.name, dishImage: currentDish.imgSrc,
        quantity, totalPrice: total, deliveryLocation: currentDish.custAddress,
        latitude: currentDish.lat || null, longitude: currentDish.lon || null
      })
    });
    if (!res.ok) { const err = await res.json(); showToast(err.error || 'Could not place order', 'error'); return; }
    const order   = await res.json();
    const orderId = 'EDZ-' + order.id;
    loadOrdersFromServer();
    document.getElementById('confirm-name').textContent  = currentDish.custName;
    document.getElementById('confirm-dish').textContent  = currentDish.name;
    document.getElementById('confirm-phone').textContent = currentDish.custPhone;
    document.getElementById('confirm-order-id').textContent = orderId;
    document.getElementById('confirm-summary').innerHTML = `
      <strong>Order Summary</strong><br>
      Dish: ${currentDish.name}<br>Qty: ${quantity}<br>
      Total: GHS ${total}<br>Delivery: ${currentDish.custAddress}<br>
      Ref: ${txnRef} · Sender: ${txnSender}<br>
      <em>We'll contact you at ${currentDish.custPhone} to confirm.</em>`;
    showStep(stepConfirm);
    showToast('🎉 Order placed successfully!', 'success');
  } catch { showToast('Connection error. Please try again.', 'error'); }
});

document.getElementById('btn-close-confirm').addEventListener('click', closeModal);
