
<script>
// ========================================
// IT STOCK MANAGER - GOOGLE SHEETS
// ========================================

const $ = id => document.getElementById(id);

let products = [];
let movements = [];
let currentUser = null;
let activeDetailProduct = null;

const SESSION_KEY = "it_stock_session";
const THEME_KEY = "it_stock_theme";

const colors = [
  "#3478e5", "#8065d8", "#1ba97b",
  "#d98a21", "#d66b91", "#6c9da8"
];

const placeholderImage =
  "https://placehold.co/200x150/eef3fb/6b83a8?text=IT";

let sessionToken = sessionStorage.getItem(SESSION_KEY) || "";

// ========================================
// 1. GOOGLE APPS SCRIPT CONNECTION
// ========================================

function callServer(functionName, ...args) {
  return new Promise((resolve, reject) => {
    if (!google || !google.script || !google.script.run) {
      reject(new Error("ไม่สามารถเชื่อมต่อ Google Apps Script"));
      return;
    }

    google.script.run
      .withSuccessHandler(resolve)
      .withFailureHandler(error => {
        reject(new Error(error.message || "เกิดข้อผิดพลาด"));
      })[functionName](...args);
  });
}

// ========================================
// 2. UTILITIES
// ========================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[char]));
}

function formatMoney(value) {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function getStatus(product) {
  if (Number(product.qty) <= 0) return "out";
  if (Number(product.qty) <= Number(product.min)) return "low";
  return "normal";
}

function statusBadge(product) {
  const status = getStatus(product);

  const labels = {
    normal: "ปกติ",
    low: "ใกล้หมด",
    out: "หมดสต็อก"
  };

  return `<span class="status ${status}">${labels[status]}</span>`;
}

function productImage(product) {
  const url = /^https?:\/\//i.test(product.image || "")
    ? product.image
    : placeholderImage;

  return `
    <img
      class="product-thumb"
      src="${escapeHTML(url)}"
      alt="${escapeHTML(product.name)}"
      onerror="this.onerror=null;this.src='${placeholderImage}'"
      loading="lazy"
    >
  `;
}

// ========================================
// 3. TOAST
// ========================================

function showToast(message) {
  const toast = $("toast");

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

// ========================================
// 4. LOGIN
// ========================================

$("loginForm").addEventListener("submit", async event => {
  event.preventDefault();

  const email = $("loginUser").value.trim();
  const password = $("loginPassword").value;
  const button = $("loginButton");

  button.disabled = true;
  button.textContent = "กำลังเข้าสู่ระบบ...";
  $("loginError").textContent = "";

  try {
    const result = await callServer("login", email, password);

    sessionToken = result.token;
    currentUser = result.user;

    sessionStorage.setItem(SESSION_KEY, sessionToken);

    await loadData();

    showApplication();

    $("loginPassword").value = "";

    showToast("เข้าสู่ระบบสำเร็จ");

  } catch (error) {
    $("loginError").textContent =
      error.message || "ไม่สามารถเข้าสู่ระบบได้";

  } finally {
    button.disabled = false;
    button.innerHTML =
      'เข้าสู่ระบบ <i class="bi bi-arrow-right"></i>';
  }
});

// ========================================
// 5. LOAD DATA FROM GOOGLE SHEETS
// ========================================

async function loadData() {
  try {
    const result = await callServer("getAppData", sessionToken);

    products = result.products || [];
    movements = result.movements || [];

    renderAll();

    return true;

  } catch (error) {
    console.error(error);
    throw error;
  }
}

// ========================================
// 6. SHOW APPLICATION
// ========================================

function showApplication() {
  $("loginScreen").classList.add("hidden");
  $("appShell").classList.remove("hidden");

  const email = currentUser?.email || "Administrator";
  const name = email.split("@")[0];

  $("userName").textContent = name;
  $("avatar").textContent = name.substring(0, 2).toUpperCase();

  $("today").textContent = new Date().toLocaleDateString(
    "th-TH",
    {
      day: "numeric",
      month: "short",
      year: "numeric"
    }
  );
}

function showLogin() {
  $("appShell").classList.add("hidden");
  $("loginScreen").classList.remove("hidden");
}

// ========================================
// 7. DASHBOARD
// ========================================

function renderDashboard() {
  const totalUnits = products.reduce(
    (sum, p) => sum + Number(p.qty), 0
  );

  const low = products.filter(
    p => getStatus(p) !== "normal"
  ).length;

  const totalValue = products.reduce(
    (sum, p) => sum + p.price * p.qty, 0
  );

  $("totalProducts").textContent = products.length;
  $("totalUnits").textContent = totalUnits.toLocaleString("th-TH");
  $("lowProducts").textContent = low;
  $("totalValue").textContent = formatMoney(totalValue);

  const lowItems = products.filter(
    p => getStatus(p) !== "normal"
  );

  $("lowStockTable").innerHTML = lowItems.length
    ? lowItems.map(p => `
      <tr>
        <td><div class="product-cell">${productImage(p)}${escapeHTML(p.name)}</div></td>
        <td>${escapeHTML(p.code)}</td>
        <td>${escapeHTML(p.category)}</td>
        <td>${p.qty}</td>
        <td>${statusBadge(p)}</td>
      </tr>
    `).join("")
    : `<tr><td colspan="5">ไม่มีสินค้าใกล้หมด</td></tr>`;

  $("recentActivity").innerHTML =
    movements.slice(0, 5).map(activityHTML).join("") ||
    `<p class="muted">ยังไม่มีรายการเคลื่อนไหว</p>`;

  renderCategoryChart();
  renderMovementChart();
}

// ========================================
// 8. CATEGORY CHART
// ========================================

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

    return `${colors[i % colors.length]} ${start}% ${cursor}%`;
  });

  $("categoryDonut").style.background = total
    ? `conic-gradient(${segments.join(",")})`
    : "conic-gradient(#dce3ed 0 100%)";

  $("categoryLegend").innerHTML = entries.length
    ? entries.map(([name, count], i) => `
      <div class="legend-item">
        <i class="legend-dot" style="background:${colors[i % colors.length]}"></i>
        <span>${escapeHTML(name)} (${count})</span>
      </div>
    `).join("")
    : "ยังไม่มีข้อมูล";
}

// ========================================
// 9. MOVEMENT CHART
// ========================================

function renderMovementChart() {
  const latest = movements.slice(0, 7).reverse();

  const max = Math.max(
    1,
    ...latest.map(m => Number(m.qty))
  );

  $("movementChart").innerHTML = latest.length
    ? latest.map((m, i) => {
      const height = Math.max(4, m.qty / max * 100);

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
    : `<p class="muted">ยังไม่มีข้อมูล</p>`;
}

// ========================================
// 10. ACTIVITY
// ========================================

function activityHTML(item) {
  const isIn = item.type === "in";

  return `
    <div class="activity-item">
      <div>
        <b>${escapeHTML(item.name)}</b>
        <small>
          ${isIn ? "รับสินค้าเข้า" : "เบิกสินค้าออก"}
          · ${escapeHTML(item.date)}
          ${item.note ? " · " + escapeHTML(item.note) : ""}
        </small>
      </div>

      <strong class="activity-qty ${isIn ? "in" : "out"}">
        ${isIn ? "+" : "−"}${item.qty}
      </strong>
    </div>
  `;
}

// ========================================
// 11. PRODUCT MANAGEMENT
// ========================================

function renderProducts() {
  const search = $("searchInput").value.toLowerCase().trim();
  const category = $("categoryFilter").value;
  const status = $("statusFilter").value;

  const filtered = products.filter(p =>
    `${p.name} ${p.code} ${p.category}`
      .toLowerCase().includes(search) &&
    (!category || p.category === category) &&
    (!status || getStatus(p) === status)
  );

  $("productTable").innerHTML = filtered.length
    ? filtered.map(p => `
      <tr>
        <td>
          <button class="product-detail-trigger" data-detail="${escapeHTML(p.id)}">
            <span class="product-cell">
              ${productImage(p)}
              <span>${escapeHTML(p.name)}</span>
            </span>
          </button>
        </td>
        <td>${escapeHTML(p.code)}</td>
        <td>${escapeHTML(p.category)}</td>
        <td>${formatMoney(p.price)}</td>
        <td>${p.qty}</td>
        <td>${statusBadge(p)}</td>
        <td>
          <button class="action-edit" data-edit="${escapeHTML(p.id)}" aria-label="แก้ไข"><i class="bi bi-pencil"></i></button>
          <button class="action-delete" data-delete="${escapeHTML(p.id)}" aria-label="ลบ"><i class="bi bi-trash"></i></button>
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
    categories.map(c =>
      `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`
    ).join("");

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
    `<p class="muted">ยังไม่มีประวัติรายการ</p>`;
}

function renderAll() {
  renderDashboard();
  renderProducts();
  renderMovementProducts();
  renderMovements();
}

// ========================================
// 12. PRODUCT MODAL
// ========================================

function openModal(product = null) {
  $("productForm").reset();

  $("editId").value = product?.id || "";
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

  $("productModal").classList.add("show");
  $("productCode").focus();
}

function closeModal() {
  $("productModal").classList.remove("show");
}

// ========================================
// 13. SAVE PRODUCT
// ========================================

$("productForm").addEventListener("submit", async event => {
  event.preventDefault();

  const product = {
    id: $("editId").value || null,
    code: $("productCode").value.trim(),
    name: $("productName").value.trim(),
    category: $("productCategory").value,
    price: Number($("productPrice").value),
    qty: Number($("productQty").value),
    min: Number($("productMin").value),
    image: $("productImage").value.trim(),
    description: $("productDescription").value.trim()
  };

  if (!product.code || !product.name || !product.category) {
    return showToast("กรุณากรอกข้อมูลให้ครบ");
  }

  if (
    !Number.isFinite(product.price) || product.price < 0 ||
    !Number.isInteger(product.qty) || product.qty < 0 ||
    !Number.isInteger(product.min) || product.min < 0
  ) {
    return showToast("กรุณาตรวจสอบราคาและจำนวนสินค้า");
  }

  try {
    await callServer("saveProduct", sessionToken, product);

    await loadData();

    closeModal();

    showToast(
      product.id ? "แก้ไขสินค้าเรียบร้อย" : "เพิ่มสินค้าเรียบร้อย"
    );

  } catch (error) {
    showToast(error.message);
  }
});

// ========================================
// 14. EDIT / DELETE / DETAIL
// ========================================

$("productTable").addEventListener("click", async event => {
  const detail = event.target.closest("[data-detail]");
  const edit = event.target.closest("[data-edit]");
  const del = event.target.closest("[data-delete]");

  if (detail) {
    const product = products.find(p => p.id === detail.dataset.detail);
    if (product) openDetail(product);
    return;
  }

  if (edit) {
    const product = products.find(p => p.id === edit.dataset.edit);
    if (product) openModal(product);
    return;
  }

  if (del) {
    const product = products.find(p => p.id === del.dataset.delete);
    if (!product) return;

    if (!confirm(`ต้องการลบ ${product.name} หรือไม่?`)) return;

    try {
      await callServer("deleteProduct", sessionToken, product.id);
      await loadData();
      showToast("ลบสินค้าเรียบร้อย");

    } catch (error) {
      showToast(error.message);
    }
  }
});

// ========================================
// 15. PRODUCT DETAIL
// ========================================

function openDetail(product) {
  activeDetailProduct = product;

  const image = /^https?:\/\//i.test(product.image || "")
    ? product.image
    : placeholderImage;

  $("detailContent").innerHTML = `
    <img
      class="detail-image"
      src="${escapeHTML(image)}"
      onerror="this.onerror=null;this.src='${placeholderImage}'"
      alt="${escapeHTML(product.name)}"
    >

    <h3>${escapeHTML(product.name)}</h3>
    <p class="muted">${escapeHTML(product.description || "ไม่มีรายละเอียด")}</p>

    <p style="color:var(--primary);font-size:22px;margin:15px 0">
      ${formatMoney(product.price)}
    </p>

    <div style="margin-bottom:12px">
      ${statusBadge(product)}
    </div>

    <div class="detail-grid">
      <div><small>รหัสสินค้า</small><b>${escapeHTML(product.code)}</b></div>
      <div><small>หมวดหมู่</small><b>${escapeHTML(product.category)}</b></div>
      <div><small>คงเหลือ</small><b>${product.qty} ชิ้น</b></div>
      <div><small>แจ้งเตือนเมื่อเหลือ</small><b>${product.min} ชิ้น</b></div>
      <div><small>มูลค่ารวม</small><b>${formatMoney(product.price * product.qty)}</b></div>
    </div>
  `;

  $("detailModal").classList.add("show");
}

function closeDetail() {
  $("detailModal").classList.remove("show");
}

$("detailEditBtn").addEventListener("click", () => {
  const product = activeDetailProduct;
  closeDetail();
  if (product) openModal(product);
});

$("closeDetail").addEventListener("click", closeDetail);
$("detailCloseBtn").addEventListener("click", closeDetail);

// ========================================
// 16. STOCK MOVEMENT
// ========================================

$("movementForm").addEventListener("submit", async event => {
  event.preventDefault();

  const id = $("movementProduct").value;
  const qty = Number($("movementQty").value);
  const type = document.querySelector(
    'input[name="type"]:checked'
  )?.value;

  const note = $("movementNote").value.trim();

  if (!id) return showToast("กรุณาเลือกสินค้า");

  if (!Number.isInteger(qty) || qty < 1) {
    return showToast("กรุณาระบุจำนวนให้ถูกต้อง");
  }

  try {
    await callServer(
      "recordMovement",
      sessionToken,
      id,
      type,
      qty,
      note
    );

    await loadData();

    event.target.reset();

    showToast(
      type === "in"
        ? "รับสินค้าเข้าเรียบร้อย"
        : "เบิกสินค้าออกเรียบร้อย"
    );

  } catch (error) {
    showToast(error.message);
  }
});

// ========================================
// 17. NAVIGATION
// ========================================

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

$("addProduct").addEventListener("click", () => openModal());
$("quickAdd").addEventListener("click", () => openModal());

$("closeModal").addEventListener("click", closeModal);
$("cancelModal").addEventListener("click", closeModal);

$("productModal").addEventListener("click", event => {
  if (event.target.id === "productModal") closeModal();
});

$("detailModal").addEventListener("click", event => {
  if (event.target.id === "detailModal") closeDetail();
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

// ========================================
// 18. SEARCH AND FILTER
// ========================================

$("searchInput").addEventListener("input", renderProducts);
$("categoryFilter").addEventListener("change", renderProducts);
$("statusFilter").addEventListener("change", renderProducts);

// ========================================
// 19. THEME
// ========================================

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;

  localStorage.setItem(THEME_KEY, theme);

  $("themeToggle").innerHTML = theme === "dark"
    ? '<i class="bi bi-sun"></i>'
    : '<i class="bi bi-moon-stars"></i>';
}

applyTheme(localStorage.getItem(THEME_KEY) || "light");

$("themeToggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark"
    ? "light"
    : "dark";

  applyTheme(next);
});

// ========================================
// 20. LOGOUT
// ========================================

$("logoutBtn").addEventListener("click", async () => {
  try {
    await callServer("logout", sessionToken);
  } catch (error) {
    console.error(error);
  }

  sessionToken = "";
  currentUser = null;
  products = [];
  movements = [];

  sessionStorage.removeItem(SESSION_KEY);

  $("loginPassword").value = "";
  $("loginError").textContent = "";

  showLogin();
  showPage("dashboard");

  showToast("ออกจากระบบเรียบร้อย");
});

// ========================================
// 21. INITIALIZE
// ========================================

async function initializeApp() {
  applyTheme(localStorage.getItem(THEME_KEY) || "light");

  if (!sessionToken) {
    showLogin();
    return;
  }

  try {
    const result = await callServer("getAppData", sessionToken);

    products = result.products || [];
    movements = result.movements || [];

    // Session นี้ได้รับการยืนยันจากเซิร์ฟเวอร์แล้ว
    // ดึงข้อมูลบัญชีผู้ใช้ผ่าน session ใหม่ไม่ได้
    currentUser = { email: "Administrator" };

    renderAll();
    showApplication();

  } catch (error) {
    sessionStorage.removeItem(SESSION_KEY);
    sessionToken = "";

    showLogin();
  }
}

initializeApp();
</script>
