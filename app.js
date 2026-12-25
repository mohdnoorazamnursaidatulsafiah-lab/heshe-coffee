(function () {
    const appEl = document.getElementById("app");
    const toastEl = document.getElementById("toast");
    let liveTrackTimer = null;
    let toastTimer = null;

    const h = Store.escapeHtml;
    const rm = Store.formatRM;

    function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
    }

    function navigate(hash) {
        window.location.hash = hash;
    }

    function parseHash() {
        const raw = (window.location.hash || "#home").slice(1);
        const [route, queryStr] = raw.split("?");
        const params = new URLSearchParams(queryStr || "");
        return { route: route || "home", params };
    }

    function updateCartBadges() {
        const count = Store.getCartCount();
        document.querySelectorAll(".cart-count").forEach((el) => {
            el.textContent = count;
        });
    }

    // ==================== SHARED LAYOUTS ====================
    function renderCustomerNavbar(activeRoute) {
        const count = Store.getCartCount();
        return `
      <header class="navbar">
        <a href="#home" class="logo">He&amp;She<span> Coffee.</span></a>
        <nav class="nav-links" id="navLinks">
          <a href="#home" class="${activeRoute === "home" ? "active" : ""}">Home</a>
          <a href="#menu" class="${activeRoute === "menu" ? "active" : ""}">Menu</a>
          <a href="#profile" class="${activeRoute === "profile" ? "active" : ""}">My Profile</a>
          <a href="#track" class="${activeRoute === "track" ? "active" : ""}">Track Order</a>
          <a href="#history" class="${activeRoute === "history" ? "active" : ""}">My Order History</a>
          <a href="#feedback" class="${activeRoute === "feedback" ? "active" : ""}">Feedback</a>
          <a href="#logout" id="customerLogoutBtn">Logout</a>
        </nav>
        <div style="display:flex;align-items:center;gap:10px;">
          <a href="#cart" class="nav-button">My Cart <span class="cart-count">${count}</span></a>
          <button class="menu-toggle" id="menuToggle" aria-label="Toggle navigation">&#9776;</button>
        </div>
      </header>
    `;
    }

    function renderCustomerFooter() {
        return `
      <footer class="site-footer">
        <h3>He&amp;She Coffee.</h3>
        <p>Good Coffee. Good Moments.</p>
        <p>&copy; 2026 He&amp;She Coffee. All Rights Reserved.</p>
      </footer>
    `;
    }

    function renderManagerNavbar(activeRoute) {
        return `
      <header class="manager-header">
        <div class="logo">He&amp;She Coffee</div>
        <nav>
          <a href="#manager-dashboard" class="${activeRoute === "manager-dashboard" ? "active" : ""}">Dashboard</a>
          <a href="#manager-orders" class="${activeRoute === "manager-orders" ? "active" : ""}">Orders</a>
          <a href="#manager-menu" class="${activeRoute === "manager-menu" ? "active" : ""}">Menu</a>
          <a href="#manager-reports" class="${activeRoute === "manager-reports" ? "active" : ""}">Reports</a>
          <a href="#manager-feedback" class="${activeRoute === "manager-feedback" ? "active" : ""}">Feedback</a>
          <a href="#manager-logout" id="managerLogoutBtn">Logout</a>
        </nav>
      </header>
    `;
    }

    function bindCommonNav() {
        const toggle = document.getElementById("menuToggle");
        const links = document.getElementById("navLinks");
        if (toggle && links) {
            toggle.addEventListener("click", () => links.classList.toggle("open"));
            links.querySelectorAll("a").forEach((a) =>
                a.addEventListener("click", () => links.classList.remove("open"))
            );
        }

        const custOut = document.getElementById("customerLogoutBtn");
        if (custOut) {
            custOut.addEventListener("click", (e) => {
                e.preventDefault();
                Store.clearCustomerSession();
                showToast("Logged out successfully.");
                navigate("#login");
            });
        }

        const mgrOut = document.getElementById("managerLogoutBtn");
        if (mgrOut) {
            mgrOut.addEventListener("click", (e) => {
                e.preventDefault();
                Store.clearManagerSession();
                showToast("Manager logged out.");
                navigate("#manager-login");
            });
        }
    }

    // ==================== AUTH VIEWS ====================
    function viewLogin() {
        if (Store.getCustomerSession()) return navigate("#home");
        appEl.innerHTML = `
      <div class="auth-page">
        <div class="auth-card">
          <div class="auth-logo">He&amp;She Coffee</div>
          <h1>Welcome Back!</h1>
          <p class="auth-subtitle">Login to your He&amp;She Coffee customer account.</p>
          <div id="loginAlert"></div>
          <form id="loginForm">
            <div class="form-group">
              <label>Email Address</label>
              <input type="email" name="email" placeholder="Enter your email" required>
            </div>
            <div class="form-group">
              <label>Password</label>
              <input type="password" name="password" placeholder="Enter your password" required>
              <div style="text-align:right;margin-top:8px;">
                <a href="#forgot" style="color:#6F4E37;font-size:13px;font-weight:600;text-decoration:none;">Forgot Password?</a>
              </div>
            </div>
            <button type="submit" class="checkout-button full-width">Login</button>
          </form>
          <div class="demo-box">
            <strong>Demo Customer Account:</strong><br>
            Email: <code>testcustomer@gmail.com</code><br>
            Password: <code>password123</code>
          </div>
          <div class="auth-links">
            Don't have an account? <a href="#register">Register</a><br><br>
            Staff / Admin? <a href="#manager-login">Manager Login &rarr;</a>
          </div>
        </div>
      </div>
    `;

        document.getElementById("loginForm").addEventListener("submit", (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const res = Store.loginCustomer(fd.get("email"), fd.get("password"));
            if (!res.ok) {
                document.getElementById("loginAlert").innerHTML = `<div class="alert alert-error">${h(res.message)}</div>`;
            } else {
                showToast(`Welcome back, ${res.user.name}!`);
                navigate("#home");
            }
        });
    }

    function viewRegister() {
        appEl.innerHTML = `
      <div class="auth-page">
        <div class="auth-card">
          <div class="auth-logo">He&amp;She Coffee</div>
          <h1>Create Account</h1>
          <p class="auth-subtitle">Join us and enjoy your favourite coffee.</p>
          <div id="regAlert"></div>
          <form id="regForm">
            <div class="form-group"><label>Full Name</label><input type="text" name="name" required></div>
            <div class="form-group"><label>Email Address</label><input type="email" name="email" required></div>
            <div class="form-group"><label>Phone Number</label><input type="tel" name="phone" required></div>
            <div class="form-group"><label>Password</label><input type="password" name="password" minlength="8" required></div>
            <div class="form-group"><label>Confirm Password</label><input type="password" name="confirm_password" minlength="8" required></div>
            <button type="submit" class="checkout-button full-width">Create Account</button>
          </form>
          <div class="auth-links">Already have an account? <a href="#login">Login</a></div>
        </div>
      </div>
    `;

        document.getElementById("regForm").addEventListener("submit", (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const res = Store.registerCustomer({
                name: fd.get("name"),
                email: fd.get("email"),
                phone: fd.get("phone"),
                password: fd.get("password"),
                confirmPassword: fd.get("confirm_password")
            });
            const alertBox = document.getElementById("regAlert");
            if (!res.ok) {
                alertBox.innerHTML = `<div class="alert alert-error">${h(res.message)}</div>`;
            } else {
                alertBox.innerHTML = `<div class="alert alert-success">${h(res.message)} <a href="#login" style="font-weight:700;">Login Now</a></div>`;
                e.target.reset();
            }
        });
    }

    function viewForgotPassword() {
        appEl.innerHTML = `
      <div class="auth-page">
        <div class="auth-card">
          <div class="auth-logo">He&amp;She Coffee</div>
          <h1>Forgot Password?</h1>
          <p class="auth-subtitle">Enter your registered email and phone number to reset your password.</p>
          <div id="forgotAlert"></div>
          <form id="forgotForm">
            <div class="form-group"><label>Email Address</label><input type="email" name="email" required></div>
            <div class="form-group"><label>Phone Number</label><input type="tel" name="phone" required></div>
            <div class="form-group"><label>New Password</label><input type="password" name="new_password" minlength="8" required></div>
            <div class="form-group"><label>Confirm New Password</label><input type="password" name="confirm_password" minlength="8" required></div>
            <button type="submit" class="checkout-button full-width">Reset Password</button>
          </form>
          <div class="auth-links"><a href="#login">&larr; Back to Login</a></div>
        </div>
      </div>
    `;

        document.getElementById("forgotForm").addEventListener("submit", (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const res = Store.resetCustomerPassword({
                email: fd.get("email"),
                phone: fd.get("phone"),
                newPassword: fd.get("new_password"),
                confirmPassword: fd.get("confirm_password")
            });
            document.getElementById("forgotAlert").innerHTML =
                `<div class="alert ${res.ok ? "alert-success" : "alert-error"}">${h(res.message)}</div>`;
            if (res.ok) e.target.reset();
        });
    }

    // ==================== CUSTOMER VIEWS ====================
    function viewHome(user) {
        const db = Store.getDB();
        const favourites = db.menu.filter((p) => Number(p.availability) === 1).slice(0, 3);

        appEl.innerHTML = `
      ${renderCustomerNavbar("home")}
      <section class="hero">
        <div>
          <p class="subtitle-tag">WELCOME, ${h(user.name)}</p>
          <h1>Good Coffee.<br><span>Good Moments.</span></h1>
          <p class="hero-description">Discover your favourite coffee and enjoy every little moment with us.</p>
          <a href="#menu" class="primary-button">Explore Our Menu &rarr;</a>
        </div>
        <div class="hero-image">
          <img src="https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=900" alt="Freshly brewed coffee">
        </div>
      </section>

      <section class="menu-section">
        <div class="section-heading">
          <p class="subtitle-tag">OUR FAVOURITES</p>
          <h2>Explore Our Menu</h2>
          <p>Something special for every coffee lover.</p>
        </div>
        <div class="menu-container">
          ${favourites
                .map(
                    (p) => `
            <div class="menu-card">
              <img src="${h(p.image)}" alt="${h(p.product_name)}">
              <div class="menu-info">
                <h3>${h(p.product_name)}</h3>
                <p>${h(p.description || "Freshly prepared for you.")}</p>
                <div class="menu-bottom">
                  <span>${rm(p.price)}</span>
                  <button class="add-button" data-add="${p.id}" title="Add to cart">+</button>
                </div>
              </div>
            </div>
          `
                )
                .join("")}
        </div>
        <div class="view-menu">
          <a href="#menu" class="secondary-button">View Full Menu &rarr;</a>
        </div>
      </section>

      <section class="about-section">
        <div class="about-image">
          <img src="https://images.unsplash.com/photo-1445116572660-236099ec97a0?w=900" alt="Coffee shop interior">
        </div>
        <div class="about-content">
          <p class="subtitle-tag">OUR STORY</p>
          <h2>A Little Coffee,<br>A Lot of Happiness.</h2>
          <p>At He&amp;She Coffee, we believe every cup of coffee brings people together. Enjoy your favourite drinks and create beautiful moments with us.</p>
          <a href="#menu" class="primary-button">Discover More &rarr;</a>
        </div>
      </section>
      ${renderCustomerFooter()}
    `;

        bindCommonNav();
        appEl.querySelectorAll("[data-add]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const res = Store.addToCart(btn.dataset.add);
                if (res.ok) {
                    updateCartBadges();
                    showToast(`${res.product.product_name} added to cart!`);
                }
            });
        });
    }

    function viewMenu() {
        const db = Store.getDB();
        const catMap = Object.fromEntries(db.categories.map((c) => [c.id, c.category_name]));
        const products = db.menu.filter((p) => Number(p.availability) === 1);

        appEl.innerHTML = `
      ${renderCustomerNavbar("menu")}
      <section class="page-header">
        <h1>Our Menu</h1>
        <p>Discover your favourite drinks and treats.</p>
      </section>

      <div class="search-container">
        <input type="text" id="searchInput" placeholder="Search your favourite menu..." autocomplete="off">
      </div>

      <div class="category-buttons" id="catBtns">
        <button class="category-btn active" data-cat="all">All</button>
        ${db.categories
                .map(
                    (c) => `<button class="category-btn" data-cat="${c.id}">${h(c.category_name)}</button>`
                )
                .join("")}
      </div>

      <section class="product-grid" id="productGrid"></section>
      ${renderCustomerFooter()}
    `;

        bindCommonNav();

        let selectedCat = "all";
        let searchTerm = "";
        const grid = document.getElementById("productGrid");

        function drawProducts() {
            const filtered = products.filter((p) => {
                const matchCat = selectedCat === "all" || String(p.category_id) === String(selectedCat);
                const matchText =
                    p.product_name.toLowerCase().includes(searchTerm) ||
                    (p.description || "").toLowerCase().includes(searchTerm);
                return matchCat && matchText;
            });

            if (!filtered.length) {
                grid.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:#806b5b;padding:30px;">Sorry, no products found. Please try another search.</p>`;
                return;
            }

            grid.innerHTML = filtered
                .map(
                    (p) => `
        <div class="product-card">
          <img src="${h(p.image)}" alt="${h(p.product_name)}">
          <div class="product-info">
            <span class="product-category-pill">${h(catMap[p.category_id] || "Menu")}</span>
            <h3>${h(p.product_name)}</h3>
            <p>${h(p.description || "")}</p>
            <span class="product-price">${rm(p.price)}</span>
            <button class="add-to-cart" data-add="${p.id}">Add to Cart +</button>
          </div>
        </div>
      `
                )
                .join("");

            grid.querySelectorAll("[data-add]").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const res = Store.addToCart(btn.dataset.add);
                    if (res.ok) {
                        updateCartBadges();
                        showToast(`${res.product.product_name} added to cart!`);
                    }
                });
            });
        }

        document.getElementById("searchInput").addEventListener("input", (e) => {
            searchTerm = e.target.value.trim().toLowerCase();
            drawProducts();
        });

        document.querySelectorAll("#catBtns .category-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                document.querySelectorAll("#catBtns .category-btn").forEach((b) => b.classList.remove("active"));
                btn.classList.add("active");
                selectedCat = btn.dataset.cat;
                drawProducts();
            });
        });

        drawProducts();
    }

    function viewCart() {
        const cart = Store.getCart();
        const method = Store.getOrderMethod();
        const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
        const deliveryFee = cart.length && method === "delivery" ? 3.0 : 0.0;
        const total = subtotal + deliveryFee;

        appEl.innerHTML = `
      ${renderCustomerNavbar("cart")}
      <section class="page-header">
        <h1>My Shopping Cart</h1>
        <p>Review your selected items before checkout.</p>
      </section>

      <section class="cart-section">
        <div class="card-box">
          ${cart.length
                ? cart
                    .map(
                        (item) => `
              <div class="cart-item">
                <img src="${h(item.image)}" alt="${h(item.name)}">
                <div class="cart-item-info">
                  <h4>${h(item.name)}</h4>
                  <p>${rm(item.price)} each</p>
                </div>
                <div class="qty-controls">
                  <button class="qty-btn" data-qty="-1" data-id="${item.id}">-</button>
                  <strong>${item.quantity}</strong>
                  <button class="qty-btn" data-qty="1" data-id="${item.id}">+</button>
                </div>
                <div style="min-width:85px;text-align:right;font-weight:700;">${rm(item.price * item.quantity)}</div>
                <button class="remove-btn" data-remove="${item.id}">Remove</button>
              </div>
            `
                    )
                    .join("")
                : `
              <div style="text-align:center;padding:30px 10px;">
                <h3>Your cart is empty.</h3>
                <p style="color:#806b5b;margin-bottom:20px;">Looks like you haven't added anything yet.</p>
                <a href="#menu" class="primary-button">Browse Menu</a>
              </div>
            `
            }
        </div>

        <div class="card-box">
          <h3>Order Summary</h3>
          <div class="summary-row"><span>Subtotal</span><span>${rm(subtotal)}</span></div>

          <div style="margin:14px 0;">
            <p style="font-weight:600;margin-bottom:10px;font-size:14px;">Order Method</p>
            <label class="method-option">
              <input type="radio" name="fulfillment" value="delivery" ${method === "delivery" ? "checked" : ""}>
              <span>Delivery</span>
              <span class="method-price">RM 3.00</span>
            </label>
            <label class="method-option">
              <input type="radio" name="fulfillment" value="pickup" ${method === "pickup" ? "checked" : ""}>
              <span>Self-Pickup / Collection</span>
              <span class="method-price">Free</span>
            </label>
          </div>

          <div class="summary-row"><span>Delivery Fee</span><span>${rm(deliveryFee)}</span></div>
          <div class="summary-row total-row"><strong>Total</strong><strong>${rm(total)}</strong></div>

          <button class="checkout-button full-width" id="goCheckoutBtn" style="margin-top:16px;" ${!cart.length ? "disabled" : ""}>
            Proceed to Checkout
          </button>
          <a href="#menu" class="continue-link">Continue Shopping</a>
        </div>
      </section>
      ${renderCustomerFooter()}
    `;

        bindCommonNav();
        appEl.querySelectorAll("[data-qty]").forEach((btn) => {
            btn.addEventListener("click", () => {
                Store.updateCartQty(btn.dataset.id, Number(btn.dataset.qty));
                viewCart();
            });
        });

        appEl.querySelectorAll("[data-remove]").forEach((btn) => {
            btn.addEventListener("click", () => {
                Store.removeFromCart(btn.dataset.remove);
                showToast("Item removed from cart.");
                viewCart();
            });
        });

        appEl.querySelectorAll('input[name="fulfillment"]').forEach((r) => {
            r.addEventListener("change", () => {
                Store.setOrderMethod(r.value);
                viewCart();
            });
        });

        const goBtn = document.getElementById("goCheckoutBtn");
        if (goBtn) goBtn.addEventListener("click", () => navigate("#checkout"));
    }

    function viewCheckout(user) {
        const cart = Store.getCart();
        if (!cart.length) {
            appEl.innerHTML = `
        ${renderCustomerNavbar("cart")}
        <div class="narrow-container">
          <div class="card-box" style="text-align:center;">
            <h2>Your Cart is Empty</h2>
            <p style="color:#806b5b;margin-bottom:20px;">Please add items to your cart before proceeding to checkout.</p>
            <a href="#menu" class="primary-button">Browse Menu</a>
          </div>
        </div>
        ${renderCustomerFooter()}
      `;
            bindCommonNav();
            return;
        }

        let method = Store.getOrderMethod();

        function renderForm() {
            const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
            const deliveryFee = method === "delivery" ? 3.0 : 0.0;
            const total = subtotal + deliveryFee;

            appEl.innerHTML = `
        ${renderCustomerNavbar("cart")}
        <section class="page-header">
          <h1>Checkout</h1>
          <p>Complete your order at He&amp;She Coffee.</p>
        </section>

        <form id="checkoutForm" class="checkout-grid">
          <div>
            <div class="card-box">
              <h2>Customer Information</h2>
              <div class="form-group"><label>Full Name</label><input type="text" value="${h(user.name)}" readonly></div>
              <div class="form-group"><label>Phone Number</label><input type="tel" value="${h(user.phone)}" readonly></div>
              <div class="form-group"><label>Email Address</label><input type="email" value="${h(user.email)}" readonly></div>
            </div>

            <div class="card-box">
              <h2>Order Method</h2>
              <label class="method-option">
                <input type="radio" name="checkoutMethod" value="delivery" ${method === "delivery" ? "checked" : ""}>
                <span><strong>Delivery</strong><small>Delivery fee: RM 3.00</small></span>
              </label>
              <label class="method-option">
                <input type="radio" name="checkoutMethod" value="pickup" ${method === "pickup" ? "checked" : ""}>
                <span><strong>Self-Pickup / Self-Collection</strong><small>Free of charge</small></span>
              </label>
              <div id="addrWrap" style="margin-top:14px;display:${method === "delivery" ? "block" : "none"};">
                <div class="form-group">
                  <label>Delivery Address</label>
                  <textarea id="customerAddress" name="address" placeholder="Enter your full delivery address"></textarea>
                </div>
              </div>
            </div>

            <div class="card-box">
              <h2>Payment Method</h2>
              <label class="method-option">
                <input type="radio" name="paymentMethod" value="Cash" checked required>
                <span><strong>Cash</strong><small>Pay upon receiving your order.</small></span>
              </label>
              <label class="method-option">
                <input type="radio" name="paymentMethod" value="Online Banking">
                <span><strong>Online Banking</strong><small>Simulation payment for this project.</small></span>
              </label>
            </div>
          </div>

          <div class="card-box">
            <h2>Order Summary</h2>
            <div id="checkoutAlert"></div>
            ${cart
                    .map(
                        (item) => `
              <div class="item-row">
                <span>${h(item.name)} &times; ${item.quantity}</span>
                <strong>${rm(item.price * item.quantity)}</strong>
              </div>
            `
                    )
                    .join("")}
            <div class="summary-row" style="margin-top:12px;"><span>Subtotal</span><strong>${rm(subtotal)}</strong></div>
            <div class="summary-row"><span>Delivery Fee</span><strong id="coFee">${rm(deliveryFee)}</strong></div>
            <div class="summary-row total-row"><strong>Total Payment</strong><strong id="coTotal">${rm(total)}</strong></div>
            <button type="submit" class="checkout-button full-width" style="margin-top:16px;">Place Order</button>
            <a href="#cart" class="continue-link">Back to Cart</a>
          </div>
        </form>
        ${renderCustomerFooter()}
      `;

            bindCommonNav();

            document.querySelectorAll('input[name="checkoutMethod"]').forEach((r) => {
                r.addEventListener("change", () => {
                    method = r.value;
                    Store.setOrderMethod(method);
                    const fee = method === "delivery" ? 3.0 : 0.0;
                    document.getElementById("addrWrap").style.display = method === "delivery" ? "block" : "none";
                    document.getElementById("coFee").textContent = rm(fee);
                    document.getElementById("coTotal").textContent = rm(subtotal + fee);
                });
            });

            document.getElementById("checkoutForm").addEventListener("submit", (e) => {
                e.preventDefault();
                const fd = new FormData(e.target);
                const res = Store.placeOrder({
                    user,
                    method,
                    address: fd.get("address") || "",
                    paymentMethod: fd.get("paymentMethod")
                });

                if (!res.ok) {
                    document.getElementById("checkoutAlert").innerHTML = `<div class="alert alert-error">${h(res.message)}</div>`;
                    return;
                }

                const o = res.order;
                updateCartBadges();
                appEl.innerHTML = `
          ${renderCustomerNavbar("cart")}
          <div class="confirmation-card">
            <div class="confirmation-icon">&#10003;</div>
            <h2 style="font-family:'Playfair Display',serif;color:#6F4E37;margin-bottom:8px;">Order Placed Successfully!</h2>
            <p style="color:#806b5b;margin-bottom:14px;">Thank you for ordering with He&amp;She Coffee.</p>
            <p style="margin-bottom:18px;">Order ID: <strong>${h(o.order_number)}</strong></p>
            <div style="text-align:left;background:#FFFCF7;padding:16px;border-radius:10px;border:1px solid #eee2d5;margin-bottom:22px;">
              <p><strong>Method:</strong> ${h(o.order_method)}</p>
              <p><strong>Payment:</strong> ${h(o.payment_method)}</p>
              <p><strong>Total Paid:</strong> ${rm(o.total)}</p>
            </div>
            <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
              <a href="#track?order=${encodeURIComponent(o.order_number)}" class="primary-button">Track My Order</a>
              <a href="#home" class="secondary-button">Back to Home</a>
            </div>
          </div>
          ${renderCustomerFooter()}
        `;
                bindCommonNav();
            });
        }

        renderForm();
    }

    function viewTrackOrder(user, params) {
        const orders = Store.getCustomerOrders(user.id);
        let targetNumber = params.get("order");
        if (!targetNumber) {
            try {
                const last = JSON.parse(localStorage.getItem(Store.LAST_ORDER_KEY));
                if (last && last.userId === user.id) targetNumber = last.orderNumber;
            } catch (e) { }
        }
        if (!targetNumber && orders.length) targetNumber = orders[0].order_number;

        const statusMessages = {
            Pending: "Your order is waiting for confirmation.",
            Confirmed: "Your order has been confirmed.",
            Preparing: "Your order is being prepared.",
            Ready: "Your order is ready for collection or delivery.",
            Completed: "Your order has been completed. Thank you!",
            Cancelled: "Your order has been cancelled."
        };

        function drawTrack() {
            const freshOrders = Store.getCustomerOrders(user.id);
            const order = freshOrders.find((o) => o.order_number === targetNumber) || freshOrders[0] || null;

            appEl.innerHTML = `
        ${renderCustomerNavbar("track")}
        <div class="narrow-container">
          <div class="page-header" style="padding-top:10px;">
            <h1>Track Your Order</h1>
            <p>Check your live order status at He&amp;She Coffee.</p>
          </div>
          ${!order
                    ? `
            <div class="card-box" style="text-align:center;">
              <h2>No Order Found</h2>
              <p style="color:#806b5b;margin-bottom:20px;">You have not placed an order yet.</p>
              <a href="#menu" class="primary-button">Browse Menu</a>
            </div>
          `
                    : `
            <div class="card-box">
              <h2>Your Order Status</h2>
              <p><strong>Order Number:</strong> ${h(order.order_number)}</p>
              <div style="margin:14px 0;">
                <span class="status-badge" style="background:${Store.statusColor(order.order_status)};font-size:14px;padding:8px 18px;">
                  ${h(order.order_status)}
                </span>
              </div>
              <p style="color:#806b5b;font-size:13px;margin-bottom:18px;">
                ${h(statusMessages[order.order_status] || "Live updates every 5 seconds.")}
              </p>

              <p style="padding:8px 0;border-bottom:1px solid #eee;"><strong>Customer:</strong> ${h(order.customer_name)}</p>
              <p style="padding:8px 0;border-bottom:1px solid #eee;"><strong>Order Method:</strong> ${h(order.order_method)}</p>
              <p style="padding:8px 0;border-bottom:1px solid #eee;"><strong>Payment Method:</strong> ${h(order.payment_method)}</p>
              ${order.order_method === "Delivery" ? `<p style="padding:8px 0;border-bottom:1px solid #eee;"><strong>Delivery Address:</strong> ${h(order.delivery_address || "")}</p>` : ""}
              <p style="padding:8px 0;margin-bottom:18px;"><strong>Order Date:</strong> ${h(order.created_at)}</p>

              <h3>Ordered Products</h3>
              <div class="table-wrapper">
                <table>
                  <thead><tr><th>Product</th><th>Price</th><th>Qty</th><th>Total</th></tr></thead>
                  <tbody>
                    ${order.items
                        .map(
                            (it) => `
                      <tr>
                        <td>${h(it.product_name)}</td>
                        <td>${rm(it.unit_price)}</td>
                        <td>${it.quantity}</td>
                        <td>${rm(it.line_total)}</td>
                      </tr>
                    `
                        )
                        .join("")}
                  </tbody>
                </table>
              </div>

              <div style="margin-top:18px;font-weight:600;color:#6F4E37;line-height:1.9;">
                Subtotal: ${rm(order.subtotal)}<br>
                Delivery Fee: ${rm(order.delivery_fee)}<br>
                Total: ${rm(order.total)}
              </div>

              <button class="checkout-button full-width" id="refreshTrackBtn" style="margin-top:18px;">Refresh Order Status</button>
            </div>
          `
                }
          <a href="#history" class="continue-link">&larr; View All My Orders</a>
        </div>
        ${renderCustomerFooter()}
      `;

            bindCommonNav();
            const refreshBtn = document.getElementById("refreshTrackBtn");
            if (refreshBtn) {
                refreshBtn.addEventListener("click", () => {
                    drawTrack();
                    showToast("Order status refreshed.");
                });
            }
        }

        drawTrack();
        liveTrackTimer = setInterval(drawTrack, 5000);
    }

    function viewOrderHistory(user) {
        const db = Store.getDB();
        const orders = Store.getCustomerOrders(user.id);

        appEl.innerHTML = `
      ${renderCustomerNavbar("history")}
      <div class="narrow-container" style="max-width:860px;">
        <div class="page-header" style="padding-top:10px;">
          <h1>My Order History</h1>
          <p>View all your previous orders at He&amp;She Coffee.</p>
        </div>

        <div class="welcome-box">
          Welcome back, <strong>${h(user.name)}</strong>!<br>
          Found ${orders.length} order(s) linked to your account.
        </div>

        ${orders.length
                ? orders
                    .map((order) => {
                        const hasFeedback = db.feedback.some((f) => f.order_id === order.id);
                        return `
              <div class="card-box">
                <div class="order-header">
                  <strong>Order #${h(order.order_number)}</strong>
                  <span class="status-badge" style="background:${Store.statusColor(order.order_status)};">${h(order.order_status)}</span>
                </div>
                <p style="font-size:14px;color:#665447;"><strong>Method:</strong> ${h(order.order_method)} | <strong>Payment:</strong> ${h(order.payment_method)} (${h(order.payment_status || "Pending")})</p>
                <p style="font-size:14px;color:#665447;margin-bottom:12px;"><strong>Date:</strong> ${h(order.created_at)}</p>
                ${order.order_method === "Delivery" ? `<p style="font-size:14px;color:#665447;margin-bottom:12px;"><strong>Address:</strong> ${h(order.delivery_address || "")}</p>` : ""}
                <h3 style="font-size:18px;margin-top:10px;">Ordered Items</h3>
                ${order.items
                                .map(
                                    (it) => `<div class="item-row"><span>${h(it.product_name)} &times; ${it.quantity}</span><strong>${rm(it.line_total)}</strong></div>`
                                )
                                .join("")}
                <div style="margin-top:12px;border-top:1px solid #eee2d5;padding-top:12px;">
                  <div class="summary-row" style="padding:4px 0;"><span>Subtotal</span><span>${rm(order.subtotal)}</span></div>
                  <div class="summary-row" style="padding:4px 0;"><span>Delivery Fee</span><span>${rm(order.delivery_fee)}</span></div>
                  <div class="summary-row" style="padding:4px 0;font-weight:700;color:#6F4E37;font-size:17px;"><span>Total</span><span>${rm(order.total)}</span></div>
                </div>
                <div style="display:flex;gap:16px;margin-top:14px;flex-wrap:wrap;">
                  <a href="#track?order=${encodeURIComponent(order.order_number)}" style="color:#6F4E37;font-weight:700;text-decoration:none;">Track This Order &rarr;</a>
                  ${order.order_status === "Completed" && !hasFeedback ? `<a href="#feedback" style="color:#287A43;font-weight:700;text-decoration:none;">Leave Feedback &#9733;</a>` : ""}
                </div>
              </div>
            `;
                    })
                    .join("")
                : `<div class="card-box" style="text-align:center;"><h3>No Orders Yet</h3><p style="color:#806b5b;margin-bottom:18px;">Explore our menu and place your first order!</p><a href="#menu" class="primary-button">Browse Menu</a></div>`
            }
      </div>
      ${renderCustomerFooter()}
    `;
        bindCommonNav();
    }

    function viewCustomerFeedback(user) {
        const db = Store.getDB();
        const availableOrders = Store.getCustomerOrders(user.id).filter(
            (o) => o.order_status === "Completed" && !db.feedback.some((f) => f.order_id === o.id)
        );
        const history = db.feedback
            .filter((f) => f.user_id === user.id)
            .map((f) => ({
                ...f,
                order_number: (db.orders.find((o) => o.id === f.order_id) || {}).order_number || "-"
            }));

        appEl.innerHTML = `
      ${renderCustomerNavbar("feedback")}
      <div class="narrow-container">
        <div class="page-header" style="padding-top:10px;">
          <h1>Customer Feedback</h1>
          <p>We would love to hear about your experience!</p>
        </div>

        <div id="fbAlert"></div>

        <div class="card-box">
          <h2>Share Your Experience</h2>
          ${availableOrders.length
                ? `
            <form id="feedbackForm">
              <div class="form-group">
                <label>Select Completed Order</label>
                <select name="order_id" required>
                  <option value="">Choose your order</option>
                  ${availableOrders.map((o) => `<option value="${o.id}">${h(o.order_number)} - ${rm(o.total)}</option>`).join("")}
                </select>
              </div>
              <div class="form-group">
                <label>How would you rate us?</label>
                <div class="stars-input">
                  <input type="radio" id="s5" name="rating" value="5" required><label for="s5">&#9733;</label>
                  <input type="radio" id="s4" name="rating" value="4"><label for="s4">&#9733;</label>
                  <input type="radio" id="s3" name="rating" value="3"><label for="s3">&#9733;</label>
                  <input type="radio" id="s2" name="rating" value="2"><label for="s2">&#9733;</label>
                  <input type="radio" id="s1" name="rating" value="1"><label for="s1">&#9733;</label>
                </div>
              </div>
              <div class="form-group">
                <label>Your Comments</label>
                <textarea name="comment" maxlength="2000" placeholder="Tell us about your experience..."></textarea>
              </div>
              <button type="submit" class="checkout-button full-width">Submit Feedback</button>
            </form>
          `
                : `<p style="text-align:center;color:#806b5b;">You currently have no completed orders waiting for feedback.<br>Feedback becomes available once your order is marked Completed.</p>`
            }
        </div>

        <div class="card-box">
          <h2>My Previous Feedback</h2>
          ${history.length
                ? history
                    .map(
                        (f) => `
              <div class="feedback-item">
                <strong>Order: ${h(f.order_number)}</strong>
                <div class="stars-display">${"&#9733;".repeat(f.rating)}${"&#9734;".repeat(5 - f.rating)}</div>
                <p>${h(f.comment || "No comment provided.")}</p>
                <small style="color:#806b5b;">${h(f.created_at)}</small>
              </div>
            `
                    )
                    .join("")
                : `<p style="text-align:center;color:#806b5b;">You have not submitted any feedback yet.</p>`
            }
        </div>
      </div>
      ${renderCustomerFooter()}
    `;

        bindCommonNav();
        const form = document.getElementById("feedbackForm");
        if (form) {
            form.addEventListener("submit", (e) => {
                e.preventDefault();
                const fd = new FormData(e.target);
                const res = Store.submitFeedback({
                    userId: user.id,
                    orderId: fd.get("order_id"),
                    rating: fd.get("rating"),
                    comment: fd.get("comment")
                });
                if (!res.ok) {
                    document.getElementById("fbAlert").innerHTML = `<div class="alert alert-error">${h(res.message)}</div>`;
                } else {
                    showToast(res.message);
                    viewCustomerFeedback(user);
                }
            });
        }
    }

    function viewProfile(user) {
        appEl.innerHTML = `
      ${renderCustomerNavbar("profile")}
      <div class="narrow-container" style="max-width:620px;">
        <div class="page-header" style="padding-top:10px;">
          <h1>My Profile</h1>
          <p>Manage your personal information.</p>
        </div>

        <div class="card-box">
          <div class="profile-avatar">&#128100;</div>
          <h2 style="text-align:center;">Customer Information</h2>
          <div style="background:#F5EBDD;padding:14px;border-radius:10px;margin-bottom:20px;font-size:13.5px;color:#6b584a;">
            <strong>Customer ID:</strong> #${user.id}<br>
            <strong>Member Since:</strong> ${h(user.created_at)}
          </div>
          <div id="profAlert"></div>
          <form id="profileForm">
            <div class="form-group"><label>Full Name</label><input type="text" name="name" value="${h(user.name)}" required></div>
            <div class="form-group"><label>Email Address</label><input type="email" name="email" value="${h(user.email)}" required></div>
            <div class="form-group"><label>Phone Number</label><input type="tel" name="phone" value="${h(user.phone || "")}" required></div>
            <button type="submit" class="checkout-button full-width">Save Changes</button>
          </form>
        </div>
      </div>
      ${renderCustomerFooter()}
    `;

        bindCommonNav();
        document.getElementById("profileForm").addEventListener("submit", (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const res = Store.updateCustomerProfile(user.id, {
                name: fd.get("name"),
                email: fd.get("email"),
                phone: fd.get("phone")
            });
            document.getElementById("profAlert").innerHTML =
                `<div class="alert ${res.ok ? "alert-success" : "alert-error"}">${h(res.message)}</div>`;
        });
    }

    // ==================== MANAGER VIEWS ====================
    function viewManagerLogin() {
        if (Store.getManagerSession()) return navigate("#manager-dashboard");
        appEl.innerHTML = `
      <div class="auth-page">
        <div class="auth-card">
          <div class="auth-logo">He&amp;She Coffee</div>
          <h1>Manager Login</h1>
          <p class="auth-subtitle">He&amp;She Coffee Management System</p>
          <div id="mgrAlert"></div>
          <form id="mgrLoginForm">
            <div class="form-group"><label>Email Address</label><input type="email" name="email" required></div>
            <div class="form-group"><label>Password</label><input type="password" name="password" required></div>
            <button type="submit" class="checkout-button full-width">Login</button>
          </form>
          <div class="demo-box">
            <strong>Demo Manager Account:</strong><br>
            Email: <code>manager@heshecoffee.com</code><br>
            Password: <code>Coffee@123</code>
          </div>
          <div class="auth-links">
            <a href="#login">&larr; Back to Customer Login</a>
          </div>
        </div>
      </div>
    `;

        document.getElementById("mgrLoginForm").addEventListener("submit", (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const res = Store.loginManager(fd.get("email"), fd.get("password"));
            if (!res.ok) {
                document.getElementById("mgrAlert").innerHTML = `<div class="alert alert-error">${h(res.message)}</div>`;
            } else {
                showToast("Welcome, Manager!");
                navigate("#manager-dashboard");
            }
        });
    }

    function viewManagerDashboard(mgr) {
        const db = Store.getDB();
        const totalOrders = db.orders.length;
        const pendingOrders = db.orders.filter((o) => o.order_status === "Pending").length;
        const completedOrders = db.orders.filter((o) => o.order_status === "Completed").length;
        const totalSales = db.orders
            .filter((o) => o.order_status === "Completed")
            .reduce((s, o) => s + Number(o.total), 0);
        const latest = [...db.orders].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);

        appEl.innerHTML = `
      ${renderManagerNavbar("manager-dashboard")}
      <div class="wide-container">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:24px;">
          <div>
            <h1 style="font-family:'Playfair Display',serif;color:#6F4E37;">Welcome, ${h(mgr.name)}!</h1>
            <p style="color:#806b5b;">He&amp;She Coffee Management Dashboard</p>
          </div>
          <button class="btn-sm btn-cancel" id="resetDemoBtn">Reset Demo Data</button>
        </div>

        <div class="stats-grid">
          <div class="stat-card"><p>Total Orders</p><h2>${totalOrders}</h2></div>
          <div class="stat-card"><p>Pending Orders</p><h2>${pendingOrders}</h2></div>
          <div class="stat-card"><p>Completed Orders</p><h2>${completedOrders}</h2></div>
          <div class="stat-card"><p>Total Sales</p><h2>${rm(totalSales)}</h2></div>
        </div>

        <div class="card-box">
          <h2>Latest Orders</h2>
          <div class="table-wrapper">
            <table>
              <thead><tr><th>Order Number</th><th>Customer</th><th>Order Method</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                ${latest.length
                ? latest
                    .map(
                        (o) => `
                  <tr>
                    <td>${h(o.order_number)}</td>
                    <td>${h(o.customer_name)}</td>
                    <td>${h(o.order_method)}</td>
                    <td>${rm(o.total)}</td>
                    <td><span class="status-badge" style="background:${Store.statusColor(o.order_status)};">${h(o.order_status)}</span></td>
                  </tr>
                `
                    )
                    .join("")
                : `<tr><td colspan="5">No orders available.</td></tr>`
            }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

        bindCommonNav();
        document.getElementById("resetDemoBtn").addEventListener("click", () => {
            if (confirm("Reset all demo data (orders, menu, feedback) back to initial sample?")) {
                Store.resetDemoData();
                showToast("Demo data has been reset.");
                viewManagerDashboard(mgr);
            }
        });
    }

    function viewManagerOrders() {
        const db = Store.getDB();
        const orders = [...db.orders].sort((a, b) => b.created_at.localeCompare(a.created_at));
        const statuses = ["Pending", "Confirmed", "Preparing", "Ready", "Completed", "Cancelled"];

        appEl.innerHTML = `
      ${renderManagerNavbar("manager-orders")}
      <div class="wide-container">
        <h1 style="font-family:'Playfair Display',serif;color:#6F4E37;margin-bottom:6px;">Manage Orders</h1>
        <p style="color:#806b5b;margin-bottom:24px;">View customer orders and update order status.</p>

        ${orders.length
                ? orders
                    .map(
                        (o) => `
          <div class="card-box">
            <div class="order-header">
              <h3 style="margin:0;">Order #${h(o.order_number)}</h3>
              <span class="status-badge" style="background:${Store.statusColor(o.order_status)};">${h(o.order_status)}</span>
            </div>
            <p><strong>Customer:</strong> ${h(o.customer_name)} | <strong>Phone:</strong> ${h(o.customer_phone)} | <strong>Email:</strong> ${h(o.customer_email)}</p>
            <p><strong>Order Method:</strong> ${h(o.order_method)} | <strong>Payment:</strong> ${h(o.payment_method)} | <strong>Date:</strong> ${h(o.created_at)}</p>
            ${o.order_method === "Delivery" ? `<p><strong>Delivery Address:</strong> ${h(o.delivery_address || "")}</p>` : ""}

            <h4 style="color:#6F4E37;margin:16px 0 10px;">Ordered Products</h4>
            <div class="table-wrapper">
              <table>
                <thead><tr><th>Product</th><th>Price</th><th>Quantity</th><th>Subtotal</th></tr></thead>
                <tbody>
                  ${o.items.map((it) => `<tr><td>${h(it.product_name)}</td><td>${rm(it.unit_price)}</td><td>${it.quantity}</td><td>${rm(it.line_total)}</td></tr>`).join("")}
                </tbody>
              </table>
            </div>

            <p style="margin-top:14px;"><strong>Subtotal:</strong> ${rm(o.subtotal)} &nbsp;|&nbsp; <strong>Delivery:</strong> ${rm(o.delivery_fee)} &nbsp;|&nbsp; <strong>Total:</strong> ${rm(o.total)}</p>

            <form class="status-form-row" data-order-status="${o.id}">
              <label style="font-weight:600;color:#6F4E37;">Update Status:</label>
              <select name="status">
                ${statuses.map((st) => `<option value="${st}" ${o.order_status === st ? "selected" : ""}>${st}</option>`).join("")}
              </select>
              <button type="submit" class="btn-sm">Update Status</button>
            </form>
          </div>
        `
                    )
                    .join("")
                : `<div class="card-box" style="text-align:center;"><h3>No Orders Available</h3></div>`
            }
      </div>
    `;

        bindCommonNav();
        appEl.querySelectorAll("[data-order-status]").forEach((form) => {
            form.addEventListener("submit", (e) => {
                e.preventDefault();
                const orderId = form.dataset.orderStatus;
                const newStatus = new FormData(form).get("status");
                const res = Store.updateOrderStatus(orderId, newStatus);
                showToast(res.message);
                viewManagerOrders();
            });
        });
    }

    function viewManagerMenu(params) {
        const db = Store.getDB();
        const catMap = Object.fromEntries(db.categories.map((c) => [c.id, c.category_name]));
        const editId = params.get("edit") ? Number(params.get("edit")) : null;
        const editProduct = editId ? db.menu.find((p) => p.id === editId) : null;
        const products = [...db.menu].sort((a, b) => b.id - a.id);

        appEl.innerHTML = `
      ${renderManagerNavbar("manager-menu")}
      <div class="wide-container">
        <h1 style="font-family:'Playfair Display',serif;color:#6F4E37;margin-bottom:6px;">Manage Menu</h1>
        <p style="color:#806b5b;margin-bottom:24px;">Add, edit, delete products and control availability.</p>

        <div class="card-box">
          <h2>${editProduct ? "Edit Product" : "Add New Product"}</h2>
          <div id="menuFormAlert"></div>
          <form id="mgrMenuForm">
            <div class="form-group">
              <label>Product Name</label>
              <input type="text" name="product_name" value="${h(editProduct ? editProduct.product_name : "")}" required>
            </div>
            <div class="form-group">
              <label>Description</label>
              <textarea name="description">${h(editProduct ? editProduct.description || "" : "")}</textarea>
            </div>
            <div class="form-group">
              <label>Category</label>
              <select name="category_id" required>
                <option value="">Select Category</option>
                ${db.categories
                .map(
                    (c) => `<option value="${c.id}" ${editProduct && editProduct.category_id === c.id ? "selected" : ""}>${h(c.category_name)}</option>`
                )
                .join("")}
              </select>
            </div>
            <div class="form-group">
              <label>Price (RM)</label>
              <input type="number" name="price" min="0.01" step="0.01" value="${editProduct ? editProduct.price : ""}" required>
            </div>
            ${editProduct ? `<div class="form-group"><label>Current Image</label><img src="${h(editProduct.image)}" style="width:120px;height:95px;object-fit:cover;border-radius:8px;"></div>` : ""}
            <div class="form-group">
              <label>Product Image ${editProduct ? "(Optional - leave empty to keep current image)" : "(Upload JPG/PNG/WEBP or paste Image URL below)"}</label>
              <input type="file" id="productImageFile" accept="image/jpeg,image/png,image/webp">
              <small style="color:#806b5b;display:block;margin-top:6px;">Or paste an Image URL:</small>
              <input type="url" name="image_url" placeholder="https://..." style="margin-top:6px;">
            </div>
            <button type="submit" class="primary-button">${editProduct ? "Update Product" : "Add Product"}</button>
            ${editProduct ? `<a href="#manager-menu" class="btn-sm btn-cancel" style="margin-left:8px;padding:13px 18px;">Cancel</a>` : ""}
          </form>
        </div>

        <div class="card-box">
          <h2>Product List (${products.length})</h2>
          <div class="manager-product-grid">
            ${products
                .map(
                    (p) => `
              <div class="manager-product-card">
                <img src="${h(p.image)}" alt="${h(p.product_name)}">
                <h3 style="font-size:18px;margin-bottom:4px;">${h(p.product_name)}</h3>
                <p style="font-size:13px;color:#806b5b;margin-bottom:6px;flex:1;">${h(p.description || "")}</p>
                <p style="font-size:13px;">Category: ${h(catMap[p.category_id] || "Uncategorized")}</p>
                <p style="font-weight:700;color:#6F4E37;font-size:16px;margin:6px 0;">${rm(p.price)}</p>
                <p style="font-size:13px;font-weight:700;color:${Number(p.availability) === 1 ? "#287A43" : "#B42318"};">
                  ${Number(p.availability) === 1 ? "Available" : "Unavailable"}
                </p>
                <div class="btn-row">
                  <a href="#manager-menu?edit=${p.id}" class="btn-sm btn-edit">Edit</a>
                  <button class="btn-sm btn-delete" data-del-prod="${p.id}">Delete</button>
                  <button class="btn-sm" data-toggle-avail="${p.id}" data-next="${Number(p.availability) === 1 ? 0 : 1}">
                    ${Number(p.availability) === 1 ? "Set Unavailable" : "Set Available"}
                  </button>
                </div>
              </div>
            `
                )
                .join("")}
          </div>
        </div>
      </div>
    `;

        bindCommonNav();

        function readFileAsDataUrl(file) {
            return new Promise((resolve, reject) => {
                if (file.size > 1.5 * 1024 * 1024) {
                    return reject(new Error("Image size must not exceed 1.5MB."));
                }
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(new Error("Failed to read image file."));
                reader.readAsDataURL(file);
            });
        }

        document.getElementById("mgrMenuForm").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const fileInput = document.getElementById("productImageFile");
            let imageValue = (fd.get("image_url") || "").trim();

            try {
                if (fileInput.files && fileInput.files[0]) {
                    imageValue = await readFileAsDataUrl(fileInput.files[0]);
                }

                const payload = {
                    id: editProduct ? editProduct.id : null,
                    product_name: fd.get("product_name"),
                    description: fd.get("description"),
                    category_id: fd.get("category_id"),
                    price: fd.get("price"),
                    image: imageValue
                };

                const res = editProduct ? Store.editMenuProduct(payload) : Store.addMenuProduct(payload);
                if (!res.ok) {
                    document.getElementById("menuFormAlert").innerHTML = `<div class="alert alert-error">${h(res.message)}</div>`;
                    return;
                }
                showToast(res.message);
                navigate("#manager-menu");
                if (!editProduct) viewManagerMenu(new URLSearchParams());
            } catch (err) {
                document.getElementById("menuFormAlert").innerHTML = `<div class="alert alert-error">${h(err.message)}</div>`;
            }
        });

        appEl.querySelectorAll("[data-del-prod]").forEach((btn) => {
            btn.addEventListener("click", () => {
                if (confirm("Are you sure you want to delete this product?")) {
                    const res = Store.deleteMenuProduct(btn.dataset.delProd);
                    showToast(res.message);
                    viewManagerMenu(new URLSearchParams());
                }
            });
        });

        appEl.querySelectorAll("[data-toggle-avail]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const res = Store.updateMenuAvailability(btn.dataset.toggleAvail, btn.dataset.next);
                showToast(res.message);
                viewManagerMenu(new URLSearchParams());
            });
        });
    }

    function viewManagerReports() {
        const db = Store.getDB();
        const completed = db.orders.filter((o) => o.order_status === "Completed");
        const pendingCount = db.orders.filter((o) => o.order_status === "Pending").length;
        const cancelledCount = db.orders.filter((o) => o.order_status === "Cancelled").length;
        const totalSales = completed.reduce((s, o) => s + Number(o.total), 0);

        // Top Selling Products
        const prodAgg = {};
        completed.forEach((o) => {
            o.items.forEach((it) => {
                if (!prodAgg[it.product_name]) prodAgg[it.product_name] = { qty: 0, rev: 0 };
                prodAgg[it.product_name].qty += Number(it.quantity);
                prodAgg[it.product_name].rev += Number(it.line_total);
            });
        });
        const topProducts = Object.entries(prodAgg)
            .map(([name, d]) => ({ name, qty: d.qty, rev: d.rev }))
            .sort((a, b) => b.qty - a.qty)
            .slice(0, 5);

        // Daily Sales
        const dayAgg = {};
        completed.forEach((o) => {
            const date = (o.created_at || "").slice(0, 10);
            if (!dayAgg[date]) dayAgg[date] = { orders: 0, sales: 0 };
            dayAgg[date].orders += 1;
            dayAgg[date].sales += Number(o.total);
        });
        const dailySales = Object.entries(dayAgg)
            .map(([date, d]) => ({ date, orders: d.orders, sales: d.sales }))
            .sort((a, b) => b.date.localeCompare(a.date));

        appEl.innerHTML = `
      ${renderManagerNavbar("manager-reports")}
      <div class="wide-container">
        <h1 style="font-family:'Playfair Display',serif;color:#6F4E37;margin-bottom:6px;">Sales Reports</h1>
        <p style="color:#806b5b;margin-bottom:24px;">He&amp;She Coffee Sales and Business Performance</p>

        <div class="stats-grid">
          <div class="stat-card"><p>Total Orders</p><h2>${db.orders.length}</h2></div>
          <div class="stat-card"><p>Completed Orders</p><h2>${completed.length}</h2></div>
          <div class="stat-card"><p>Pending Orders</p><h2>${pendingCount}</h2></div>
          <div class="stat-card"><p>Cancelled Orders</p><h2>${cancelledCount}</h2></div>
          <div class="stat-card"><p>Total Sales</p><h2>${rm(totalSales)}</h2></div>
        </div>

        <div class="card-box">
          <h2>Top Selling Products</h2>
          <div class="table-wrapper">
            <table>
              <thead><tr><th>Product Name</th><th>Quantity Sold</th><th>Revenue</th></tr></thead>
              <tbody>
                ${topProducts.length
                ? topProducts.map((p) => `<tr><td>${h(p.name)}</td><td>${p.qty}</td><td>${rm(p.rev)}</td></tr>`).join("")
                : `<tr><td colspan="3">No completed sales available.</td></tr>`
            }
              </tbody>
            </table>
          </div>
        </div>

        <div class="card-box">
          <h2>Daily Sales Report</h2>
          <div class="table-wrapper">
            <table>
              <thead><tr><th>Date</th><th>Completed Orders</th><th>Total Sales</th></tr></thead>
              <tbody>
                ${dailySales.length
                ? dailySales.map((d) => `<tr><td>${h(d.date)}</td><td>${d.orders}</td><td>${rm(d.sales)}</td></tr>`).join("")
                : `<tr><td colspan="3">No sales records available.</td></tr>`
            }
              </tbody>
            </table>
          </div>
        </div>

        <div class="no-print" style="text-align:right;">
          <button class="primary-button" onclick="window.print()">Print / Save Report</button>
        </div>
      </div>
    `;
        bindCommonNav();
    }

    function viewManagerFeedback() {
        const db = Store.getDB();
        const list = db.feedback.map((f) => {
            const u = db.users.find((x) => x.id === f.user_id) || {};
            const o = db.orders.find((x) => x.id === f.order_id) || {};
            return {
                ...f,
                customer_name: u.name || "Customer",
                customer_email: u.email || "",
                order_number: o.order_number || "-"
            };
        });

        const total = list.length;
        const avg = total ? (list.reduce((s, f) => s + Number(f.rating), 0) / total).toFixed(1) : "0.0";
        const fiveStar = list.filter((f) => Number(f.rating) === 5).length;

        appEl.innerHTML = `
      ${renderManagerNavbar("manager-feedback")}
      <div class="wide-container">
        <h1 style="font-family:'Playfair Display',serif;color:#6F4E37;margin-bottom:6px;">Customer Feedback</h1>
        <p style="color:#806b5b;margin-bottom:24px;">View customer ratings and comments.</p>

        <div class="stats-grid">
          <div class="stat-card"><p>Total Feedback</p><h2>${total}</h2></div>
          <div class="stat-card">
            <p>Average Rating</p>
            <h2>${avg} / 5</h2>
            <div class="stars-display">${"&#9733;".repeat(Math.round(Number(avg)))}</div>
          </div>
          <div class="stat-card"><p>5-Star Feedback</p><h2>${fiveStar}</h2></div>
        </div>

        <div class="card-box">
          <h2>All Customer Reviews</h2>
          ${list.length
                ? list
                    .map(
                        (f) => `
              <div class="feedback-item">
                <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
                  <div>
                    <strong>${h(f.customer_name)}</strong>
                    <div style="font-size:13px;color:#806b5b;">Order: ${h(f.order_number)} | ${h(f.customer_email)}</div>
                  </div>
                  <div class="stars-display">${"&#9733;".repeat(f.rating)}${"&#9734;".repeat(5 - f.rating)}</div>
                </div>
                <p style="margin-top:10px;">${f.comment ? h(f.comment) : "<em>No comment provided.</em>"}</p>
                <small style="color:#806b5b;">Submitted: ${h(f.created_at)}</small>
              </div>
            `
                    )
                    .join("")
                : `<p style="text-align:center;color:#806b5b;padding:20px;">No customer feedback has been submitted yet.</p>`
            }
        </div>
      </div>
    `;
        bindCommonNav();
    }

    // ==================== ROUTER ====================
    function router() {
        if (liveTrackTimer) {
            clearInterval(liveTrackTimer);
            liveTrackTimer = null;
        }

        const { route, params } = parseHash();
        window.scrollTo(0, 0);

        // Public routes
        if (route === "login") return viewLogin();
        if (route === "register") return viewRegister();
        if (route === "forgot") return viewForgotPassword();
        if (route === "manager-login") return viewManagerLogin();

        // Manager protected routes
        if (route.startsWith("manager-")) {
            const mgr = Store.getManagerSession();
            if (!mgr) return navigate("#manager-login");
            if (route === "manager-dashboard") return viewManagerDashboard(mgr);
            if (route === "manager-orders") return viewManagerOrders();
            if (route === "manager-menu") return viewManagerMenu(params);
            if (route === "manager-reports") return viewManagerReports();
            if (route === "manager-feedback") return viewManagerFeedback();
            return viewManagerDashboard(mgr);
        }

        // Customer protected routes
        const user = Store.getCustomerSession();
        if (!user) return navigate("#login");

        switch (route) {
            case "home": return viewHome(user);
            case "menu": return viewMenu();
            case "cart": return viewCart();
            case "checkout": return viewCheckout(user);
            case "track": return viewTrackOrder(user, params);
            case "history": return viewOrderHistory(user);
            case "feedback": return viewCustomerFeedback(user);
            case "profile": return viewProfile(user);
            default: return viewHome(user);
        }
    }

    window.addEventListener("hashchange", router);
    window.addEventListener("storage", () => {
        const { route } = parseHash();
        if (route === "track") router();
    });
    window.addEventListener("DOMContentLoaded", router);
})();