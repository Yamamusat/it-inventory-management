
// ============================================
// IT STOCK MANAGER - SUPABASE VERSION
// ============================================

// 1. SUPABASE CONFIGURATION
const SUPABASE_URL = "https://wndniwjjfxfivochawey.supabase.co";
const SUPABASE_KEY = "sb_publishable_PhIhkh6rb-GImueQ2dfAAQ_hC4dRS92";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const THEME_KEY = "it_stock_theme";

const placeholderImage =
    "https://placehold.co/96x96/eef3fb/6b83a8?text=IT";

let products = [];
let movements = [];
let currentUser = null;

const $ = id => document.getElementById(id);

const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    }[c]));

const formatMoney = value =>
    new Intl.NumberFormat("th-TH", {
        style: "currency",
        currency: "THB",
        maximumFractionDigits: 2
    }).format(Number(value) || 0);

const getStatus = product =>
    Number(product.qty) <= 0
        ? "out"
        : Number(product.qty) <= Number(product.min)
            ? "low"
            : "normal";

const statusBadge = product => {
    const status = getStatus(product);

    const labels = {
        normal: "ปกติ",
        low: "ใกล้หมด",
        out: "หมดสต็อก"
    };

    return `<span class="status ${status}">${labels[status]}</span>`;
};

// ============================================
// 2. MAP DATABASE DATA
// ============================================

function mapProduct(row) {
    return {
        id: row.id, // UUID: ห้ามแปลงเป็น Number
        code: row.code,
        name: row.name,
        category: row.category,
        price: Number(row.price) || 0,
        qty: Number(row.qty) || 0,
        min: Number(row.min) || 0,
        description: row.description || "",
        image: row.image_url || ""
    };
}

function mapMovement(row) {
    return {
        id: row.id,
        product_id: row.product_id,
        name: row.product_name,
        type: row.type,
        qty: Number(row.qty) || 0,
        note: row.note || "",
        date: row.created_at
            ? new Date(row.created_at).toLocaleString("th-TH")
            : ""
    };
}

// ============================================
// 3. TOAST
// ============================================

function showToast(message) {
    const toast = $("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2600);
}

// ============================================
// 4. DATABASE CONNECTION
// ============================================

async function loadDataFromSupabase() {
    try {
        const [
            productResult,
            movementResult
        ] = await Promise.all([
            supabaseClient
                .from("products")
                .select("*")
                .order("created_at", { ascending: false }),

            supabaseClient
                .from("stock_movements")
                .select("*")
                .order("created_at", { ascending: false })
        ]);

        if (productResult.error) throw productResult.error;
        if (movementResult.error) throw movementResult.error;

        products = (productResult.data || []).map(mapProduct);
        movements = (movementResult.data || []).map(mapMovement);

        renderAll();

        return true;

    } catch (error) {
        console.error("Load database error:", error);

        showToast("ไม่สามารถโหลดข้อมูลจากฐานข้อมูลได้");

        return false;
    }
}

// ============================================
// 5. PRODUCT IMAGE
// ============================================

function productImage(item) {
    const url =
        item.image && /^https?:\/\//i.test(item.image)
            ? item.image
            : placeholderImage;

    return `
        <img
            class="product-thumb"
            src="${escapeHTML(url)}"
            alt="${escapeHTML(item.name)}"
            loading="lazy"
            onerror="this.onerror=null;this.src='${placeholderImage}'"
        >
    `;
}

// ============================================
// 6. DASHBOARD
// ============================================

function renderDashboard() {
    const totalUnits = products.reduce(
        (sum, p) => sum + Number(p.qty || 0),
        0
    );

    const low = products.filter(
        p => getStatus(p) !== "normal"
    ).length;

    const totalValue = products.reduce(
        (sum, p) =>
            sum + Number(p.price || 0) * Number(p.qty || 0),
        0
    );

    $("totalProducts").textContent = products.length;
    $("totalUnits").textContent = totalUnits.toLocaleString("th-TH");
    $("lowProducts").textContent = low;
    $("totalValue").textContent = formatMoney(totalValue);

    const lowProducts = products.filter(
        p => getStatus(p) !== "normal"
    );

    $("lowStockTable").innerHTML = lowProducts.length
        ? lowProducts.map(p => `
            <tr>
                <td>
                    <div class="product-cell">
                        ${productImage(p)}
                        <span class="product-name">
                            ${escapeHTML(p.name)}
                        </span>
                    </div>
                </td>
                <td>${escapeHTML(p.code)}</td>
                <td>${escapeHTML(p.category)}</td>
                <td>${p.qty}</td>
                <td>${statusBadge(p)}</td>
            </tr>
        `).join("")
        : `<tr><td colspan="5">ไม่มีสินค้าใกล้หมด</td></tr>`;

    $("recentActivity").innerHTML =
        movements.slice(0, 5).map(activityHTML).join("") ||
        `<p class="empty-state">ยังไม่มีรายการเคลื่อนไหว</p>`;

    renderCategoryChart();
    renderMovementChart();
}

const chartColors = [
    "#3478e5",
    "#8065d8",
    "#1ba97b",
    "#d98a21",
    "#d66b91",
    "#6c9da8"
];

function renderCategoryChart() {
    const totals = {};

    products.forEach(p => {
        totals[p.category] = (totals[p.category] || 0) + 1;
    });

    const entries = Object.entries(totals);
    const total = products.length;

    $("categoryTotal").textContent = total;

    let cursor = 0;

    const segments = entries.map(([name, count], i) => {
        const start = cursor;
        cursor += total ? count / total * 100 : 0;

        return `${chartColors[i % chartColors.length]} ${start}% ${cursor}%`;
    });

    $("categoryDonut").style.background = total
        ? `conic-gradient(${segments.join(",")})`
        : "conic-gradient(var(--border) 0 100%)";

    $("categoryLegend").innerHTML = entries.length
        ? entries.map(([name, count], i) => `
            <div class="legend-item">
                <i
                    class="legend-dot"
                    style="background:${chartColors[i % chartColors.length]}"
                ></i>
                <span>${escapeHTML(name)} (${count})</span>
            </div>
        `).join("")
        : `<span>ยังไม่มีข้อมูล</span>`;
}

function renderMovementChart() {
    const latest = movements.slice(0, 7).reverse();

    const max = Math.max(
        1,
        ...latest.map(m => Number(m.qty) || 0)
    );

    $("movementChart").innerHTML = latest.length
        ? latest.map((m, i) => {
            const height = Math.max(
                4,
                (Number(m.qty) || 0) / max * 100
            );

            return `
                <div class="bar-group">
                    <div
                        class="bar ${m.type}"
                        style="height:${height}%"
                        title="${m.type === "in" ? "รับเข้า" : "เบิกออก"} ${m.qty}"
                    ></div>
                    <span class="bar-label">${i + 1}</span>
                </div>
            `;
        }).join("")
        : `<p class="empty-state">ยังไม่มีข้อมูลการเคลื่อนไหว</p>`;
}

// ============================================
// 7. MOVEMENT ACTIVITY
// ============================================

function activityHTML(item) {
    const isIn = item.type === "in";

    return `
        <div class="activity-item">
            <div class="activity-left">
                <span class="activity-symbol ${isIn ? "in" : "out"}">
                    <i class="bi ${
                        isIn
                            ? "bi-box-arrow-in-down"
                            : "bi-box-arrow-up"
                    }"></i>
                </span>

                <div>
                    <b>${escapeHTML(item.name)}</b>
                    <small>
                        ${isIn ? "รับสินค้าเข้า" : "เบิกสินค้าออก"}
                        · ${escapeHTML(item.date)}
                        ${item.note ? " · " + escapeHTML(item.note) : ""}
                    </small>
                </div>
            </div>

            <strong class="activity-qty ${isIn ? "in" : "out"}">
                ${isIn ? "+" : "−"}${Number(item.qty) || 0}
            </strong>
        </div>
    `;
}

// ============================================
// 8. PRODUCT MANAGEMENT
// ============================================

function renderProducts() {
    const search = $("searchInput").value.toLowerCase().trim();
    const category = $("categoryFilter").value;
    const status = $("statusFilter").value;

    const filtered = products.filter(p =>
        (p.name + " " + p.code + " " + p.category)
            .toLowerCase()
            .includes(search) &&
        (!category || p.category === category) &&
        (!status || getStatus(p) === status)
    );

    $("productTable").innerHTML = filtered.length
        ? filtered.map(p => `
            <tr>
                <td>
                    <button
                        class="product-detail-trigger"
                        type="button"
                        data-detail="${escapeHTML(p.id)}"
                    >
                        <span class="product-cell">
                            ${productImage(p)}
                            <span>
                                <b class="product-name">
                                    ${escapeHTML(p.name)}
                                </b>
                                <small class="product-sub">
                                    ${escapeHTML(p.description || "คลิกเพื่อดูรายละเอียด")}
                                    · <span class="detail-hint">ดูรายละเอียด</span>
                                </small>
                            </span>
                        </span>
                    </button>
                </td>

                <td>${escapeHTML(p.code)}</td>
                <td>${escapeHTML(p.category)}</td>
                <td>${formatMoney(p.price)}</td>
                <td>${p.qty}</td>
                <td>${statusBadge(p)}</td>

                <td>
                    <button
                        class="action-edit"
                        data-edit="${escapeHTML(p.id)}"
                        aria-label="แก้ไข"
                    >
                        <i class="bi bi-pencil"></i>
                    </button>

                    <button
                        class="action-delete"
                        data-delete="${escapeHTML(p.id)}"
                        aria-label="ลบ"
                    >
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `).join("")
        : `<tr><td colspan="7">ไม่พบข้อมูลสินค้า</td></tr>`;

    $("productCount").textContent =
        `แสดง ${filtered.length} จาก ${products.length} รายการ`;

    renderCategoryFilter();
}

function renderCategoryFilter() {
    const select = $("categoryFilter");
    const current = select.value;

    const categories = [
        ...new Set(products.map(p => p.category).filter(Boolean))
    ];

    select.innerHTML =
        `<option value="">ทุกหมวดหมู่</option>` +
        categories.map(c => `
            <option value="${escapeHTML(c)}">${escapeHTML(c)}</option>
        `).join("");

    select.value = categories.includes(current) ? current : "";
}

function renderMovementProducts() {
    $("movementProduct").innerHTML =
        `<option value="">เลือกสินค้า</option>` +
        products.map(p => `
            <option value="${escapeHTML(p.id)}">
                ${escapeHTML(p.code)} - ${escapeHTML(p.name)}
                (เหลือ ${p.qty})
            </option>
        `).join("");
}

function renderMovements() {
    $("movementHistory").innerHTML =
        movements.map(activityHTML).join("") ||
        `<p class="empty-state">ยังไม่มีประวัติรายการ</p>`;
}

function renderAll() {
    renderDashboard();
    renderProducts();
    renderMovementProducts();
    renderMovements();
}

// ============================================
// 9. ADD / UPDATE PRODUCT IN SUPABASE
// ============================================

async function saveProductToSupabase(product, id) {
    const databaseProduct = {
        code: product.code,
        name: product.name,
        category: product.category,
        price: product.price,
        qty: product.qty,
        min: product.min,
        image_url: product.image || null,
        description: product.description || null
    };

    let result;

    if (id) {
        result = await supabaseClient
            .from("products")
            .update(databaseProduct)
            .eq("id", id);
    } else {
        result = await supabaseClient
            .from("products")
            .insert(databaseProduct);
    }

    if (result.error) throw result.error;
}

// ============================================
// 10. DELETE PRODUCT
// ============================================

async function deleteProductFromSupabase(id) {
    const result = await supabaseClient
        .from("products")
        .delete()
        .eq("id", id);

    if (result.error) throw result.error;
}

// ============================================
// 11. PRODUCT MODAL
// ============================================

const modal = $("productModal");
const detailModal = $("detailModal");

let activeDetailProduct = null;

function detailGalleryImages(product) {
    const categoryImages = {
        "คอมพิวเตอร์": [
            "photo-1496181133206-80ce9b88a853",
            "photo-1517336714731-489689fd1ca8",
            "photo-1498050108023-c5249f4df085"
        ],
        "อุปกรณ์ต่อพ่วง": [
            "photo-1527814050087-3793815479db",
            "photo-1587829741301-dc798b83add3",
            "photo-1527864550417-7fd91fc51a46"
        ],
        "อุปกรณ์จัดเก็บข้อมูล": [
            "photo-1597872200969-2b65d6bd5f5f",
            "photo-1531492746076-161ca9bcad58",
            "photo-1591488320449-011701bb6704"
        ],
        "อุปกรณ์เครือข่าย": [
            "photo-1606904825846-647eb07f5be2",
            "photo-1558494949-ef010cbdcc31",
            "photo-1551703599-6b3e8379aa8b"
        ]
    };

    const images = [
        product.image,
        ...(categoryImages[product.category] ||
            categoryImages["อุปกรณ์ต่อพ่วง"])
            .map(id =>
                `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=85`
            )
    ];

    return [
        ...new Set(
            images.filter(url => url && /^https?:\/\//i.test(url))
        )
    ].slice(0, 4);
}

function openDetail(product) {
    if (!product) return;

    activeDetailProduct = product;

    $("detailName").textContent = product.name;
    $("detailProductName").textContent = product.name;
    $("detailCode").textContent = product.code;
    $("detailStatus").innerHTML = statusBadge(product);
    $("detailDescription").textContent =
        product.description || "ยังไม่มีคำอธิบายสินค้า";

    $("detailPrice").textContent = formatMoney(product.price);
    $("detailCategory").textContent = product.category || "ไม่ระบุ";
    $("detailQty").textContent = `${product.qty} ชิ้น`;
    $("detailMin").textContent = `${product.min} ชิ้น`;

    $("detailValue").textContent = formatMoney(
        Number(product.price) * Number(product.qty)
    );

    const images = detailGalleryImages(product);
    const main = $("detailMainImage");

    main.src = images[0] || placeholderImage;

    main.onerror = () => {
        main.onerror = null;
        main.src = placeholderImage;
    };

    $("detailThumbnails").innerHTML = images.map((url, index) => `
        <button
            type="button"
            class="detail-thumb ${index === 0 ? "active" : ""}"
            data-image="${escapeHTML(url)}"
            aria-label="ดูภาพที่ ${index + 1}"
        >
            <img
                src="${escapeHTML(url)}"
                alt="ภาพสินค้า ${index + 1}"
                onerror="this.style.opacity='.25'"
            >
        </button>
    `).join("");

    detailModal.classList.add("show");
    detailModal.setAttribute("aria-hidden", "false");
}

function closeDetail() {
    detailModal.classList.remove("show");
    detailModal.setAttribute("aria-hidden", "true");
}

$("detailThumbnails").addEventListener("click", event => {
    const thumb = event.target.closest("[data-image]");
    if (!thumb) return;

    $("detailMainImage").src = thumb.dataset.image;

    document.querySelectorAll(".detail-thumb").forEach(el => {
        el.classList.toggle("active", el === thumb);
    });
});

$("closeDetail").addEventListener("click", closeDetail);
$("detailCloseBtn").addEventListener("click", closeDetail);

detailModal.addEventListener("click", event => {
    if (event.target === detailModal) closeDetail();
});

$("detailEditBtn").addEventListener("click", () => {
    const product = activeDetailProduct;
    closeDetail();

    if (product) openModal(product);
});

function openModal(product = null) {
    $("productForm").reset();

    // UUID ต้องเก็บเป็นข้อความ
    $("editId").value = product ? product.id : "";

    $("modalTitle").textContent =
        product ? "แก้ไขข้อมูลสินค้า" : "เพิ่มสินค้าใหม่";

    $("productCode").value = product?.code || "";
    $("productName").value = product?.name || "";
    $("productCategory").value = product?.category || "";
    $("productPrice").value = product?.price ?? "";
    $("productQty").value = product?.qty ?? "";
    $("productMin").value = product?.min ?? 5;
    $("productImage").value = product?.image || "";
    $("productDescription").value = product?.description || "";

    modal.classList.add("show");
    $("productCode").focus();
}

function closeModal() {
    modal.classList.remove("show");
}

// ============================================
// 12. SAVE PRODUCT FORM
// ============================================

$("productForm").addEventListener("submit", async event => {
    event.preventDefault();

    const id = $("editId").value;
    const code = $("productCode").value.trim();

    const duplicate = products.some(p =>
        p.code.toLowerCase() === code.toLowerCase() &&
        String(p.id) !== String(id)
    );

    if (duplicate) {
        return showToast("รหัสสินค้านี้มีอยู่แล้ว");
    }

    const product = {
        code,
        name: $("productName").value.trim(),
        category: $("productCategory").value,
        price: Number($("productPrice").value),
        qty: Number($("productQty").value),
        min: Number($("productMin").value),
        image: $("productImage").value.trim(),
        description: $("productDescription").value.trim()
    };

    if (
        !product.name ||
        !product.code ||
        !product.category ||
        !Number.isFinite(product.price) ||
        product.price < 0 ||
        !Number.isInteger(product.qty) ||
        product.qty < 0 ||
        !Number.isInteger(product.min) ||
        product.min < 0
    ) {
        return showToast("กรุณาตรวจสอบข้อมูลให้ถูกต้อง");
    }

    try {
        await saveProductToSupabase(product, id);

        await loadDataFromSupabase();

        closeModal();

        showToast(
            id
                ? "แก้ไขข้อมูลสินค้าเรียบร้อย"
                : "เพิ่มสินค้าเรียบร้อย"
        );

    } catch (error) {
        console.error(error);
        showToast("บันทึกสินค้าไม่สำเร็จ: " + error.message);
    }
});

// ============================================
// 13. EDIT / DELETE / DETAIL EVENTS
// ============================================

$("productTable").addEventListener("click", async event => {
    const detail = event.target.closest("[data-detail]");
    const edit = event.target.closest("[data-edit]");
    const del = event.target.closest("[data-delete]");

    if (detail) {
        const product = products.find(
            p => String(p.id) === String(detail.dataset.detail)
        );

        openDetail(product);
        return;
    }

    if (edit) {
        const product = products.find(
            p => String(p.id) === String(edit.dataset.edit)
        );

        if (product) openModal(product);
        return;
    }

    if (del) {
        const product = products.find(
            p => String(p.id) === String(del.dataset.delete)
        );

        if (!product) return;

        if (!confirm(`ต้องการลบ ${product.name} หรือไม่?`)) return;

        try {
            await deleteProductFromSupabase(product.id);

            await loadDataFromSupabase();

            showToast("ลบสินค้าเรียบร้อย");

        } catch (error) {
            console.error(error);
            showToast("ลบสินค้าไม่สำเร็จ: " + error.message);
        }
    }
});

// ============================================
// 14. STOCK MOVEMENT RPC
// ============================================

async function recordMovement(productId, type, qty, note) {
    const result = await supabaseClient.rpc(
        "record_stock_movement",
        {
            p_product_id: productId,
            p_type: type,
            p_qty: qty,
            p_note: note || ""
        }
    );

    if (result.error) throw result.error;
}

// ============================================
// 15. MOVEMENT FORM
// ============================================

$("movementForm").addEventListener("submit", async event => {
    event.preventDefault();

    // UUID เก็บเป็น String ไม่ใช้ Number()
    const id = $("movementProduct").value;

    const qty = Number($("movementQty").value);

    const selectedType = document.querySelector(
        'input[name="type"]:checked'
    );

    const type = selectedType?.value;
    const note = $("movementNote").value.trim();

    const product = products.find(
        p => String(p.id) === String(id)
    );

    if (!product) {
        return showToast("กรุณาเลือกสินค้า");
    }

    if (!Number.isInteger(qty) || qty < 1) {
        return showToast("กรุณาระบุจำนวนให้ถูกต้อง");
    }

    if (type !== "in" && type !== "out") {
        return showToast("กรุณาเลือกประเภทการทำรายการ");
    }

    if (type === "out" && qty > product.qty) {
        return showToast("สินค้าในคลังมีไม่เพียงพอ");
    }

    try {
        await recordMovement(id, type, qty, note);

        await loadDataFromSupabase();

        event.target.reset();

        showToast(
            type === "in"
                ? "รับสินค้าเข้าเรียบร้อย"
                : "เบิกสินค้าออกเรียบร้อย"
        );

    } catch (error) {
        console.error(error);
        showToast("บันทึกรายการไม่สำเร็จ: " + error.message);
    }
});

// ============================================
// 16. PAGE NAVIGATION
// ============================================

function showPage(page) {
    document.querySelectorAll(".page").forEach(section => {
        section.classList.toggle("active", section.id === page);
    });

    document.querySelectorAll(".nav-link").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === page
        );
    });

    const titles = {
        dashboard: "ภาพรวม",
        products: "จัดการสินค้า",
        movements: "รับเข้า / เบิกออก"
    };

    $("pageTitle").textContent = titles[page] || "ภาพรวม";

    $("sidebar").classList.remove("open");
}

document.querySelectorAll(".nav-link").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.page);
    });
});

document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.go);
    });
});

$("addProduct").addEventListener("click", () => openModal());
$("quickAdd").addEventListener("click", () => openModal());

$("closeModal").addEventListener("click", closeModal);
$("cancelModal").addEventListener("click", closeModal);

modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeModal();
        closeDetail();
    }
});

$("menuToggle").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
});

$("searchInput").addEventListener("input", renderProducts);
$("categoryFilter").addEventListener("change", renderProducts);
$("statusFilter").addEventListener("change", renderProducts);

// ============================================
// 17. THEME
// ============================================

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;

    localStorage.setItem(THEME_KEY, theme);

    $("themeToggle").innerHTML =
        theme === "dark"
            ? '<i class="bi bi-sun"></i>'
            : '<i class="bi bi-moon-stars"></i>';
}

applyTheme(localStorage.getItem(THEME_KEY) || "light");

$("themeToggle").addEventListener("click", () => {
    const nextTheme =
        document.documentElement.dataset.theme === "dark"
            ? "light"
            : "dark";

    applyTheme(nextTheme);
});

// ============================================
// 18. AUTHENTICATION
// ============================================

function showApplication() {
    $("loginScreen").classList.add("hidden");
    $("appShell").classList.remove("hidden");

    if (currentUser) {
        const email = currentUser.email || "Administrator";

        const displayName = email.split("@")[0];

        document.querySelector(".user-chip b").textContent =
            displayName;

        document.querySelector(".avatar").textContent =
            displayName.substring(0, 2).toUpperCase();
    }

    renderAll();
}

function showLogin() {
    $("appShell").classList.add("hidden");
    $("loginScreen").classList.remove("hidden");
}

$("loginForm").addEventListener("submit", async event => {
    event.preventDefault();

    const email = $("loginUser").value.trim();
    const password = $("loginPassword").value;

    const loginButton = document.querySelector(".login-submit");

    loginButton.disabled = true;
    loginButton.innerHTML =
        '<i class="bi bi-arrow-repeat"></i> กำลังเข้าสู่ระบบ';

    $("loginError").textContent = "";

    try {
        const { data, error } =
            await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

        if (error) throw error;

        currentUser = data.user;

        const loaded = await loadDataFromSupabase();

        if (!loaded) {
            await supabaseClient.auth.signOut();
            currentUser = null;
            showLogin();
            return;
        }

        showApplication();

    } catch (error) {
        console.error(error);

        $("loginError").textContent =
            "อีเมลหรือรหัสผ่านไม่ถูกต้อง หรือไม่สามารถเข้าสู่ระบบได้";

    } finally {
        loginButton.disabled = false;
        loginButton.innerHTML =
            'เข้าสู่ระบบ <i class="bi bi-arrow-right"></i>';
    }
});

// ============================================
// 19. LOGOUT
// ============================================

$("logoutBtn").addEventListener("click", async () => {
    try {
        const { error } = await supabaseClient.auth.signOut();

        if (error) throw error;

        currentUser = null;

        products = [];
        movements = [];

        $("loginPassword").value = "";
        $("loginError").textContent = "";

        showLogin();
        showPage("dashboard");

    } catch (error) {
        console.error(error);
        showToast("ออกจากระบบไม่สำเร็จ");
    }
});

// ============================================
// 20. CHECK EXISTING SESSION
// ============================================

async function initializeApp() {
    $("today").textContent = new Date().toLocaleDateString(
        "th-TH",
        {
            day: "numeric",
            month: "short",
            year: "numeric"
        }
    );

    try {
        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error) throw error;

        const session = data.session;

        if (!session) {
            showLogin();
            return;
        }

        currentUser = session.user;

        const loaded = await loadDataFromSupabase();

        if (loaded) {
            showApplication();
        } else {
            showLogin();
        }

    } catch (error) {
        console.error("Initialization error:", error);

        showLogin();

        $("loginError").textContent =
            "ไม่สามารถเชื่อมต่อระบบได้ กรุณาตรวจสอบการตั้งค่า Supabase";
    }
}

initializeApp();
