
console.log("Agent Dashboard loaded");

// ==========================================
// DOM ELEMENTS
// ==========================================

const assignedContainer = document.getElementById("assigned-items");
const pickedContainer = document.getElementById("picked-items");
const pickedCount = document.getElementById("picked-count");
const returnContainer = document.getElementById("return-items");
const returnCount = document.getElementById("return-count");

// ==========================================
// AGENT DETAILS
// ==========================================

const agentName = localStorage.getItem("name");
const agentEmail = localStorage.getItem("email");
const businessName = localStorage.getItem("businessName");

const IS_LOCAL_HOST = typeof window !== "undefined" && ["localhost", "127.0.0.1", ""].includes(window.location.hostname);
const API = IS_LOCAL_HOST
    ? "http://localhost:5000"
    : "https://kgtechnologysshoppingapp-production.up.railway.app";

// ==========================================
// DELIVERY STATUSES
// ==========================================

const deliveryStatuses = [
    "Out for Delivery",
    "Delivered",
    "Can't Reach Customer",
    "Returned"
];

// ==========================================
// DATA
// ==========================================

let assignedItems = [];
const AGENT_PAGE_SIZE = 3;
let assignedPage = 1;
let pickedPage = 1;

function renderAgentPagination(containerId, currentPage, totalPages, onPageChange) {
    const paginationEl = document.getElementById(containerId);
    if (!paginationEl) return;

    paginationEl.innerHTML = "";
    if (totalPages <= 1) return;

    const createItem = (label, page, disabled, active) => {
        const li = document.createElement("li");
        li.className = `page-item${disabled ? " disabled" : ""}${active ? " active" : ""}`;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "page-link";
        btn.textContent = label;
        if (!disabled && !active) {
            btn.addEventListener("click", () => onPageChange(page));
        }
        li.appendChild(btn);
        return li;
    };

    paginationEl.appendChild(createItem("Prev", currentPage - 1, currentPage <= 1, false));
    for (let p = 1; p <= totalPages; p++) {
        paginationEl.appendChild(createItem(String(p), p, false, p === currentPage));
    }
    paginationEl.appendChild(createItem("Next", currentPage + 1, currentPage >= totalPages, false));
}

// ==========================================
// PROFILE
// ==========================================

function loadProfile() {

    document.getElementById("profile-name").textContent =
        agentName || "Agent";

    document.getElementById("profile-fullname").textContent =
        agentName || "Agent Name";

    document.getElementById("profile-email").textContent =
        agentEmail || "Email not available";

    document.getElementById("profile-business").textContent =
        businessName || "Agency not available";
}

// Open / close profile dropdown
function toggleProfile() {

    document.getElementById("profile-menu")
        .classList.toggle("show");
}

// Close profile menu when clicking outside
document.addEventListener("click", function(event) {

    const profileArea = document.querySelector(".profile-area");
    const profileMenu = document.getElementById("profile-menu");

    if (profileArea && !profileArea.contains(event.target)) {
        profileMenu.classList.remove("show");
    }
});

// ==========================================
// LOGOUT
// ==========================================

function logout() {

    localStorage.removeItem("email");
    localStorage.removeItem("name");
    localStorage.removeItem("businessName");

    window.location.href = "AgentLogin.html";
}

// ==========================================
// NAVIGATION
// ==========================================

function showSection(sectionId, clickedElement) {

    // Hide all sections
    document.querySelectorAll(".section-page").forEach(section => {
        section.classList.remove("active");
    });

    // Show selected section
    const selectedSection = document.getElementById(sectionId);

    if (selectedSection) {
        selectedSection.classList.add("active");
    }

    // Remove active from all navigation
    document.querySelectorAll(".tags strong").forEach(nav => {
        nav.classList.remove("active");
    });

    // Add active to clicked navigation
    if (clickedElement) {
        clickedElement.classList.add("active");
    }

    // Close profile menu
    document.getElementById("profile-menu")
        .classList.remove("show");

    // Refresh picked section display
    if (sectionId === "picked-section") {
        renderPickedItems();
    }

    // Refresh assigned section display
    if (sectionId === "assigned-section") {
        renderAssignedItems();
    }

    // Refresh return requests section display
    if (sectionId === "return-section") {
        renderReturnRequests();
        getAssignedItems(true);
    }
}

// ==========================================
// HTML ESCAPE
// ==========================================

function escapeHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function normalizeAgentMediaUrl(path) {
    if (!path) return "";
    const cleaned = String(path).replace(/\\/g, "/").replace(/^\/+/, "");
    return `${API}/${cleaned}`;
}

// ==========================================
// GET ASSIGNED ITEMS FROM DATABASE
// ==========================================

async function getAssignedItems(silent = false) {

    if (!agentName) {
        if (!silent) {
            assignedContainer.innerHTML = `
                <div class="col-12">
                    <div class="alert alert-danger">
                        Agent session not found. Please login again.
                    </div>
                </div>
            `;
        }
        return;
    }

    if (!silent) {
        assignedContainer.innerHTML = `
            <div class="col-12">
                <p>Loading assigned items...</p>
            </div>
        `;
    }

    try {

        const response = await fetch(
            `${API}/agent/myAssignedItems?name=${encodeURIComponent(agentName)}`
        );

        const data = await response.json();

        if (!response.ok || !Array.isArray(data)) {

            if (!silent) {
                assignedContainer.innerHTML = `
                    <div class="col-12">
                        <div class="alert alert-danger">
                            Unable to load assigned items.
                        </div>
                    </div>
                `;
            }

            console.error("API error:", data);
            return;
        }

        // Data fetched from MySQL
        assignedItems = data;

        // Update shift stats & render all sections
        updateAgentShiftStats();
        renderAssignedItems();
        renderPickedItems();
        renderReturnRequests();

    } catch (error) {

        console.error("Error loading assigned items:", error);

        if (!silent) {
            assignedContainer.innerHTML = `
                <div class="col-12">
                    <div class="alert alert-danger">
                        Server connection failed. Please try again.
                    </div>
                </div>
            `;
        }
    }
}

function updateAgentShiftStats() {
    const items = Array.isArray(assignedItems) ? assignedItems : [];
    const assignedCnt = items.filter(i => !i.delivery_status || i.delivery_status === "Assigned").length;
    const transitCnt = items.filter(i => i.delivery_status === "Out for Delivery").length;
    const deliveredCnt = items.filter(i => i.delivery_status === "Delivered").length;
    const returnsCnt = items.filter(i => i.delivery_status === "Return Requested").length;

    const assignedEl = document.getElementById("agentStatAssigned");
    const transitEl = document.getElementById("agentStatInTransit");
    const deliveredEl = document.getElementById("agentStatDelivered");
    const returnsEl = document.getElementById("agentStatReturns");

    if (assignedEl) assignedEl.textContent = assignedCnt;
    if (transitEl) transitEl.textContent = transitCnt;
    if (deliveredEl) deliveredEl.textContent = deliveredCnt;
    if (returnsEl) returnsEl.textContent = returnsCnt;

    const totalPickedOrDone = items.filter(i => i.delivery_status && i.delivery_status !== "Assigned").length;
    const rate = totalPickedOrDone > 0 ? Math.round((deliveredCnt / totalPickedOrDone) * 100) : 0;

    const rateText = document.getElementById("agentDeliveryRateText");
    const rateBar = document.getElementById("agentDeliveryRateBar");
    if (rateText) rateText.textContent = `${rate}% (${deliveredCnt} / ${totalPickedOrDone} completed)`;
    if (rateBar) {
        rateBar.style.width = `${rate}%`;
        rateBar.setAttribute("aria-valuenow", String(rate));
    }
}

async function copyAgentAddress(text, btn) {
    if (!text) return;
    try {
        await navigator.clipboard.writeText(text);
        if (btn) {
            const orig = btn.textContent;
            btn.textContent = "Copied!";
            setTimeout(() => { btn.textContent = orig; }, 1400);
        }
    } catch (_err) {
        // Fallback ignored cleanly when clipboard permissions are unavailable
    }
}

// ==========================================
// RENDER ASSIGNED ITEMS
// ==========================================

function renderAssignedItems() {

    assignedContainer.innerHTML = "";

    const searchQuery = (document.getElementById("assignedSearchInput")?.value || "").trim().toLowerCase();

    // Only items which are not picked yet
    const availableItems = assignedItems.filter(item => {
        const isAvailable = !item.delivery_status || item.delivery_status === "Assigned";
        if (!isAvailable) return false;
        if (!searchQuery) return true;
        return (
            String(item.order_id || "").toLowerCase().includes(searchQuery) ||
            String(item.product_name || "").toLowerCase().includes(searchQuery) ||
            String(item.address || "").toLowerCase().includes(searchQuery)
        );
    });

    if (availableItems.length === 0) {

        assignedContainer.innerHTML = `
            <div class="alert alert-info">
                No assigned items available.
            </div>
        `;
        renderAgentPagination("assigned-pagination", 1, 0, () => {});

        return;
    }

    const totalPages = Math.max(1, Math.ceil(availableItems.length / AGENT_PAGE_SIZE));
    if (assignedPage > totalPages) assignedPage = totalPages;
    if (assignedPage < 1) assignedPage = 1;
    const startIdx = (assignedPage - 1) * AGENT_PAGE_SIZE;
    const pageItems = availableItems.slice(startIdx, startIdx + AGENT_PAGE_SIZE);

    const wrapper = document.createElement("div");
    wrapper.className = "card shadow-sm p-3";
    wrapper.innerHTML = `
        <div class="table-responsive">
            <table class="table table-bordered table-hover align-middle text-center mb-0 agent-table">
                <thead>
                    <tr>
                        <th>Order ID</th>
                        <th>Image</th>
                        <th>Product Name</th>
                        <th>Address</th>
                        <th>Status</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        </div>
    `;

    const tbody = wrapper.querySelector("tbody");

    pageItems.forEach(item => {
        const row = document.createElement("tr");
        row.innerHTML = `
            <td class="fw-semibold">#${escapeHTML(item.order_id)}</td>
            <td>
                <img
                    src="${escapeHTML(normalizeAgentMediaUrl(item.prod_path || ""))}"
                    class="table-thumb"
                    alt="Product"
                    onerror="this.style.display='none'">
            </td>
            <td class="fw-semibold">${escapeHTML(item.product_name)}</td>
            <td class="text-start small" style="min-width: 200px;">
                <div>${escapeHTML(item.address || "No address available")}</div>
                ${item.address ? `<button type="button" class="btn btn-outline-secondary copy-addr-btn mt-1">Copy</button>` : ""}
            </td>
            <td><span class="badge bg-secondary">Assigned</span></td>
            <td>
                <button class="btn btn-primary btn-sm px-3 pick-btn">
                    📦 Pick Item
                </button>
            </td>
        `;

        row.querySelector(".copy-addr-btn")?.addEventListener("click", function() {
            copyAgentAddress(item.address, this);
        });

        const pickButton = row.querySelector(".pick-btn");
        pickButton.addEventListener("click", function() {
            openPickDeliveryModal(item, pickButton);
        });

        tbody.appendChild(row);
    });

    assignedContainer.appendChild(wrapper);
    renderAgentPagination("assigned-pagination", assignedPage, totalPages, (nextPage) => {
        assignedPage = nextPage;
        renderAssignedItems();
    });
}

// ==========================================
// PICK ITEM - UPDATE DATABASE
// ==========================================

let pendingPickItem = null;
let pendingPickButton = null;

function openPickDeliveryModal(item, button) {
    const modal = document.getElementById("pickDeliveryModal");
    const label = document.getElementById("pickModalProductLabel");
    const dateInput = document.getElementById("pickExpectedDate");
    const slotSelect = document.getElementById("pickExpectedSlot");
    const noteInput = document.getElementById("pickExpectedNote");
    const errorEl = document.getElementById("pickDeliveryError");

    if (!modal || !dateInput) {
        pickItem(item, button);
        return;
    }

    pendingPickItem = item;
    pendingPickButton = button;

    if (label) {
        label.textContent = `Order #${item.order_id} • ${item.product_name}`;
    }

    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];
    const tomorrow = new Date(today.getTime() + 86400000);
    const tomorrowStr = tomorrow.toISOString().split("T")[0];

    dateInput.min = todayStr;
    dateInput.value = tomorrowStr;
    if (slotSelect) slotSelect.value = "9 AM - 9 PM";
    if (noteInput) noteInput.value = "";
    if (errorEl) {
        errorEl.textContent = "";
        errorEl.style.display = "none";
    }

    modal.classList.add("show");
}

function closePickDeliveryModal() {
    document.getElementById("pickDeliveryModal")?.classList.remove("show");
    pendingPickItem = null;
    pendingPickButton = null;
}

document.getElementById("pickDeliveryModal")?.addEventListener("click", function (e) {
    if (e.target === this) {
        closePickDeliveryModal();
    }
});

async function confirmPickWithDelivery() {
    if (!pendingPickItem) return;

    const dateVal = document.getElementById("pickExpectedDate")?.value || "";
    const slotVal = document.getElementById("pickExpectedSlot")?.value || "";
    const noteVal = (document.getElementById("pickExpectedNote")?.value || "").trim();
    const errorEl = document.getElementById("pickDeliveryError");
    const confirmBtn = document.getElementById("confirmPickDeliveryBtn");

    if (!dateVal) {
        if (errorEl) {
            errorEl.textContent = "Please choose an expected delivery date.";
            errorEl.style.display = "block";
        }
        return;
    }

    const parsedDate = new Date(`${dateVal}T00:00:00`);
    const formattedDate = Number.isNaN(parsedDate.getTime())
        ? dateVal
        : parsedDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

    let expectedDelivery = formattedDate;
    if (slotVal) expectedDelivery += ` (${slotVal})`;
    if (noteVal) expectedDelivery += ` - ${noteVal}`;

    if (confirmBtn) confirmBtn.disabled = true;
    const itemToPick = pendingPickItem;
    const triggerBtn = pendingPickButton;

    const ok = await pickItem(itemToPick, triggerBtn, expectedDelivery);
    if (confirmBtn) confirmBtn.disabled = false;
    if (ok) {
        closePickDeliveryModal();
    } else if (errorEl) {
        errorEl.textContent = "Unable to confirm pick. Please try again.";
        errorEl.style.display = "block";
    }
}

async function pickItem(item, button, expectedDelivery) {

    // Prevent multiple clicks
    if (button) {
        button.disabled = true;
        button.textContent = "Picking...";
    }

    try {

        const response = await fetch(`${API}/agent/pickItem`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                order_id: item.order_id,
                product_name: item.product_name,
                agent_name: agentName,
                expected_delivery: expectedDelivery
            })
        });

        const data = await response.json();

        if (!response.ok) {

            alert(data.msg || "Unable to pick item.");

            if (button) {
                button.disabled = false;
                button.textContent = "📦 Pick Item";
            }

            return false;
        }

        // Successfully updated in MySQL
        alert("Item picked successfully!");

        // Fetch latest database data
        await getAssignedItems();

        // Automatically open Picked Items section
        const pickedNav = document.querySelectorAll(".tags strong")[1];

        showSection("picked-section", pickedNav);
        return true;

    } catch (error) {

        console.error("Pick item error:", error);

        alert("Server connection failed. Item was not picked.");

        if (button) {
            button.disabled = false;
            button.textContent = "📦 Pick Item";
        }
        return false;
    }
}

// ==========================================
// RENDER PICKED ITEMS
// ==========================================

function renderPickedItems() {

    pickedContainer.innerHTML = "";

    const pickedQuery = (document.getElementById("pickedSearchInput")?.value || "").trim().toLowerCase();
    const statusFilter = document.getElementById("pickedStatusFilter")?.value || "All";

    // Items already picked from the database (excluding active return requests)
    const allPicked = assignedItems.filter(item =>
        item.delivery_status &&
        item.delivery_status !== "Assigned" &&
        item.delivery_status !== "Return Requested"
    );

    // Update count
    if (pickedCount) {
        pickedCount.textContent = allPicked.length;
    }

    const picked = allPicked.filter(item => {
        const matchesStatus = statusFilter === "All" || item.delivery_status === statusFilter;
        if (!matchesStatus) return false;
        if (!pickedQuery) return true;
        return (
            String(item.order_id || "").toLowerCase().includes(pickedQuery) ||
            String(item.product_name || "").toLowerCase().includes(pickedQuery) ||
            String(item.address || "").toLowerCase().includes(pickedQuery)
        );
    });

    if (picked.length === 0) {

        pickedContainer.innerHTML = `
            <div class="alert alert-info">
                You haven't picked any items yet.
            </div>
        `;
        renderAgentPagination("picked-pagination", 1, 0, () => {});

        return;
    }

    const totalPickedPages = Math.max(1, Math.ceil(picked.length / AGENT_PAGE_SIZE));
    if (pickedPage > totalPickedPages) pickedPage = totalPickedPages;
    if (pickedPage < 1) pickedPage = 1;
    const pickedStartIdx = (pickedPage - 1) * AGENT_PAGE_SIZE;
    const pagedPicked = picked.slice(pickedStartIdx, pickedStartIdx + AGENT_PAGE_SIZE);

    const wrapper = document.createElement("div");
    wrapper.className = "card shadow-sm p-3";
    wrapper.innerHTML = `
        <div class="table-responsive">
            <table class="table table-bordered table-hover align-middle text-center mb-0 agent-table">
                <thead>
                    <tr>
                        <th>Order ID</th>
                        <th>Image</th>
                        <th>Product Name</th>
                        <th>Address</th>
                        <th>Picked Date</th>
                        <th>Expected Delivery</th>
                        <th>Updated Date</th>
                        <th>Current Status</th>
                        <th>Update Status</th>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        </div>
    `;

    const tbody = wrapper.querySelector("tbody");

    pagedPicked.forEach(item => {

        // Status badge color
        let statusColor = "primary";

        if (item.delivery_status === "Delivered") {
            statusColor = "success";
        }
        else if (item.delivery_status === "Can't Reach Customer") {
            statusColor = "warning text-dark";
        }
        else if (item.delivery_status === "Returned") {
            statusColor = "danger";
        }
        else if (item.delivery_status === "Out for Delivery") {
            statusColor = "primary";
        }

        // Format picked date (date only)
        let pickedDate = "-";
        if (item.picked_at) {
            pickedDate = new Date(item.picked_at).toLocaleDateString();
        }

        // Format updated date (date only)
        let updatedDate = "-";
        if (item.status_updated_at) {
            updatedDate = new Date(item.status_updated_at).toLocaleDateString();
        }

        const row = document.createElement("tr");
        row.innerHTML = `
            <td class="fw-semibold">#${escapeHTML(item.order_id)}</td>
            <td>
                <img
                    src="${escapeHTML(normalizeAgentMediaUrl(item.prod_path || ""))}"
                    class="table-thumb"
                    alt="Product"
                    onerror="this.style.display='none'">
            </td>
            <td class="fw-semibold">${escapeHTML(item.product_name)}</td>
            <td class="text-start small" style="min-width: 180px;">${escapeHTML(item.address || "No address available")}</td>
            <td class="small">${escapeHTML(pickedDate)}</td>
            <td class="small fw-semibold text-primary">${escapeHTML(item.expected_delivery || "-")}</td>
            <td class="small">${escapeHTML(updatedDate)}</td>
            <td>
                <span class="badge bg-${statusColor} status-label">
                    ${escapeHTML(item.delivery_status)}
                </span>
            </td>
            <td style="min-width: 210px;">
                <div class="d-flex flex-column gap-2">
                    <select class="form-select form-select-sm status-select">
                        ${deliveryStatuses.map(status => `
                            <option value="${escapeHTML(status)}">
                                ${escapeHTML(status)}
                            </option>
                        `).join("")}
                    </select>
                    <button class="btn btn-outline-primary btn-sm update-btn">
                        Update Status
                    </button>
                </div>
            </td>
        `;

        const statusSelect = row.querySelector(".status-select");
        const updateButton = row.querySelector(".update-btn");

        // Set currently saved status
        statusSelect.value = item.delivery_status;

        // Update button
        updateButton.addEventListener("click", function() {
            const newStatus = statusSelect.value;

            if (newStatus === item.delivery_status) {
                alert("This status is already selected.");
                return;
            }

            updateDeliveryStatus(item, newStatus, updateButton);
        });

        tbody.appendChild(row);
    });

    pickedContainer.appendChild(wrapper);
    renderAgentPagination("picked-pagination", pickedPage, totalPickedPages, (nextPage) => {
        pickedPage = nextPage;
        renderPickedItems();
    });
}

// ==========================================
// RENDER RETURN REQUESTS
// ==========================================

function renderReturnRequests() {

    if (!returnContainer) return;

    returnContainer.innerHTML = "";

    const returnRequests = assignedItems.filter(item =>
        item.delivery_status === "Return Requested"
    );

    if (returnCount) {
        returnCount.textContent = returnRequests.length;
    }

    if (returnRequests.length === 0) {

        returnContainer.innerHTML = `
            <div class="alert alert-info">
                No return requests yet.
            </div>
        `;

        return;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "card shadow-sm p-3";
    wrapper.innerHTML = `
        <div class="table-responsive">
            <table class="table table-bordered table-hover align-middle text-center mb-0 agent-table">
                <thead>
                    <tr>
                        <th>Order ID</th>
                        <th>Image</th>
                        <th>Product Name</th>
                        <th>Customer</th>
                        <th>Phone</th>
                        <th>Address</th>
                        <th>Return Reason</th>
                        <th>Requested Date</th>
                        <th>Status</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        </div>
    `;

    const tbody = wrapper.querySelector("tbody");

    returnRequests.forEach(item => {

        const addressParts = [
            item.address,
            item.customer_city,
            item.customer_pincode
        ].filter(Boolean);
        const fullAddress = addressParts.join(", ");

        const requestedDate = item.status_updated_at
            ? new Date(item.status_updated_at).toLocaleDateString()
            : "-";

        const row = document.createElement("tr");
        row.innerHTML = `
            <td class="fw-semibold">#${escapeHTML(item.order_id)}</td>
            <td>
                <img
                    src="${escapeHTML(normalizeAgentMediaUrl(item.prod_path || ""))}"
                    class="table-thumb"
                    alt="Product"
                    onerror="this.style.display='none'">
            </td>
            <td class="fw-semibold">${escapeHTML(item.product_name)}</td>
            <td>${escapeHTML(item.customer_name || "Customer")}</td>
            <td class="small">
                ${item.customer_phone
                    ? `<a href="tel:${escapeHTML(item.customer_phone)}" class="text-decoration-none fw-semibold">${escapeHTML(item.customer_phone)}</a>`
                    : "-"}
            </td>
            <td class="text-start small" style="min-width: 180px;">${escapeHTML(fullAddress || "No address available")}</td>
            <td class="text-start small" style="min-width: 150px;">${escapeHTML(item.return_reason || "Not specified")}</td>
            <td class="small">${escapeHTML(requestedDate)}</td>
            <td><span class="badge bg-danger status-label">Return Requested</span></td>
            <td>
                <button class="btn btn-outline-primary btn-sm px-3 mark-returned-btn">
                    Mark as Returned
                </button>
            </td>
        `;

        const markReturnedBtn = row.querySelector(".mark-returned-btn");
        markReturnedBtn.addEventListener("click", function() {
            updateDeliveryStatus(item, "Returned", markReturnedBtn);
        });

        tbody.appendChild(row);
    });

    returnContainer.appendChild(wrapper);
}

// ==========================================
// UPDATE DELIVERY STATUS - UPDATE DATABASE
// ==========================================

async function updateDeliveryStatus(item, newStatus, button) {

    if (!deliveryStatuses.includes(newStatus)) {
        alert("Invalid delivery status.");
        return;
    }

    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = "Updating...";

    try {

        const response = await fetch(
            `${API}/agent/updateDeliveryStatus`,
            {
                method: "PUT",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    order_id: item.order_id,
                    product_name: item.product_name,
                    agent_name: agentName,
                    status: newStatus
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {

            alert(data.msg || "Status update failed.");

            button.disabled = false;
            button.textContent = originalText;

            await getAssignedItems();

            return;
        }

        // Status saved successfully in database
        alert("Delivery status updated to: " + newStatus);

        // Refresh all items from MySQL
        await getAssignedItems();

    } catch (error) {

        console.error("Status update error:", error);

        alert("Server connection failed.");

        button.disabled = false;
        button.textContent = originalText;

        await getAssignedItems();
    }
}

// ==========================================
// AGENT NOTIFICATIONS - ASSIGNED ITEMS
// ==========================================

const agentNotificationDropdown =
    document.getElementById("agentNotificationDropdown");

const agentNotificationCount =
    document.getElementById("agentNotificationCount");

const agentNotificationList =
    document.getElementById("agentNotificationList");

let agentNotifications = [];
let agentNotificationOpen = false;


// ==========================================
// LOAD AGENT NOTIFICATIONS
// ==========================================

async function loadAgentNotifications(markAsSeen = false) {

    if (!agentEmail) return;

    try {

        const response = await fetch(
            `${API}/notifications?email=${encodeURIComponent(agentEmail)}`
        );

        if (!response.ok) {
            throw new Error("Failed to fetch notifications");
        }

        const data = await response.json();

        agentNotifications = data;

        updateAgentNotificationCount(data.length);

        displayAgentNotifications(data);

        // Mark notifications as seen when opening bell
        if (markAsSeen && data.length > 0) {

            const notificationIds = data.map(notification => notification.id);

            const seenResponse = await fetch(
                `${API}/notifications/markSeen`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        email: agentEmail,
                        notificationIds: notificationIds
                    })
                }
            );

            if (!seenResponse.ok) {
                console.error("Unable to mark notifications as seen");
                return;
            }

            updateAgentNotificationCount(0);
        }

    } catch (error) {

        console.error("Agent notification error:", error);

    }
}


// ==========================================
// UPDATE NOTIFICATION COUNT
// ==========================================

function updateAgentNotificationCount(count) {

    if (!agentNotificationCount) return;

    if (count > 0) {

        agentNotificationCount.textContent =
            count > 99 ? "99+" : count;

        agentNotificationCount.style.display = "flex";

    } else {

        agentNotificationCount.style.display = "none";

    }

}


// ==========================================
// DISPLAY NOTIFICATIONS
// ==========================================

function displayAgentNotifications(data) {

    if (!agentNotificationList) return;

    if (!data || data.length === 0) {

        agentNotificationList.innerHTML = `
            <p class="no-agent-notifications">
                No new notifications
            </p>
        `;

        return;
    }

    agentNotificationList.innerHTML = "";

    data.forEach(notification => {

        const date = notification.created_at
            ? new Date(notification.created_at).toLocaleString()
            : "";

        const isReturnRequest = String(notification.status || "")
            .toLowerCase()
            .includes("return");

        const iconName = isReturnRequest
            ? "assignment_return"
            : "assignment_turned_in";

        const iconColor = isReturnRequest ? "#ff9800" : "#4caf50";

        const titleText = isReturnRequest ? "Return Request" : "New Assignment";

        const item = document.createElement("div");

        item.className = "agent-notification-item";

        item.innerHTML = `
            <span class="material-symbols-outlined notification-symbol"
                  style="color:${iconColor};">
                ${iconName}
            </span>

            <div class="agent-notification-text">

                <strong>${titleText}</strong>

                <p></p>

                <small>${escapeHTML(date)}</small>

            </div>
        `;

        // Safely insert notification message
        item.querySelector("p").textContent =
            notification.message || notification.product_name || "New item assigned";

        agentNotificationList.appendChild(item);

    });

}


// ==========================================
// OPEN / CLOSE NOTIFICATION DROPDOWN
// ==========================================

async function toggleAgentNotifications() {

    if (!agentNotificationDropdown) return;

    agentNotificationOpen = !agentNotificationOpen;

    if (agentNotificationOpen) {

        agentNotificationDropdown.classList.add("show");

        // Fetch notifications and mark as seen
        await loadAgentNotifications(true);

    } else {

        agentNotificationDropdown.classList.remove("show");

    }

}


// ==========================================
// CLOSE WHEN CLICKING OUTSIDE
// ==========================================

document.addEventListener("click", function(event) {

    const wrapper = document.getElementById("agentNotificationWrapper");

    if (wrapper && !wrapper.contains(event.target)) {

        agentNotificationOpen = false;

        agentNotificationDropdown?.classList.remove("show");

    }

});


// ==========================================
// INITIAL LOAD
// ==========================================

loadAgentNotifications(false);


// Refresh notifications and items every 30 seconds
setInterval(() => {

    if (!agentNotificationOpen) {
        loadAgentNotifications(false);
        getAssignedItems(true);
    }

}, 30000);

// ==========================================
// DARK / BRIGHT MODE
// ==========================================

function applyTheme(theme) {

    document.body.classList.toggle("dark-mode", theme === "dark");

    const themeIcon = document.getElementById("themeIcon");

    if (themeIcon) {
        themeIcon.textContent =
            theme === "dark" ? "light_mode" : "dark_mode";
    }

    // Save theme preference
    localStorage.setItem("dashboardTheme", theme);
}


// Toggle theme
function toggleTheme() {

    const isDark = document.body.classList.contains("dark-mode");

    applyTheme(isDark ? "bright" : "dark");
}


// Load saved theme when dashboard opens
function loadTheme() {

    const savedTheme = localStorage.getItem("dashboardTheme") || "bright";

    applyTheme(savedTheme);
}
// ==========================================
// INITIALIZE DASHBOARD
// ==========================================

loadTheme();
loadProfile();
getAssignedItems();