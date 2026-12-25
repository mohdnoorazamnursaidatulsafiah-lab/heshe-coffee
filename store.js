(function () {
    const CUSTOMER_SESSION_KEY = "heshe_customer_session_v1";
    const MANAGER_SESSION_KEY = "heshe_manager_session_v1";
    const CART_KEY = "heshe_coffee_cart_v1";
    const METHOD_KEY = "heshe_order_method_v1";
    const LAST_ORDER_KEY = "hesheLastOrder";

    const sb = () => window.sb;

    async function sha256(text) {
        const data = new TextEncoder().encode(text);
        const hashBuffer = await crypto.subtle.digest("SHA-256", data);
        return Array.from(new Uint8Array(hashBuffer))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
    }

    function escapeHtml(val) {
        return String(val ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function formatRM(num) {
        return "RM " + Number(num || 0).toFixed(2);
    }

    function formatDate(iso) {
        if (!iso) return "";
        return String(iso).replace("T", " ").slice(0, 19);
    }

    function statusColor(status) {
        switch (String(status || "").toLowerCase()) {
            case "completed": return "#287A43";
            case "cancelled": return "#B42318";
            case "ready": return "#2875A7";
            case "preparing": return "#A66A00";
            case "confirmed": return "#6F4E37";
            default: return "#777777";
        }
    }

    // ==================== FETCH ALL DATA FROM SUPABASE ====================
    async function getDB() {
        const [catR, menuR, userR, orderR, itemR, payR, fbR] = await Promise.all([
            sb().from("categories").select("*").order("id", { ascending: true }),
            sb().from("menu").select("*").order("id", { ascending: true }),
            sb().from("users").select("id,name,email,phone,role,created_at").order("id", { ascending: true }),
            sb().from("orders").select("*").order("created_at", { ascending: false }),
            sb().from("order_items").select("*"),
            sb().from("payments").select("*"),
            sb().from("feedback").select("*").order("created_at", { ascending: false })
        ]);

        const firstErr = [catR, menuR, userR, orderR, itemR, payR, fbR].find((r) => r.error);
        if (firstErr) throw new Error(firstErr.error.message);

        const itemsByOrder = {};
        for (const it of itemR.data || []) {
            if (!itemsByOrder[it.order_id]) itemsByOrder[it.order_id] = [];
            itemsByOrder[it.order_id].push(it);
        }

        const payByOrder = {};
        for (const p of payR.data || []) {
            payByOrder[p.order_id] = p;
        }

        const orders = (orderR.data || []).map((o) => ({
            ...o,
            created_at: formatDate(o.created_at),
            payment_status: (payByOrder[o.id] || {}).payment_status || "Pending",
            items: itemsByOrder[o.id] || []
        }));

        return {
            categories: catR.data || [],
            menu: menuR.data || [],
            users: (userR.data || []).map((u) => ({ ...u, created_at: formatDate(u.created_at) })),
            orders,
            feedback: (fbR.data || []).map((f) => ({ ...f, created_at: formatDate(f.created_at) }))
        };
    }

    // ==================== AUTH ====================
    async function getCustomerSession() {
        try {
            const s = JSON.parse(localStorage.getItem(CUSTOMER_SESSION_KEY));
            if (!s || !s.id) return null;
            const { data, error } = await sb()
                .from("users")
                .select("id,name,email,phone,role,created_at")
                .eq("id", s.id)
                .eq("role", "Customer")
                .maybeSingle();
            if (error || !data) return null;
            return { ...data, created_at: formatDate(data.created_at) };
        } catch (e) {
            return null;
        }
    }

    function clearCustomerSession() {
        localStorage.removeItem(CUSTOMER_SESSION_KEY);
    }

    async function getManagerSession() {
        try {
            const s = JSON.parse(localStorage.getItem(MANAGER_SESSION_KEY));
            if (!s || !s.id) return null;
            const { data, error } = await sb()
                .from("users")
                .select("id,name,email,phone,role,created_at")
                .eq("id", s.id)
                .eq("role", "Manager")
                .maybeSingle();
            if (error || !data) return null;
            return { ...data, created_at: formatDate(data.created_at) };
        } catch (e) {
            return null;
        }
    }

    function clearManagerSession() {
        localStorage.removeItem(MANAGER_SESSION_KEY);
    }

    async function loginCustomer(email, password) {
        const { data: user, error } = await sb()
            .from("users")
            .select("*")
            .eq("role", "Customer")
            .ilike("email", email.trim())
            .maybeSingle();

        if (error) return { ok: false, message: "Database error: " + error.message };
        const hashed = await sha256(password);
        if (!user || (user.password !== password && user.password !== hashed)) {
            return { ok: false, message: "Invalid email or password." };
        }

        localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify({ id: user.id }));
        return { ok: true, user };
    }

    async function registerCustomer({ name, email, phone, password, confirmPassword }) {
        name = name.trim();
        email = email.trim();
        phone = phone.trim();
        if (!name || !email || !phone || !password) return { ok: false, message: "Please complete all required fields." };
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Please enter a valid email address." };
        if (password.length < 8) return { ok: false, message: "Password must contain at least 8 characters." };
        if (password !== confirmPassword) return { ok: false, message: "Passwords do not match." };

        const { data: existing } = await sb()
            .from("users")
            .select("id")
            .ilike("email", email)
            .maybeSingle();

        if (existing) return { ok: false, message: "This email is already registered." };

        const hashedPassword = await sha256(password);
        const { error } = await sb().from("users").insert([
            { name, email, phone, password: hashedPassword, role: "Customer" }
        ]);

        if (error) return { ok: false, message: "Registration failed: " + error.message };
        return { ok: true, message: "Registration successful! You can now login." };
    }

    async function resetCustomerPassword({ email, phone, newPassword, confirmPassword }) {
        email = email.trim();
        phone = phone.trim();
        if (!email || !phone || !newPassword || !confirmPassword) return { ok: false, message: "Please complete all fields." };
        if (newPassword.length < 8) return { ok: false, message: "New password must contain at least 8 characters." };
        if (newPassword !== confirmPassword) return { ok: false, message: "Passwords do not match." };

        const { data: user } = await sb()
            .from("users")
            .select("id")
            .eq("role", "Customer")
            .ilike("email", email)
            .eq("phone", phone)
            .maybeSingle();

        if (!user) return { ok: false, message: "Account information does not match our records." };

        const hashedPassword = await sha256(newPassword);
        const { error } = await sb()
            .from("users")
            .update({ password: hashedPassword })
            .eq("id", user.id);

        if (error) return { ok: false, message: "Unable to reset password: " + error.message };
        return { ok: true, message: "Your password has been reset successfully! You can now log in." };
    }

    async function updateCustomerProfile(userId, { name, email, phone }) {
        name = name.trim();
        email = email.trim();
        phone = phone.trim();
        if (!name || !email || !phone) return { ok: false, message: "Please complete all fields." };
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Please enter a valid email address." };

        const { data: dup } = await sb()
            .from("users")
            .select("id")
            .ilike("email", email)
            .neq("id", userId)
            .maybeSingle();

        if (dup) return { ok: false, message: "This email address is already registered." };

        const { error } = await sb()
            .from("users")
            .update({ name, email, phone })
            .eq("id", userId)
            .eq("role", "Customer");

        if (error) return { ok: false, message: "Unable to update profile: " + error.message };
        return { ok: true, message: "Your profile has been updated successfully!" };
    }

    async function loginManager(email, password) {
        const { data: mgr, error } = await sb()
            .from("users")
            .select("*")
            .eq("role", "Manager")
            .ilike("email", email.trim())
            .maybeSingle();

        if (error) return { ok: false, message: "Database error: " + error.message };
        const hashed = await sha256(password);
        if (!mgr || (mgr.password !== password && mgr.password !== hashed)) {
            return { ok: false, message: "Invalid email or password!" };
        }

        localStorage.setItem(MANAGER_SESSION_KEY, JSON.stringify({ id: mgr.id }));
        return { ok: true, manager: mgr };
    }

    // ==================== CART (LOCAL BEFORE CHECKOUT) ====================
    function getCart() {
        try {
            return JSON.parse(localStorage.getItem(CART_KEY)) || [];
        } catch (e) {
            return [];
        }
    }

    function saveCart(cart) {
        localStorage.setItem(CART_KEY, JSON.stringify(cart));
    }

    function getCartCount() {
        return getCart().reduce((sum, item) => sum + Number(item.quantity || 0), 0);
    }

    async function addToCart(productId) {
        const { data: product, error } = await sb()
            .from("menu")
            .select("*")
            .eq("id", Number(productId))
            .eq("availability", 1)
            .maybeSingle();

        if (error || !product) return { ok: false, message: "Product is unavailable." };

        const cart = getCart();
        const existing = cart.find((c) => Number(c.id) === Number(product.id));
        if (existing) {
            existing.quantity = Math.min(99, existing.quantity + 1);
        } else {
            cart.push({
                id: Number(product.id),
                name: product.product_name,
                price: Number(product.price),
                image: product.image,
                quantity: 1
            });
        }
        saveCart(cart);
        return { ok: true, product };
    }

    function updateCartQty(productId, delta) {
        let cart = getCart();
        const item = cart.find((c) => Number(c.id) === Number(productId));
        if (!item) return;
        item.quantity += delta;
        if (item.quantity <= 0) cart = cart.filter((c) => Number(c.id) !== Number(productId));
        saveCart(cart);
    }

    function removeFromCart(productId) {
        saveCart(getCart().filter((c) => Number(c.id) !== Number(productId)));
    }

    function clearCart() {
        localStorage.removeItem(CART_KEY);
    }

    function getOrderMethod() {
        return localStorage.getItem(METHOD_KEY) || "pickup";
    }

    function setOrderMethod(method) {
        localStorage.setItem(METHOD_KEY, method === "delivery" ? "delivery" : "pickup");
    }

    // ==================== ORDERS (SUPABASE) ====================
    async function placeOrder({ user, method, address, paymentMethod }) {
        const cart = getCart();
        if (!cart.length) return { ok: false, message: "Your cart is empty." };
        if (!["delivery", "pickup"].includes(method)) return { ok: false, message: "Invalid order method." };
        if (method === "delivery" && !address.trim()) return { ok: false, message: "Please enter your delivery address." };
        if (!["Cash", "Online Banking"].includes(paymentMethod)) return { ok: false, message: "Please select a payment method." };

        const ids = cart.map((c) => Number(c.id));
        const { data: products, error: prodErr } = await sb()
            .from("menu")
            .select("*")
            .in("id", ids)
            .eq("availability", 1);

        if (prodErr) return { ok: false, message: prodErr.message };

        const verifiedItems = [];
        let subtotal = 0;
        for (const ci of cart) {
            const p = (products || []).find((m) => Number(m.id) === Number(ci.id));
            if (!p) return { ok: false, message: `${ci.name} is currently unavailable.` };
            const lineTotal = Number(p.price) * ci.quantity;
            subtotal += lineTotal;
            verifiedItems.push({
                product_id: String(p.id),
                product_name: p.product_name,
                unit_price: Number(p.price),
                quantity: ci.quantity,
                line_total: lineTotal
            });
        }

        const deliveryFee = method === "delivery" ? 3.0 : 0.0;
        const total = subtotal + deliveryFee;
        const d = new Date();
        const pad = (n) => String(n).padStart(2, "0");
        const rand = Math.floor(100 + Math.random() * 900);
        const orderNumber = `HS${String(d.getFullYear()).slice(-2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}${rand}`;

        const { data: createdOrder, error: orderErr } = await sb()
            .from("orders")
            .insert([{
                user_id: user.id,
                order_number: orderNumber,
                customer_name: user.name,
                customer_phone: user.phone,
                customer_email: user.email,
                order_method: method === "delivery" ? "Delivery" : "Pickup",
                delivery_address: method === "delivery" ? address.trim() : null,
                payment_method: paymentMethod,
                subtotal,
                delivery_fee: deliveryFee,
                total,
                order_status: "Pending"
            }])
            .select()
            .single();

        if (orderErr) return { ok: false, message: "Failed to save order: " + orderErr.message };

        const { error: itemsErr } = await sb()
            .from("order_items")
            .insert(verifiedItems.map((it) => ({ ...it, order_id: createdOrder.id })));

        if (itemsErr) return { ok: false, message: "Failed to save order items: " + itemsErr.message };

        await sb().from("payments").insert([{
            order_id: createdOrder.id,
            payment_method: paymentMethod,
            payment_amount: total,
            payment_status: "Pending"
        }]);

        clearCart();
        localStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ orderNumber, userId: user.id }));

        return {
            ok: true,
            order: {
                ...createdOrder,
                created_at: formatDate(createdOrder.created_at),
                payment_status: "Pending",
                items: verifiedItems
            }
        };
    }

    async function getCustomerOrders(userId) {
        const db = await getDB();
        return db.orders.filter((o) => Number(o.user_id) === Number(userId));
    }

    async function updateOrderStatus(orderId, newStatus) {
        const allowed = ["Pending", "Confirmed", "Preparing", "Ready", "Completed", "Cancelled"];
        if (!allowed.includes(newStatus)) return { ok: false, message: "Invalid status." };

        const { error } = await sb()
            .from("orders")
            .update({ order_status: newStatus })
            .eq("id", Number(orderId));

        if (error) return { ok: false, message: error.message };

        if (newStatus === "Completed") {
            await sb()
                .from("payments")
                .update({ payment_status: "Verified" })
                .eq("order_id", Number(orderId));
        }
        return { ok: true, message: "Order status updated successfully!" };
    }

    // ==================== FEEDBACK (SUPABASE) ====================
    async function submitFeedback({ userId, orderId, rating, comment }) {
        orderId = Number(orderId);
        rating = Number(rating);
        comment = (comment || "").trim();
        if (!orderId || rating < 1 || rating > 5) return { ok: false, message: "Please select a valid order and rating." };

        const { data: order } = await sb()
            .from("orders")
            .select("id")
            .eq("id", orderId)
            .eq("user_id", userId)
            .eq("order_status", "Completed")
            .maybeSingle();

        if (!order) return { ok: false, message: "Only your completed orders can receive feedback." };

        const { data: dup } = await sb()
            .from("feedback")
            .select("id")
            .eq("order_id", orderId)
            .maybeSingle();

        if (dup) return { ok: false, message: "You have already submitted feedback for this order." };

        const { error } = await sb().from("feedback").insert([
            { order_id: orderId, user_id: userId, rating, comment }
        ]);

        if (error) return { ok: false, message: "Unable to submit feedback: " + error.message };
        return { ok: true, message: "Thank you! Your feedback has been submitted successfully." };
    }

    // ==================== MANAGER MENU CRUD (SUPABASE) ====================
    async function addMenuProduct({ product_name, description, category_id, price, image }) {
        product_name = product_name.trim();
        price = Number(price);
        category_id = Number(category_id);
        if (!product_name || !category_id || !price || price <= 0) {
            return { ok: false, message: "Please enter valid product information." };
        }
        if (!image) return { ok: false, message: "Please upload a product image or paste an image URL." };

        const { error } = await sb().from("menu").insert([{
            category_id,
            product_name,
            description: (description || "").trim(),
            price,
            image,
            availability: 1
        }]);

        if (error) return { ok: false, message: error.message };
        return { ok: true, message: "Product added successfully!" };
    }

    async function editMenuProduct({ id, product_name, description, category_id, price, image }) {
        id = Number(id);
        product_name = product_name.trim();
        price = Number(price);
        category_id = Number(category_id);
        if (!id || !product_name || !category_id || !price || price <= 0) {
            return { ok: false, message: "Please enter valid product information." };
        }

        const updateObj = {
            category_id,
            product_name,
            description: (description || "").trim(),
            price
        };
        if (image) updateObj.image = image;

        const { error } = await sb().from("menu").update(updateObj).eq("id", id);
        if (error) return { ok: false, message: error.message };
        return { ok: true, message: "Product updated successfully!" };
    }

    async function deleteMenuProduct(id) {
        const { error } = await sb().from("menu").delete().eq("id", Number(id));
        if (error) return { ok: false, message: error.message };
        return { ok: true, message: "Product deleted successfully!" };
    }

    async function updateMenuAvailability(id, availability) {
        const { error } = await sb()
            .from("menu")
            .update({ availability: Number(availability) === 1 ? 1 : 0 })
            .eq("id", Number(id));

        if (error) return { ok: false, message: error.message };
        return { ok: true, message: "Product availability updated!" };
    }

    window.Store = {
        getDB,
        escapeHtml,
        formatRM,
        statusColor,
        getCustomerSession,
        clearCustomerSession,
        getManagerSession,
        clearManagerSession,
        loginCustomer,
        registerCustomer,
        resetCustomerPassword,
        updateCustomerProfile,
        loginManager,
        getCart,
        getCartCount,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        getOrderMethod,
        setOrderMethod,
        placeOrder,
        getCustomerOrders,
        updateOrderStatus,
        submitFeedback,
        addMenuProduct,
        editMenuProduct,
        deleteMenuProduct,
        updateMenuAvailability,
        LAST_ORDER_KEY
    };
})();