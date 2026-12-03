
console.log("Agent Dashboard loaded");

// ==========================================
// DOM ELEMENTS
// ==========================================

const assignedContainer = document.getElementById("assigned-items");
const pickedContainer = document.getElementById("picked-items");
const pickedCount = document.getElementById("picked-count");

// ==========================================
// AGENT DETAILS
// ==========================================

const agentName = localStorage.getItem("name");
const agentEmail = localStorage.getItem("email");
const businessName = localStorage.getItem("businessName");

const API = "http://localhost:5000";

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

// ==========================================
// GET ASSIGNED ITEMS FROM DATABASE
// ==========================================

async function getAssignedItems() {

    if (!agentName) {
        assignedContainer.innerHTML = `
            <div class="col-12">
                <div class="alert alert-danger">
                    Agent session not found. Please login again.
                </div>
            </div>
        `;
        return;
    }

    assignedContainer.innerHTML = `
        <div class="col-12">
            <p>Loading assigned items...</p>
        </div>
    `;

    try {

        const response = await fetch(
            `${API}/agent/myAssignedItems?name=${encodeURIComponent(agentName)}`
        );

        const data = await response.json();

        if (!response.ok || !Array.isArray(data)) {

            assignedContainer.innerHTML = `
                <div class="col-12">
                    <div class="alert alert-danger">
                        Unable to load assigned items.
                    </div>
                </div>
            `;

            console.error("API error:", data);
            return;
        }

        // Data fetched from MySQL
        assignedItems = data;

        // Render both sections
        renderAssignedItems();
        renderPickedItems();

    } catch (error) {

        console.error("Error loading assigned items:", error);

        assignedContainer.innerHTML = `
            <div class="col-12">
                <div class="alert alert-danger">
                    Server connection failed. Please try again.
                </div>
            </div>
        `;
    }
}

// ==========================================
// RENDER ASSIGNED ITEMS
// ==========================================

function renderAssignedItems() {

    assignedContainer.innerHTML = "";

    // Only items which are not picked yet
    const availableItems = assignedItems.filter(item =>
        !item.delivery_status || item.delivery_status === "Assigned"
    );

    if (availableItems.length === 0) {

        assignedContainer.innerHTML = `
            <div class="col-12">
                <div class="alert alert-info">
                    No assigned items available.
                </div>
            </div>
        `;

        return;
    }

    availableItems.forEach(item => {

        const card = document.createElement("div");
        card.className = "col-md-4";

        card.innerHTML = `
            <div class="card item-card h-100 p-3 shadow-sm">

                <div class="d-flex justify-content-center">
                    <img
                        src="${API}/${escapeHTML(item.prod_path || "")}"
                        class="item-image"
                        alt="Product"
                        onerror="this.style.display='none'">
                </div>

                <h5 class="text-center mt-3">
                    ${escapeHTML(item.product_name)}
                </h5>

                <hr>

                <p>
                    <strong>Order ID:</strong>
                    ${escapeHTML(item.order_id)}
                </p>

                <p>
                    <strong>Address:</strong>
                    ${escapeHTML(item.address || "No address available")}
                </p>

                <p>
                    <strong>Status:</strong>
                    <span class="badge bg-secondary">
                        Assigned
                    </span>
                </p>

               <button class="btn btn-primary w-100 pick-btn">
    📦 Pick Item
</button>

            </div>
        `;

        // Pick button
        const pickButton = card.querySelector(".pick-btn");

        pickButton.addEventListener("click", function() {
            pickItem(item, pickButton);
        });

        assignedContainer.appendChild(card);
    });
}

// ==========================================
// PICK ITEM - UPDATE DATABASE
// ==========================================

async function pickItem(item, button) {

    // Prevent multiple clicks
    button.disabled = true;
    button.textContent = "Picking...";

    try {

        const response = await fetch(`${API}/agent/pickItem`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                order_id: item.order_id,
                product_name: item.product_name,
                agent_name: agentName
            })
        });

        const data = await response.json();

        if (!response.ok) {

            alert(data.msg || "Unable to pick item.");

            button.disabled = false;
            button.textContent = "Pick Item";

            return;
        }

        // Successfully updated in MySQL
        alert("Item picked successfully!");

        // Fetch latest database data
        await getAssignedItems();

        // Automatically open Picked Items section
        const pickedNav = document.querySelectorAll(".tags strong")[1];

        showSection("picked-section", pickedNav);

    } catch (error) {

        console.error("Pick item error:", error);

        alert("Server connection failed. Item was not picked.");

        button.disabled = false;
        button.textContent = "Pick Item";
    }
}

// ==========================================
// RENDER PICKED ITEMS
// ==========================================

function renderPickedItems() {

    pickedContainer.innerHTML = "";

    // Items already picked from the database
    const picked = assignedItems.filter(item =>
        item.delivery_status &&
        item.delivery_status !== "Assigned"
    );

    // Update count
    if (pickedCount) {
        pickedCount.textContent = picked.length;
    }

    if (picked.length === 0) {

        pickedContainer.innerHTML = `
            <div class="col-12">
                <div class="alert alert-info">
                    You haven't picked any items yet.
                </div>
            </div>
        `;

        return;
    }

    picked.forEach(item => {

        const card = document.createElement("div");
        card.className = "col-md-4";

        // Status badge color
        let statusColor = "primary";

        if (item.delivery_status === "Delivered") {
            statusColor = "success";
        }
        else if (item.delivery_status === "Can't Reach Customer") {
            statusColor = "warning";
        }
        else if (item.delivery_status === "Returned") {
            statusColor = "danger";
        }
        else if (item.delivery_status === "Out for Delivery") {
            statusColor = "primary";
        }

        // Format picked date
        let pickedDate = "-";

        if (item.picked_at) {
            pickedDate = new Date(item.picked_at).toLocaleString();
        }

        // Format updated date
        let updatedDate = "-";

        if (item.status_updated_at) {
            updatedDate = new Date(item.status_updated_at).toLocaleString();
        }

        card.innerHTML = `
            <div class="card item-card h-100 p-3 shadow-sm">

                <div class="d-flex justify-content-center">
                    <img
                        src="${API}/${escapeHTML(item.prod_path || "")}"
                        class="item-image"
                        alt="Product"
                        onerror="this.style.display='none'">
                </div>

                <h5 class="text-center mt-3">
                    ${escapeHTML(item.product_name)}
                </h5>

                <hr>

                <p>
                    <strong>Order ID:</strong>
                    ${escapeHTML(item.order_id)}
                </p>

                <p>
                    <strong>Address:</strong>
                    ${escapeHTML(item.address || "No address available")}
                </p>

                <p>
                    <strong>Picked At:</strong>
                    ${escapeHTML(pickedDate)}
                </p>

                <p>
                    <strong>Last Updated:</strong>
                    ${escapeHTML(updatedDate)}
                </p>

                <p>
                    <strong>Current Status:</strong>
                    <span class="badge bg-${statusColor} status-label">
                        ${escapeHTML(item.delivery_status)}
                    </span>
                </p>

                <label class="form-label fw-bold">
                    Update Delivery Status
                </label>

                <select class="form-select status-select">
                    ${deliveryStatuses.map(status => `
                        <option value="${escapeHTML(status)}">
                            ${escapeHTML(status)}
                        </option>
                    `).join("")}
                </select>

                <button class="btn btn-outline-primary mt-2 update-btn">
                    Update Status
                </button>

            </div>
        `;

        const statusSelect = card.querySelector(".status-select");
        const updateButton = card.querySelector(".update-btn");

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

        pickedContainer.appendChild(card);
    });
}

// ==========================================
// UPDATE DELIVERY STATUS - UPDATE DATABASE
// ==========================================

async function updateDeliveryStatus(item, newStatus, button) {

    if (!deliveryStatuses.includes(newStatus)) {
        alert("Invalid delivery status.");
        return;
    }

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
            button.textContent = "Update Status";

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
        button.textContent = "Update Status";

        await getAssignedItems();
    }
}

// ==========================================
// INITIALIZE DASHBOARD
// ==========================================

loadProfile();

getAssignedItems();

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

        const item = document.createElement("div");

        item.className = "agent-notification-item";

        item.innerHTML = `
            <span class="material-symbols-outlined notification-symbol"
                  style="color:#4caf50;">
                assignment_turned_in
            </span>

            <div class="agent-notification-text">

                <strong>New Assignment</strong>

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


// Refresh notifications every 30 seconds
setInterval(() => {

    if (!agentNotificationOpen) {
        loadAgentNotifications(false);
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