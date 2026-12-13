/* ============================================================
   برنامج بدر الدكرورى - التفاعلات العامة
   ============================================================ */
(function () {
    'use strict';

    var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
    var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
    var currency = (document.body && document.body.getAttribute('data-currency')) || 'ج.م';

    function num(v) {
        var n = parseFloat(v);
        return isNaN(n) ? 0 : n;
    }
    function fmt(n) {
        return Number(num(n)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function qtyFmt(n) {
        var s = Number(num(n)).toLocaleString('en-US', { maximumFractionDigits: 2 });
        return s;
    }
    function esc(str) {
        return String(str == null ? '' : str).replace(/[&<>"']/g, function (s) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s];
        });
    }

    function showToast(message, type) {
        type = type || 'info';
        var old = $('#flashToast');
        if (old) { old.remove(); }
        var div = document.createElement('div');
        div.className = 'toast toast-' + type;
        div.id = 'flashToast';
        div.setAttribute('role', 'status');
        var iconChar = type === 'success' ? '✓' : (type === 'error' ? '!' : 'i');
        div.innerHTML = '<span class="toast-icon" style="font-weight:900">' + iconChar + '</span>' +
            '<span class="toast-text"></span>' +
            '<button type="button" class="toast-close" aria-label="إغلاق">&times;</button>';
        div.querySelector('.toast-text').textContent = message;
        document.body.appendChild(div);
        div.querySelector('.toast-close').addEventListener('click', function () { div.remove(); });
        window.setTimeout(function () {
            if (div.parentNode) {
                div.style.transition = 'opacity .3s, transform .3s';
                div.style.opacity = '0';
                div.style.transform = 'translate(-50%, -8px)';
                window.setTimeout(function () { if (div.parentNode) { div.remove(); } }, 320);
            }
        }, 4500);
        return div;
    }
    window.tariqToast = showToast;

    /* ---------------- التنبيهات المؤقتة ---------------- */
    (function () {
        var toast = $('#flashToast');
        if (!toast) { return; }
        var close = toast.querySelector('[data-dismiss-toast]');
        if (close) { close.addEventListener('click', function () { toast.remove(); }); }
        window.setTimeout(function () {
            if (!toast.parentNode) { return; }
            toast.style.transition = 'opacity .3s, transform .3s';
            toast.style.opacity = '0';
            toast.style.transform = 'translate(-50%, -8px)';
            window.setTimeout(function () { if (toast.parentNode) { toast.remove(); } }, 320);
        }, 5000);
    })();

    /* ---------------- القائمة الجانبية ---------------- */
    (function () {
        var toggle = $('#sidebarToggle');
        var sidebar = $('#sidebar');
        var overlay = $('#sidebarOverlay');
        if (!toggle || !sidebar) { return; }
        function close() {
            sidebar.classList.remove('open');
            if (overlay) { overlay.classList.remove('open'); }
        }
        toggle.addEventListener('click', function () {
            sidebar.classList.toggle('open');
            if (overlay) { overlay.classList.toggle('open'); }
        });
        if (overlay) { overlay.addEventListener('click', close); }
        $$('a', sidebar).forEach(function (a) { a.addEventListener('click', close); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') { close(); }
        });
    })();

    /* ---------------- النوافذ المنبثقة ---------------- */
    function openModal(id) {
        var modal = typeof id === 'string' ? document.getElementById(id) : id;
        if (!modal) { return; }
        modal.classList.add('is-open');
        document.body.style.overflow = 'hidden';
        var focusable = modal.querySelector('input:not([type=hidden]), select, textarea, button');
        if (focusable) { window.setTimeout(function () { focusable.focus(); }, 60); }
    }
    function closeModal(modal) {
        if (!modal) { return; }
        modal.classList.remove('is-open');
        if (!document.querySelector('.modal.is-open')) { document.body.style.overflow = ''; }
    }
    window.tariqOpenModal = openModal;

    document.addEventListener('click', function (e) {
        var opener = e.target.closest('[data-open-modal]');
        if (opener) {
            e.preventDefault();
            openModal(opener.getAttribute('data-open-modal'));
            return;
        }
        var closer = e.target.closest('[data-close-modal]');
        if (closer) {
            e.preventDefault();
            closeModal(closer.closest('.modal'));
            return;
        }
        if (e.target.classList && e.target.classList.contains('modal')) {
            closeModal(e.target);
        }
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            $$('.modal.is-open').forEach(function (m) { closeModal(m); });
        }
    });
    $$('.modal.is-open').forEach(function (m) { document.body.style.overflow = 'hidden'; });

    /* ---------------- تأكيد العمليات ---------------- */
    document.addEventListener('click', function (e) {
        var el = e.target.closest('[data-confirm]');
        if (!el) { return; }
        var msg = el.getAttribute('data-confirm') || 'هل أنت متأكد من تنفيذ هذه العملية؟';
        if (!window.confirm(msg)) {
            e.preventDefault();
            e.stopPropagation();
        }
    });
    document.addEventListener('submit', function (e) {
        var form = e.target.closest('form[data-confirm]');
        if (!form) { return; }
        var msg = form.getAttribute('data-confirm') || 'هل أنت متأكد من تنفيذ هذه العملية؟';
        if (!window.confirm(msg)) {
            e.preventDefault();
            e.stopPropagation();
        }
    });

    /* ---------------- الطباعة ---------------- */
    document.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-print]');
        if (btn) {
            e.preventDefault();
            window.print();
        }
    });

    /* ---------------- نقاط البيع ---------------- */
    (function () {
        var grid = $('#productsGrid');
        var cartEl = $('#cartItems');
        if (!grid || !cartEl) { return; }

        var posWrap = $('.pos-layout');
        var taxRate = posWrap ? num(posWrap.getAttribute('data-tax-rate')) : 0;
        var cart = {};
        var paidTouched = false;
        var lastTotal = 0;

        var searchInput = $('#productSearch');
        var categoryChips = $$('.category-chips .chip');
        var cartCount = $('#cartCount');
        var subtotalEl = $('#cartSubtotal');
        var taxEl = $('#cartTax');
        var totalEl = $('#cartTotal');
        var discountInput = $('#cartDiscount');
        var paidInput = $('#cartPaid');
        var dueEl = $('#cartDue');
        var customerSelect = $('#cartCustomer');
        var methodSelect = $('#cartMethod');
        var cartInput = $('#cartData');
        var checkoutForm = $('#checkoutForm');
        var checkoutBtn = $('#checkoutBtn');
        var customerData = $('#customerData');
        var methodData = $('#methodData');
        var clearBtn = $('#clearCartBtn');
        var holdBtn = $('#holdCartBtn');
        var restoreBtn = $('#restoreCartBtn');
        var searchTimer = null;
        var activeCat = 'all';

        function cartQuantity() {
            var q = 0;
            Object.keys(cart).forEach(function (k) { q += num(cart[k].qty); });
            return q;
        }

        function cartSubtotal() {
            var s = 0;
            Object.keys(cart).forEach(function (k) { s += num(cart[k].price) * num(cart[k].qty); });
            return s;
        }

        function totals() {
            var subtotal = cartSubtotal();
            var discount = num(discountInput && discountInput.value);
            if (discount < 0) { discount = 0; }
            if (discount > subtotal) { discount = subtotal; }
            var tax = Math.max(0, (subtotal - discount) * taxRate / 100);
            var total = Math.max(0, subtotal - discount + tax);
            var paid = paidInput ? num(paidInput.value) : total;
            var due = Math.max(0, total - paid);
            return { subtotal: subtotal, discount: discount, tax: tax, total: total, paid: paid, due: due };
        }

        function paintTotals() {
            var t = totals();
            if (subtotalEl) { subtotalEl.textContent = fmt(t.subtotal); }
            if (taxEl) { taxEl.textContent = fmt(t.tax); }
            if (totalEl) { totalEl.textContent = fmt(t.total); }
            if (dueEl) { dueEl.textContent = fmt(t.due); }
            if (cartCount) { cartCount.textContent = qtyFmt(cartQuantity()); }
            if (!paidTouched && paidInput && methodSelect && methodSelect.value !== 'آجل') {
                paidInput.value = t.total ? t.total.toFixed(2) : '';
                t.paid = t.total;
                t.due = 0;
                if (dueEl) { dueEl.textContent = fmt(0); }
            }
            lastTotal = t.total;
        }

        function renderCart() {
            var ids = Object.keys(cart);
            if (!ids.length) {
                cartEl.innerHTML = '<div class="cart-empty">' +
                    '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 11h7l5 9h38l-7 23H22L13 14"/><circle cx="26" cy="52" r="4"/><circle cx="46" cy="52" r="4"/></svg>' +
                    '<strong>الفاتورة فارغة</strong><small>اضغط على أي منتج لإضافته إلى الفاتورة</small></div>';
            } else {
                var html = '';
                ids.forEach(function (id) {
                    var it = cart[id];
                    html += '<div class="cart-item" data-id="' + esc(id) + '">' +
                        '<div class="ci-info"><div class="ci-name">' + esc(it.name) + '</div>' +
                        '<div class="ci-price">' + fmt(it.price) + ' × ' + qtyFmt(it.qty) + '</div></div>' +
                        '<div class="ci-qty">' +
                        '<button type="button" data-cart-dec title="تقليل">&minus;</button>' +
                        '<span>' + qtyFmt(it.qty) + '</span>' +
                        '<button type="button" data-cart-inc title="زيادة">+</button>' +
                        '</div>' +
                        '<div class="ci-total">' + fmt(num(it.price) * num(it.qty)) + '</div>' +
                        '<button type="button" class="ci-del" data-cart-del title="حذف">' +
                        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M19 5 5 19"/></svg>' +
                        '</button></div>';
                });
                cartEl.innerHTML = html;
            }
            paintTotals();
        }

        function addProduct(tile, silent) {
            if (!tile || tile.classList.contains('is-out')) {
                if (!silent) { showToast('هذا المنتج غير متوفر في المخزون', 'error'); }
                return false;
            }
            var id = tile.getAttribute('data-id');
            var stock = num(tile.getAttribute('data-stock'));
            if (cart[id]) {
                if (cart[id].qty + 1 > stock) {
                    showToast('الكمية المتاحة في المخزون ' + qtyFmt(stock) + ' فقط', 'error');
                    return false;
                }
                cart[id].qty += 1;
            } else {
                cart[id] = {
                    id: id,
                    name: tile.getAttribute('data-name'),
                    price: num(tile.getAttribute('data-price')),
                    stock: stock,
                    qty: 1
                };
            }
            renderCart();
            return true;
        }

        grid.addEventListener('click', function (e) {
            var tile = e.target.closest('.product-tile');
            if (tile) { addProduct(tile); }
        });

        cartEl.addEventListener('click', function (e) {
            var item = e.target.closest('.cart-item');
            if (!item) { return; }
            var id = item.getAttribute('data-id');
            if (!cart[id]) { return; }
            if (e.target.closest('[data-cart-inc]')) {
                if (cart[id].qty + 1 > cart[id].stock) {
                    showToast('الكمية المتاحة في المخزون ' + qtyFmt(cart[id].stock) + ' فقط', 'error');
                    return;
                }
                cart[id].qty += 1;
            } else if (e.target.closest('[data-cart-dec]')) {
                cart[id].qty -= 1;
                if (cart[id].qty <= 0) { delete cart[id]; }
            } else if (e.target.closest('[data-cart-del]')) {
                delete cart[id];
            } else {
                return;
            }
            renderCart();
        });

        if (discountInput) {
            discountInput.addEventListener('input', function () {
                if (num(discountInput.value) > cartSubtotal()) {
                    discountInput.value = cartSubtotal().toFixed(2);
                }
                paidTouched = false;
                paintTotals();
            });
        }
        if (paidInput) {
            paidInput.addEventListener('input', function () {
                paidTouched = true;
                var t = totals();
                if (dueEl) { dueEl.textContent = fmt(t.due); }
            });
        }
        if (methodSelect) {
            methodSelect.addEventListener('change', function () {
                if (methodSelect.value === 'آجل') {
                    paidTouched = true;
                    if (paidInput) { paidInput.value = '0'; }
                } else {
                    paidTouched = false;
                    if (paidInput) { paidInput.value = totals().total.toFixed(2); }
                }
                paintTotals();
            });
        }

        function resetCart() {
            cart = {};
            paidTouched = false;
            if (discountInput) { discountInput.value = ''; }
            if (paidInput) { paidInput.value = ''; }
            if (customerSelect) { customerSelect.value = '0'; }
            if (methodSelect) { methodSelect.value = 'نقدي'; }
            renderCart();
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', function () {
                if (!Object.keys(cart).length) { showToast('الفاتورة فارغة بالفعل', 'info'); return; }
                if (window.confirm('هل تريد مسح كل محتويات الفاتورة؟')) { resetCart(); }
            });
        }

        if (checkoutBtn) {
            checkoutBtn.addEventListener('click', function () {
                var t = totals();
                if (!Object.keys(cart).length) {
                    showToast('أضف منتجات إلى الفاتورة أولاً', 'error');
                    return;
                }
                if (methodSelect && methodSelect.value === 'آجل' && customerSelect && customerSelect.value === '0') {
                    showToast('اختر عميلاً أولاً لإتمام البيع الآجل', 'error');
                    if (customerSelect) { customerSelect.focus(); }
                    return;
                }
                if (t.paid > t.total + 0.009) {
                    showToast('المبلغ المدفوع أكبر من إجمالي الفاتورة', 'error');
                    if (paidInput) { paidInput.focus(); }
                    return;
                }
                if (methodSelect && methodSelect.value !== 'آجل' && t.paid + 0.009 < t.total) {
                    showToast('المبلغ المدفوع أقل من الإجمالي. أكمل المبلغ أو اختر الدفع الآجل.', 'error');
                    if (paidInput) { paidInput.focus(); }
                    return;
                }
                var items = [];
                Object.keys(cart).forEach(function (id) {
                    items.push({ id: id, qty: cart[id].qty });
                });
                if (cartInput) { cartInput.value = JSON.stringify(items); }
                if (discountInput) { $('#discountData').value = t.discount.toFixed(2); }
                if (paidInput) { $('#paidData').value = t.paid.toFixed(2); }
                if (customerData) { customerData.value = customerSelect ? customerSelect.value : '0'; }
                if (methodData) { methodData.value = methodSelect ? methodSelect.value : 'نقدي'; }
                checkoutBtn.disabled = true;
                checkoutBtn.innerHTML = 'جارٍ حفظ الفاتورة...';
                checkoutForm.submit();
            });
        }

        if (holdBtn) {
            holdBtn.addEventListener('click', function () {
                if (!Object.keys(cart).length) { showToast('لا توجد فاتورة لتعليقها', 'error'); return; }
                var data = {
                    cart: cart,
                    customer: customerSelect ? customerSelect.value : '0',
                    method: methodSelect ? methodSelect.value : 'نقدي',
                    discount: discountInput ? discountInput.value : '',
                    paid: paidInput ? paidInput.value : '',
                    at: new Date().toISOString()
                };
                try {
                    localStorage.setItem('tariq_held_invoice', JSON.stringify(data));
                    showToast('تم تعليق الفاتورة، يمكنك استرجاعها في أي وقت', 'success');
                    updateRestoreButton();
                } catch (err) {
                    showToast('تعذر تعليق الفاتورة على هذا المتصفح', 'error');
                }
            });
        }

        function updateRestoreButton() {
            if (!restoreBtn) { return; }
            var held = null;
            try { held = localStorage.getItem('tariq_held_invoice'); } catch (err) {}
            restoreBtn.disabled = !held;
            restoreBtn.title = held ? 'استرجاع الفاتورة المعلقة' : 'لا توجد فاتورة معلقة';
        }

        if (restoreBtn) {
            restoreBtn.addEventListener('click', function () {
                var held = null;
                try { held = localStorage.getItem('tariq_held_invoice'); } catch (err) {}
                if (!held) { showToast('لا توجد فاتورة معلقة', 'info'); return; }
                try { held = JSON.parse(held); } catch (err) { showToast('الفاتورة المعلقة غير صالحة', 'error'); return; }
                if (Object.keys(cart).length && !window.confirm('سيتم استبدال الفاتورة الحالية بالفاتورة المعلقة. هل تريد المتابعة؟')) { return; }
                cart = held.cart || {};
                if (customerSelect) { customerSelect.value = held.customer || '0'; }
                if (methodSelect) { methodSelect.value = held.method || 'نقدي'; }
                if (discountInput) { discountInput.value = held.discount || ''; }
                if (paidInput) {
                    paidInput.value = held.paid || '';
                    paidTouched = true;
                }
                renderCart();
                localStorage.removeItem('tariq_held_invoice');
                updateRestoreButton();
                showToast('تم استرجاع الفاتورة المعلقة', 'success');
            });
        }
        updateRestoreButton();

        function applyFilter() {
            var term = searchInput ? searchInput.value.trim().toLowerCase() : '';
            var visible = 0;
            $$('.product-tile', grid).forEach(function (tile) {
                var name = (tile.getAttribute('data-name') || '').toLowerCase();
                var barcode = (tile.getAttribute('data-barcode') || '').toLowerCase();
                var cat = tile.getAttribute('data-category');
                var okCat = activeCat === 'all' || cat === activeCat;
                var okTerm = !term || name.indexOf(term) !== -1 || barcode.indexOf(term) !== -1;
                var show = okCat && okTerm;
                tile.style.display = show ? '' : 'none';
                if (show) { visible++; }
            });
            var empty = $('#productsEmpty');
            if (empty) { empty.style.display = visible ? 'none' : 'flex'; }
        }

        if (searchInput) {
            searchInput.addEventListener('input', function () {
                window.clearTimeout(searchTimer);
                searchTimer = window.setTimeout(applyFilter, 80);
            });
            searchInput.addEventListener('keydown', function (e) {
                if (e.key !== 'Enter') { return; }
                e.preventDefault();
                var term = searchInput.value.trim().toLowerCase();
                if (!term) { return; }
                var tiles = $$('.product-tile', grid).filter(function (t) {
                    return t.style.display !== 'none';
                });
                var exact = tiles.filter(function (t) {
                    return (t.getAttribute('data-barcode') || '').toLowerCase() === term;
                })[0] || (tiles.length === 1 ? tiles[0] : null);
                if (exact) {
                    if (addProduct(exact)) {
                        searchInput.value = '';
                        applyFilter();
                        searchInput.focus();
                    }
                } else {
                    showToast('لم يتم العثور على منتج بهذا الباركود', 'error');
                }
            });
        }

        categoryChips.forEach(function (chip) {
            chip.addEventListener('click', function () {
                categoryChips.forEach(function (c) { c.classList.remove('active'); });
                chip.classList.add('active');
                activeCat = chip.getAttribute('data-cat') || 'all';
                applyFilter();
            });
        });

        renderCart();
    })();

    /* ---------------- المشتريات ---------------- */
    (function () {
        var rows = $('#purchaseRows');
        if (!rows) { return; }
        var tpl = $('#purchaseRowTpl');
        var addBtn = $('#addPurchaseRow');
        var subtotalEl = $('#purchaseSubtotal');
        var totalEl = $('#purchaseTotal');
        var dueEl = $('#purchaseDue');
        var discountInput = $('#purchaseDiscount');
        var paidInput = $('#purchasePaid');
        var paidTouched = false;
        var lastTotal = 0;

        function recalc() {
            var subtotal = 0;
            $$('tr', rows).forEach(function (tr) {
                var qty = num($('.row-qty', tr) && $('.row-qty', tr).value);
                var cost = num($('.row-cost', tr) && $('.row-cost', tr).value);
                var line = qty * cost;
                var span = $('.row-total-val', tr);
                if (span) { span.textContent = fmt(line); }
                if ($('.row-product', tr) && $('.row-product', tr).value !== '0') { subtotal += line; }
            });
            var discount = Math.min(num(discountInput && discountInput.value), subtotal);
            if (discountInput && num(discountInput.value) > subtotal) { discountInput.value = subtotal.toFixed(2); }
            var total = Math.max(0, subtotal - discount);
            if (subtotalEl) { subtotalEl.textContent = fmt(subtotal); }
            if (totalEl) { totalEl.textContent = fmt(total); }
            if (!paidTouched && paidInput) { paidInput.value = total ? total.toFixed(2) : ''; }
            var paid = num(paidInput && paidInput.value);
            if (dueEl) { dueEl.textContent = fmt(Math.max(0, total - paid)); }
            lastTotal = total;
        }

        function bindRow(tr) {
            $$('input, select', tr).forEach(function (input) {
                input.addEventListener('input', function () {
                    if (input.classList.contains('row-product')) {
                        var opt = input.options[input.selectedIndex];
                        var cost = opt ? opt.getAttribute('data-cost') : '';
                        var costInput = $('.row-cost', tr);
                        if (costInput && cost !== null && cost !== '') { costInput.value = cost; }
                    }
                    if (input.classList.contains('row-qty') || input.classList.contains('row-cost')) {
                        paidTouched = false;
                    }
                    recalc();
                });
                input.addEventListener('change', recalc);
            });
            var del = $('[data-remove-row]', tr);
            if (del) {
                del.addEventListener('click', function () {
                    if ($$('tr', rows).length <= 1) {
                        showToast('يجب أن تحتوي الفاتورة على سطر واحد على الأقل', 'error');
                        return;
                    }
                    tr.remove();
                    recalc();
                });
            }
        }

        $$('tr', rows).forEach(bindRow);

        if (addBtn && tpl) {
            addBtn.addEventListener('click', function () {
                var frag = tpl.content.cloneNode(true);
                var tr = frag.querySelector('tr');
                rows.appendChild(frag);
                bindRow(tr);
                recalc();
                var select = $('.row-product', tr);
                if (select) { select.focus(); }
            });
        }

        if (discountInput) {
            discountInput.addEventListener('input', function () {
                paidTouched = false;
                recalc();
            });
        }
        if (paidInput) {
            paidInput.addEventListener('input', function () {
                paidTouched = true;
                recalc();
            });
        }

        var form = $('#purchaseForm');
        if (form) {
            form.addEventListener('submit', function (e) {
                var valid = false;
                $$('tr', rows).forEach(function (tr) {
                    var p = $('.row-product', tr);
                    var q = $('.row-qty', tr);
                    if (p && p.value !== '0' && q && num(q.value) > 0) { valid = true; }
                });
                if (!valid) {
                    e.preventDefault();
                    showToast('أضف منتجاً واحداً على الأقل بكمية صحيحة', 'error');
                }
            });
        }

        recalc();
    })();

    /* ---------------- المخازن ---------------- */
    (function () {
        var addBtn = $('[data-new-product]');
        var modal = $('#productModal');
        if (modal) {
            var form = $('form', modal);
            var title = $('.modal-head h3', modal);
            var stockField = $('[name="stock"]', form);
            if (addBtn) {
                addBtn.addEventListener('click', function () {
                    if (form) { form.reset(); }
                    $('[name="product_id"]', form).value = '0';
                    if (stockField) { stockField.readOnly = false; stockField.classList.remove('is-readonly'); }
                    if (title) { title.innerHTML = 'إضافة منتج جديد'; }
                    openModal(modal);
                });
            }
            $$('[data-edit-product]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var data = {};
                    try { data = JSON.parse(btn.getAttribute('data-product')); } catch (err) {}
                    if (form) { form.reset(); }
                    Object.keys(data).forEach(function (key) {
                        var field = $('[name="' + key + '"]', form);
                        if (field) { field.value = data[key] == null ? '' : data[key]; }
                    });
                    $('[name="product_id"]', form).value = data.id || '0';
                    if (stockField) { stockField.readOnly = true; stockField.classList.add('is-readonly'); }
                    if (title) { title.innerHTML = 'تعديل المنتج: ' + esc(data.name || ''); }
                    openModal(modal);
                });
            });
        }

        var adjModal = $('#adjustModal');
        if (adjModal) {
            var adjForm = $('form', adjModal);
            $$('[data-adjust-product]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var data = {};
                    try { data = JSON.parse(btn.getAttribute('data-product')); } catch (err) {}
                    if (adjForm) { adjForm.reset(); }
                    $('[name="adjust_id"]', adjForm).value = data.id || '0';
                    var nameEl = $('#adjustProductName');
                    if (nameEl) { nameEl.textContent = data.name || ''; }
                    var stockEl = $('#adjustCurrentStock');
                    if (stockEl) { stockEl.textContent = qtyFmt(data.stock); }
                    openModal(adjModal);
                });
            });
        }
    })();

    /* ---------------- العملاء والموردون ---------------- */
    (function () {
        function fillForm(prefix, data, isNew) {
            var modal = document.getElementById(prefix + 'Modal');
            if (!modal) { return; }
            var form = $('form', modal);
            if (!form) { return; }
            form.reset();
            $('[name="' + prefix + '_id"]', form).value = isNew ? '0' : (data.id || '0');
            Object.keys(data).forEach(function (key) {
                var field = $('[name="' + key + '"]', form);
                if (field) { field.value = data[key] == null ? '' : data[key]; }
            });
            var title = $('.modal-head h3', modal);
            if (title) {
                var label = prefix === 'customer' ? 'عميل' : 'مورد';
                title.textContent = isNew ? ('إضافة ' + label + ' جديد') : ('تعديل بيانات ' + label + ': ' + (data.name || ''));
            }
            openModal(modal);
        }

        var newCustomer = $('[data-new-customer]');
        if (newCustomer) {
            newCustomer.addEventListener('click', function () {
                fillForm('customer', {}, true);
            });
        }
        $$('[data-edit-customer]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var data = {};
                try { data = JSON.parse(btn.getAttribute('data-customer')); } catch (err) {}
                fillForm('customer', data, false);
            });
        });
        $$('[data-pay-customer]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var data = {};
                try { data = JSON.parse(btn.getAttribute('data-customer')); } catch (err) {}
                var modal = $('#payModal');
                if (!modal) { return; }
                var form = $('form', modal);
                form.reset();
                $('[name="pay_id"]', form).value = data.id || '0';
                var nameEl = $('#payCustomerName');
                if (nameEl) { nameEl.textContent = data.name || ''; }
                var balEl = $('#payCurrentBalance');
                if (balEl) { balEl.textContent = fmt(data.balance); }
                var maxEl = $('[name="amount"]', form);
                if (maxEl) { maxEl.max = data.balance || 0; }
                openModal(modal);
            });
        });

        var newSupplier = $('[data-new-supplier]');
        if (newSupplier) {
            newSupplier.addEventListener('click', function () {
                fillForm('supplier', {}, true);
            });
        }
        $$('[data-edit-supplier]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var data = {};
                try { data = JSON.parse(btn.getAttribute('data-supplier')); } catch (err) {}
                fillForm('supplier', data, false);
            });
        });
        $$('[data-pay-supplier]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var data = {};
                try { data = JSON.parse(btn.getAttribute('data-supplier')); } catch (err) {}
                var modal = $('#paySupplierModal');
                if (!modal) { return; }
                var form = $('form', modal);
                form.reset();
                $('[name="pay_id"]', form).value = data.id || '0';
                var nameEl = $('#paySupplierName');
                if (nameEl) { nameEl.textContent = data.name || ''; }
                var balEl = $('#paySupplierBalance');
                if (balEl) { balEl.textContent = fmt(data.balance); }
                var maxEl = $('[name="amount"]', form);
                if (maxEl) { maxEl.max = data.balance || 0; }
                openModal(modal);
            });
        });
    })();

    /* ---------------- التقارير: الرسم البياني ---------------- */
    (function () {
        var canvas = $('#reportChart');
        if (!canvas) { return; }
        var dataEl = $('#reportData');
        var data = [];
        if (dataEl) {
            try { data = JSON.parse(dataEl.textContent); } catch (err) { data = []; }
        }
        var ctx = canvas.getContext('2d');

        function draw() {
            var parent = canvas.parentNode;
            var width = parent.clientWidth - 28;
            if (width < 200) { width = 200; }
            var height = 260;
            var dpr = window.devicePixelRatio || 1;
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            canvas.style.width = width + 'px';
            canvas.style.height = height + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, width, height);

            if (!data.length) {
                ctx.fillStyle = '#8ba0ba';
                ctx.font = '13px Cairo, Tahoma';
                ctx.textAlign = 'center';
                ctx.fillText('لا توجد بيانات في الفترة المحددة', width / 2, height / 2);
                return;
            }

            var padTop = 18, padBottom = 34, padRight = 12, padLeft = 46;
            var chartW = width - padLeft - padRight;
            var chartH = height - padTop - padBottom;
            var maxValue = 0;
            data.forEach(function (d) {
                maxValue = Math.max(maxValue, num(d.sales), num(d.profit));
            });
            if (maxValue <= 0) { maxValue = 1; }
            var step = Math.pow(10, Math.floor(Math.log(maxValue) / Math.LN10));
            var roundedMax = Math.ceil(maxValue / step) * step;
            if (roundedMax <= 0) { roundedMax = 1; }

            ctx.strokeStyle = '#e7f0fa';
            ctx.lineWidth = 1;
            ctx.fillStyle = '#93a8c1';
            ctx.font = '10px Cairo, Tahoma';
            ctx.textAlign = 'left';
            for (var g = 0; g <= 4; g++) {
                var y = padTop + chartH - (chartH * g / 4);
                ctx.beginPath();
                ctx.moveTo(padLeft, y);
                ctx.lineTo(padLeft + chartW, y);
                ctx.stroke();
                var lab = roundedMax * g / 4;
                var labText = lab >= 1000 ? (lab / 1000).toFixed(lab % 1000 === 0 ? 0 : 1) + 'k' : Math.round(lab).toString();
                ctx.fillText(labText, 4, y + 3);
            }

            var groups = data.length;
            var groupW = chartW / groups;
            var barW = Math.min(15, Math.max(4, groupW * 0.26));
            var gap = Math.max(2, barW * 0.25);

            data.forEach(function (d, i) {
                var cx = padLeft + groupW * i + groupW / 2;
                var salesH = chartH * (num(d.sales) / roundedMax);
                var profitH = chartH * (Math.max(0, num(d.profit)) / roundedMax);

                var grad = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
                grad.addColorStop(0, '#58aee8');
                grad.addColorStop(1, '#1b4f9b');
                ctx.fillStyle = grad;
                roundedRect(ctx, cx - barW - gap / 2, padTop + chartH - salesH, barW, salesH, 3);
                ctx.fill();

                ctx.fillStyle = '#f5a623';
                roundedRect(ctx, cx + gap / 2, padTop + chartH - profitH, barW, profitH, 3);
                ctx.fill();

                if (groups <= 16 || i % Math.ceil(groups / 10) === 0) {
                    ctx.fillStyle = '#7d92ad';
                    ctx.textAlign = 'center';
                    ctx.font = '9.5px Cairo, Tahoma';
                    ctx.fillText(d.label || '', cx, height - 12);
                }
            });
        }

        function roundedRect(c, x, y, w, h, r) {
            if (h <= 0.5) { h = 0.5; }
            r = Math.min(r, w / 2, h);
            c.beginPath();
            c.moveTo(x + r, y);
            c.lineTo(x + w - r, y);
            c.quadraticCurveTo(x + w, y, x + w, y + r);
            c.lineTo(x + w, y + h);
            c.lineTo(x, y + h);
            c.lineTo(x, y + r);
            c.quadraticCurveTo(x, y, x + r, y);
            c.closePath();
        }

        draw();
        window.addEventListener('resize', function () {
            window.clearTimeout(window.__tariqChartTimer);
            window.__tariqChartTimer = window.setTimeout(draw, 180);
        });
    })();

    /* ---------------- النسخ الاحتياطي ---------------- */
    (function () {
        var input = $('#backupFile');
        if (!input) { return; }
        input.addEventListener('change', function () {
            var label = $('#backupFileName');
            if (label) { label.textContent = input.files && input.files[0] ? input.files[0].name : 'لم يتم اختيار ملف'; }
        });
        var form = input.closest('form');
        if (form) {
            form.addEventListener('submit', function (e) {
                if (!input.files || !input.files[0]) {
                    e.preventDefault();
                    showToast('اختر ملف النسخة الاحتياطية أولاً', 'error');
                }
            });
        }
    })();

    /* ---------------- الخروج ---------------- */
    (function () {
        if (!document.body.classList.contains('page-exit')) { return; }
        try {
            localStorage.removeItem('tariq_held_invoice');
        } catch (err) {}
        $$('[data-close-window]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                window.open('', '_self');
                window.close();
                window.setTimeout(function () {
                    showToast('المتصفح لا يسمح بإغلاق النافذة تلقائياً. يمكنك إغلاق التبويب يدوياً.', 'info');
                }, 300);
            });
        });
    })();

    /* ---------------- عداد أحرف الملاحظات ---------------- */
    $$('textarea[data-counter]').forEach(function (ta) {
        var target = document.getElementById(ta.getAttribute('data-counter'));
        function update() {
            if (target) { target.textContent = ta.value.length + ' / ' + (ta.getAttribute('maxlength') || '∞'); }
        }
        ta.addEventListener('input', update);
        update();
    });
})();
