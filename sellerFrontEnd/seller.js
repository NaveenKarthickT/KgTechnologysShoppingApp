
// =====================================================
// COMMON NAVIGATION - SINGLE PAGE
// =====================================================

function showSection(sectionId) {
    document.querySelectorAll(".seller-section").forEach(section => {
        section.classList.remove("active");
    });

    const section = document.getElementById(sectionId);
    if (section) section.classList.add("active");

    document.getElementById("userPopup")?.classList.remove("show");

    if (sectionId === "products-section") displayProducts();
    if (sectionId === "orders-section") getRecentOrders();
    if (sectionId === "assigned-section") loadAssignedItems();
}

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
    logoElement.src = `http://localhost:5000/images/${businessLogo}`;
    logoElement.style.display = "inline-block";
}

const profilePhoto = localStorage.getItem("profilePhoto");
const profilePhotoElement = document.getElementById("seller-profile-photo");
const defaultProfileIcon = document.getElementById("default-profile-icon");

if (profilePhoto && profilePhotoElement) {
    profilePhotoElement.src = `http://localhost:5000/images/${profilePhoto}`;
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
            `http://localhost:5000/seller/uname?email=${encodeURIComponent(email)}`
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
        url = `http://localhost:5000/seller/oosCount?email=${encodeURIComponent(email)}`;
    } else if (type === "low") {
        title.textContent = "Low Stock Products";
        url = `http://localhost:5000/seller/lowCount?email=${encodeURIComponent(email)}`;
    } else if (type === "available") {
        title.textContent = "Available Products";
        url = `http://localhost:5000/seller/availableCount?email=${encodeURIComponent(email)}`;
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
            `http://localhost:5000/seller/addQuantity?email=${encodeURIComponent(email)}&id=${productId}&quan=${quantity}`
        );

        const data = await response.json();

        if (!response.ok) {
            alert(data.msg || "Unable to add quantity");
            return;
        }

        alert(data.msg || "Quantity added successfully");
        input.value = "";

        await loadStockCounts();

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
            `http://localhost:5000/seller/${endpoint}?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) throw new Error("Revenue fetch failed");

        const data = await response.json();
        const total = data.reduce((sum, item) => sum + Number(item.price || 0), 0);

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
        const [outResponse, lowResponse, availResponse] = await Promise.all([
            fetch(`http://localhost:5000/seller/oosCount?email=${encodeURIComponent(email)}`),
            fetch(`http://localhost:5000/seller/lowCount?email=${encodeURIComponent(email)}`),
            fetch(`http://localhost:5000/seller/availableCount?email=${encodeURIComponent(email)}`)
        ]);

        const [outData, lowData, availData] = await Promise.all([
            outResponse.json(),
            lowResponse.json(),
            availResponse.json()
        ]);

        document.getElementById("oosCount").textContent =
            Array.isArray(outData) ? outData.length : 0;

        document.getElementById("lowCount").textContent =
            Array.isArray(lowData) ? lowData.length : 0;

        document.getElementById("availCount").textContent =
            Array.isArray(availData) ? availData.length : 0;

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
            `http://localhost:5000/seller/topSellingProducts?email=${encodeURIComponent(email)}`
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
            `http://localhost:5000/seller/prodReport?email=${encodeURIComponent(email)}`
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
        tbody.innerHTML = `<tr><td colspan="4">No products found</td></tr>`;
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

        tbody.innerHTML += `
            <tr>
                <td>${serialNumber}</td>
                <td>${product.name}</td>
                <td>₹${product.price}</td>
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
            `http://localhost:5000/seller/chartRevenue?email=${encodeURIComponent(email)}`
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
            `http://localhost:5000/seller/topSellingProducts?email=${encodeURIComponent(email)}`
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

async function addproducts() {
    const prodname = document.getElementById("productName").value.trim();
    const price = document.getElementById("price").value.trim();
    const description = document.getElementById("description").value.trim();
    const imageFile = document.getElementById("image").files[0];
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

    if (!imageFile) showError("img-errmsg", "! Please upload a product image");

    if (invalid) return;

    const email = localStorage.getItem("email");
    const formData = new FormData();

    formData.append("prodname", prodname);
    formData.append("price", price);
    formData.append("description", description);
    formData.append("image", imageFile);
    formData.append("email", email);
    formData.append("discount", discount === "" ? 0 : discount);
    formData.append("availQuan", availQuan);

    try {
        const response = await fetch("http://localhost:5000/uploadphotos", {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.msg || "Failed to add product");
            return;
        }

        alert(data.msg || "Product added successfully");
        document.getElementById("productForm").reset();

        await loadProductReport();
        await loadStockCounts();
        await loadTopSellingProducts();

    } catch (error) {
        console.error("Add product error:", error);
        alert("Unable to connect to the server");
    }
}

// =====================================================
// VIEW PRODUCTS / EDIT PRODUCTS
// =====================================================

async function displayProducts() {
    const email = localStorage.getItem("email");
    const table = document.getElementById("product-table");

    table.innerHTML = "";

    try {
        const response = await fetch(
            `http://localhost:5000/seller/products?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) throw new Error("Failed to load products");

        const data = await response.json();

        const assignedResponse = await fetch(
            `http://localhost:5000/agent/assigneditems?email=${encodeURIComponent(email)}`
        );

        const assignedData = await assignedResponse.json();

        if (!assignedResponse.ok || !Array.isArray(assignedData)) {
            throw new Error("Assigned items API failed");
        }

        const assignedNames = assignedData.map(item =>
            String(item.product_name || "").toLowerCase()
        );

        const unassignedProducts = data.filter(product =>
            !assignedNames.includes(String(product.name || "").toLowerCase())
        );

        if (!unassignedProducts.length) {
            table.innerHTML = `
                <tr><td colspan="6" class="text-center">All products are assigned</td></tr>
            `;
            return;
        }

        unassignedProducts.forEach(product => {
            const row = document.createElement("tr");

            let availability = "";
            if (product.available_quantity == 0) {
                availability = '<span class="text-danger">Out of stock</span>';
            } else if (product.available_quantity < 6) {
                availability = '<span class="text-warning">Low stock</span>';
            } else {
                availability = '<span class="text-success">Stock available</span>';
            }

            row.innerHTML = `
                <td><img src="http://localhost:5000/${product.path}" width="70" height="70" style="object-fit:cover"></td>
                <td>${product.name}</td>
                <td>₹${product.price}</td>
                <td>${product.available_quantity}</td>
                <td>${availability}</td>
                <td>
                    <button class="btn btn-primary btn-sm"
                        data-description="${encodeURIComponent(product.description || "")}"
                        data-product-name="${encodeURIComponent(product.name)}"
                        onclick="edit(this)">Edit</button>
                </td>
            `;

            table.appendChild(row);
        });
    } catch (error) {
        console.error("View products error:", error);
        table.innerHTML = `<tr><td colspan="6">Unable to load products</td></tr>`;
    }
}

let selectedProductName = "";

function edit(button) {
    const row = button.closest("tr");
    const popup = document.getElementById("popup");

    selectedProductName = decodeURIComponent(button.dataset.productName || row.cells[1].textContent);

    const price = row.cells[2].textContent.replace("₹", "").trim();
    const quantity = row.cells[3].textContent.trim();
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
        const response = await fetch("http://localhost:5000/editProducts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                changedProdName,
                changedDes,
                changedPrice,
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
            `http://localhost:5000/checkAddressSeller?email=${encodeURIComponent(email)}`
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
                    <img src="http://localhost:5000/${product.path}" alt="Product">
                    <h5>Order By: <span class="text-secondary">${product.names}, ${product.address}</span></h5>
                    <button class="btn btn-primary"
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

async function search() {
    const sdate = document.getElementById("Start-Date").value;
    const edate = document.getElementById("End-Date").value;
    const fresult = document.getElementById("filter-result");
    const email = localStorage.getItem("email");
    const ferr = document.getElementById("filter-err");
    const rcontent = document.getElementById("report-content");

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
            url = `http://localhost:5000/seller/Filterorderstart?email=${encodeURIComponent(email)}&startDate=${encodeURIComponent(sdate)}`;
        } else {
            url = `http://localhost:5000/seller/Filterorder?email=${encodeURIComponent(email)}&startDate=${encodeURIComponent(sdate)}&endDate=${encodeURIComponent(edate)}`;
        }

        const response = await fetch(url);
        const data = await response.json();

        fresult.innerHTML = "";

        if (!Array.isArray(data) || data.length === 0) {
            ferr.textContent = "No Matched Result !!";
            ferr.style.display = "block";
            rcontent.style.display = "none";
            return;
        }

        ferr.style.display = "none";
        rcontent.style.display = "block";

        data.forEach(order => {
            fresult.innerHTML += `
                <tr>
                    <td>${order.id}</td>
                    <td>${order.productname}</td>
                    <td>${order.quantity}</td>
                    <td>${order.price}</td>
                    <td>${order.date ? order.date.split("T")[0] : ""}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error("Order report error:", error);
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
            `http://localhost:5000/agent/assigneditems?email=${encodeURIComponent(email)}`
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
                        Edit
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
                <td>${item.order_id}</td>
                <td>${item.product_name}</td>
                <td class="agent-name">${item.agent_name}</td>
                <td>₹${item.price}</td>
                <td>${item.address}</td>
                <td>
                    <img src="http://localhost:5000/${item.path}"
                        width="60"
                        height="60"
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

    const response = await fetch("http://localhost:5000/agent/allUser");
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
                "http://localhost:5000/agent/updateAssignedAgent",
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
        const response = await fetch("http://localhost:5000/agent/assignitems", {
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
            `http://localhost:5000/updateStatus?email=${encodeURIComponent(uemail)}&prod=${encodeURIComponent(productName)}`
        );

        alert(data.msg || "Agent assigned successfully");

        closeAgentList();

        await getRecentOrders();
        await displayProducts();
        await loadAssignedItems();
        await loadStockCounts();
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
            `http://localhost:5000/seller/user?email=${encodeURIComponent(email)}`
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
            profilePreview.src = `http://localhost:5000/images/${data.profile_photo}`;
            profilePreview.style.display = "block";
        } else {
            profilePreview.src = "";
            profilePreview.style.display = "none";
        }

        if (data.business_logo) {
            logoPreview.src = `http://localhost:5000/images/${data.business_logo}`;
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
    const formData = new FormData();

    formData.append("email", email);
    formData.append("business_name", document.getElementById("updateBusinessName").value);
    formData.append("phone", document.getElementById("updatePhone").value);

    const profilePhotoFile = document.getElementById("updateProfilePhoto").files[0];
    const businessLogoFile = document.getElementById("updateBusinessLogo").files[0];

    if (profilePhotoFile) formData.append("profilePhoto", profilePhotoFile);
    if (businessLogoFile) formData.append("logo", businessLogoFile);

    message.textContent = "Updating profile...";
    message.className = "text-secondary mt-2";

    try {
        const response = await fetch("http://localhost:5000/seller/updateProfile", {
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
            profilePhotoElement.src = `http://localhost:5000/images/${data.profile_photo}`;
            profilePhotoElement.style.display = "block";
            defaultProfileIcon.style.display = "none";
        }

        if (data.business_logo) {
            logoElement.src = `http://localhost:5000/images/${data.business_logo}`;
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
            `http://localhost:5000/notifications?email=${encodeURIComponent(sellerNotificationEmail)}`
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
                "http://localhost:5000/notifications/markSeen",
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