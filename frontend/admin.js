const IS_LOCAL_HOST = typeof window !== "undefined" && ["localhost", "127.0.0.1", ""].includes(window.location.hostname);
const API = IS_LOCAL_HOST
    ? "http://localhost:5000"
    : "https://kgtechnologysshoppingapp-production.up.railway.app";

function escapeAdminHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function normalizeAdminMediaUrl(path) {
    if (!path) return "";
    const cleaned = String(path).replace(/\\/g, "/").replace(/^\/+/, "");
    if (cleaned.startsWith("images/")) {
        return `${API}/${cleaned}`;
    }
    return `${API}/images/${cleaned}`;
}

function showAdminMessage(msg, success = true) {
    const box = document.getElementById("adminMsgBox");
    if (!box) return;
    box.style.backgroundColor = success ? "#16a34a" : "#dc2626";
    box.textContent = msg;
    box.style.display = "block";
    setTimeout(() => {
        box.style.display = "none";
    }, 2500);
}

function showAdminSection(sectionId, linkEl) {
    document.querySelectorAll(".admin-section").forEach(sec => {
        sec.classList.remove("active");
    });
    const target = document.getElementById(sectionId);
    if (target) target.classList.add("active");

    document.querySelectorAll(".admin-nav-link").forEach(link => {
        link.classList.remove("active-tab");
    });
    if (linkEl) linkEl.classList.add("active-tab");
}

function logout() {
    localStorage.removeItem("email");
    localStorage.removeItem("username");
}

function toggleAdminTheme() {
    document.body.classList.toggle("dark-mode");
    const isDark = document.body.classList.contains("dark-mode");
    const icon = document.getElementById("adminThemeIcon");
    if (icon) icon.textContent = isDark ? "light_mode" : "dark_mode";
    localStorage.setItem("adminTheme", isDark ? "dark" : "light");
}

(function initAdminTheme() {
    if (localStorage.getItem("adminTheme") === "dark") {
        document.body.classList.add("dark-mode");
        const icon = document.getElementById("adminThemeIcon");
        if (icon) icon.textContent = "light_mode";
    }
})();

let pendingSellersList = [];
let pendingAgentsList = [];
let pendingProductsList = [];
let editingProductReqId = null;

function parseAdminProductImages(product) {
    let list = [];
    if (Array.isArray(product?.images)) {
        list = product.images;
    } else if (typeof product?.images === "string" && product.images.trim()) {
        try {
            const parsed = JSON.parse(product.images);
            if (Array.isArray(parsed)) list = parsed;
        } catch (_err) {
            list = [product.images];
        }
    }
    const clean = list.map(item => String(item || "").trim()).filter(Boolean);
    if (!clean.length && product?.path) clean.push(String(product.path).trim());
    return clean;
}

async function loadApprovalRequests() {
    try {
        const response = await fetch(`${API}/admin/requests`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.msg || "Unable to fetch requests");
        }

        const sellers = Array.isArray(data.sellers) ? data.sellers : [];
        const agents = Array.isArray(data.agents) ? data.agents : [];
        const products = Array.isArray(data.products) ? data.products : [];
        const summary = data.summary || {};

        pendingSellersList = sellers;
        pendingAgentsList = agents;
        pendingProductsList = products;

        const regTotal = sellers.length + agents.length;
        document.getElementById("regReqBadge").textContent = regTotal;
        document.getElementById("prodReqBadge").textContent = products.length;
        document.getElementById("sellerReqCount").textContent = `${sellers.length} Pending`;
        document.getElementById("agentReqCount").textContent = `${agents.length} Pending`;
        document.getElementById("productReqCount").textContent = `${products.length} Pending`;

        const kpiPendingSellers = document.getElementById("kpiPendingSellers");
        const kpiApprovedSellers = document.getElementById("kpiApprovedSellers");
        const kpiPendingAgents = document.getElementById("kpiPendingAgents");
        const kpiApprovedAgents = document.getElementById("kpiApprovedAgents");
        const kpiPendingProducts = document.getElementById("kpiPendingProducts");
        const kpiApprovedProducts = document.getElementById("kpiApprovedProducts");
        const kpiMarketplaceOrders = document.getElementById("kpiMarketplaceOrders");

        if (kpiPendingSellers) kpiPendingSellers.textContent = `${sellers.length} Pending`;
        if (kpiApprovedSellers) kpiApprovedSellers.textContent = `Approved: ${Number(summary.approvedSellers || 0)}`;
        if (kpiPendingAgents) kpiPendingAgents.textContent = `${agents.length} Pending`;
        if (kpiApprovedAgents) kpiApprovedAgents.textContent = `Approved: ${Number(summary.approvedAgents || 0)}`;
        if (kpiPendingProducts) kpiPendingProducts.textContent = `${products.length} Pending`;
        if (kpiApprovedProducts) kpiApprovedProducts.textContent = `Live Catalog: ${Number(summary.approvedProducts || 0)}`;
        if (kpiMarketplaceOrders) kpiMarketplaceOrders.textContent = Number(summary.totalOrders || 0);

        renderSellerRequests(sellers);
        renderAgentRequests(agents);
        renderProductRequests(products);
    } catch (error) {
        console.error("Admin load requests error:", error);
        showAdminMessage("Unable to load pending requests.", false);
    }
}

function renderSellerRequests(sellers) {
    const tbody = document.getElementById("sellerRequestsBody");
    if (!tbody) return;

    const query = (document.getElementById("sellerReqSearch")?.value || "").trim().toLowerCase();
    const list = (sellers || []).filter(seller => {
        if (!query) return true;
        return (
            String(seller.name || "").toLowerCase().includes(query) ||
            String(seller.business_name || "").toLowerCase().includes(query) ||
            String(seller.email || "").toLowerCase().includes(query) ||
            String(seller.phone || "").toLowerCase().includes(query)
        );
    });

    if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="text-secondary py-4">No matching seller registration requests.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(seller => `
        <tr>
            <td>#${seller.dealer_id}</td>
            <td>
                ${seller.business_logo
                    ? `<img src="${escapeAdminHTML(normalizeAdminMediaUrl(seller.business_logo))}" class="thumb-img" alt="Logo" onerror="this.style.display='none'">`
                    : `<span class="text-secondary small">N/A</span>`}
            </td>
            <td class="fw-semibold">${escapeAdminHTML(seller.name)}</td>
            <td>${escapeAdminHTML(seller.business_name)}</td>
            <td>${escapeAdminHTML(seller.email)}</td>
            <td>${escapeAdminHTML(seller.phone)}</td>
            <td><span class="badge bg-warning text-dark">Pending</span></td>
            <td>
                <div class="d-flex justify-content-center gap-2">
                    <button class="btn btn-success btn-sm d-inline-flex align-items-center gap-1" onclick="handleSellerApproval(${Number(seller.dealer_id)}, 'approved')">
                        <span class="material-symbols-outlined" style="font-size:16px;">check</span>
                        <span>Approve</span>
                    </button>
                    <button class="btn btn-danger btn-sm d-inline-flex align-items-center gap-1" onclick="handleSellerApproval(${Number(seller.dealer_id)}, 'rejected')">
                        <span class="material-symbols-outlined" style="font-size:16px;">close</span>
                        <span>Reject</span>
                    </button>
                </div>
            </td>
        </tr>
    `).join("");
}

function renderAgentRequests(agents) {
    const tbody = document.getElementById("agentRequestsBody");
    if (!tbody) return;

    const query = (document.getElementById("agentReqSearch")?.value || "").trim().toLowerCase();
    const list = (agents || []).filter(agent => {
        if (!query) return true;
        return (
            String(agent.fullname || "").toLowerCase().includes(query) ||
            String(agent.email || "").toLowerCase().includes(query) ||
            String(agent.phone || "").toLowerCase().includes(query)
        );
    });

    if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-secondary py-4">No matching agent registration requests.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(agent => `
        <tr>
            <td>#${agent.agent_id}</td>
            <td class="fw-semibold">${escapeAdminHTML(agent.fullname)}</td>
            <td>${escapeAdminHTML(agent.email)}</td>
            <td>${escapeAdminHTML(agent.phone)}</td>
            <td><span class="badge bg-warning text-dark">Pending</span></td>
            <td>
                <div class="d-flex justify-content-center gap-2">
                    <button class="btn btn-success btn-sm d-inline-flex align-items-center gap-1" onclick="handleAgentApproval(${Number(agent.agent_id)}, 'approved')">
                        <span class="material-symbols-outlined" style="font-size:16px;">check</span>
                        <span>Approve</span>
                    </button>
                    <button class="btn btn-danger btn-sm d-inline-flex align-items-center gap-1" onclick="handleAgentApproval(${Number(agent.agent_id)}, 'rejected')">
                        <span class="material-symbols-outlined" style="font-size:16px;">close</span>
                        <span>Reject</span>
                    </button>
                </div>
            </td>
        </tr>
    `).join("");
}

function renderProductRequests(products) {
    const tbody = document.getElementById("productRequestsBody");
    if (!tbody) return;

    const query = (document.getElementById("productReqSearch")?.value || "").trim().toLowerCase();
    const list = (products || []).filter(product => {
        if (!query) return true;
        return (
            String(product.name || "").toLowerCase().includes(query) ||
            String(product.seller_email || "").toLowerCase().includes(query) ||
            String(product.description || "").toLowerCase().includes(query)
        );
    });

    if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="9" class="text-secondary py-4">No matching product approval requests.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(product => {
        const imgList = parseAdminProductImages(product);
        return `
        <tr>
            <td>#${product.id}</td>
            <td>
                <img src="${escapeAdminHTML(normalizeAdminMediaUrl(product.path))}" class="thumb-img" alt="Product" onerror="this.style.display='none'">
                ${imgList.length > 1 ? `<div class="small text-primary fw-semibold mt-1">${imgList.length} photos</div>` : ""}
            </td>
            <td class="fw-semibold">${escapeAdminHTML(product.name)}</td>
            <td>${escapeAdminHTML(product.seller_email)}</td>
            <td>₹${product.price}</td>
            <td>${product.discount || 0}%</td>
            <td>${product.available_quantity}</td>
            <td class="small text-secondary" style="max-width: 220px;">${escapeAdminHTML(product.description || "")}</td>
            <td>
                <div class="d-flex justify-content-center flex-wrap gap-2">
                    <button class="btn btn-primary btn-sm d-inline-flex align-items-center gap-1" onclick="openEditProductReqPopup(${Number(product.id)})">
                        <span class="material-symbols-outlined" style="font-size:16px;">edit</span>
                        <span>Change &amp; Approve</span>
                    </button>
                    <button class="btn btn-success btn-sm d-inline-flex align-items-center gap-1" onclick="handleProductApproval(${Number(product.id)}, 'approved')">
                        <span class="material-symbols-outlined" style="font-size:16px;">check</span>
                        <span>Approve</span>
                    </button>
                    <button class="btn btn-danger btn-sm d-inline-flex align-items-center gap-1" onclick="handleProductApproval(${Number(product.id)}, 'rejected')">
                        <span class="material-symbols-outlined" style="font-size:16px;">close</span>
                        <span>Reject</span>
                    </button>
                </div>
            </td>
        </tr>
    `;
    }).join("");
}

function openEditProductReqPopup(productId) {
    const product = pendingProductsList.find(p => Number(p.id) === Number(productId));
    if (!product) return;

    editingProductReqId = Number(product.id);
    document.getElementById("editReqName").value = product.name || "";
    document.getElementById("editReqPrice").value = product.price ?? "";
    document.getElementById("editReqDiscount").value = product.discount ?? 0;
    document.getElementById("editReqQty").value = product.available_quantity ?? 0;
    document.getElementById("editReqDescription").value = product.description || "";

    const previewEl = document.getElementById("editReqImagesPreview");
    if (previewEl) {
        const imgs = parseAdminProductImages(product);
        previewEl.innerHTML = imgs.map((path, idx) => `
            <img src="${escapeAdminHTML(normalizeAdminMediaUrl(path))}" alt="Photo ${idx + 1}" onerror="this.style.display='none'">
        `).join("");
    }

    document.getElementById("blur").style.display = "block";
    document.getElementById("editProductReqPopup").style.display = "block";
}

function closeEditProductReqPopup() {
    editingProductReqId = null;
    const blur = document.getElementById("blur");
    const popup = document.getElementById("editProductReqPopup");
    if (blur) blur.style.display = "none";
    if (popup) popup.style.display = "none";
}

async function submitEditAndApproveProduct() {
    if (!editingProductReqId) return;

    const name = document.getElementById("editReqName").value.trim();
    const price = Number(document.getElementById("editReqPrice").value);
    const discountRaw = document.getElementById("editReqDiscount").value.trim();
    const discount = discountRaw === "" ? 0 : Number(discountRaw);
    const available_quantity = Number(document.getElementById("editReqQty").value);
    const description = document.getElementById("editReqDescription").value.trim();

    if (!name || !description || Number.isNaN(price) || price <= 0) {
        showAdminMessage("Please provide valid name, price, and description.", false);
        return;
    }
    if (Number.isNaN(discount) || discount < 0 || discount > 100) {
        showAdminMessage("Discount must be between 0 and 100.", false);
        return;
    }
    if (!Number.isInteger(available_quantity) || available_quantity < 0) {
        showAdminMessage("Quantity must be a whole number >= 0.", false);
        return;
    }

    try {
        const response = await fetch(`${API}/admin/productDecision`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                product_id: editingProductReqId,
                decision: "approved",
                name,
                price,
                discount,
                available_quantity,
                description
            })
        });
        const data = await response.json();
        if (!response.ok) {
            showAdminMessage(data.msg || "Update & approve failed", false);
            return;
        }
        closeEditProductReqPopup();
        showAdminMessage(data.msg || "Product updated and approved", true);
        await loadApprovalRequests();
    } catch (error) {
        console.error(error);
        showAdminMessage("Unable to connect to server", false);
    }
}

async function handleSellerApproval(dealerId, status) {
    try {
        const response = await fetch(`${API}/admin/approveSeller`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ dealer_id: dealerId, status })
        });
        const data = await response.json();
        if (!response.ok) {
            showAdminMessage(data.msg || "Action failed", false);
            return;
        }
        showAdminMessage(data.msg || `Seller ${status}`, true);
        await loadApprovalRequests();
    } catch (error) {
        console.error(error);
        showAdminMessage("Unable to connect to server", false);
    }
}

async function handleAgentApproval(agentId, status) {
    try {
        const response = await fetch(`${API}/admin/approveAgent`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ agent_id: agentId, status })
        });
        const data = await response.json();
        if (!response.ok) {
            showAdminMessage(data.msg || "Action failed", false);
            return;
        }
        showAdminMessage(data.msg || `Agent ${status}`, true);
        await loadApprovalRequests();
    } catch (error) {
        console.error(error);
        showAdminMessage("Unable to connect to server", false);
    }
}

async function handleProductApproval(productId, status) {
    try {
        const response = await fetch(`${API}/admin/productDecision`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ product_id: productId, decision: status })
        });
        const data = await response.json();
        if (!response.ok) {
            showAdminMessage(data.msg || "Action failed", false);
            return;
        }
        showAdminMessage(data.msg || `Product ${status}`, true);
        await loadApprovalRequests();
    } catch (error) {
        console.error(error);
        showAdminMessage("Unable to connect to server", false);
    }
}

loadApprovalRequests();
