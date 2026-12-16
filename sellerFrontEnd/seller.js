const IS_LOCAL_HOST = typeof window !== "undefined" && ["localhost", "127.0.0.1", ""].includes(window.location.hostname);
const API_BASE_URL = IS_LOCAL_HOST
    ? `${API_BASE_URL}`
    : "https://kgtechnologysshoppingapp-production.up.railway.app";

(function bindCrossPortalLinks() {
    if (IS_LOCAL_HOST || typeof document === "undefined") return;
    const PORTAL_URLS = {
        customer: "https://kgtechnologysshoppingapp-frontend.vercel.app/",
        seller: "https://kgtechnologysshoppingapp-sellerfron.vercel.app/",
        agent: "https://kgtechnologysshoppingapp-agentfront.vercel.app/"
    };
    const updateLinks = () => {
        document.querySelectorAll("a[data-portal]").forEach(link => {
            const target = PORTAL_URLS[link.dataset.portal];
            if (target) link.href = target;
        });
    };
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", updateLinks);
    } else {
        updateLinks();
    }
})();


// =====================================================
// COMMON NAVIGATION - SINGLE PAGE
// =====================================================

function normalizeSellerMediaUrl(path) {
    if (!path) return "";
    const cleaned = String(path).replace(/\\/g, "/").replace(/^\/+/, "");
    return `${API_BASE_URL}/${cleaned}`;
}

function escapeSellerHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function showSection(sectionId) {
    document.querySelectorAll(".seller-section").forEach(section => {
        section.classList.remove("active");
    });

    const section = document.getElementById(sectionId);
    if (section) section.classList.add("active");

    document.querySelectorAll(".seller-nav-tabs .nav-tab-btn").forEach(tab => {
        tab.classList.toggle("active-tab", tab.dataset.section === sectionId);
    });

    document.getElementById("userPopup")?.classList.remove("show");

    if (sectionId === "dashboard-section") loadDashboardOrderTables();
    if (sectionId === "products-section") displayProducts();
    if (sectionId === "orders-section") getRecentOrders();
    if (sectionId === "assigned-section") loadAssignedItems();
}

let dashboardOrdersCache = [];
let currentSummaryType = null;
let currentSummaryFiltered = [];
let currentSummaryPage = 1;
const SUMMARY_PAGE_SIZE = 5;

function formatSellerDateOnly(dateVal) {
    if (!dateVal) return "-";
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) {
        return String(dateVal).split("T")[0] || "-";
    }
    return d.toLocaleDateString();
}

function toISODateKey(dateVal) {
    if (!dateVal) return "";
    const str = String(dateVal);
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
        return str.slice(0, 10);
    }
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return "";
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function getSummaryDatasets() {
    const detailsRows = dashboardOrdersCache.filter(order => {
        const ordStatus = String(order.order_status || "order placed").trim().toLowerCase();
        return ordStatus !== "cancelled" && Boolean(order.agent_name);
    });
    const cancelledRows = dashboardOrdersCache.filter(order => {
        const ordStatus = String(order.order_status || "").trim().toLowerCase();
        return ordStatus === "cancelled";
    });
    const statusRows = dashboardOrdersCache.filter(order => {
        const ordStatus = String(order.order_status || "order placed").trim().toLowerCase();
        return ordStatus !== "cancelled" && !order.agent_name;
    });
    const returnedRows = dashboardOrdersCache.filter(order => {
        const ordStatus = String(order.order_status || "").trim().toLowerCase();
        const delStatus = String(order.delivery_status || "").trim().toLowerCase();
        return (
            ordStatus === "returned" ||
            ordStatus === "return requested" ||
            delStatus === "returned" ||
            delStatus === "return requested"
        );
    });
    return { detailsRows, cancelledRows, statusRows, returnedRows };
}

async function loadDashboardOrderTables() {
    const email = localStorage.getItem("email");
    try {
        const response = await fetch(
            `${API_BASE_URL}/seller/dashboardOrders?email=${encodeURIComponent(email)}`
        );
        const data = await response.json();

        if (!response.ok || !Array.isArray(data)) {
            throw new Error("Failed to fetch dashboard orders");
        }

        dashboardOrdersCache = data;
        const { detailsRows, cancelledRows, statusRows, returnedRows } = getSummaryDatasets();

        const detailsEl = document.getElementById("dashOrderDetailsCount");
        const cancelledEl = document.getElementById("dashCancelledCount");
        const statusEl = document.getElementById("dashOrderStatusCount");
        const returnedEl = document.getElementById("dashReturnedCount");

        if (detailsEl) detailsEl.textContent = detailsRows.length;
        if (cancelledEl) cancelledEl.textContent = cancelledRows.length;
        if (statusEl) statusEl.textContent = statusRows.length;
        if (returnedEl) returnedEl.textContent = returnedRows.length;

        const healthEl = document.getElementById("sellerHealthBadge");
        if (healthEl) {
            const activeTotal = detailsRows.length + statusRows.length;
            const deliveredCount = detailsRows.filter(r =>
                String(r.delivery_status || r.order_status || "").trim().toLowerCase() === "delivered"
            ).length;
            const pct = activeTotal > 0 ? Math.round((deliveredCount / activeTotal) * 100) : 100;
            healthEl.textContent = `Fulfillment Rate: ${pct}% (${deliveredCount}/${activeTotal})`;
        }

        if (currentSummaryType) {
            applySummaryFilters();
        }
    } catch (error) {
        console.error("Dashboard order tables error:", error);
    }
}

function openOrderSummaryModal(type) {
    currentSummaryType = type;
    currentSummaryPage = 1;

    const modal = document.getElementById("orderSummaryModal");
    const titleEl = document.getElementById("orderSummaryTitle");
    const statusWrap = document.getElementById("summaryStatusFilterWrap");
    const statusSelect = document.getElementById("summaryStatusFilter");

    document.getElementById("summaryStartDate").value = "";
    document.getElementById("summaryEndDate").value = "";
    if (statusSelect) statusSelect.value = "All";

    if (type === "details") {
        titleEl.textContent = "Order Details (Assigned Orders)";
        if (statusWrap) statusWrap.style.display = "block";
    } else if (type === "cancelled") {
        titleEl.textContent = "Cancelled Orders";
        if (statusWrap) statusWrap.style.display = "none";
    } else if (type === "status") {
        titleEl.textContent = "Order Status (Pending Assignment)";
        if (statusWrap) statusWrap.style.display = "none";
    } else if (type === "returned") {
        titleEl.textContent = "Returned & Return Requested Products";
        if (statusWrap) statusWrap.style.display = "none";
    }

    applySummaryFilters();
    if (modal) modal.style.display = "flex";
}

function closeOrderSummaryModal() {
    currentSummaryType = null;
    const modal = document.getElementById("orderSummaryModal");
    if (modal) modal.style.display = "none";
}

function clearSummaryFilters() {
    document.getElementById("summaryStartDate").value = "";
    document.getElementById("summaryEndDate").value = "";
    const statusSelect = document.getElementById("summaryStatusFilter");
    if (statusSelect) statusSelect.value = "All";
    applySummaryFilters();
}

function applySummaryFilters() {
    if (!currentSummaryType) return;

    const { detailsRows, cancelledRows, statusRows, returnedRows } = getSummaryDatasets();
    let rows = [];
    if (currentSummaryType === "details") rows = detailsRows;
    else if (currentSummaryType === "cancelled") rows = cancelledRows;
    else if (currentSummaryType === "status") rows = statusRows;
    else if (currentSummaryType === "returned") rows = returnedRows;

    const sdate = document.getElementById("summaryStartDate").value;
    const edate = document.getElementById("summaryEndDate").value;

    if (sdate && edate && edate < sdate) {
        alert("End date cannot be earlier than start date");
        return;
    }

    rows = rows.filter(order => {
        const key = toISODateKey(order.date);
        if (sdate && (!key || key < sdate)) return false;
        if (edate && (!key || key > edate)) return false;

        if (currentSummaryType === "details") {
            const statusFilter = document.getElementById("summaryStatusFilter")?.value || "All";
            if (statusFilter !== "All") {
                const deliv = String(order.delivery_status || "").trim().toLowerCase();
                const ord = String(order.order_status || "").trim().toLowerCase();
                const filterLower = statusFilter.toLowerCase();
                if (filterLower === "shipped") {
                    if (ord !== "shipped" && deliv !== "assigned") return false;
                } else if (deliv !== filterLower && ord !== filterLower) {
                    return false;
                }
            }
        }
        return true;
    });

    currentSummaryFiltered = rows;
    currentSummaryPage = 1;
    renderOrderSummaryTable();
}

function formatSummaryStatusBadge(statusText) {
    const raw = String(statusText || "Order Placed").trim();
    const formatted = raw
        .split(" ")
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    const lower = raw.toLowerCase();
    let cls = "bg-primary";
    if (lower === "delivered") cls = "bg-success";
    else if (lower === "cancelled" || lower === "returned") cls = "bg-danger";
    else if (lower.includes("return") || lower.includes("reach") || lower === "assigned") cls = "bg-warning text-dark";
    return `<span class="badge ${cls}">${escapeSellerHTML(formatted)}</span>`;
}

function renderOrderSummaryTable() {
    const thead = document.getElementById("orderSummaryThead");
    const tbody = document.getElementById("orderSummaryTbody");
    const pagEl = document.getElementById("orderSummaryPagination");
    if (!thead || !tbody || !pagEl) return;

    let colCount = 7;
    if (currentSummaryType === "details") {
        thead.innerHTML = `<tr><th>Order ID</th><th>Product Name</th><th>Customer</th><th>Agent</th><th>Order Status</th><th>Delivery Status</th><th>Date</th></tr>`;
        colCount = 7;
    } else if (currentSummaryType === "cancelled") {
        thead.innerHTML = `<tr><th>Order ID</th><th>Product Name</th><th>Customer</th><th>Quantity</th><th>Price</th><th>Date</th><th>Status</th></tr>`;
        colCount = 7;
    } else if (currentSummaryType === "status") {
        thead.innerHTML = `<tr><th>Order ID</th><th>Product Name</th><th>Customer</th><th>Quantity</th><th>Price</th><th>Date</th><th>Assign</th></tr>`;
        colCount = 7;
    } else if (currentSummaryType === "returned") {
        thead.innerHTML = `<tr><th>Order ID</th><th>Product Name</th><th>Customer</th><th>Agent</th><th>Return Reason</th><th>Status</th><th>Date</th></tr>`;
        colCount = 7;
    }

    const totalPages = Math.max(1, Math.ceil(currentSummaryFiltered.length / SUMMARY_PAGE_SIZE));
    if (currentSummaryPage > totalPages) currentSummaryPage = totalPages;

    const start = (currentSummaryPage - 1) * SUMMARY_PAGE_SIZE;
    const pageRows = currentSummaryFiltered.slice(start, start + SUMMARY_PAGE_SIZE);

    if (!pageRows.length) {
        tbody.innerHTML = `<tr><td colspan="${colCount}" class="text-secondary py-4">No matching orders found.</td></tr>`;
        pagEl.innerHTML = "";
        return;
    }

    tbody.innerHTML = pageRows.map(order => {
        const customer = escapeSellerHTML(order.customer_name || order.customer_email || "-");
        const dateStr = escapeSellerHTML(formatSellerDateOnly(order.date));

        if (currentSummaryType === "details") {
            return `
                <tr>
                    <td>#${order.order_id}</td>
                    <td>${escapeSellerHTML(order.productname)}</td>
                    <td>${customer}</td>
                    <td>${escapeSellerHTML(order.agent_name || "-")}</td>
                    <td>${formatSummaryStatusBadge(order.order_status)}</td>
                    <td>${formatSummaryStatusBadge(order.delivery_status || "Assigned")}</td>
                    <td>${dateStr}</td>
                </tr>
            `;
        }

        if (currentSummaryType === "cancelled") {
            return `
                <tr>
                    <td>#${order.order_id}</td>
                    <td>${escapeSellerHTML(order.productname)}</td>
                    <td>${customer}</td>
                    <td>${order.quantity}</td>
                    <td>₹${order.price}</td>
                    <td>${dateStr}</td>
                    <td><span class="badge bg-danger">Cancelled</span></td>
                </tr>
            `;
        }

        if (currentSummaryType === "status") {
            return `
                <tr>
                    <td>#${order.order_id}</td>
                    <td>${escapeSellerHTML(order.productname)}</td>
                    <td>${customer}</td>
                    <td>${order.quantity}</td>
                    <td>₹${order.price}</td>
                    <td>${dateStr}</td>
                    <td>
                        <button class="btn btn-primary btn-sm"
                            data-order-id="${order.order_id}"
                            data-product-name="${encodeURIComponent(order.productname || "")}"
                            data-customer="${encodeURIComponent(order.customer_name || "")}"
                            data-address="${encodeURIComponent(order.address || "No address")}"
                            data-path="${encodeURIComponent(order.path || "")}"
                            data-uemail="${encodeURIComponent(order.uemail || order.customer_email || "")}"
                            onclick="assignAgent(this)">Assign Agent</button>
                    </td>
                </tr>
            `;
        }

        const returnStatus = order.delivery_status || order.order_status || "Return Requested";
        return `
            <tr>
                <td>#${order.order_id}</td>
                <td>${escapeSellerHTML(order.productname)}</td>
                <td>${customer}</td>
                <td>${escapeSellerHTML(order.agent_name || "-")}</td>
                <td class="small text-start">${escapeSellerHTML(order.return_reason || "Not specified")}</td>
                <td>${formatSummaryStatusBadge(returnStatus)}</td>
                <td>${dateStr}</td>
            </tr>
        `;
    }).join("");

    pagEl.innerHTML = "";
    if (totalPages <= 1) return;

    pagEl.innerHTML += `
        <li class="page-item ${currentSummaryPage === 1 ? "disabled" : ""}">
            <button class="page-link" onclick="changeSummaryPage(${currentSummaryPage - 1})">Previous</button>
        </li>
    `;
    for (let i = 1; i <= totalPages; i++) {
        pagEl.innerHTML += `
            <li class="page-item ${currentSummaryPage === i ? "active" : ""}">
                <button class="page-link" onclick="changeSummaryPage(${i})">${i}</button>
            </li>
        `;
    }
    pagEl.innerHTML += `
        <li class="page-item ${currentSummaryPage === totalPages ? "disabled" : ""}">
            <button class="page-link" onclick="changeSummaryPage(${currentSummaryPage + 1})">Next</button>
        </li>
    `;
}

function changeSummaryPage(page) {
    const totalPages = Math.max(1, Math.ceil(currentSummaryFiltered.length / SUMMARY_PAGE_SIZE));
    if (page < 1 || page > totalPages) return;
    currentSummaryPage = page;
    renderOrderSummaryTable();
}

document.getElementById("orderSummaryModal")?.addEventListener("click", function (event) {
    if (event.target === this) {
        closeOrderSummaryModal();
    }
});

// =====================================================
// COMMON HEADER
// =====================================================

const businessNameElement = document.getElementById("Buisness-Name");
const welcomeNameElement = document.getElementById("name");
const loginNameElement = document.getElementById("login-name");

businessNameElement.textContent = localStorage.getItem("businessName") || "";
welcomeNameElement.textContent = localStorage.getItem("name") || "";

const businessLogo = localStorage.getItem("businessLogo");
const logoElement = document.getElementById("business-logo");

if (businessLogo && logoElement) {
    logoElement.src = `${API_BASE_URL}/images/${businessLogo}`;
    logoElement.style.display = "inline-block";
}

const profilePhoto = localStorage.getItem("profilePhoto");
const profilePhotoElement = document.getElementById("seller-profile-photo");
const defaultProfileIcon = document.getElementById("default-profile-icon");

if (profilePhoto && profilePhotoElement) {
    profilePhotoElement.src = `${API_BASE_URL}/images/${profilePhoto}`;
    profilePhotoElement.style.display = "block";
    defaultProfileIcon.style.display = "none";

    profilePhotoElement.onerror = function () {
        profilePhotoElement.style.display = "none";
        defaultProfileIcon.style.display = "inline";
    };
}

// Load username from backend
async function dname() {
    const email = localStorage.getItem("email");

    try {
        const response = await fetch(
            `${API_BASE_URL}/seller/uname?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) throw new Error("Failed to fetch username");

        const data = await response.json();

        loginNameElement.textContent = data.name || "User";
        welcomeNameElement.textContent = data.name || "";
        localStorage.setItem("name", data.name || "");
    } catch (error) {
        console.log("Username error:", error);
        loginNameElement.textContent = localStorage.getItem("name") || "User";
    }
}
dname();

// Profile menu
const profileBtn = document.getElementById("sellerProfileBtn");
const userPopup = document.getElementById("userPopup");

profileBtn.addEventListener("click", function (event) {
    event.stopPropagation();
    userPopup.classList.toggle("show");
});

userPopup.addEventListener("click", function (event) {
    event.stopPropagation();
});

document.addEventListener("click", function () {
    userPopup.classList.remove("show");
});

// Logout
function logout() {
    localStorage.removeItem("email");
    localStorage.removeItem("name");
    localStorage.removeItem("businessName");
    localStorage.removeItem("businessLogo");
    localStorage.removeItem("profilePhoto");

    window.location.href = "sellerLoginPage.html";
}

// Reset Password
function resetPassword() {
    localStorage.setItem("openResetPassword", "true");
    window.location.href = "sellerLoginPage.html";
}

// =====================================================
// DARK MODE - SHARED
// =====================================================

let revenueChart = null;
let topSellingChart = null;

function toggleDarkMode() {
    document.body.classList.toggle("dark-mode");

    const isDark = document.body.classList.contains("dark-mode");

    localStorage.setItem("dashboardTheme", isDark ? "dark" : "light");

    updateThemeButton();
    updateChartColors(revenueChart);
    updateChartColors(topSellingChart);
}

function updateThemeButton() {
    const button = document.getElementById("darkModeBtn");
    if (!button) return;

    button.textContent = document.body.classList.contains("dark-mode")
        ? "light_mode"
        : "dark_mode";
}

function loadDashboardTheme() {
    const savedTheme = localStorage.getItem("dashboardTheme");

    if (savedTheme === "dark") {
        document.body.classList.add("dark-mode");
    } else {
        document.body.classList.remove("dark-mode");
    }

    updateThemeButton();
}

loadDashboardTheme();

// =====================================================
// STOCK MANAGEMENT
// =====================================================

async function showStockProducts(type) {
    const modal = document.getElementById("outOfStockModal");
    const tableBody = document.getElementById("outOfStockTableBody");
    const title = document.getElementById("stockModalTitle");
    const option = document.getElementById("option");

    const email = localStorage.getItem("email");

    let url = "";
    let showQuantity = false;

    option.textContent = "Option";

    if (type === "out") {
        title.textContent = "Out of Stock Products";
        url = `${API_BASE_URL}/seller/oosCount?email=${encodeURIComponent(email)}`;
    } else if (type === "low") {
        title.textContent = "Low Stock Products";
        url = `${API_BASE_URL}/seller/lowCount?email=${encodeURIComponent(email)}`;
    } else if (type === "available") {
        title.textContent = "Available Products";
        url = `${API_BASE_URL}/seller/availableCount?email=${encodeURIComponent(email)}`;
        option.textContent = "Available Quantity";
        showQuantity = true;
    }

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Failed to load products");

        const data = await response.json();
        tableBody.innerHTML = "";

        if (!Array.isArray(data) || data.length === 0) {
            tableBody.innerHTML = `
                <tr><td colspan="5" class="text-center">No products found</td></tr>
            `;
        } else {
            data.forEach((element, index) => {
                const row = document.createElement("tr");

                row.innerHTML = `
                    <td>${index + 1}</td>
                    <td>${element.id}</td>
                    <td>${element.name}</td>
                    <td>₹${element.price}</td>
                    <td></td>
                `;

                const lastCell = row.cells[4];

                if (showQuantity) {
                    lastCell.textContent = element.available_quantity;
                    lastCell.className = "text-success";
                } else {
                    lastCell.innerHTML = `
                        <div class="d-flex justify-content-center gap-2">
                            <input type="number" min="1"
                                id="quantity-${element.id}"
                                class="form-control"
                                style="width:80px"
                                placeholder="Qty">
                            <button class="btn btn-success btn-sm"
                                onclick="addQuantity(${element.id})">Add</button>
                        </div>
                    `;
                }

                tableBody.appendChild(row);
            });
        }

        modal.style.display = "flex";
    } catch (error) {
        console.error(error);
        alert("Unable to load products");
    }
}

function showOutOfStock() {
    showStockProducts("out");
}

function showLowStock() {
    showStockProducts("low");
}

function showAvailable() {
    showStockProducts("available");
}

function closeOutOfStock() {
    document.getElementById("outOfStockModal").style.display = "none";
}

async function addQuantity(productId) {
    const email = localStorage.getItem("email");
    const input = document.getElementById(`quantity-${productId}`);
    const quantity = Number(input.value);

    if (!quantity || quantity <= 0 || !Number.isInteger(quantity)) {
        alert("Please enter a valid quantity");
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/seller/addQuantity?email=${encodeURIComponent(email)}&id=${productId}&quan=${quantity}`
        );

        const data = await response.json();

        if (!response.ok) {
            alert(data.msg || "Unable to add quantity");
            return;
        }

        alert(data.msg || "Quantity added successfully");
        input.value = "";

        await loadStockCounts();
        await loadProductReport();

        const title = document.getElementById("stockModalTitle").textContent;

        if (title.includes("Out of Stock")) await showStockProducts("out");
        else if (title.includes("Low Stock")) await showStockProducts("low");
        else if (title.includes("Available")) await showStockProducts("available");

    } catch (error) {
        console.error(error);
        alert("Unable to connect to the server");
    }
}

// =====================================================
// REVENUE + STOCK COUNTS
// =====================================================

async function loadRevenue(elementId, endpoint) {
    const email = localStorage.getItem("email");

    try {
        const response = await fetch(
            `${API_BASE_URL}/seller/${endpoint}?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) throw new Error("Revenue fetch failed");

        const data = await response.json();
        const total = Array.isArray(data)
            ? data.reduce((sum, item) => sum + Number(item.price || 0), 0)
            : 0;

        document.getElementById(elementId).textContent =
            "₹" + total.toLocaleString("en-IN");
    } catch (error) {
        console.error(endpoint, error);
    }
}

async function dayrevenue() {
    await loadRevenue("dayRevenue", "getDayRevenue");
}

async function Monthrevenue() {
    await loadRevenue("MonthRevenue", "getMonthRevenue");
}

async function Yearrevenue() {
    await loadRevenue("YearRevenue", "getYearRevenue");
}

async function loadStockCounts() {
    const email = localStorage.getItem("email");

    try {
        const [outResponse, lowResponse, availResponse, prodResponse] = await Promise.all([
            fetch(`${API_BASE_URL}/seller/oosCount?email=${encodeURIComponent(email)}`),
            fetch(`${API_BASE_URL}/seller/lowCount?email=${encodeURIComponent(email)}`),
            fetch(`${API_BASE_URL}/seller/availableCount?email=${encodeURIComponent(email)}`),
            fetch(`${API_BASE_URL}/seller/products?email=${encodeURIComponent(email)}`)
        ]);

        const [outData, lowData, availData, prodData] = await Promise.all([
            outResponse.json(),
            lowResponse.json(),
            availResponse.json(),
            prodResponse.ok ? prodResponse.json() : []
        ]);

        document.getElementById("oosCount").textContent =
            Array.isArray(outData) ? outData.length : 0;

        document.getElementById("lowCount").textContent =
            Array.isArray(lowData) ? lowData.length : 0;

        document.getElementById("availCount").textContent =
            Array.isArray(availData) ? availData.length : 0;

        const allProds = Array.isArray(prodData) ? prodData : [];
        const totalQty = allProds.reduce((sum, p) => sum + (Number(p.total_quantity) || 0), 0);
        const soldQty = allProds.reduce((sum, p) => sum + (Number(p.sold_quantity) || 0), 0);
        const availQty = allProds.reduce((sum, p) => sum + (Number(p.available_quantity) || 0), 0);

        const totalQtyEl = document.getElementById("totalQtyCount");
        const soldQtyEl = document.getElementById("soldQtyCount");
        const availQtyEl = document.getElementById("availableQtyCount");

        if (totalQtyEl) totalQtyEl.textContent = totalQty;
        if (soldQtyEl) soldQtyEl.textContent = soldQty;
        if (availQtyEl) availQtyEl.textContent = availQty;

    } catch (error) {
        console.error("Stock count error:", error);
    }
}

dayrevenue();
Monthrevenue();
Yearrevenue();
loadStockCounts();

// =====================================================
// TOP SELLING PRODUCTS TABLE
// =====================================================

async function loadTopSellingProducts() {
    const email = localStorage.getItem("email");
    const tbody = document.getElementById("topSellingBody");

    try {
        const response = await fetch(
            `${API_BASE_URL}/seller/topSellingProducts?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) throw new Error("Failed to load top selling products");

        const data = await response.json();
        tbody.innerHTML = "";

        if (!data.length) {
            tbody.innerHTML = `<tr><td colspan="3">No sales found</td></tr>`;
            return;
        }

        data.forEach((product, index) => {
            const rank = index + 1;
            let displayRank = rank;

            if (rank === 1) displayRank = "🥇 1";
            else if (rank === 2) displayRank = "🥈 2";
            else if (rank === 3) displayRank = "🥉 3";

            tbody.innerHTML += `
                <tr>
                    <td>${displayRank}</td>
                    <td>${product.productname}</td>
                    <td>${product.totalSold}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error("Top selling products error:", error);
        tbody.innerHTML = `<tr><td colspan="3">Unable to load report</td></tr>`;
    }
}

loadTopSellingProducts();

// =====================================================
// PRODUCT REPORT + PAGINATION
// =====================================================

let products = [];
let currentPage = 1;
const rowsPerPage = 2;

async function loadProductReport() {
    try {
        const email = localStorage.getItem("email");

        const response = await fetch(
            `${API_BASE_URL}/seller/prodReport?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) throw new Error("Failed to load product report");

        products = await response.json();
        currentPage = 1;
        displayProductReport();
    } catch (error) {
        console.error("Product report error:", error);
    }
}

function displayProductReport() {
    const tbody = document.getElementById("ProductReort");
    tbody.innerHTML = "";

    const start = (currentPage - 1) * rowsPerPage;
    const currentProducts = products.slice(start, start + rowsPerPage);

    if (!currentProducts.length) {
        tbody.innerHTML = `<tr><td colspan="7">No products found</td></tr>`;
        document.getElementById("pagination").innerHTML = "";
        return;
    }

    currentProducts.forEach((product, index) => {
        const serialNumber = start + index + 1;
        let availability = "";

        if (product.available_quantity == 0) {
            availability = `<span class="text-danger">Out of Stock</span>`;
        } else if (product.available_quantity < 6) {
            availability = `<span class="text-warning">Low Stock</span>`;
        } else {
            availability = `<span class="text-success">Available</span>`;
        }

        const availQty = Number(product.available_quantity) || 0;
        const soldQty = Number(product.sold_quantity) || 0;
        const totalQty = Number(product.total_quantity ?? (availQty + soldQty)) || 0;

        tbody.innerHTML += `
            <tr>
                <td>${serialNumber}</td>
                <td>${escapeSellerHTML(product.name)}</td>
                <td>₹${product.price}</td>
                <td class="fw-semibold">${totalQty}</td>
                <td class="text-info fw-semibold">${soldQty}</td>
                <td class="fw-semibold">${availQty}</td>
                <td>${availability}</td>
            </tr>
        `;
    });

    createPagination();
}

function createPagination() {
    const pagination = document.getElementById("pagination");
    pagination.innerHTML = "";

    const totalPages = Math.ceil(products.length / rowsPerPage);
    if (totalPages <= 1) return;

    pagination.innerHTML += `
        <li class="page-item ${currentPage === 1 ? "disabled" : ""}">
            <button class="page-link" onclick="changePage(${currentPage - 1})">Previous</button>
        </li>
    `;

    for (let i = 1; i <= totalPages; i++) {
        pagination.innerHTML += `
            <li class="page-item ${currentPage === i ? "active" : ""}">
                <button class="page-link" onclick="changePage(${i})">${i}</button>
            </li>
        `;
    }

    pagination.innerHTML += `
        <li class="page-item ${currentPage === totalPages ? "disabled" : ""}">
            <button class="page-link" onclick="changePage(${currentPage + 1})">Next</button>
        </li>
    `;
}

function changePage(page) {
    const totalPages = Math.ceil(products.length / rowsPerPage);

    if (page < 1 || page > totalPages) return;

    currentPage = page;
    displayProductReport();
}

loadProductReport();

// =====================================================
// REVENUE CHART
// =====================================================

async function loadRevenueChart() {
    const email = localStorage.getItem("email");

    try {
        const response = await fetch(
            `${API_BASE_URL}/seller/chartRevenue?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) throw new Error("Revenue chart fetch failed");

        const data = await response.json();

        const months = [
            "January", "February", "March", "April",
            "May", "June", "July", "August",
            "September", "October", "November", "December"
        ];

        const revenue = new Array(12).fill(0);

        data.forEach(element => {
            const index = months.indexOf(element.month);
            if (index !== -1) revenue[index] = Number(element.revenue);
        });

        const backgroundColors = [
            "#4CAF50", "#2196F3", "#FF9800", "#E91E63",
            "#9C27B0", "#00BCD4", "#FF5722", "#795548",
            "#3F51B5", "#8BC34A", "#FFC107", "#607D8B"
        ];

        if (revenueChart) revenueChart.destroy();

        const isDark = document.body.classList.contains("dark-mode");
        const textColor = isDark ? "#ffffff" : "#333333";
        const gridColor = isDark ? "#444444" : "#dddddd";

        revenueChart = new Chart(document.getElementById("myChart"), {
            type: "bar",
            data: {
                labels: months,
                datasets: [{
                    label: "Monthly Sales Revenue",
                    data: revenue,
                    backgroundColor: backgroundColors,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        labels: { color: textColor }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: textColor },
                        grid: { color: gridColor }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            color: textColor,
                            callback: value => "₹" + value
                        },
                        grid: { color: gridColor }
                    }
                }
            }
        });
    } catch (error) {
        console.error("Revenue chart error:", error);
    }
}

// =====================================================
// TOP SELLING CHART
// =====================================================

async function loadTopSellingChart() {
    const email = localStorage.getItem("email");

    try {
        const response = await fetch(
            `${API_BASE_URL}/seller/topSellingProducts?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) throw new Error("Failed to load top selling products");

        const data = await response.json();
        const topThree = data.slice(0, 3);

        const productNames = topThree.map(product => product.productname);
        const quantitySold = topThree.map(product => Number(product.totalSold));

        if (topSellingChart) topSellingChart.destroy();

        const isDark = document.body.classList.contains("dark-mode");
        const textColor = isDark ? "#ffffff" : "#333333";

        topSellingChart = new Chart(document.getElementById("topSellingChart"), {
            type: "pie",
            data: {
                labels: productNames,
                datasets: [{
                    label: "Quantity Sold",
                    data: quantitySold,
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: textColor }
                    }
                }
            }
        });
    } catch (error) {
        console.error("Top selling chart error:", error);
    }
}

function updateChartColors(chart) {
    if (!chart) return;

    const isDark = document.body.classList.contains("dark-mode");
    const textColor = isDark ? "#ffffff" : "#333333";
    const gridColor = isDark ? "#444444" : "#dddddd";

    if (chart.options.plugins?.legend?.labels) {
        chart.options.plugins.legend.labels.color = textColor;
    }

    if (chart.options.scales?.x) {
        chart.options.scales.x.ticks.color = textColor;
        chart.options.scales.x.grid.color = gridColor;
    }

    if (chart.options.scales?.y) {
        chart.options.scales.y.ticks.color = textColor;
        chart.options.scales.y.grid.color = gridColor;
    }

    chart.update();
}

loadRevenueChart();
loadTopSellingChart();

// =====================================================
// ADD PRODUCT
// =====================================================

const addImageInput = document.getElementById("image");
const addImagePreviewContainer = document.getElementById("addProductImagePreview");

if (addImageInput && addImagePreviewContainer) {
    addImageInput.addEventListener("change", function () {
        addImagePreviewContainer.innerHTML = "";
        const files = Array.from(this.files || []).slice(0, 10);
        if (!files.length) return;

        files.forEach(file => {
            const img = document.createElement("img");
            img.src = URL.createObjectURL(file);
            img.alt = "Product Preview";
            addImagePreviewContainer.appendChild(img);
        });
    });
}

async function addproducts() {
    const prodname = document.getElementById("productName").value.trim();
    const price = document.getElementById("price").value.trim();
    const description = document.getElementById("description").value.trim();
    const imageFiles = Array.from(document.getElementById("image").files || []);
    const discount = document.getElementById("discount").value.trim();
    const availQuan = document.getElementById("availQuan").value.trim();

    const errorIds = [
        "prod-errmsg", "price-errmsg", "des-errmsg",
        "img-errmsg", "discount-err", "availQuantity-err"
    ];

    errorIds.forEach(id => {
        const element = document.getElementById(id);
        element.style.display = "none";
        element.textContent = "";
    });

    let invalid = false;

    function showError(id, message) {
        const element = document.getElementById(id);
        element.textContent = message;
        element.style.display = "block";
        invalid = true;
    }

    if (!prodname) showError("prod-errmsg", "! Product Name Field is Required");
    if (!price || Number(price) <= 0) showError("price-errmsg", "! Enter a valid price");
    if (!description) showError("des-errmsg", "! Description Field is Required");

    if (discount !== "" && (Number(discount) < 0 || Number(discount) > 100)) {
        showError("discount-err", "! Discount must be between 0 and 100");
    }

    if (!availQuan || Number(availQuan) < 1 || !Number.isInteger(Number(availQuan))) {
        showError("availQuantity-err", "! Available quantity must be at least 1");
    }

    if (imageFiles.length === 0) {
        showError("img-errmsg", "! Please upload at least one product image");
    } else if (imageFiles.length > 10) {
        showError("img-errmsg", "! You can upload a maximum of 10 images");
    }

    if (invalid) return;

    const email = localStorage.getItem("email");
    const formData = new FormData();

    formData.append("prodname", prodname);
    formData.append("price", price);
    formData.append("description", description);
    imageFiles.forEach(file => {
        formData.append("images", file);
    });
    formData.append("email", email);
    formData.append("discount", discount === "" ? 0 : discount);
    formData.append("availQuan", availQuan);

    try {
        const response = await fetch(`${API_BASE_URL}/uploadphotos`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.msg || "Failed to add product");
            return;
        }

        alert(data.msg || "Product submitted for admin approval!");
        document.getElementById("productForm").reset();
        if (addImagePreviewContainer) {
            addImagePreviewContainer.innerHTML = "";
        }

        await loadProductReport();
        await loadStockCounts();
        await loadProductReport();
        await loadTopSellingProducts();

    } catch (error) {
        console.error("Add product error:", error);
        alert("Unable to connect to the server");
    }
}

// =====================================================
// VIEW PRODUCTS / EDIT PRODUCTS
// =====================================================

let sellerProductsCache = [];
let activeListingTab = "all";

function setListingTab(tabKey) {
    activeListingTab = tabKey || "all";
    document.querySelectorAll(".listing-tab-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tab === activeListingTab);
    });
    renderSellerProductsTable();
}

function updateListingTabCounts() {
    const all = sellerProductsCache || [];
    const counts = {
        all: all.length,
        active: 0,
        pending: 0,
        blocked: 0,
        inactive: 0
    };

    all.forEach(p => {
        const approval = String(p.approval_status || "approved").trim().toLowerCase();
        const avail = Number(p.available_quantity) || 0;
        if (approval === "pending") counts.pending++;
        else if (approval === "rejected") counts.blocked++;
        else if (avail === 0) counts.inactive++;
        else counts.active++;
    });

    const map = {
        tabCountAll: counts.all,
        tabCountActive: counts.active,
        tabCountPending: counts.pending,
        tabCountBlocked: counts.blocked,
        tabCountInactive: counts.inactive
    };
    Object.entries(map).forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    });
}

function getQualityBadgeInfo(ratingVal) {
    const r = Number(ratingVal) || 0;
    if (r >= 4) return { label: "Good", cls: "text-success" };
    if (r >= 2.5) return { label: "Average", cls: "text-warning" };
    if (r > 0) return { label: "Needs Review", cls: "text-danger" };
    return { label: "New", cls: "text-primary" };
}

function getFilteredListings() {
    const query = (document.getElementById("sellerProductSearch")?.value || "").trim().toLowerCase();
    const stockFilter = document.getElementById("sellerProductFilter")?.value || "all";
    const sortBy = document.getElementById("sellerProductSort")?.value || "default";

    let filtered = (sellerProductsCache || []).filter(product => {
        const nameMatch = !query ||
            String(product.name || "").toLowerCase().includes(query) ||
            String(product.id || "").includes(query);

        const approval = String(product.approval_status || "approved").trim().toLowerCase();
        const availQty = Number(product.available_quantity) || 0;

        let tabMatch = true;
        if (activeListingTab === "active") tabMatch = approval === "approved" && availQty > 0;
        else if (activeListingTab === "pending") tabMatch = approval === "pending";
        else if (activeListingTab === "blocked") tabMatch = approval === "rejected";
        else if (activeListingTab === "inactive") tabMatch = approval === "approved" && availQty === 0;

        let stockMatch = true;
        if (stockFilter === "available") stockMatch = availQty >= 6;
        else if (stockFilter === "low") stockMatch = availQty > 0 && availQty < 6;
        else if (stockFilter === "out") stockMatch = availQty === 0;

        return nameMatch && tabMatch && stockMatch;
    });

    if (sortBy === "price-asc") {
        filtered = [...filtered].sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    } else if (sortBy === "price-desc") {
        filtered = [...filtered].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    } else if (sortBy === "stock-asc") {
        filtered = [...filtered].sort((a, b) => (Number(a.available_quantity) || 0) - (Number(b.available_quantity) || 0));
    } else if (sortBy === "stock-desc") {
        filtered = [...filtered].sort((a, b) => (Number(b.available_quantity) || 0) - (Number(a.available_quantity) || 0));
    } else if (sortBy === "rating-desc") {
        filtered = [...filtered].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
    }

    return filtered;
}

function exportSellerListingsCSV() {
    const rows = getFilteredListings();
    if (!rows.length) {
        alert("No listings to download.");
        return;
    }

    const csvEscape = val => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const headers = ["ID", "Product Name", "Listing Price", "Discount %", "Total Quantity", "Sold Quantity", "Available Quantity", "Returns", "Rating", "Approval Status"];
    const lines = [
        headers.join(","),
        ...rows.map(p => [
            p.id,
            p.name,
            p.price,
            p.discount || 0,
            p.total_quantity ?? ((Number(p.available_quantity) || 0) + (Number(p.sold_quantity) || 0)),
            p.sold_quantity || 0,
            p.available_quantity || 0,
            p.returned_quantity || 0,
            Number(p.rating || 0).toFixed(1),
            p.approval_status || "approved"
        ].map(csvEscape).join(","))
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `seller-listings-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

function renderSellerProductsTable() {
    const table = document.getElementById("product-table");
    const countEl = document.getElementById("sellerProductCount");

    if (!table) return;
    updateListingTabCounts();
    table.innerHTML = "";

    const filtered = getFilteredListings();

    if (countEl) {
        countEl.textContent = `${filtered.length} ${filtered.length === 1 ? "item" : "items"}`;
    }

    if (!filtered.length) {
        table.innerHTML = `
            <tr><td colspan="6" class="text-center text-secondary py-4">No matching listings found</td></tr>
        `;
        return;
    }

    filtered.forEach(product => {
        const row = document.createElement("tr");

        const approval = String(product.approval_status || "approved").trim().toLowerCase();
        let availability = "";
        if (approval === "pending") {
            availability = '<span class="badge bg-warning text-dark">Pending Approval</span>';
        } else if (approval === "rejected") {
            availability = '<span class="badge bg-danger">Blocked / Rejected</span>';
        } else if (Number(product.available_quantity) === 0) {
            availability = '<span class="text-danger fw-semibold small">Out of stock</span>';
        } else if (Number(product.available_quantity) < 6) {
            availability = '<span class="text-warning fw-semibold small">Low stock</span>';
        } else {
            availability = '<span class="text-success fw-semibold small">Stock available</span>';
        }

        const availQty = Number(product.available_quantity) || 0;
        const soldQty = Number(product.sold_quantity) || 0;
        const totalQty = Number(product.total_quantity ?? (availQty + soldQty)) || 0;
        const returnedQty = Number(product.returned_quantity) || 0;
        const mrp = Number(product.price) || 0;
        const discountPct = Number(product.discount) || 0;
        const finalPrice = mrp - (mrp * discountPct / 100);
        const quality = getQualityBadgeInfo(product.rating);

        row.innerHTML = `
            <td style="min-width:240px;">
                <div class="d-flex align-items-center gap-3">
                    <img src="${normalizeSellerMediaUrl(product.path)}" width="58" height="58" class="rounded border" style="object-fit:cover; flex-shrink:0;" onerror="this.style.display='none'">
                    <div class="text-start">
                        <div class="fw-bold">${escapeSellerHTML(product.name)}</div>
                        <div class="small text-secondary text-truncate" style="max-width:210px;">${escapeSellerHTML(product.description || "")}</div>
                        <div class="small text-primary fw-semibold">SKU #${product.id}</div>
                    </div>
                </div>
            </td>
            <td>
                <div class="listing-price-box">
                    <div>Listing: <strong>&#8377;${mrp}</strong></div>
                    <div>Final: <strong class="text-success">&#8377;${finalPrice.toFixed(0)}</strong> ${discountPct > 0 ? `<span class="text-secondary">(-${discountPct}%)</span>` : ""}</div>
                </div>
            </td>
            <td style="min-width:170px;">
                <div class="fw-bold">${availQty} units avail</div>
                <div class="small text-secondary">Total: <b>${totalQty}</b> &middot; Sold: <b class="text-info">${soldQty}</b></div>
                <div>${availability}</div>
            </td>
            <td>
                <span class="badge ${returnedQty > 0 ? "bg-danger-subtle text-danger" : "bg-light text-secondary border"}">
                    ${returnedQty > 0 ? `${returnedQty} returned` : "0 returns"}
                </span>
            </td>
            <td>
                <div class="listing-quality-pill">
                    <span class="fw-bold ${quality.cls}">${quality.label}</span>
                    <span class="text-secondary">&#9733; ${Number(product.rating || 0).toFixed(1)}</span>
                </div>
            </td>
            <td class="text-center">
                <button class="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
                    data-description="${encodeURIComponent(product.description || "")}"
                    data-product-name="${encodeURIComponent(product.name)}"
                    data-price="${mrp}"
                    data-available-quantity="${availQty}"
                    onclick="edit(this)"
                    title="Edit Listing">
                    <span class="material-symbols-outlined" style="font-size:16px;">edit</span>
                    <span>Edit</span>
                </button>
            </td>
        `;

        table.appendChild(row);
    });
}

async function displayProducts() {
    const email = localStorage.getItem("email");
    const table = document.getElementById("product-table");

    table.innerHTML = "";

    try {
        const response = await fetch(
            `${API_BASE_URL}/seller/products?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) throw new Error("Failed to load products");

        const data = await response.json();
        sellerProductsCache = Array.isArray(data) ? data : [];
        renderSellerProductsTable();
    } catch (error) {
        console.error("View products error:", error);
        sellerProductsCache = [];
        table.innerHTML = `<tr><td colspan="6">Unable to load products</td></tr>`;
    }
}

let selectedProductName = "";

function edit(button) {
    const popup = document.getElementById("popup");

    selectedProductName = decodeURIComponent(button.dataset.productName || "");

    const price = button.dataset.price ?? "";
    const quantity = button.dataset.availableQuantity ?? "0";
    const description = decodeURIComponent(button.dataset.description || "");

    document.getElementById("editProductName").value = selectedProductName;
    document.getElementById("editProductName").disabled = true;
    document.getElementById("editPrice").value = price;
    document.getElementById("editDescription").value = description;
    document.getElementById("editQuantity").value = quantity;

    popup.style.display = "block";
    document.getElementById("blur").style.display = "block";
}

function back() {
    document.getElementById("popup").style.display = "none";
    document.getElementById("blur").style.display = "none";
}

async function change() {
    const changedProdName = document.getElementById("editProductName").value.trim();
    const changedPrice = document.getElementById("editPrice").value.trim();
    const changedDes = document.getElementById("editDescription").value.trim();
    const changedQuantity = document.getElementById("editQuantity").value.trim();

    if (!changedProdName || !changedPrice || !changedDes || changedQuantity === "") {
        alert("Please fill all fields");
        return;
    }

    if (Number(changedPrice) <= 0) {
        alert("Please enter a valid price");
        return;
    }

    if (Number(changedQuantity) < 0 || !Number.isInteger(Number(changedQuantity))) {
        alert("Please enter a valid quantity");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/editProducts`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                changedProdName,
                changedDes,
                changedPrice,
                changedQuantity,
                productName: selectedProductName
            })
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.msg || "Failed to update product");
            return;
        }

        alert(data.msg || "Product updated");
        back();
        await displayProducts();
        await loadProductReport();
        await loadStockCounts();
        await loadProductReport();
    } catch (error) {
        console.error("Edit product error:", error);
        alert("Unable to connect to server");
    }
}

// =====================================================
// RECENT ORDERS
// =====================================================

async function getRecentOrders() {
    const container = document.getElementById("container");
    const errMsg = document.getElementById("err-msg");

    // Remove old order cards only
    container.querySelectorAll(".order-card-wrapper").forEach(card => card.remove());

    const email = localStorage.getItem("email");

    try {
        const response = await fetch(
            `${API_BASE_URL}/checkAddressSeller?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) throw new Error("Failed to load orders");

        const address = await response.json();

        if (!Array.isArray(address) || address.length === 0) {
            errMsg.style.display = "block";
            return;
        }

        errMsg.style.display = "none";

        address.forEach(product => {
            const wrapper = document.createElement("div");
            wrapper.className = "col-md-3 order-card-wrapper";

            wrapper.innerHTML = `
                <div class="order-card">
                    <img src="${normalizeSellerMediaUrl(product.path)}" alt="Product">
                    <h5><strong>${escapeSellerHTML(product.name)}</strong><br><span class="text-secondary small">Order by ${escapeSellerHTML(product.names)}, ${escapeSellerHTML(product.address)}</span></h5>
                    <button class="btn btn-primary w-100"
                        data-order-id="${product.id}"
                        data-product-name="${encodeURIComponent(product.name)}"
                        data-customer="${encodeURIComponent(product.names)}"
                        data-address="${encodeURIComponent(product.address)}"
                        data-path="${encodeURIComponent(product.path)}"
                        data-uemail="${encodeURIComponent(product.uemail)}"
                        onclick="assignAgent(this)">Assign Agent</button>
                </div>
            `;

            container.appendChild(wrapper);
        });
    } catch (error) {
        console.error("Recent orders error:", error);
        errMsg.textContent = "Unable to load orders";
        errMsg.style.display = "block";
    }
}

// =====================================================
// ORDER REPORT SEARCH
// =====================================================

let lastOrderReportRows = [];

function exportOrderReportCSV() {
    if (!lastOrderReportRows.length) {
        alert("No report rows to export. Run a date search first.");
        return;
    }

    const csvEscape = val => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const headers = ["Order ID", "Product Name", "Quantity", "Price", "Date"];
    const lines = [
        headers.join(","),
        ...lastOrderReportRows.map(order => [
            order.id,
            order.productname,
            order.quantity,
            order.price,
            order.date ? String(order.date).split("T")[0] : ""
        ].map(csvEscape).join(","))
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `order-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

async function search() {
    const sdate = document.getElementById("Start-Date").value;
    const edate = document.getElementById("End-Date").value;
    const fresult = document.getElementById("filter-result");
    const email = localStorage.getItem("email");
    const ferr = document.getElementById("filter-err");
    const rcontent = document.getElementById("report-content");
    const exportBtn = document.getElementById("exportOrderReportBtn");

    if (!sdate) {
        alert("Please select a start date");
        return;
    }

    if (edate && edate < sdate) {
        alert("End date cannot be earlier than start date");
        return;
    }

    try {
        let url;

        if (!edate) {
            url = `${API_BASE_URL}/seller/Filterorderstart?email=${encodeURIComponent(email)}&startDate=${encodeURIComponent(sdate)}`;
        } else {
            url = `${API_BASE_URL}/seller/Filterorder?email=${encodeURIComponent(email)}&startDate=${encodeURIComponent(sdate)}&endDate=${encodeURIComponent(edate)}`;
        }

        const response = await fetch(url);
        const data = await response.json();

        fresult.innerHTML = "";

        if (!Array.isArray(data) || data.length === 0) {
            lastOrderReportRows = [];
            if (exportBtn) exportBtn.disabled = true;
            ferr.textContent = "No Matched Result !!";
            ferr.style.display = "block";
            rcontent.style.display = "none";
            return;
        }

        lastOrderReportRows = data;
        if (exportBtn) exportBtn.disabled = false;
        ferr.style.display = "none";
        rcontent.style.display = "block";

        data.forEach(order => {
            fresult.innerHTML += `
                <tr>
                    <td>${order.id}</td>
                    <td>${escapeSellerHTML(order.productname)}</td>
                    <td>${order.quantity}</td>
                    <td>${order.price}</td>
                    <td>${order.date ? order.date.split("T")[0] : ""}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error("Order report error:", error);
        lastOrderReportRows = [];
        if (exportBtn) exportBtn.disabled = true;
        ferr.textContent = "Unable to load report";
        ferr.style.display = "block";
        rcontent.style.display = "none";
    }
}

const startDateInput = document.getElementById("Start-Date");
const endDateInput = document.getElementById("End-Date");
const endDateLabel = document.getElementById("ed");
const searchButton = document.getElementById("btn");

searchButton.disabled = true;

startDateInput.addEventListener("input", function () {
    if (startDateInput.value) {
        searchButton.disabled = false;
        endDateLabel.style.display = "inline-block";
        endDateInput.style.display = "inline-block";
        endDateInput.min = startDateInput.value;
    } else {
        endDateLabel.style.display = "none";
        endDateInput.style.display = "none";
        endDateInput.value = "";
        searchButton.disabled = true;
    }
});

// =====================================================
// ASSIGNED ITEMS
// =====================================================



// =====================================================
// ASSIGNED ITEMS
// =====================================================

const assignedItemsContainer = document.getElementById("assignedItemsTable");

// =====================================================
// ASSIGNED ITEMS
// =====================================================


async function loadAssignedItems() {

    const email = localStorage.getItem("email");
    const tbody = assignedItemsContainer;

    tbody.innerHTML = "";

    try {

        const response = await fetch(
            `${API_BASE_URL}/agent/assigneditems?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) {
            throw new Error("Failed to load assigned items");
        }

        const data = await response.json();

        if (!data.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7">No assigned items found</td>
                </tr>
            `;
            return;
        }

        data.forEach(item => {

            const row = document.createElement("tr");

            const deliveryStatus = item.delivery_status || "Assigned";

            let actionContent = "";

            // ==========================================
            // IF ITEM IS NOT YET PICKED
            // SHOW EDIT BUTTON
            // ==========================================

            if (deliveryStatus === "Assigned") {

                actionContent = `
                    <button class="btn btn-primary btn-sm"
                        data-order-id="${item.order_id}"
                        data-product-name="${encodeURIComponent(item.product_name)}"
                        data-agent-name="${encodeURIComponent(item.agent_name)}"
                        onclick="editAssignedAgent(this)">
                        Change
                    </button>
                `;

            }

            // ==========================================
            // IF AGENT HAS PICKED THE ITEM
            // SHOW DELIVERY STATUS
            // ==========================================

            else {

                actionContent = `
                    <span class="fw-semibold text-primary">
                        ${deliveryStatus}
                    </span>
                `;

            }

            row.innerHTML = `
                <td>#${item.order_id}</td>
                <td>${escapeSellerHTML(item.product_name)}</td>
                <td class="agent-name">${escapeSellerHTML(item.agent_name)}</td>
                <td>₹${item.price}</td>
                <td>${escapeSellerHTML(item.address)}</td>
                <td>
                    <img src="${normalizeSellerMediaUrl(item.path)}"
                        width="56"
                        height="56"
                        style="object-fit:cover">
                </td>
                <td>${actionContent}</td>
            `;

            tbody.appendChild(row);

        });

    } catch (error) {

        console.error("Assigned items error:", error);

        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="text-danger">
                    Unable to load assigned items
                </td>
            </tr>
        `;

    }
}
// =====================================================
// ASSIGN AGENT / EDIT AGENT
// =====================================================

let selectedbtn = null;
let editAgentMode = false;

async function loadAgentList() {
    const agentNames = document.getElementById("agent_names");
    agentNames.innerHTML = '<option value="">Select an agent</option>';

    const response = await fetch(`${API_BASE_URL}/agent/allUser`);
    const data = await response.json();

    if (!response.ok) throw new Error(data.msg || "Failed to load agents");

    data.forEach(agent => {
        const option = document.createElement("option");
        option.value = agent.fullname;
        option.textContent = agent.fullname;
        agentNames.appendChild(option);
    });
}

async function assignAgent(button) {
    selectedbtn = button;
    editAgentMode = false;

    document.getElementById("blur").style.display = "block";
    document.getElementById("chooseAgent").style.display = "block";

    try {
        await loadAgentList();
    } catch (error) {
        console.error(error);
        alert("Failed to load agents");
        closeAgentList();
    }
}

async function editAssignedAgent(button) {
    selectedbtn = button;
    editAgentMode = true;

    document.getElementById("blur").style.display = "block";
    document.getElementById("chooseAgent").style.display = "block";

    try {
        await loadAgentList();
        document.getElementById("agent_names").value =
            decodeURIComponent(button.dataset.agentName || "");
    } catch (error) {
        console.error(error);
        alert("Failed to load agents");
        closeAgentList();
    }
}

function closeAgentList() {
    document.getElementById("blur").style.display = "none";
    document.getElementById("chooseAgent").style.display = "none";
    editAgentMode = false;
}

async function assign() {
    const email = localStorage.getItem("email");
    const agentName = document.getElementById("agent_names").value;

    if (!agentName) {
        alert("Please select an agent");
        return;
    }

    // Editing assigned agent
    if (editAgentMode) {
        const order_id = selectedbtn.dataset.orderId;

        try {
            const response = await fetch(
                `${API_BASE_URL}/agent/updateAssignedAgent`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        seller_email: email,
                        order_id,
                        agentName
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                alert(data.msg || "Failed to update agent");
                return;
            }

            alert(data.msg || "Agent updated successfully");
            closeAgentList();
            await loadAssignedItems();
        } catch (error) {
            console.error(error);
            alert("Unable to connect to server");
        }

        return;
    }

    // New assignment
    const productName = decodeURIComponent(selectedbtn.dataset.productName || "");
    const order_id = selectedbtn.dataset.orderId;
    const path = decodeURIComponent(selectedbtn.dataset.path || "");
    const address = decodeURIComponent(selectedbtn.dataset.address || "");
    const uemail = decodeURIComponent(selectedbtn.dataset.uemail || "");

    if (!productName || !order_id || order_id === "undefined" || !path || !address) {
        console.log("Button data:", selectedbtn.dataset);
        alert("Product name or order details are missing");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/agent/assignitems`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                seller_email: email,
                productName,
                order_id,
                agentName,
                path,
                address
            })
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.msg || "Assignment failed");
            return;
        }

        await fetch(
            `${API_BASE_URL}/updateStatus?email=${encodeURIComponent(uemail)}&prod=${encodeURIComponent(productName)}&orderId=${encodeURIComponent(order_id)}`
        );

        alert(data.msg || "Agent assigned successfully");

        closeAgentList();

        await getRecentOrders();
        await displayProducts();
        await loadAssignedItems();
        await loadStockCounts();
        await loadProductReport();
        await loadDashboardOrderTables();
    } catch (error) {
        console.error("Assignment error:", error);
        alert("Unable to connect to server");
    }
}

// =====================================================
// UPDATE PROFILE
// =====================================================

const updateProfileModal = document.getElementById("updateProfileModal");
const updateProfileForm = document.getElementById("updateProfileForm");

async function openUpdateProfile() {
    userPopup.classList.remove("show");

    const email = localStorage.getItem("email");
    updateProfileModal.style.display = "flex";

    const message = document.getElementById("profileUpdateMessage");
    message.textContent = "Loading profile...";
    message.className = "text-secondary mt-2";

    try {
        const response = await fetch(
            `${API_BASE_URL}/seller/user?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) throw new Error("Failed to load seller details");

        const data = await response.json();

        document.getElementById("updateUsername").value = data.name || "";
        document.getElementById("updateEmail").value = data.email || "";
        document.getElementById("updateBusinessName").value = data.business_name || "";
        document.getElementById("updatePhone").value = data.phone || "";

        const profilePreview = document.getElementById("updateProfilePhotoPreview");
        const logoPreview = document.getElementById("updateBusinessLogoPreview");

        if (data.profile_photo) {
            profilePreview.src = `${API_BASE_URL}/images/${data.profile_photo}`;
            profilePreview.style.display = "block";
        } else {
            profilePreview.src = "";
            profilePreview.style.display = "none";
        }

        if (data.business_logo) {
            logoPreview.src = `${API_BASE_URL}/images/${data.business_logo}`;
            logoPreview.style.display = "block";
        } else {
            logoPreview.src = "";
            logoPreview.style.display = "none";
        }

        document.getElementById("updateProfilePhoto").value = "";
        document.getElementById("updateBusinessLogo").value = "";
        message.textContent = "";
    } catch (error) {
        console.error("Profile load error:", error);
        message.textContent = "Failed to load profile details.";
        message.className = "text-danger mt-2";
    }
}

function closeUpdateProfile() {
    updateProfileModal.style.display = "none";
}

updateProfileModal.addEventListener("click", function (event) {
    if (event.target === updateProfileModal) closeUpdateProfile();
});

// Profile photo preview
document.getElementById("updateProfilePhoto").addEventListener("change", function () {
    const file = this.files[0];
    if (!file) return;

    const preview = document.getElementById("updateProfilePhotoPreview");
    preview.src = URL.createObjectURL(file);
    preview.style.display = "block";
});

// Logo preview
document.getElementById("updateBusinessLogo").addEventListener("change", function () {
    const file = this.files[0];
    if (!file) return;

    const preview = document.getElementById("updateBusinessLogoPreview");
    preview.src = URL.createObjectURL(file);
    preview.style.display = "block";
});

// Save profile
updateProfileForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = localStorage.getItem("email");
    const message = document.getElementById("profileUpdateMessage");
    const phoneVal = document.getElementById("updatePhone").value.trim();

    if (!/^\d{10}$/.test(phoneVal)) {
        message.textContent = "Enter a valid 10-digit phone number.";
        message.className = "text-danger mt-2";
        return;
    }

    const formData = new FormData();

    formData.append("email", email);
    formData.append("business_name", document.getElementById("updateBusinessName").value.trim());
    formData.append("phone", phoneVal);

    const profilePhotoFile = document.getElementById("updateProfilePhoto").files[0];
    const businessLogoFile = document.getElementById("updateBusinessLogo").files[0];

    if (profilePhotoFile) formData.append("profilePhoto", profilePhotoFile);
    if (businessLogoFile) formData.append("logo", businessLogoFile);

    message.textContent = "Updating profile...";
    message.className = "text-secondary mt-2";

    try {
        const response = await fetch(`${API_BASE_URL}/seller/updateProfile`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) throw new Error(data.msg || "Profile update failed");

        if (data.profile_photo) {
            localStorage.setItem("profilePhoto", data.profile_photo);
        }

        if (data.business_logo) {
            localStorage.setItem("businessLogo", data.business_logo);
        }

        const updatedBusinessName = document.getElementById("updateBusinessName").value;
        localStorage.setItem("businessName", updatedBusinessName);
        businessNameElement.textContent = updatedBusinessName;

        if (data.profile_photo) {
            profilePhotoElement.src = `${API_BASE_URL}/images/${data.profile_photo}`;
            profilePhotoElement.style.display = "block";
            defaultProfileIcon.style.display = "none";
        }

        if (data.business_logo) {
            logoElement.src = `${API_BASE_URL}/images/${data.business_logo}`;
            logoElement.style.display = "inline-block";
        }

        message.textContent = "Profile updated successfully!";
        message.className = "text-success mt-2";

        setTimeout(closeUpdateProfile, 1000);
    } catch (error) {
        console.error("Profile update error:", error);
        message.textContent = error.message || "Unable to update profile.";
        message.className = "text-danger mt-2";
    }
});

// =====================================================
// INITIAL PAGE LOAD
// =====================================================

showSection("dashboard-section");

// =========================================
// SELLER NOTIFICATIONS
// ORDER PLACED / ASSIGNED / DELIVERED
// =========================================

const sellerNotificationEmail = localStorage.getItem("email");

const sellerNotificationDropdown =
    document.getElementById("sellerNotificationDropdown");

const sellerNotificationCount =
    document.getElementById("sellerNotificationCount");

const sellerNotificationList =
    document.getElementById("sellerNotificationList");

let sellerNotifications = [];
let sellerNotificationOpen = false;


// =========================================
// FETCH SELLER NOTIFICATIONS
// =========================================

async function loadSellerNotifications(markAsSeen = false) {

    if (!sellerNotificationEmail) return;

    try {

        const response = await fetch(
            `${API_BASE_URL}/notifications?email=${encodeURIComponent(sellerNotificationEmail)}`
        );

        if (!response.ok) {
            throw new Error("Failed to fetch notifications");
        }

        const data = await response.json();

        sellerNotifications = data;

        // Update unread count
        updateSellerNotificationCount(data.length);

        // Display notifications
        displaySellerNotifications(data);

        // Mark as seen when the dropdown is opened
        if (markAsSeen && data.length > 0) {

            const notificationIds = data.map(notification => notification.id);

            const seenResponse = await fetch(
                `${API_BASE_URL}/notifications/markSeen`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        email: sellerNotificationEmail,
                        notificationIds: notificationIds
                    })
                }
            );

            if (!seenResponse.ok) {
                console.error("Unable to mark notifications as seen");
                return;
            }

            // Remove unread badge after successful mark-seen
            updateSellerNotificationCount(0);
        }

    } catch (error) {

        console.error("Seller notification error:", error);

    }
}


// =========================================
// UPDATE NOTIFICATION COUNT
// =========================================

function updateSellerNotificationCount(count) {

    if (!sellerNotificationCount) return;

    if (count > 0) {

        sellerNotificationCount.textContent =
            count > 99 ? "99+" : count;

        sellerNotificationCount.style.display = "flex";

    } else {

        sellerNotificationCount.style.display = "none";

    }
}


// =========================================
// DISPLAY NOTIFICATIONS
// =========================================

function displaySellerNotifications(data) {

    if (!sellerNotificationList) return;

    if (!data || data.length === 0) {

        sellerNotificationList.innerHTML = `
            <p class="no-seller-notifications">
                No new notifications
            </p>
        `;

        return;
    }

    sellerNotificationList.innerHTML = "";

    data.forEach(notification => {

        let icon = "notifications";
        let iconColor = "#f0ad4e";

        switch (notification.status) {

            case "Order Placed":
                icon = "shopping_bag";
                iconColor = "#4caf50";
                break;

            case "Assigned":
                icon = "person_check";
                iconColor = "#2196f3";
                break;

            case "Delivered":
                icon = "check_circle";
                iconColor = "#4caf50";
                break;

            case "Shipped":
                icon = "local_shipping";
                iconColor = "#2196f3";
                break;

            default:
                icon = "notifications";
                iconColor = "#f0ad4e";
        }

        const date = notification.created_at
            ? new Date(notification.created_at).toLocaleString()
            : "";

        const item = document.createElement("div");
        item.className = "seller-notification-item";

        item.innerHTML = `
            <span class="material-symbols-outlined notification-symbol"
                  style="color:${iconColor}">
                ${icon}
            </span>

            <div class="seller-notification-text">
                <strong>${notification.status || "Notification"}</strong>
                <p></p>
                <small>${date}</small>
            </div>
        `;

        // Safely insert notification message
        item.querySelector("p").textContent =
            notification.message || notification.product_name || "";

        sellerNotificationList.appendChild(item);

    });

}


// =========================================
// TOGGLE NOTIFICATION DROPDOWN
// =========================================

async function toggleSellerNotifications() {

    if (!sellerNotificationDropdown) return;

    sellerNotificationOpen =
        !sellerNotificationOpen;

    if (sellerNotificationOpen) {

        sellerNotificationDropdown.classList.add("show");

        // Fetch and mark unread notifications as seen
        await loadSellerNotifications(true);

    } else {

        sellerNotificationDropdown.classList.remove("show");

    }

}


// =========================================
// CLOSE DROPDOWN WHEN CLICKING OUTSIDE
// =========================================

document.addEventListener("click", function (event) {

    const wrapper =
        document.getElementById("sellerNotificationWrapper");

    if (
        wrapper &&
        !wrapper.contains(event.target)
    ) {

        sellerNotificationOpen = false;

        sellerNotificationDropdown?.classList.remove("show");

    }

});


// =========================================
// INITIAL LOAD
// =========================================

// Fetch count when seller dashboard opens
loadSellerNotifications(false);


// Refresh unread count every 30 seconds
setInterval(() => {

    if (!sellerNotificationOpen) {
        loadSellerNotifications(false);
    }

}, 30000);