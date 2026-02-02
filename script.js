/* =========================================
   ملف البرمجة الرئيسي (script.js) - النسخة النهائية
   ========================================= */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// --- 1. إعدادات فايربيس ---
const firebaseConfig = {
    apiKey: "AIzaSyBeDIXVtLVLzYATP7bGHYHNBPTKi-_rQ48",
    authDomain: "vip3-11eb5.firebaseapp.com",
    projectId: "vip3-11eb5",
    storageBucket: "vip3-11eb5.firebasestorage.app",
    messagingSenderId: "800738404158",
    appId: "1:800738404158:web:072d6a53361a9f716dae6f"
};

let app, db;
try {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    console.log("تم الاتصال بفايربيس ✅");
} catch (e) {
    console.error("خطأ في التهيئة:", e);
    showError("خطأ في النظام", "فشل الاتصال بقاعدة البيانات");
}

// --- 2. حالة التطبيق ---
let appState = {
    data: {
        config: { name: "جاري التحميل...", deliveryFee: 0, isOpen: true, status: 'auto', adImages: [], adText: "", theme: 1, schedule: {} }, 
        cats: [],
        items: []
    },
    cart: [],
    favorites: JSON.parse(localStorage.getItem('userFavs') || '[]'),
    activeCategory: 'all',
    searchQuery: '',
    viewMode: 'home',
    orderType: 'dine', 
    browsingMode: false,
    activeModal: null,
    isActuallyOpen: true 
};

// --- 3. جلب البيانات ---
if (db) {
    const docRef = doc(db, "restaurant", "mainData");
    onSnapshot(docRef, (snap) => {
        if (snap.exists()) {
            const fetched = snap.data();
            appState.data = { ...appState.data, ...fetched };
            
            if (fetched.config && fetched.config.theme) {
                document.body.className = 'theme-' + fetched.config.theme;
            }
            
            initApplication();
            hideLoader();
        }
    }, (err) => {
        console.error(err);
        showError("انقطع الاتصال", "يرجى التحقق من الإنترنت");
    });
}

function hideLoader() {
    const sk = document.getElementById('skeletonLoader');
    if(sk) { sk.style.opacity = '0'; sk.style.pointerEvents = 'none'; }
    const appCont = document.getElementById('appContainer');
    if(appCont) { appCont.style.display = 'block'; setTimeout(() => appCont.style.opacity = '1', 50); }
}

function showError(title, msg) {
    const box = document.getElementById('errorBox');
    if(box) {
        box.style.display = 'flex';
        document.getElementById('errorMsg').innerText = title;
        document.getElementById('errorDetail').innerText = msg;
    }
}

// --- 4. العرض والتحكم ---
function initApplication() {
    const conf = appState.data.config || {};
    if(el('restaurantName')) el('restaurantName').innerText = conf.name || 'مطعمنا';
    if(el('restaurantDesc')) el('restaurantDesc').innerText = conf.desc || '';
    if(el('brandLogo') && conf.logo) el('brandLogo').src = conf.logo;
    if(el('coverImage') && conf.cover) el('coverImage').style.backgroundImage = `url('${conf.cover}')`;

    calculateOpenStatus(); 

    renderStatusBadge(); 
    renderSocials(conf);
    renderBanners(); 
    renderTicker();  
    renderCategoryTabs();
    renderMenuFeed();
    checkOpenOverlay();
}

// تحديث ذكي
window.refreshApp = () => {
    haptic();
    const btn = document.querySelector('.fa-sync-alt');
    if(btn) btn.classList.add('fa-spin');
    
    setTimeout(() => {
        initApplication();
        updateCartUI();
        if(btn) btn.classList.remove('fa-spin');
        showToast("تم تحديث القائمة بنجاح ✅");
    }, 800);
};

// حساب وقت العمل
function calculateOpenStatus() {
    const conf = appState.data.config;
    if (conf.status === 'closed') { appState.isActuallyOpen = false; return; }
    if (conf.status === 'open') { appState.isActuallyOpen = true; return; }

    if (conf.status === 'auto' && conf.schedule) {
        const now = new Date();
        const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
        const dayKey = days[now.getDay()]; 
        const todaySched = conf.schedule[dayKey];

        if (todaySched && todaySched.active) {
            const currentMinutes = now.getHours() * 60 + now.getMinutes();
            const [startH, startM] = todaySched.start.split(':').map(Number);
            const [endH, endM] = todaySched.end.split(':').map(Number);
            const startMinutes = startH * 60 + startM;
            const endMinutes = endH * 60 + endM;

            if (currentMinutes >= startMinutes && currentMinutes < endMinutes) {
                appState.isActuallyOpen = true;
            } else {
                appState.isActuallyOpen = false;
            }
        } else {
            appState.isActuallyOpen = false;
        }
    } else {
        appState.isActuallyOpen = conf.isOpen !== false;
    }
}

function checkOpenOverlay() {
    const overlay = document.getElementById('closedOverlay');
    if(!appState.isActuallyOpen && !appState.browsingMode) {
        overlay.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    } else {
        overlay.classList.add('hidden');
        document.body.style.overflow = 'auto';
    }
}

// === رسم حالة المطعم ===
function renderStatusBadge() {
    const logoBox = document.querySelector('.sketch-logo-box');
    if(!logoBox) return;

    const oldBadge = logoBox.querySelector('.status-text-indicator');
    if(oldBadge) oldBadge.remove();
    const oldDot = logoBox.querySelector('.status-badge-mini');
    if(oldDot) oldDot.remove();

    const badge = document.createElement('div');
    badge.className = 'status-text-indicator animate__animated animate__fadeIn'; 

    if(appState.isActuallyOpen) {
        badge.innerText = "المطعم مفتوح";
        badge.classList.add('open');
    } else {
        badge.innerText = "المطعم مغلق";
        badge.classList.add('closed');
    }

    logoBox.appendChild(badge);
}

// الشريط الإخباري
function renderTicker() {
    const conf = appState.data.config;
    const tickerSection = el('tickerSection');
    const tickerContent = el('tickerTextContent');
    
    if (conf.adText && conf.adText.trim() !== "" && conf.adMode !== 'none') {
        tickerSection.classList.remove('hidden');
        
        const spacer = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;";
        tickerContent.innerHTML = `<span>${conf.adText}</span>${spacer}<span>${conf.adText}</span>${spacer}<span>${conf.adText}</span>`;
        
        if (conf.adMode === 'static') {
            tickerContent.style.animation = 'none';
            tickerContent.style.justifyContent = 'center';
            tickerContent.style.width = '100%';
            tickerContent.innerHTML = conf.adText; 
        } else {
            tickerContent.style.animation = 'tickerSlide 30s linear infinite reverse'; 
        }
    } else {
        tickerSection.classList.add('hidden');
    }
}

function renderBanners() {
    const conf = appState.data.config;
    const container = el('bannerSection');
    if (conf.adImages && Array.isArray(conf.adImages) && conf.adImages.length > 0) {
        container.style.display = 'flex'; 
        container.innerHTML = conf.adImages.map(imgUrl => `
            <div class="banner-card">
                <img src="${imgUrl}" class="banner-img" loading="lazy" alt="Banner">
                <div class="banner-overlay"></div>
            </div>
        `).join('');
    } else {
        container.style.display = 'none'; 
        container.innerHTML = '';
    }
}

function renderSocials(conf) {
    const socials = [
        {key:'fb', icon:'fab fa-facebook-f', cls:'fb'}, 
        {key:'ig', icon:'fab fa-instagram', cls:'ig'},
        {key:'tk', icon:'fab fa-tiktok', cls:'tk'}, 
        {key:'map', icon:'fas fa-location-dot', cls:'map'}
    ];
    const html = socials.map(s => conf[s.key] ? `<a href="${conf[s.key]}" target="_blank" class="social-btn ${s.cls}"><i class="${s.icon}"></i></a>` : '').join('');
    if(el('socialButtons')) el('socialButtons').innerHTML = html;
}

function renderCategoryTabs() {
    const container = el('categoryTabs');
    if(!container) return;
    const cats = appState.data.cats || [];
    container.innerHTML = `
        <button onclick="window.changeCat('all')" class="cat-tab ${appState.activeCategory==='all'?'active':''}">الكل</button>
        ${cats.map(c => `
            <button onclick="window.changeCat(${c.id})" class="cat-tab ${appState.activeCategory==c.id?'active':''}">${c.name}</button>
        `).join('')}
    `;
}

function renderMenuFeed() {
    const container = el('menuFeed');
    if(!container) return;
    let items = appState.data.items || [];

    if (appState.viewMode === 'fav') items = items.filter(i => appState.favorites.includes(i.id));
    else if (appState.viewMode === 'offers') items = items.filter(i => i.old && i.old > i.price);

    if (appState.searchQuery) items = items.filter(i => i.name.toLowerCase().includes(appState.searchQuery));
    else if (appState.activeCategory !== 'all' && appState.viewMode === 'home') items = items.filter(i => i.catId == appState.activeCategory);

    if (items.length === 0) {
        container.innerHTML = `<div class="text-center py-24 opacity-50 flex flex-col items-center"><i class="fas fa-utensils text-6xl mb-4 text-gray-300"></i><p class="font-bold text-gray-400">لا توجد عناصر</p></div>`;
        return;
    }

    container.innerHTML = items.map((item, index) => {
        const isFav = appState.favorites.includes(item.id);
        const imgSrc = item.img ? item.img : 'https://placehold.co/600x400/eee/999?text=No+Image';
        
        let actionBtn = '';
        if(item.sold) {
            actionBtn = `<div class="w-full py-4 bg-gray-200 text-gray-500 rounded-2xl font-bold text-center text-sm cursor-not-allowed">نفذت الكمية</div>`;
        } else if (!appState.isActuallyOpen) { 
            actionBtn = `<div class="w-full py-4 bg-gray-100 text-gray-400 rounded-2xl font-bold text-center text-sm border border-gray-200">المطعم مغلق</div>`;
        } else {
            actionBtn = `<div onclick="event.stopPropagation(); window.addQuick(${item.id}, this)" class="add-cart-btn-wide hover:bg-orange-50">
                            <i class="fas fa-plus bg-gray-200 p-1 rounded-full text-xs"></i> <span>إضافة للسلة</span>
                        </div>`;
        }

        return `
            <div class="premium-dish-card animate__animated animate__fadeInUp" style="animation-delay: ${index * 50}ms">
                <div class="relative overflow-hidden cursor-pointer" onclick="window.openDetails(${item.id})">
                    <img src="${imgSrc}" class="dish-hero-image" loading="lazy">
                    <div class="fav-float-btn ${isFav?'active':''}" onclick="event.stopPropagation(); window.toggleFavorite(${item.id})">
                        <i class="${isFav?'fas':'far'} fa-heart"></i>
                    </div>
                </div>
                <div class="dish-content-body">
                    <div class="dish-header-row">
                        <h3 class="dish-title">${item.name}</h3>
                        <div class="flex flex-col items-end">
                            <div class="dish-price-badge">${Number(item.price).toLocaleString()}</div>
                            ${item.old && item.old > item.price ? `<div class="old-price-capsule">${Number(item.old).toLocaleString()}</div>` : ''}
                        </div>
                    </div>
                    <p class="dish-description">${item.desc || 'وصف الوجبة غير متوفر'}</p>
                    ${actionBtn}
                </div>
            </div>
        `;
    }).join('');
}

// السلة والمودال
window.addQuick = (id, btnElement) => {
    if (!appState.isActuallyOpen) {
        showToast('عذراً، المطعم مغلق حالياً 🛑', 'warn'); return;
    }
    const item = appState.data.items.find(x => x.id === id);
    if(!item || item.sold) return;

    const exist = appState.cart.find(x => x.id === id);
    if(exist) exist.qty++; else appState.cart.push({ ...item, qty: 1 });

    successHaptic();
    if(btnElement) {
        const originalHtml = btnElement.innerHTML;
        btnElement.classList.add('added');
        btnElement.innerHTML = '<i class="fas fa-check animate__animated animate__bounceIn"></i> <span>تم</span>';
        setTimeout(() => { 
            btnElement.classList.remove('added');
            btnElement.innerHTML = originalHtml; 
        }, 1500);
    }
    showToast(`تمت إضافة ${item.name}`);
    updateCartUI();
};

function updateCartUI() {
    const count = appState.cart.reduce((a,b)=>a+b.qty,0);
    const total = appState.cart.reduce((a,b)=>a+(b.price*b.qty),0);
    
    const badge = el('badgeCount');
    if(badge) {
        badge.innerText = count;
        count > 0 ? badge.classList.remove('hidden') : badge.classList.add('hidden');
    }
    
    if(el('cartTotalDisplay')) el('cartTotalDisplay').innerText = total.toLocaleString() + ' د.ع';
    if(el('summSub')) el('summSub').innerText = total.toLocaleString() + ' د.ع';
    
    renderCartList();
    calcCheckoutTotal();
}

function renderCartList() {
    const list = el('cartItemsArea'); if(!list) return;
    if(appState.cart.length === 0) { list.innerHTML = `<div class="text-center py-10 text-gray-400">السلة فارغة</div>`; return; }
    list.innerHTML = appState.cart.map(i => `
        <div class="flex justify-between items-center bg-gray-50 p-4 rounded-2xl border border-gray-100 animate__animated animate__fadeIn">
            <div><div class="font-bold text-gray-800 text-lg">${i.name}</div><div class="text-[var(--color-primary)] font-bold text-sm">${(i.price*i.qty).toLocaleString()} د.ع</div></div>
            <div class="flex items-center gap-3 bg-white px-3 py-1 rounded-xl shadow-sm border">
                <button onclick="window.modCart(${i.id}, -1)" class="w-8 h-8 flex items-center justify-center font-bold text-gray-500 hover:text-red-500">-</button>
                <span class="font-black w-6 text-center">${i.qty}</span>
                <button onclick="window.modCart(${i.id}, 1)" class="w-8 h-8 flex items-center justify-center font-bold text-green-600">+</button>
            </div>
        </div>`).join('');
}

// إرسال الطلب (تحقق صارم)
window.finalizeOrder = () => {
    const conf = appState.data.config;
    if (!appState.isActuallyOpen) { showToast('المطعم مغلق 🛑', 'warn'); return; }
    if (appState.cart.length === 0) { showToast('السلة فارغة!', 'warn'); return; }

    let valid = true;
    if(appState.orderType === 'dine') {
        if(!el('inputTable').value) { highlight('inputTable'); valid=false; }
    } else {
        const name = el('inputName').value.trim();
        const phone = el('inputPhone').value.trim();
        const addr = el('inputAddr').value.trim();

        if(!name) { highlight('inputName'); valid=false; }
        if(!addr) { highlight('inputAddr'); valid=false; }
        
        if(phone.length !== 11 || isNaN(phone)) { 
            highlight('inputPhone'); 
            showToast('يجب أن يكون رقم الهاتف 11 رقم بالضبط', 'warn');
            valid=false; 
        }
    }

    if(!valid) { if(appState.orderType==='dine') showToast('يرجى إكمال البيانات', 'warn'); return; }

    const orderID = Math.floor(1000 + Math.random() * 9000);
    const time = new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute:'2-digit' });
    const subTotal = appState.cart.reduce((a,b)=>a+(b.price*b.qty),0);
    const delFee = appState.orderType === 'del' ? (Number(conf.deliveryFee) || 0) : 0;
    const total = subTotal + delFee;

    const line = "━━━━━━━━━━━━━━";
    let msg = "";
    
    if (appState.orderType === 'del') {
        msg += `📦 *طلب توصيل جديد* 📦\n`;
        msg += `🆔 رقم الطلب: \`#${orderID}\`\n`;
        msg += `⏰ الوقت: ${time}\n`;
        msg += `${line}\n`;
        msg += `👤 *معلومات الزبون:*\n`;
        msg += `• الاسم: ${el('inputName').value}\n`;
        msg += `• الهاتف: ${el('inputPhone').value}\n`;
        msg += `• العنوان: ${el('inputAddr').value}\n`;
    } else {
        msg += `🍽️ *طلب محلي (صالة)* 🍽️\n`;
        msg += `🆔 رقم الطلب: \`#${orderID}\`\n`;
        msg += `⏰ الوقت: ${time}\n`;
        msg += `${line}\n`;
        msg += `🔢 *رقم الطاولة:* ${el('inputTable').value}\n`;
    }

    const note = el('inputNote').value;
    if(note) msg += `📝 *ملاحظة:* ${note}\n`;

    msg += `${line}\n`;
    msg += `🛒 *الأصناف المطلوبة:*\n\n`;

    appState.cart.forEach((item) => {
        msg += `▪️ *${item.name}*\n`;
        msg += `   ${item.qty} × ${item.price.toLocaleString()} = ${(item.qty*item.price).toLocaleString()} د.ع\n`;
    });

    msg += `\n${line}\n`;
    msg += `💵 المجموع: ${subTotal.toLocaleString()} د.ع\n`;
    if(appState.orderType === 'del') msg += `🚚 التوصيل: ${delFee.toLocaleString()} د.ع\n`;
    msg += `💰 *الإجمالي النهائي: ${total.toLocaleString()} د.ع*\n`;
    msg += `${line}\n`;
    msg += `🙏 شكراً لتعاملك مع *${conf.name}*`;

    let waNum = conf.wa ? conf.wa.toString().replace(/\D/g,'') : '';
    if(!waNum) { showToast('رقم الواتساب غير مضبوط', 'warn'); return; }

    window.open(`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`, '_blank');
    
    appState.cart = [];
    updateCartUI();
    closeModal('checkout');
    showToast('تم إرسال طلبك بنجاح! ✅');
};

// أدوات
window.changeCat = (id) => {
    haptic(); appState.activeCategory = id; appState.viewMode = 'home';
    renderCategoryTabs(); renderMenuFeed();
};

window.handleSearch = (val) => {
    appState.searchQuery = val.toLowerCase().trim(); renderMenuFeed();
};

window.toggleFavorite = (id) => {
    haptic();
    if(appState.favorites.includes(id)) {
        appState.favorites = appState.favorites.filter(x => x !== id);
        showToast('تمت الإزالة من المفضلة', 'warn');
    } else {
        appState.favorites.push(id);
        showToast('تمت الإضافة للمفضلة ❤️');
    }
    localStorage.setItem('userFavs', JSON.stringify(appState.favorites));
    renderMenuFeed(); 
};

window.modCart = (id, d) => {
    haptic(); const f = appState.cart.find(x => x.id === id);
    if(f) { f.qty += d; if(f.qty < 1) appState.cart = appState.cart.filter(x => x.id !== id); updateCartUI(); }
};

window.openDetails = (id) => {
    haptic();
    const item = appState.data.items.find(x => x.id === id);
    if(!item) return;
    
    el('modalImg').src = item.img || 'https://placehold.co/600x400';
    el('modalTitle').innerText = item.name;
    el('modalPrice').innerText = Number(item.price).toLocaleString() + ' د.ع';
    el('modalDesc').innerText = item.desc || 'لا يوجد وصف.';
    
    const btn = el('modalAddBtn');
    const newBtn = btn.cloneNode(true);
    btn.parentNode.replaceChild(newBtn, btn);

    if(item.sold) {
        newBtn.disabled = true; newBtn.classList.add('opacity-50', 'cursor-not-allowed'); newBtn.innerText = "نفذت الكمية";
    } else if (!appState.isActuallyOpen) {
        newBtn.disabled = true; newBtn.classList.add('bg-gray-400', 'cursor-not-allowed'); newBtn.innerText = "المطعم مغلق";
    } else {
        newBtn.disabled = false; newBtn.classList.remove('opacity-50', 'cursor-not-allowed', 'bg-gray-400');
        newBtn.classList.add('bg-[var(--color-primary)]');
        newBtn.innerHTML = '<i class="fas fa-cart-plus"></i> إضافة إلى الطلب';
        newBtn.onclick = () => { window.addQuick(id, newBtn); setTimeout(() => closeModal('product'), 800); };
    }
    openModal('product');
};

window.openModal = (id) => {
    haptic(); window.history.pushState({modal: id}, null, ""); appState.activeModal = id;
    el(id+'Modal').classList.add('visible'); document.body.classList.add('modal-open');
};

window.closeModal = (id) => {
    el(id+'Modal').classList.remove('visible'); document.body.classList.remove('modal-open');
    appState.activeModal = null; if(history.state && history.state.modal === id) history.back();
};

window.closeIfOverlay = (e, id) => { if(e.target.classList.contains('modal-overlay-bg')) history.back(); };

window.goToCheckout = () => {
    if (!appState.isActuallyOpen) { showToast('المطعم مغلق 🛑', 'warn'); return; }
    if (appState.cart.length === 0) { showToast('السلة فارغة 🛒', 'warn'); return; }
    
    el('cartModal').classList.remove('visible');
    setTimeout(() => { openModal('checkout'); window.setOrderType('dine'); }, 100);
};

window.setOrderType = (t) => {
    haptic(); appState.orderType = t; const isD = t === 'dine';
    el('typeDine').className = isD ? "flex-1 py-3.5 rounded-xl font-bold text-sm bg-[var(--color-secondary)] text-white shadow-lg transition" : "flex-1 py-3.5 rounded-xl font-bold text-sm text-gray-400 bg-white transition";
    el('typeDel').className = !isD ? "flex-1 py-3.5 rounded-xl font-bold text-sm bg-[var(--color-secondary)] text-white shadow-lg transition" : "flex-1 py-3.5 rounded-xl font-bold text-sm text-gray-400 bg-white transition";
    el('fieldDine').classList.toggle('hidden', !isD); el('fieldDel').classList.toggle('hidden', isD); el('rowFee').classList.toggle('hidden', isD);
    calcCheckoutTotal();
};

window.calcCheckoutTotal = () => {
    const sub = appState.cart.reduce((a,b)=>a+(b.price*b.qty),0);
    const fee = appState.orderType === 'del' ? (Number(appState.data.config.deliveryFee)||0) : 0;
    if(el('summFee')) el('summFee').innerText = fee.toLocaleString() + ' د.ع';
    if(el('summTotal')) el('summTotal').innerText = (sub + fee).toLocaleString() + ' د.ع';
};

window.switchView = (mode, btn) => {
    haptic(); appState.viewMode = mode; appState.searchQuery = '';
    const searchF = document.querySelector('.search-field');
    if(searchF) searchF.value = '';
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    if(btn) btn.classList.add('active');
    renderMenuFeed(); window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.enableBrowsing = () => {
    appState.browsingMode = true;
    document.getElementById('closedOverlay').classList.add('hidden');
    document.body.style.overflow = 'auto';
};

function el(id) { return document.getElementById(id); }
function haptic() { if(navigator.vibrate) navigator.vibrate(10); }
function successHaptic() { if(navigator.vibrate) navigator.vibrate([10, 30, 10]); }
function highlight(id) {
    const e = el(id);
    if(e) { 
        e.style.border = '2px solid red'; 
        e.classList.add('animate__animated', 'animate__shakeX');
        setTimeout(() => { 
            e.style.borderColor = 'transparent'; 
            e.classList.remove('animate__animated', 'animate__shakeX'); 
        }, 1000); 
    }
}
function showToast(msg, type='success') {
    const t = el('toastBox'); if(!t) return;
    el('toastMsg').innerText = msg; 
    const icon = t.querySelector('i');
    if(type === 'warn') { 
        t.style.borderRightColor = '#e74c3c'; 
        icon.className = 'fas fa-exclamation-circle text-red-400 text-2xl'; 
    } else { 
        t.style.borderRightColor = 'var(--color-primary)'; 
        icon.className = 'fas fa-check-circle text-green-400 text-2xl'; 
    }
    t.classList.add('active'); 
    setTimeout(() => t.classList.remove('active'), 3000);
}