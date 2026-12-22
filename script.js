
const STORAGE_KEY = "it_stock_products";
const MOVEMENT_KEY = "it_stock_movements";

// ข้อมูลสินค้าเริ่มต้น
const initialProducts = [
    {
        id: 1,
        code: "IT-001",
        name: "Notebook Lenovo IdeaPad",
        category: "คอมพิวเตอร์",
        price: 18500,
        qty: 8,
        min: 3,
        description: "โน้ตบุ๊กสำหรับทำงาน"
    },
    {
        id: 2,
        code: "IT-002",
        name: "Mouse Logitech M331",
        category: "อุปกรณ์ต่อพ่วง",
        price: 390,
        qty: 4,
        min: 5,
        description: "เมาส์ไร้สาย"
    },
    {
        id: 3,
        code: "IT-003",
        name: "SSD Kingston 1TB",
        category: "อุปกรณ์จัดเก็บข้อมูล",
        price: 2190,
        qty: 12,
        min: 4,
        description: "SSD 1TB"
    },
    {
        id: 4,
        code: "IT-004",
        name: "Router TP-Link",
        category: "อุปกรณ์เครือข่าย",
        price: 1590,
        qty: 2,
        min: 3,
        description: "Router Wi-Fi"
    },
    {
        id: 5,
        code: "IT-005",
        name: "Mechanical Keyboard",
        category: "อุปกรณ์ต่อพ่วง",
        price: 1290,
        qty: 15,
        min: 5,
        description: "คีย์บอร์ด Mechanical"
    }
];

// โหลดข้อมูลจาก LocalStorage
function loadData(key, fallback) {
    const data = localStorage.getItem(key);

    if (data) {
        try {
            return JSON.parse(data);
        } catch {
            return structuredClone(fallback);
        }
    }

    return structuredClone(fallback);
}

let products = loadData(STORAGE_KEY, initialProducts);
let movements = loadData(MOVEMENT_KEY, []);

// บันทึกข้อมูล
function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    localStorage.setItem(MOVEMENT_KEY, JSON.stringify(movements));
}

// ป้องกัน HTML แปลกปลอมในข้อมูลที่นำมาแสดง
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    }[char]));
}

// แสดงราคา
function formatMoney(value) {
    return new Intl.NumberFormat("th-TH", {
        style: "currency",
        currency: "THB",
        maximumFractionDigits: 2
    }).format(value);
}

// ตรวจสอบสถานะสินค้า
function getStatus(product) {
    if (product.qty <= 0) return "out";
    if (product.qty <= product.min) return "low";
    return "normal";
}

function statusBadge(product) {
    const status = getStatus(product);

    const labels = {
        normal: "ปกติ",
        low: "ใกล้หมด",
        out: "หมดสต็อก"
    };

    return `<span class="status ${status}">
        ${labels[status]}
    </span>`;
}

// แจ้งเตือน
function showToast(message) {
    const toast = document.getElementById("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2500);
}

// DASHBOARD
function renderDashboard() {

    const totalUnits = products.reduce(
        (sum, item) => sum + Number(item.qty), 0
    );

    const low = products.filter(
        item => getStatus(item) !== "normal"
    ).length;

    const totalValue = products.reduce(
        (sum, item) => sum + item.price * item.qty, 0
    );

    document.getElementById("totalProducts").textContent =
        products.length;

    document.getElementById("totalUnits").textContent =
        totalUnits;

    document.getElementById("lowProducts").textContent =
        low;

    document.getElementById("totalValue").textContent =
        formatMoney(totalValue);

    const lowProducts = products.filter(
        item => getStatus(item) !== "normal"
    );

    document.getElementById("lowStockTable").innerHTML =
        lowProducts.length
        ? lowProducts.map(item => `
            <tr>
                <td>${escapeHTML(item.code)}</td>
                <td>${escapeHTML(item.name)}</td>
                <td>${escapeHTML(item.category)}</td>
                <td>${item.qty}</td>
                <td>${statusBadge(item)}</td>
            </tr>
        `).join("")
        : `<tr><td colspan="5">ไม่มีสินค้าใกล้หมด</td></tr>`;

    document.getElementById("recentActivity").innerHTML =
        movements.slice(0, 5).map(item => `
            <div class="activity">
                <div>
                    <b>${escapeHTML(item.name)}</b>
                    <small>${escapeHTML(item.date)}</small>
                </div>
                <strong style="color:${item.type === "in" ? "#35c58a" : "#f4a340"}">
                    ${item.type === "in" ? "+" : "-"}${item.qty}
                </strong>
            </div>
        `).join("") || "<p>ยังไม่มีรายการเคลื่อนไหว</p>";
}

// PRODUCT TABLE
function renderProducts() {

    const search = document.getElementById("searchInput")
        .value.toLowerCase().trim();

    const category = document.getElementById("categoryFilter").value;
    const status = document.getElementById("statusFilter").value;

    const filtered = products.filter(item => {

        const matchSearch =
            (item.name + " " + item.code + " " + item.category)
            .toLowerCase().includes(search);

        const matchCategory =
            !category || item.category === category;

        const matchStatus =
            !status || getStatus(item) === status;

        return matchSearch && matchCategory && matchStatus;
    });

    document.getElementById("productTable").innerHTML =
        filtered.length
        ? filtered.map(item => `
            <tr>
                <td>${escapeHTML(item.code)}</td>
                <td>${escapeHTML(item.name)}</td>
                <td>${escapeHTML(item.category)}</td>
                <td>${formatMoney(item.price)}</td>
                <td>${item.qty}</td>
                <td>${statusBadge(item)}</td>
                <td>
                    <button class="action-edit" data-edit="${item.id}">
                        <i class="bi bi-pencil"></i>
                    </button>

                    <button class="action-delete" data-delete="${item.id}">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `).join("")
        : `<tr><td colspan="7">ไม่พบข้อมูลสินค้า</td></tr>`;

    document.getElementById("productCount").textContent =
        `แสดง ${filtered.length} จาก ${products.length} รายการ`;

    renderCategoryFilter();
}

// กรองหมวดหมู่
function renderCategoryFilter() {

    const select = document.getElementById("categoryFilter");
    const current = select.value;

    const categories = [...new Set(
        products.map(item => item.category)
    )];

    select.innerHTML = `<option value="">ทุกหมวดหมู่</option>` +
        categories.map(category =>
            `<option value="${escapeHTML(category)}">${escapeHTML(category)}</option>`
        ).join("");

    select.value = categories.includes(current) ? current : "";
}

// แสดงตัวเลือกสินค้า
function renderMovementProducts() {

    const select = document.getElementById("movementProduct");

    select.innerHTML = `<option value="">เลือกสินค้า</option>` +
        products.map(item => `
            <option value="${item.id}">
                ${escapeHTML(item.code)} - ${escapeHTML(item.name)}
                (เหลือ ${item.qty})
            </option>
        `).join("");
}

// ประวัติสต็อก
function renderMovements() {

    document.getElementById("movementHistory").innerHTML =
        movements.map(item => `
            <div class="activity">
                <div>
                    <b>${escapeHTML(item.name)}</b>
                    <small>
                        ${item.type === "in" ? "รับสินค้าเข้า" : "เบิกสินค้าออก"}
                        · ${escapeHTML(item.date)}
                    </small>
                    <small>${escapeHTML(item.note)}</small>
                </div>

                <strong style="color:${item.type === "in" ? "#35c58a" : "#f4a340"}">
                    ${item.type === "in" ? "+" : "-"}${item.qty}
                </strong>
            </div>
        `).join("") || "<p>ยังไม่มีประวัติรายการ</p>";
}

// อัปเดตทุกส่วน
function renderAll() {
    renderDashboard();
    renderProducts();
    renderMovementProducts();
    renderMovements();
}

// MODAL
const modal = document.getElementById("productModal");

function openModal(product = null) {

    document.getElementById("productForm").reset();

    document.getElementById("editId").value =
        product ? product.id : "";

    document.getElementById("modalTitle").textContent =
        product ? "แก้ไขข้อมูลสินค้า" : "เพิ่มสินค้าใหม่";

    document.getElementById("productCode").value =
        product?.code || "";

    document.getElementById("productName").value =
        product?.name || "";

    document.getElementById("productCategory").value =
        product?.category || "";

    document.getElementById("productPrice").value =
        product?.price ?? "";

    document.getElementById("productQty").value =
        product?.qty ?? "";

    document.getElementById("productMin").value =
        product?.min ?? 5;

    document.getElementById("productDescription").value =
        product?.description || "";

    modal.classList.add("show");
}

function closeModal() {
    modal.classList.remove("show");
}

// บันทึกสินค้า
document.getElementById("productForm").addEventListener(
    "submit",
    function(event) {

        event.preventDefault();

        const id = document.getElementById("editId").value;

        const code = document.getElementById("productCode")
            .value.trim();

        const duplicate = products.some(item =>
            item.code.toLowerCase() === code.toLowerCase()
            && String(item.id) !== id
        );

        if (duplicate) {
            return showToast("รหัสสินค้านี้มีอยู่แล้ว");
        }

        const product = {
            id: id ? Number(id) : Date.now(),
            code,
            name: document.getElementById("productName").value.trim(),
            category: document.getElementById("productCategory").value,
            price: Number(document.getElementById("productPrice").value),
            qty: Number(document.getElementById("productQty").value),
            min: Number(document.getElementById("productMin").value),
            description: document.getElementById("productDescription").value.trim()
        };

        if (id) {

            const index = products.findIndex(
                item => String(item.id) === id
            );

            if (index !== -1) {
                products[index] = product;
            }

            showToast("แก้ไขข้อมูลสินค้าเรียบร้อย");

        } else {

            products.unshift(product);
            showToast("เพิ่มสินค้าเรียบร้อย");
        }

        saveData();
        renderAll();
        closeModal();
    }
);

// ลบและแก้ไขสินค้า
document.getElementById("productTable").addEventListener(
    "click",
    function(event) {

        const editButton = event.target.closest("[data-edit]");
        const deleteButton = event.target.closest("[data-delete]");

        if (editButton) {

            const product = products.find(
                item => item.id === Number(editButton.dataset.edit)
            );

            if (product) openModal(product);
        }

        if (deleteButton) {

            const id = Number(deleteButton.dataset.delete);

            const product = products.find(item => item.id === id);

            if (product && confirm(`ต้องการลบ ${product.name} หรือไม่?`)) {

                products = products.filter(item => item.id !== id);

                saveData();
                renderAll();

                showToast("ลบสินค้าเรียบร้อย");
            }
        }
    }
);

// รับเข้าและเบิกออก
document.getElementById("movementForm").addEventListener(
    "submit",
    function(event) {

        event.preventDefault();

        const id = Number(
            document.getElementById("movementProduct").value
        );

        const qty = Number(
            document.getElementById("movementQty").value
        );

        const type = document.querySelector(
            'input[name="type"]:checked'
        ).value;

        const note = document.getElementById("movementNote").value;

        const product = products.find(item => item.id === id);

        if (!product) {
            return showToast("กรุณาเลือกสินค้า");
        }

        if (!Number.isInteger(qty) || qty < 1) {
            return showToast("กรุณาระบุจำนวนให้ถูกต้อง");
        }

        if (type === "out" && qty > product.qty) {
            return showToast("สินค้าในคลังมีไม่เพียงพอ");
        }

        product.qty += type === "in" ? qty : -qty;

        movements.unshift({
            id: Date.now(),
            name: product.name,
            type,
            qty,
            note,
            date: new Date().toLocaleString("th-TH")
        });

        saveData();
        renderAll();

        event.target.reset();

        showToast(
            type === "in"
                ? "รับสินค้าเข้าเรียบร้อย"
                : "เบิกสินค้าออกเรียบร้อย"
        );
    }
);

// เปลี่ยนหน้า
function showPage(page) {

    document.querySelectorAll(".page").forEach(section => {
        section.classList.toggle("active", section.id === page);
    });

    document.querySelectorAll(".nav").forEach(button => {
        button.classList.toggle("active", button.dataset.page === page);
    });

    const titles = {
        dashboard: "ภาพรวม",
        products: "จัดการสินค้า",
        movements: "รับเข้า / เบิกออก"
    };

    document.getElementById("pageTitle").textContent =
        titles[page];

    document.getElementById("sidebar").classList.remove("open");
}

// Event listeners
document.querySelectorAll(".nav").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.page);
    });
});

document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.go);
    });
});

document.getElementById("addProduct").onclick =
    () => openModal();

document.getElementById("quickAdd").onclick =
    () => openModal();

document.getElementById("closeModal").onclick =
    closeModal;

document.getElementById("cancelModal").onclick =
    closeModal;

modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
});

document.getElementById("menuToggle").onclick = () => {
    document.getElementById("sidebar").classList.toggle("open");
};

document.getElementById("searchInput").addEventListener(
    "input", renderProducts
);

document.getElementById("categoryFilter").addEventListener(
    "change", renderProducts
);

document.getElementById("statusFilter").addEventListener(
    "change", renderProducts
);

// วันที่ปัจจุบัน
document.getElementById("today").textContent =
    new Date().toLocaleDateString("th-TH", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });

// เริ่มต้นระบบ
renderAll();
