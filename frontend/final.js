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

// =========================================
// LOGIN.JS - PRODUCTS, WISHLIST AND CART
// =========================================

console.log("login.js");

const count = document.getElementById("count");

const email = localStorage.getItem("email");

let actualcount;

let productsData = [];

let wishlistIds = new Set();

let selectedProduct = null;

const productSection = document.getElementById("productSection");

const wishlistSection = document.getElementById("wishlistSection");

const cartSection = document.getElementById("cartSection");

const wishlistContainer = document.getElementById("wishlistContainer");

const cartContainer = document.getElementById("cartContainer");

const receivedUsername = localStorage.getItem("username");

const receivedEmail = localStorage.getItem("email");

function isGuestUser() {
    return !localStorage.getItem("email");
}

function getGuestCart() {
    try {
        const parsed = JSON.parse(localStorage.getItem("guestCart") || "[]");
        return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
        return [];
    }
}

function saveGuestCart(items) {
    localStorage.setItem("guestCart", JSON.stringify(Array.isArray(items) ? items : []));
}

function openGuestAuthModal(message) {
    const modal = document.getElementById("guestAuthModal");
    const msgEl = document.getElementById("guestAuthModalMsg");
    if (msgEl && message) msgEl.textContent = message;
    if (modal) {
        modal.classList.add("show");
    } else {
        window.location.href = "index.html";
    }
}

function closeGuestAuthModal() {
    document.getElementById("guestAuthModal")?.classList.remove("show");
}

function goToLoginFromGuest(mode = "login") {
    localStorage.removeItem("guestMode");
    if (mode === "register") {
        localStorage.setItem("openRegister", "true");
    }
    window.location.href = "index.html";
}

function initGuestModeUI() {
    const isGuest = isGuestUser();
    const banner = document.getElementById("guestWelcomeBanner");
    if (banner) banner.style.display = isGuest ? "block" : "none";

    const guestSignIn = document.getElementById("guestSignInMenuOption");
    const resetOpt = document.getElementById("resetPassMenuOption");
    const profileOpt = document.getElementById("profileChangesMenuOption");
    const divider = document.getElementById("accountMenuDivider");
    const logoutOpt = document.getElementById("logoutMenuOption");

    if (guestSignIn) guestSignIn.style.display = isGuest ? "flex" : "none";
    if (resetOpt) resetOpt.style.display = isGuest ? "none" : "flex";
    if (profileOpt) profileOpt.style.display = isGuest ? "none" : "flex";
    if (divider) divider.style.display = isGuest ? "none" : "block";
    if (logoutOpt) logoutOpt.style.display = isGuest ? "none" : "flex";
}

function normalizeAssetUrl(path) {
    if (!path) return "";
    const cleaned = String(path).replace(/\\/g, "/").replace(/^\/+/, "");
    return `${API_BASE_URL}/${cleaned}`;
}

function setActiveNav(activeId) {
    ["navWishlist", "navCart", "navOrders"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle("active-nav", id === activeId);
    });
}

// =========================================
// COMMON MESSAGE
// =========================================

function showCartMessage(message, success) {

    const msgBox = document.getElementById("msg-box");

    msgBox.style.backgroundColor = success
        ? "rgb(44, 58, 44)"
        : "red";

    msgBox.style.display = "block";

    msgBox.textContent = message;

    setTimeout(() => {

        msgBox.style.display = "none";

    }, 2000);

}

// =========================================
// CART COUNT
// =========================================

async function getCartCount() {

    if (isGuestUser()) {
        const guestCart = getGuestCart();
        actualcount = guestCart.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
        if (actualcount <= 0) {
            count.style.display = "none";
        } else {
            count.textContent = actualcount;
            count.style.display = "block";
        }
        localStorage.setItem("actualCount", actualcount);
        return;
    }

    try {

        const response = await fetch(
            `${API_BASE_URL}/user?email=${encodeURIComponent(receivedEmail)}`
        );

        const data = await response.json();

        if (!response.ok) {

            console.log(data.msg);

            return;

        }

        actualcount = Number(data.cartCount) || 0;

        if (actualcount <= 0) {

            count.style.display = "none";

        } else {

            count.textContent = actualcount;

            count.style.display = "block";

        }

        localStorage.setItem("actualCount", actualcount);

    } catch (error) {

        console.error("Cart count error:", error);

    }

}

getCartCount();

// =========================================
// USERNAME
// =========================================

document.addEventListener("DOMContentLoaded", () => {

    const usernameElement = document.getElementById("username");

    if (usernameElement) {

        usernameElement.textContent = receivedUsername || "Guest";

    }

    initGuestModeUI();

});

// =========================================
// PRODUCT QUANTITY
// =========================================

function addQuan(btn) {

    const stepper = btn.closest(".qty-stepper");
    if (stepper && stepper.classList.contains("disabled")) return;

    const input = btn.parentElement.querySelector("input");
    if (input.disabled) return;

    input.value = Number(input.value) + 1;

}

function delQuan(btn) {

    const stepper = btn.closest(".qty-stepper");
    if (stepper && stepper.classList.contains("disabled")) return;

    const input = btn.parentElement.querySelector("input");
    if (input.disabled) return;

    if (Number(input.value) > 1) {

        input.value = Number(input.value) - 1;

    }

}

// =========================================
// PRODUCT SEARCH + PRICE FILTER
// =========================================

const search = document.getElementById("search");
let activeQuickProductFilter = "all";

function setQuickProductFilter(filterKey, btnEl) {
    activeQuickProductFilter = filterKey || "all";
    document.querySelectorAll(".store-filter-chip").forEach(chip => {
        chip.classList.toggle("active", chip.dataset.filter === activeQuickProductFilter);
    });
    applyProductFilters();
}

function getEffectiveDealPrice(product) {
    const price = Number(product?.price) || 0;
    const discount = Number(product?.discount) || 0;
    return price - (price * discount / 100);
}

function renderFilteredProductGrid(list) {
    const container = document.getElementById("container");
    if (!container) return;
    container.innerHTML = "";

    list.forEach(product => {
        const divouter = document.createElement("div");
        const divinner = document.createElement("div");
        divouter.className = "col-12 col-sm-6 col-lg-4 col-xl-3 mb-4";
        divinner.className = "product-card";

        divinner.addEventListener("click", function (event) {
            if (
                event.target.closest("button") ||
                event.target.closest(".inc") ||
                event.target.closest(".dec") ||
                event.target.closest("input") ||
                event.target.closest(".wishlist-btn")
            ) {
                return;
            }
            showProductModal(product);
        });

        const availableQty = Number(product.available_quantity) || 0;
        const isOutOfStock = availableQty <= 0;
        const productImages = getProductImages(product);
        const firstImage = productImages[0] || normalizeAssetUrl(product.path);
        const hasMultiImages = productImages.length > 1;
        const mrp = Number(product.price) || 0;
        const discountPct = Number(product.discount) || 0;
        const dealPrice = getEffectiveDealPrice(product);

        divinner.innerHTML = `
            <div class="wishlist-button-container">
                <button
                    class="wishlist-btn ${wishlistIds.has(Number(product.id)) ? "wishlisted" : ""}"
                    data-product-id="${product.id}"
                    onclick="event.stopPropagation(); toggleWishlist(${Number(product.id)}, this)"
                    title="Add to Wishlist">
                    ${wishlistIds.has(Number(product.id)) ? "♥" : "♡"}
                </button>
            </div>

            <div class="card-image-wrap">
                <img src="${firstImage}" alt="${escapeReviewHTML(product.name)}" class="card-main-img">
                ${hasMultiImages ? `
                    <button type="button" class="img-nav-btn prev" aria-label="Previous image">&#10094;</button>
                    <button type="button" class="img-nav-btn next" aria-label="Next image">&#10095;</button>
                    <span class="img-counter-badge">1/${productImages.length}</span>
                ` : ""}
            </div>

            ${discountPct > 0 ? `<span class="deal-badge-pill">-${discountPct}% Limited Deal</span>` : ""}

            <h5>${escapeReviewHTML(product.name)}</h5>

            <p class="product-card-price">
                &#8377;${dealPrice.toFixed(discountPct > 0 ? 0 : 0)}
                ${discountPct > 0 ? `<span class="price-mrp-strike">&#8377;${mrp}</span>` : ""}
            </p>

            <p class="product-card-desc">${escapeReviewHTML(product.description || "")}</p>

            <div class="product-card-rating">
                <span>⭐ ${Number(product.rating || 0).toFixed(1)}</span>
            </div>

            <div class="delivery-promise-line">
                <span class="material-symbols-outlined" style="font-size:15px;">local_shipping</span>
                <span>FREE Delivery &middot; 7-Day Returns</span>
            </div>

            <div class="qty-row text-secondary">
                <label>Quantity</label>
                <div class="qty-stepper ${isOutOfStock ? "disabled" : ""}">
                    <span class="dec" onclick="delQuan(this)">−</span>
                    <input type="number" value="${isOutOfStock ? 0 : 1}" min="${isOutOfStock ? 0 : 1}" class="quan-input" ${isOutOfStock ? "disabled" : ""}>
                    <span class="inc" onclick="addQuan(this)">+</span>
                </div>
            </div>

            <button class="btn btn-primary d-inline-flex align-items-center justify-content-center gap-1" onclick="cart(this)" ${isOutOfStock ? "disabled" : ""}>
                <span class="material-symbols-outlined" style="font-size:18px;">add_shopping_cart</span>
                <span>${isOutOfStock ? "Out of Stock" : "Add to Cart"}</span>
            </button>

            <p class="text-danger stockmsg">
                ${isOutOfStock ? "Out of Stock" : `Only ${availableQty} left in stock`}
            </p>
        `;

        divouter.appendChild(divinner);
        container.appendChild(divouter);

        if (hasMultiImages) {
            let currentImgIdx = 0;
            const cardImg = divinner.querySelector(".card-main-img");
            const counterBadge = divinner.querySelector(".img-counter-badge");
            const prevBtn = divinner.querySelector(".img-nav-btn.prev");
            const nextBtn = divinner.querySelector(".img-nav-btn.next");

            const updateCardImage = (nextIdx) => {
                currentImgIdx = (nextIdx + productImages.length) % productImages.length;
                if (cardImg) cardImg.src = productImages[currentImgIdx];
                if (counterBadge) counterBadge.textContent = `${currentImgIdx + 1}/${productImages.length}`;
            };

            prevBtn?.addEventListener("click", (e) => {
                e.stopPropagation();
                updateCardImage(currentImgIdx - 1);
            });

            nextBtn?.addEventListener("click", (e) => {
                e.stopPropagation();
                updateCardImage(currentImgIdx + 1);
            });
        }

        const stockmsg = divinner.querySelector(".stockmsg");
        stockmsg.style.display = availableQty <= 5 ? "block" : "none";
    });
}

function applyProductFilters() {
    const value = (search?.value || "").trim().toLowerCase();
    const sortVal = document.getElementById("productSortSelect")?.value || "featured";

    const aboveMatch = value.match(/above\s*\*(\d+)/);
    const belowMatch = value.match(/below\s*\*(\d+)/);
    const abovePrice = aboveMatch ? Number(aboveMatch[1]) : null;
    const belowPrice = belowMatch ? Number(belowMatch[1]) : null;

    let productName = value
        .replace(/above\s*\*\d+/g, "")
        .replace(/below\s*\*\d+/g, "")
        .trim();

    const exactPriceMatch = !aboveMatch && !belowMatch
        ? productName.match(/\b\d+\b/)
        : null;
    const exactPrice = exactPriceMatch ? Number(exactPriceMatch[0]) : null;

    if (exactPriceMatch) {
        productName = productName.replace(exactPriceMatch[0], "").trim();
    }

    let filtered = (productsData || []).filter(product => {
        const name = String(product.name || "").toLowerCase();
        const price = Number(product.price) || 0;
        const qty = Number(product.available_quantity) || 0;
        const rating = Number(product.rating) || 0;
        const discount = Number(product.discount) || 0;

        const nameMatch = productName === "" || name.includes(productName);
        let priceMatch = true;
        if (abovePrice !== null) priceMatch = price > abovePrice;
        if (belowPrice !== null) priceMatch = price < belowPrice;
        if (exactPrice !== null) priceMatch = price === exactPrice;

        let chipMatch = true;
        if (activeQuickProductFilter === "instock") chipMatch = qty > 0;
        else if (activeQuickProductFilter === "toprated") chipMatch = rating >= 4;
        else if (activeQuickProductFilter === "discounted") chipMatch = discount > 0;

        return nameMatch && priceMatch && chipMatch;
    });

    if (sortVal === "price-asc") {
        filtered = [...filtered].sort((a, b) => getEffectiveDealPrice(a) - getEffectiveDealPrice(b));
    } else if (sortVal === "price-desc") {
        filtered = [...filtered].sort((a, b) => getEffectiveDealPrice(b) - getEffectiveDealPrice(a));
    } else if (sortVal === "rating-desc") {
        filtered = [...filtered].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
    } else if (sortVal === "discount-desc") {
        filtered = [...filtered].sort((a, b) => (Number(b.discount) || 0) - (Number(a.discount) || 0));
    }

    renderFilteredProductGrid(filtered);

    const countEl = document.getElementById("productResultCount");
    if (countEl) {
        countEl.textContent = `${filtered.length} ${filtered.length === 1 ? "product" : "products"}`;
    }

    const noResultsEl = document.getElementById("noSearchResults");
    if (noResultsEl) {
        noResultsEl.style.display = (productsData.length > 0 && filtered.length === 0) ? "block" : "none";
    }

    const searchSponsoredStrip = document.getElementById("searchSponsoredStrip");
    if (searchSponsoredStrip) {
        searchSponsoredStrip.style.display = value.length > 0 ? "block" : "none";
    }
}

search.addEventListener("input", applyProductFilters);

// =========================================
// AMAZON-STYLE STOREFRONT ADVERTISEMENTS
// =========================================

let storeAdCurrentIndex = 0;
let storeAdTimer = null;

function renderStoreAdSlide(index) {
    const slides = document.querySelectorAll("#storeAdCarousel .store-ad-slide");
    const dots = document.querySelectorAll("#storeAdDots .store-ad-dot");
    if (!slides.length) return;

    storeAdCurrentIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, idx) => {
        slide.classList.toggle("active", idx === storeAdCurrentIndex);
    });
    dots.forEach((dot, idx) => {
        dot.classList.toggle("active", idx === storeAdCurrentIndex);
    });
}

function nextStoreAd() {
    renderStoreAdSlide(storeAdCurrentIndex + 1);
    restartStoreAdTimer();
}

function prevStoreAd() {
    renderStoreAdSlide(storeAdCurrentIndex - 1);
    restartStoreAdTimer();
}

function goToStoreAd(index) {
    renderStoreAdSlide(index);
    restartStoreAdTimer();
}

function applyAdSearchFilter(query) {
    showProducts();
    const searchInput = document.getElementById("search");
    if (searchInput) {
        searchInput.value = query || "";
        searchInput.dispatchEvent(new Event("input"));
    }
    const productsContainer = document.getElementById("container");
    if (productsContainer) {
        productsContainer.scrollIntoView({ behavior: "smooth", block: "start" });
    }
}

function restartStoreAdTimer() {
    if (storeAdTimer) clearInterval(storeAdTimer);
    storeAdTimer = setInterval(() => {
        renderStoreAdSlide(storeAdCurrentIndex + 1);
    }, 5000);
}

(function initStoreAdCarousel() {
    const carousel = document.getElementById("storeAdCarousel");
    if (!carousel) return;
    carousel.addEventListener("mouseenter", () => {
        if (storeAdTimer) clearInterval(storeAdTimer);
    });
    carousel.addEventListener("mouseleave", restartStoreAdTimer);
    restartStoreAdTimer();
})();

// =========================================
// HTML ESCAPE
// =========================================

function escapeReviewHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

}

// =========================================
// ADD PRODUCT TO CART
// =========================================

async function addProductToCart(product, quantity) {

    const email = localStorage.getItem("email");

    const username = localStorage.getItem("username");

    quantity = Number(quantity);

    if (!product || !Number.isInteger(quantity) || quantity < 1) {

        showCartMessage("Please select a valid quantity", false);

        return false;

    }

    if (quantity > Number(product.available_quantity)) {

        showCartMessage(
            `Only ${product.available_quantity} items are available`,
            false
        );

        return false;

    }

    if (isGuestUser()) {
        const guestCart = getGuestCart();
        if (guestCart.some(item => item.name === product.name)) {
            showCartMessage("Product already added to cart!", false);
            return false;
        }
        guestCart.push({
            id: product.id,
            name: product.name,
            price: Number(product.price) || 0,
            discount: Number(product.discount) || 0,
            description: product.description || "",
            path: product.path || "",
            available_quantity: Number(product.available_quantity) || 0,
            quantity
        });
        saveGuestCart(guestCart);
        await getCartCount();
        showCartMessage("Item Added to Cart (Guest)!", true);
        return true;
    }

    try {

        const exists = await fetch(
            `${API_BASE_URL}/cart?email=${encodeURIComponent(email)}`
        );

        if (!exists.ok) {

            throw new Error("Unable to check cart");

        }

        const existsRes = await exists.json();

        if (existsRes.some(item => item.name === product.name)) {

            showCartMessage("Product already added to cart!", false);

            return false;

        }

        const response = await fetch(`${API_BASE_URL}/cart`, {

            method: "POST",

            headers: {

                "Content-Type": "application/json"

            },

            body: JSON.stringify({

                email,

                username,

                productName: product.name,

                quantity,

                cartCount: quantity

            })

        });

        const data = await response.json();

        if (!response.ok) {

            showCartMessage(data.msg || "Unable to add product", false);

            return false;

        }

        await fetch(
            `${API_BASE_URL}/addquan?email=${encodeURIComponent(email)}`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                }
            }
        );

        await getCartCount();

        showCartMessage("Item Added Successfully!", true);

        if (cartSection.style.display !== "none") {

            await refreshCart();

        }

        return true;

    } catch (error) {

        console.error(error);

        showCartMessage("Something went wrong!", false);

        return false;

    }

}

// =========================================
// PRODUCT ADD TO CART BUTTON
// =========================================

async function cart(btn) {

    const parentElement = btn.closest(".product-card");

    const productName = parentElement
        .querySelector("h5")
        .textContent;

    const quantity = parentElement
        .querySelector(".quan-input")
        .value;

    const product = productsData.find(item =>
        item.name === productName
    );

    if (!product) return;

    await addProductToCart(product, quantity);

}

function getProductImages(product) {
    let parsed = [];
    if (Array.isArray(product?.images)) {
        parsed = product.images;
    } else if (typeof product?.images === "string" && product.images.trim()) {
        try {
            const candidate = JSON.parse(product.images);
            if (Array.isArray(candidate)) parsed = candidate;
        } catch (_err) {
            parsed = [product.images];
        }
    }

    const cleaned = parsed
        .map(item => String(item || "").trim())
        .filter(Boolean);

    if (cleaned.length === 0 && product?.path) {
        cleaned.push(String(product.path).trim());
    }

    return cleaned.map(normalizeAssetUrl).filter(Boolean);
}

// =========================================
// GET PRODUCTS
// =========================================

async function getProducts() {

    try {

        const response = await fetch(`${API_BASE_URL}/products`);

        const data = await response.json();

        if (!response.ok) {

            throw new Error("Unable to load products");

        }

        productsData = data;

        applyProductFilters();

    } catch (error) {

        console.error("Product loading error:", error);

        document.getElementById("container").innerHTML =
            "<p class='text-danger'>Unable to load products.</p>";

    }

}

// =========================================
// INITIALIZE
// =========================================
async function initializeProducts() {

    await loadWishlistIds();

    await getProducts();

    await loadRecentlyViewed();

}

initializeProducts();

// =========================================
// SECTION SWITCHING
// =========================================

function updatePageHeading(title) {

    document.getElementById("pageHeading").innerHTML = title;

}

function showProducts() {

    productSection.style.display = "block";

    wishlistSection.style.display = "none";

    cartSection.style.display = "none";

    setActiveNav(null);

    const backBtn = document.getElementById("backToProductsBtn");

    if (backBtn) backBtn.style.display = "none";

    updatePageHeading(
        '<span class="kg-logo-badge"><img src="./assets/kg-technologys-logo.png" alt="KG Technologys" class="kg-brand-logo"></span><span>KG Technologys <span class="text-primary">Shopping App</span></span>'
    );

}

async function showWishlist() {

    if (isGuestUser()) {
        openGuestAuthModal("Sign in or create an account to view and manage your Wishlist.");
        return;
    }

    productSection.style.display = "none";

    wishlistSection.style.display = "block";

    cartSection.style.display = "none";

    setActiveNav("navWishlist");

    const backBtn = document.getElementById("backToProductsBtn");

    if (backBtn) backBtn.style.display = "inline-flex";

    updatePageHeading(
        'My <span class="text-danger">Wishlist</span>'
    );

    await loadWishlist();

}

async function showCartSection() {

    productSection.style.display = "none";

    wishlistSection.style.display = "none";

    cartSection.style.display = "block";

    setActiveNav("navCart");

    const backBtn = document.getElementById("backToProductsBtn");

    if (backBtn) backBtn.style.display = "inline-flex";

    updatePageHeading(
        'My <span class="text-primary">Cart</span>'
    );

    await refreshCart();

}

// =========================================
// DARK MODE
// =========================================

function toggleDarkMode() {

    document.body.classList.toggle("dark-mode");

    const button = document.getElementById("darkModeBtn");

    if (document.body.classList.contains("dark-mode")) {

        button.textContent = "light_mode";

        localStorage.setItem("dashboardTheme", "dark");

    } else {

        button.textContent = "brightness_4";

        localStorage.setItem("dashboardTheme", "light");

    }

}

function loadTheme() {

    const savedTheme = localStorage.getItem("dashboardTheme");

    const button = document.getElementById("darkModeBtn");

    if (savedTheme === "dark") {

        document.body.classList.add("dark-mode");

        button.textContent = "light_mode";

    } else {

        document.body.classList.remove("dark-mode");

        button.textContent = "brightness_4";

    }

}

loadTheme();

// =========================================
// PRODUCT DETAILS POPUP
// =========================================

function showProductModal(product) {

    selectedProduct = product;
      saveRecentlyViewed(product.id);

    const modal = document.getElementById("productModal");

    const details = document.getElementById("productDetails");

    const availableQty = Number(product.available_quantity) || 0;
    const isOutOfStock = availableQty <= 0;
    const modalImages = getProductImages(product);
    const primaryModalImage = modalImages[0] || normalizeAssetUrl(product.path);
    const hasModalMulti = modalImages.length > 1;

    details.innerHTML = `
        <div class="product-popup-main">
            <div class="product-popup-image">
                <div class="modal-image-wrap" id="modalImageZoomWrap">
                    <img id="modalMainProductImage"
                         src="${primaryModalImage}"
                         alt="${escapeReviewHTML(product.name)}">
                    <div id="modalZoomLens" class="modal-zoom-lens"></div>
                    ${hasModalMulti ? `
                        <button type="button" class="img-nav-btn prev" id="modalPrevImgBtn" aria-label="Previous image">&#10094;</button>
                        <button type="button" class="img-nav-btn next" id="modalNextImgBtn" aria-label="Next image">&#10095;</button>
                        <span class="img-counter-badge" id="modalImgCounterBadge">1/${modalImages.length}</span>
                    ` : ""}
                </div>
                <div class="modal-zoom-hint">
                    <span class="material-symbols-outlined" style="font-size:16px;">zoom_in</span>
                    <span>Roll over image to zoom in</span>
                </div>
                ${hasModalMulti ? `
                    <div class="modal-gallery-thumbs" id="modalGalleryThumbs">
                        ${modalImages.map((src, idx) => `
                            <button type="button" class="modal-thumb-btn ${idx === 0 ? "active" : ""}" data-img-index="${idx}">
                                <img src="${src}" alt="Thumbnail ${idx + 1}">
                            </button>
                        `).join("")}
                    </div>
                ` : ""}
            </div>

            <div id="modalZoomPane" class="modal-zoom-pane"></div>

            <div class="product-popup-info">
                <h2 class="product-popup-name">
                    ${escapeReviewHTML(product.name)}
                </h2>

                ${Number(product.discount) > 0 ? `<span class="deal-badge-pill">Limited Time Deal &middot; -${Number(product.discount)}%</span>` : ""}

                <h3 class="product-popup-price">
                    ₹${getEffectiveDealPrice(product).toFixed(Number(product.discount) > 0 ? 0 : 0)}
                    ${Number(product.discount) > 0 ? `<span class="price-mrp-strike">M.R.P.: ₹${product.price}</span>` : ""}
                </h3>

                <div class="product-popup-rating">
                    ⭐ ${Number(product.rating || 0).toFixed(1)} / 5
                </div>

                <div class="delivery-promise-line mt-1">
                    <span class="material-symbols-outlined" style="font-size:16px;">verified_user</span>
                    <span>FREE Doorstep Delivery &middot; 7-Day Easy Return &middot; 10% Online Pay Off</span>
                </div>

                ${isOutOfStock ? `
                <div class="mt-2">
                    <span class="out-of-stock-badge">
                        <span class="material-symbols-outlined" style="font-size:16px;">inventory_2</span>
                        Out of Stock
                    </span>
                </div>` : ""}

                <div class="product-popup-description">
                    <strong>Description:</strong>
                    <p>
                        ${escapeReviewHTML(
                            product.description || "No description available"
                        )}
                    </p>
                </div>

                <div class="popup-quantity">
                    <strong>Quantity:</strong>
                    <div class="quantity-control">
                        <button type="button" onclick="decreasePopupQuantity()" ${isOutOfStock ? "disabled" : ""}>−</button>
                        <input type="number"
                               id="popupQuantity"
                               value="${isOutOfStock ? 0 : 1}"
                               min="${isOutOfStock ? 0 : 1}"
                               max="${availableQty}"
                               ${isOutOfStock ? "disabled" : ""}>
                        <button type="button" onclick="increasePopupQuantity()" ${isOutOfStock ? "disabled" : ""}>+</button>
                    </div>
                </div>

                <div class="product-popup-buttons">
                    <button class="popup-cart-btn btn btn-primary d-inline-flex align-items-center justify-content-center gap-1"
                            onclick="addPopupProductToCart()" ${isOutOfStock ? "disabled" : ""}>
                        <span class="material-symbols-outlined" style="font-size:18px;">add_shopping_cart</span>
                        <span>${isOutOfStock ? "Out of Stock" : "Add to Cart"}</span>
                    </button>

                    <button class="popup-order-btn btn btn-success d-inline-flex align-items-center justify-content-center gap-1"
                            onclick="placeOrderFromPopup()" ${isOutOfStock ? "disabled" : ""}>
                        <span class="material-symbols-outlined" style="font-size:18px;">shopping_bag</span>
                        <span>Place Order</span>
                    </button>
                </div>
            </div>
        </div>

        <div class="product-reviews">
            <h3 class="review-title">⭐ Customer Reviews</h3>

            <div id="reviewsList">Loading reviews...</div>

            <div class="write-review">
                <h4>Write a Review</h4>

                <label>Rating:</label>
                <select id="reviewRating" class="form-control mb-3">
                    <option value="">Select Rating</option>
                    <option value="5">5 - Excellent</option>
                    <option value="4">4 - Very Good</option>
                    <option value="3">3 - Good</option>
                    <option value="2">2 - Fair</option>
                    <option value="1">1 - Poor</option>
                </select>

                <label>Your Review:</label>
                <textarea id="reviewComment"
                          class="form-control mb-3"
                          rows="3"
                          placeholder="Write your experience..."></textarea>

                <label class="mb-2">
                    Upload Product Image (Optional):
                </label>

                <input type="file"
                       id="reviewImage"
                       class="form-control mb-3"
                       accept="image/*">

                <div id="reviewImagePreview" class="mb-3"></div>

                <button class="btn btn-primary" onclick="submitProductReview()">
                    Submit Review
                </button>
            </div>
        </div>
    `;

    modal.classList.add("show");

    const mainImgEl = document.getElementById("modalMainProductImage");
    const zoomWrap = document.getElementById("modalImageZoomWrap");
    const zoomLens = document.getElementById("modalZoomLens");
    const zoomPane = document.getElementById("modalZoomPane");
    let currentModalZoomSrc = primaryModalImage;

    const attachModalImageZoom = () => {
        if (!zoomWrap || !mainImgEl || !zoomLens || !zoomPane) return;

        const hideZoom = () => {
            zoomLens.style.display = "none";
            zoomPane.style.display = "none";
        };

        const updateZoomPosition = (event) => {
            if (window.innerWidth < 992 || event.target.closest(".img-nav-btn")) {
                hideZoom();
                return;
            }

            const rect = mainImgEl.getBoundingClientRect();
            if (!rect.width || !rect.height) {
                hideZoom();
                return;
            }

            const lensW = zoomLens.offsetWidth || 120;
            const lensH = zoomLens.offsetHeight || 120;

            let x = event.clientX - rect.left - lensW / 2;
            let y = event.clientY - rect.top - lensH / 2;
            x = Math.max(0, Math.min(x, rect.width - lensW));
            y = Math.max(0, Math.min(y, rect.height - lensH));

            zoomLens.style.display = "block";
            zoomLens.style.left = `${x}px`;
            zoomLens.style.top = `${y}px`;

            zoomPane.style.display = "block";
            const paneW = zoomPane.clientWidth || 440;
            const paneH = zoomPane.clientHeight || 420;
            const ratioX = paneW / lensW;
            const ratioY = paneH / lensH;

            zoomPane.style.backgroundImage = `url("${currentModalZoomSrc}")`;
            zoomPane.style.backgroundSize = `${rect.width * ratioX}px ${rect.height * ratioY}px`;
            zoomPane.style.backgroundPosition = `-${x * ratioX}px -${y * ratioY}px`;
        };

        zoomWrap.addEventListener("mousemove", updateZoomPosition);
        zoomWrap.addEventListener("mouseenter", updateZoomPosition);
        zoomWrap.addEventListener("mouseleave", hideZoom);
    };

    attachModalImageZoom();

    if (hasModalMulti) {
        let modalImgIndex = 0;
        const counterEl = document.getElementById("modalImgCounterBadge");
        const thumbButtons = details.querySelectorAll(".modal-thumb-btn");

        const setModalImage = (idx) => {
            modalImgIndex = (idx + modalImages.length) % modalImages.length;
            currentModalZoomSrc = modalImages[modalImgIndex];
            if (mainImgEl) mainImgEl.src = currentModalZoomSrc;
            if (zoomPane) zoomPane.style.backgroundImage = `url("${currentModalZoomSrc}")`;
            if (counterEl) counterEl.textContent = `${modalImgIndex + 1}/${modalImages.length}`;
            thumbButtons.forEach((btn, bIdx) => {
                btn.classList.toggle("active", bIdx === modalImgIndex);
            });
        };

        document.getElementById("modalPrevImgBtn")?.addEventListener("click", () => {
            setModalImage(modalImgIndex - 1);
        });

        document.getElementById("modalNextImgBtn")?.addEventListener("click", () => {
            setModalImage(modalImgIndex + 1);
        });

        thumbButtons.forEach((btn) => {
            btn.addEventListener("click", () => {
                setModalImage(Number(btn.dataset.imgIndex) || 0);
            });
        });
    }

    previewReviewImage();

    loadProductReviews(product.id);

}

function increasePopupQuantity() {

    const input = document.getElementById("popupQuantity");

    if (Number(input.value) < Number(input.max)) {

        input.value = Number(input.value) + 1;

    }

}

function decreasePopupQuantity() {

    const input = document.getElementById("popupQuantity");

    if (Number(input.value) > 1) {

        input.value = Number(input.value) - 1;

    }

}

async function addPopupProductToCart() {

    if (!selectedProduct) return false;

    const quantity = Number(
        document.getElementById("popupQuantity").value
    );

    const added = await addProductToCart(selectedProduct, quantity);

    if (added) {

        closeProductModal();

    }

    return added;

}

async function placeOrderFromPopup() {

    const added = await addPopupProductToCart();

    if (added) {

        await showCartSection();

    }

}

function closeProductModal() {

    document.getElementById("productModal").classList.remove("show");

}

document.getElementById("productModal")?.addEventListener("click", function (event) {
    if (event.target === this) {
        closeProductModal();
    }
});

// =========================================
// PRODUCT REVIEWS
// =========================================

async function loadProductReviews(productId) {

    const reviewsList = document.getElementById("reviewsList");

    try {

        const response = await fetch(
            `${API_BASE_URL}/products/${encodeURIComponent(productId)}/reviews`
        );

        const reviews = await response.json();

        if (!response.ok) {

            throw new Error("Unable to load reviews");

        }

        if (!reviews.length) {

            reviewsList.innerHTML =
                "<p>No reviews yet. Be the first to review!</p>";

            return;

        }

        reviewsList.innerHTML = reviews.map(review => {
            const ratingVal = Number(review.rating);
            const hasValidRating = Number.isInteger(ratingVal) && ratingVal >= 1 && ratingVal <= 5;

            return `
            <div class="review">
                <strong>${escapeReviewHTML(review.username)}</strong>

                ${hasValidRating ? `
                <div class="review-stars">
                    ${"★".repeat(ratingVal)}${"☆".repeat(5 - ratingVal)}
                </div>` : ""}

                ${review.comment ? `<p class="mb-1">${escapeReviewHTML(review.comment)}</p>` : ""}

                ${review.image ? `
                    <div class="review-image">
                        <img src="${API_BASE_URL}/images/${encodeURIComponent(review.image)}"
                             alt="Customer uploaded product image">
                    </div>
                ` : ""}

                <small class="text-secondary">
                    ${new Date(review.created_at).toLocaleDateString()}
                </small>
            </div>
        `;
        }).join("");

    } catch (error) {

        console.error("Review loading error:", error);

        reviewsList.innerHTML = "<p>Unable to load reviews.</p>";

    }

}

async function submitProductReview() {

    if (isGuestUser()) {
        openGuestAuthModal("Sign in or create an account to write a product review.");
        return;
    }

    const rating = document.getElementById("reviewRating").value;

    const comment = document.getElementById("reviewComment")
        .value.trim();

    const image = document.getElementById("reviewImage")
        .files[0];

    // At least one field must be entered

    if (!rating && !comment && !image) {

        alert("Please enter a rating, review, or upload an image.");

        return;

    }

    if (image && !image.type.startsWith("image/")) {

        alert("Please select a valid image.");

        return;

    }

    if (image && image.size > 5 * 1024 * 1024) {

        alert("Image size should not exceed 5MB.");

        return;

    }

    try {

        const formData = new FormData();

        formData.append("productId", selectedProduct.id);

        formData.append("user_email", localStorage.getItem("email"));

        formData.append("username", localStorage.getItem("username"));

        // Append only the fields entered by the user

        if (rating) {

            formData.append("rating", Number(rating));

        }

        if (comment) {

            formData.append("comment", comment);

        }

        if (image) {

            formData.append("reviewImage", image);

        }

        const response = await fetch(`${API_BASE_URL}/reviews`, {

            method: "POST",

            body: formData

        });

        const result = await response.json();

        if (!response.ok) {

            alert(result.message || "Unable to submit review.");

            return;

        }

        // alert("Review submitted successfully!");

        document.getElementById("reviewRating").value = "";

        document.getElementById("reviewComment").value = "";

        document.getElementById("reviewImage").value = "";

        document.getElementById("reviewImagePreview").innerHTML = "";

        await loadProductReviews(selectedProduct.id);

    } catch (error) {

        console.error("Review submission error:", error);

        alert("Something went wrong while submitting your review.");

    }

}

function previewReviewImage() {

    const input = document.getElementById("reviewImage");

    const preview = document.getElementById("reviewImagePreview");

    input.addEventListener("change", function () {

        const file = this.files[0];

        preview.innerHTML = "";

        if (!file) return;

        if (!file.type.startsWith("image/")) {

            alert("Please select a valid image");

            this.value = "";

            return;

        }

        const image = document.createElement("img");

        image.src = URL.createObjectURL(file);

        image.style.width = "120px";

        image.style.height = "120px";

        image.style.objectFit = "cover";

        image.style.borderRadius = "8px";

        preview.appendChild(image);

    });

}

// =========================================
// WISHLIST
// =========================================

async function loadWishlistIds() {

    const email = localStorage.getItem("email");

    if (!email) {
        wishlistIds = new Set();
        return;
    }

    try {

        const response = await fetch(
            `${API_BASE_URL}/wishlist?email=${encodeURIComponent(email)}`
        );

        if (!response.ok) {

            throw new Error("Unable to load wishlist");

        }

        const products = await response.json();

        wishlistIds = new Set(
            products.map(product => Number(product.id))
        );

    } catch (error) {

        console.log("Wishlist loading error:", error);

    }

}

async function toggleWishlist(productId, button) {

    const email = localStorage.getItem("email");

    if (!email) {

        openGuestAuthModal("Sign in or create an account to save items to your Wishlist.");

        return;

    }

    const isAdded = wishlistIds.has(Number(productId));

    try {

        let response;

        if (isAdded) {

            response = await fetch(
                `${API_BASE_URL}/wishlist/${productId}?email=${encodeURIComponent(email)}`,
                {
                    method: "DELETE"
                }
            );

        } else {

            response = await fetch(`${API_BASE_URL}/wishlist`, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email,
                    productId
                })

            });

        }

        const data = await response.json();

        if (!response.ok) {

            alert(data.msg || "Wishlist update failed");

            return;

        }

        if (isAdded) {

            wishlistIds.delete(Number(productId));

            button.textContent = "♡";

            button.classList.remove("wishlisted");

        } else {

            wishlistIds.add(Number(productId));

            button.textContent = "♥";

            button.classList.add("wishlisted");

        }

    } catch (error) {

        console.log("Wishlist error:", error);

        alert("Something went wrong");

    }

}

async function loadWishlist() {

    const email = localStorage.getItem("email");

    try {

        const response = await fetch(
            `${API_BASE_URL}/wishlist?email=${encodeURIComponent(email)}`
        );

        const products = await response.json();

        if (!response.ok) {

            throw new Error("Unable to load wishlist");

        }

        wishlistContainer.innerHTML = "";

        if (products.length === 0) {

            wishlistContainer.innerHTML = `
                <div class="col-12 text-center mt-5">
                    <h4>Your wishlist is empty </h4>
                    <button class="btn btn-primary mt-3" onclick="showProducts()">
                        Explore Products
                    </button>
                </div>
            `;

            return;

        }

        products.forEach(product => {

            const div = document.createElement("div");

            div.className = "col-12 col-sm-6 col-lg-4 col-xl-3 mb-4";

            const availQty = Number(product.available_quantity) || 0;
            const outOfStock = availQty <= 0;

            div.innerHTML = `
                <div class="product-card">
                    <img src="${normalizeAssetUrl(product.path)}"
                         alt="${escapeReviewHTML(product.name)}">

                    <h5 class="mt-2">
                        ${escapeReviewHTML(product.name)}
                    </h5>

                    <p class="product-card-price">₹${product.price}</p>

                    <p class="product-card-desc">${escapeReviewHTML(product.description || "")}</p>

                    <div class="d-flex gap-2 mt-auto">
                        <button class="btn btn-primary btn-sm flex-fill d-inline-flex align-items-center justify-content-center gap-1"
                                ${outOfStock ? "disabled" : ""}
                                onclick="moveWishlistItemToCart(${Number(product.id)})">
                            <span class="material-symbols-outlined" style="font-size:16px;">add_shopping_cart</span>
                            <span>${outOfStock ? "Out of Stock" : "Add to Cart"}</span>
                        </button>
                        <button class="btn btn-outline-danger btn-sm"
                                onclick="removeWishlist(${Number(product.id)})">
                            Remove ♥
                        </button>
                    </div>
                </div>
            `;

            wishlistContainer.appendChild(div);

        });

    } catch (error) {

        console.log(error);

        wishlistContainer.innerHTML = "<p>Unable to load wishlist.</p>";

    }

}

async function moveWishlistItemToCart(productId) {
    const product = (productsData || []).find(item => Number(item.id) === Number(productId));
    if (!product) {
        showCartMessage("Product is currently unavailable.", false);
        return;
    }
    await addProductToCart(product, 1);
}

async function removeWishlist(productId) {

    const email = localStorage.getItem("email");

    try {

        const response = await fetch(
            `${API_BASE_URL}/wishlist/${productId}?email=${encodeURIComponent(email)}`,
            {
                method: "DELETE"
            }
        );

        const data = await response.json();

        if (!response.ok) {

            alert(data.msg || "Unable to remove product");

            return;

        }

        wishlistIds.delete(Number(productId));

        document.querySelectorAll(".wishlist-btn").forEach(button => {

            if (Number(button.dataset.productId) === Number(productId)) {

                button.textContent = "♡";

                button.classList.remove("wishlisted");

            }

        });

        await loadWishlist();

    } catch (error) {

        console.log(error);

        alert("Something went wrong");

    }

}

// =========================================
// CART SECTION - LOAD CART PRODUCTS
// =========================================

async function loadCartProducts() {

    const email = localStorage.getItem("email");

    try {

        let data = [];
        if (isGuestUser()) {
            data = getGuestCart();
        } else {
            const response = await fetch(
                `${API_BASE_URL}/cart?email=${encodeURIComponent(email)}`
            );

            data = await response.json();

            if (!response.ok) {

                throw new Error("Unable to load cart");

            }
        }

        cartContainer.innerHTML = "";

        if (!data.length) {

            cartContainer.innerHTML = `
                <div class="text-center py-5">
                    <h4>Your cart is empty</h4>
                    <button class="btn btn-primary mt-3" onclick="showProducts()">
                        Explore Products
                    </button>
                </div>
            `;

            return;

        }

        data.forEach(product => {

            const divouter = document.createElement("div");

            const divinner1 = document.createElement("div");

            const divinner2 = document.createElement("div");

            divinner1.className = "img col-md-4";

            divouter.className = "row prod-cart container mb-3";

            divinner2.className = "content col-md-8";

            console.log("Product:", product.name);

            divinner1.innerHTML = `
                <img src="${normalizeAssetUrl(product.path)}"
                     alt="${escapeReviewHTML(product.name)}">
            `;

            const discountedPrice =
                Number(product.price) -
                (Number(product.price) * Number(product.discount) / 100);

            divinner2.innerHTML = `
                <h1 class="prodname text-secondary">
                    ${escapeReviewHTML(product.name)}
                </h1>

                <p class="mt-3">
                    <span class="d-price text-secondary ms-2 me-2">
                        ₹${discountedPrice.toFixed(2)}
                    </span>

                    <span class="o-price">
                        ₹${product.price}
                    </span>

                    <span class="text-success">
                        ${product.discount}% off
                    </span>
                </p>

                <p class="msg">
                    All issue easy return! 7 days return policy
                </p>

                <p>Quantity: ${product.quantity}</p>

                <button class="btn btn-danger d-inline-flex align-items-center gap-1" onclick="deletecart(this)">
                    <span class="material-symbols-outlined" style="font-size:18px;">delete</span>
                    <span>Remove From Cart</span>
                </button>
            `;

            divouter.appendChild(divinner1);

            divouter.appendChild(divinner2);

            cartContainer.appendChild(divouter);

        });

    } catch (error) {

        console.error("Cart loading error:", error);

        cartContainer.innerHTML =
            "<p class='text-danger'>Unable to load cart items.</p>";

    }

}

// =========================================
// CART PRICE DETAILS
// =========================================

async function getPriceDetails() {

    const email = localStorage.getItem("email");

    try {

        let data = [];
        if (isGuestUser()) {
            data = getGuestCart();
        } else {
            const response = await fetch(
                `${API_BASE_URL}/cart?email=${encodeURIComponent(email)}`
            );

            data = await response.json();

            if (!response.ok) {

                throw new Error("Unable to calculate cart total");

            }
        }

        let pprice = 0;

        let tDis = 0;

        let oTotal = 0;

        let itemCount = 0;

        data.forEach(element => {

            const quantity = Number(element.quantity) || 1;

            const price = Number(element.price) || 0;

            const discount = Number(element.discount) || 0;

            itemCount += quantity;

            pprice += price * quantity;

            tDis += price * (discount / 100) * quantity;

            oTotal +=
                (price - (price * discount / 100)) * quantity;

        });

        document.getElementById("quantity").textContent = itemCount;

        document.getElementById("Product-price").textContent =
            `₹${pprice.toFixed(2)}`;

        const totalDiscount = document.getElementById("totalDiscount");

        totalDiscount.style.color = "green";

        totalDiscount.textContent = `+₹${tDis.toFixed(2)}`;

        document.getElementById("order-total").textContent =
            `₹${oTotal.toFixed(2)}`;

        localStorage.setItem("totalpay", oTotal);

        localStorage.setItem("totaldiscount", tDis);

        document.getElementById("amount").textContent =
            `₹${oTotal.toFixed(2)}`;

        const onlineAmount = oTotal - (oTotal * 0.1);

        document.querySelectorAll(".online-price-display").forEach(el => {
            el.textContent = `₹${onlineAmount.toFixed(2)}`;
            el.style.color = "green";
        });

        document.querySelectorAll(".original-price-display").forEach(el => {
            el.textContent = `₹${oTotal.toFixed(2)}`;
        });

        document.getElementById("sav-cash").textContent =
            `You have saved ₹${tDis.toFixed(2)} 🎉`;

        document.getElementById("sav-online").textContent =
            `You have saved ₹${(tDis + oTotal * 0.1).toFixed(2)} 🎉`;

        document.getElementById("sav-cash").style.color = "green";

        document.getElementById("sav-online").style.color = "green";

        updateCheckoutButtonText();

    } catch (error) {

        console.error(error);

    }

}

// =========================================
// CART EMPTY / NOT EMPTY DISPLAY
// =========================================

async function msgdisplay() {

    const emptycart = document.getElementById("empty-cart");
    const details = document.getElementById("Details");
    const payBtn = document.getElementById("pay-btn");

    try {

        let data = [];
        if (isGuestUser()) {
            data = getGuestCart();
        } else {
            const response = await fetch(
                `${API_BASE_URL}/cart?email=${encodeURIComponent(receivedEmail)}`
            );

            data = await response.json();
            if (!response.ok) data = [];
        }

        if (!data || data.length === 0) {

            details.style.display = "none";
            emptycart.style.display = "block";
            payBtn.style.display = "none";

        } else {

            details.style.display = "block";
            emptycart.style.display = "none";
            payBtn.style.display = "block";

        }

    } catch (error) {

        console.error("Cart status error:", error);

    }

}

async function refreshCart() {

    await loadCartProducts();

    await getPriceDetails();

    await msgdisplay();

    await getCartCount();

}

// =========================================
// REMOVE CART ITEM
// =========================================

async function deletecart(btn) {

    const parentElement = btn.parentElement;

    const productname = parentElement.querySelector("h1").textContent.trim();

    if (isGuestUser()) {
        const updated = getGuestCart().filter(item => item.name !== productname);
        saveGuestCart(updated);
        showCartMessage("Item Removed From Cart", true);
        await refreshCart();
        return;
    }

    try {

        const response = await fetch(`${API_BASE_URL}/deletecart`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                username: receivedUsername,
                productName: productname
            })

        });

        const data = await response.json();

        console.log("Delete cart response:", data);

        if (!response.ok) {

            showCartMessage(data.msg || "Unable to remove item", false);

            return;

        }

        // Update cart quantity
        await fetch(
            `${API_BASE_URL}/delquan?email=${encodeURIComponent(receivedEmail)}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                }
            }
        );

        showCartMessage("Item Removed From Cart", true);

        // Refresh cart UI and price details
        await refreshCart();

    } catch (error) {

        console.error("Remove cart error:", error);

        showCartMessage("Something went wrong while removing the item", false);

    }

}

// =========================================
// PAYMENT POPUP AND ADDRESS
// =========================================

const paymentPop = document.getElementById("payment-popup");

const blurr = document.getElementById("blur-overlay");

const addAddress = document.getElementById("add-address");

const saveaddbtn = document.getElementById("saveaddbtn");

const updatebtn = document.getElementById("updatebtn");

let savedAddresses = [];
let selectedAddressId = null;
let editingAddressId = null;

function renderAddressList() {
    const addressListEl = document.getElementById("addressList");
    const addressLine = document.getElementById("payment-address-line");
    if (!addressListEl) return;

    if (!savedAddresses.length) {
        selectedAddressId = null;
        if (addressLine) addressLine.textContent = "Please add a delivery address to continue.";
        addressListEl.innerHTML = `
            <div class="text-secondary small py-2">
                No saved delivery addresses yet. Click "Add New Address" to add one.
            </div>
        `;
        return;
    }

    if (!selectedAddressId || !savedAddresses.some(addr => Number(addr.id) === Number(selectedAddressId))) {
        selectedAddressId = savedAddresses[0].id;
    }

    const activeAddr = savedAddresses.find(addr => Number(addr.id) === Number(selectedAddressId));
    if (addressLine && activeAddr) {
        addressLine.textContent = `Delivering to: ${activeAddr.fullname}, ${activeAddr.address}, ${activeAddr.city} - ${activeAddr.pincode}`;
    }

    addressListEl.innerHTML = savedAddresses.map(addr => {
        const isSelected = Number(addr.id) === Number(selectedAddressId);
        return `
            <div class="address-card-item ${isSelected ? "selected" : ""}" onclick="selectAddress(${Number(addr.id)})">
                <div class="d-flex align-items-start gap-2 flex-fill">
                    <input type="radio"
                           name="selectedAddressRadio"
                           class="mt-1"
                           ${isSelected ? "checked" : ""}
                           onclick="event.stopPropagation(); selectAddress(${Number(addr.id)})">
                    <div class="small">
                        <div class="fw-bold">${escapeReviewHTML(addr.fullname)} <span class="text-secondary fw-normal">(${escapeReviewHTML(addr.phone)})</span></div>
                        <div class="text-secondary">${escapeReviewHTML(addr.address)}, ${escapeReviewHTML(addr.city)} - ${escapeReviewHTML(addr.pincode)}</div>
                    </div>
                </div>
                <div class="address-card-actions" onclick="event.stopPropagation()">
                    <button type="button" class="btn btn-outline-primary btn-sm d-inline-flex align-items-center" title="Edit Address" onclick="editAddress(${Number(addr.id)})">
                        <span class="material-symbols-outlined" style="font-size:16px;">edit</span>
                    </button>
                    <button type="button" class="btn btn-outline-danger btn-sm d-inline-flex align-items-center" title="Delete Address" onclick="deleteAddress(${Number(addr.id)})">
                        <span class="material-symbols-outlined" style="font-size:16px;">delete</span>
                    </button>
                </div>
            </div>
        `;
    }).join("");
}

function selectAddress(id) {
    selectedAddressId = Number(id);
    renderAddressList();
}

async function loadAddresses() {
    const email = localStorage.getItem("email");
    if (!email) return [];

    const response = await fetch(
        `${API_BASE_URL}/addresses?email=${encodeURIComponent(email)}`
    );
    const data = await response.json();

    if (!response.ok || !Array.isArray(data)) {
        savedAddresses = [];
    } else {
        savedAddresses = data;
    }

    renderAddressList();
    return savedAddresses;
}

function showPaymentError(message) {
    const errEl = document.getElementById("paymentErrorMsg");
    if (!errEl) return;
    if (!message) {
        errEl.textContent = "";
        errEl.style.display = "none";
        return;
    }
    errEl.textContent = message;
    errEl.style.display = "block";
}

function updateCheckoutButtonText() {
    const btnTextEl = document.getElementById("confirmCheckoutBtnText");
    if (!btnTextEl) return;

    const selectedMode = document.querySelector('input[name="Payment-Mode"]:checked')?.value || "Cash on Delivery";
    const baseTotal = Number(localStorage.getItem("totalpay")) || 0;

    if (selectedMode === "Cash on Delivery") {
        btnTextEl.textContent = "Place Order";
    } else {
        const discounted = baseTotal - (baseTotal * 0.1);
        btnTextEl.textContent = `Pay ₹${discounted.toFixed(2)} & Place Order`;
    }
}

function selectPaymentMode(mode) {
    showPaymentError("");

    document.querySelectorAll('input[name="Payment-Mode"]').forEach(radio => {
        radio.checked = radio.value === mode;
    });

    document.querySelectorAll(".payment-option-card").forEach(card => {
        card.classList.toggle("active-payment", card.dataset.mode === mode);
    });

    updateCheckoutButtonText();
}

function validatePaymentModeDetails(mode) {
    if (mode === "Cash on Delivery") {
        return { valid: true };
    }

    if (mode === "UPI") {
        const upiId = (document.getElementById("upiIdInput")?.value || "").trim();
        if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(upiId)) {
            return { valid: false, message: "Please enter a valid UPI ID (e.g. name@okicici)." };
        }
        return { valid: true };
    }

    if (mode === "Credit Card" || mode === "Debit Card") {
        const prefix = mode === "Credit Card" ? "cc" : "dc";
        const rawNumber = (document.getElementById(`${prefix}Number`)?.value || "").replace(/\s+/g, "");
        const holder = (document.getElementById(`${prefix}Name`)?.value || "").trim();
        const expiry = (document.getElementById(`${prefix}Expiry`)?.value || "").trim();
        const cvv = (document.getElementById(`${prefix}Cvv`)?.value || "").trim();

        if (!/^\d{16}$/.test(rawNumber)) {
            return { valid: false, message: `Please enter a valid 16-digit ${mode.toLowerCase()} number.` };
        }
        if (holder.length < 2) {
            return { valid: false, message: "Please enter the cardholder name." };
        }
        if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
            return { valid: false, message: "Please enter expiry in MM/YY format." };
        }
        if (!/^\d{3,4}$/.test(cvv)) {
            return { valid: false, message: "Please enter a valid 3 or 4 digit CVV." };
        }
        return { valid: true };
    }

    if (mode === "Net Banking") {
        const bank = (document.getElementById("netBankSelect")?.value || "").trim();
        if (!bank) {
            return { valid: false, message: "Please select your bank for Net Banking." };
        }
        return { valid: true };
    }

    if (mode === "Wallets") {
        const wallet = (document.getElementById("walletSelect")?.value || "").trim();
        const mobile = (document.getElementById("walletMobileInput")?.value || "").trim();
        if (!wallet) {
            return { valid: false, message: "Please select a wallet provider." };
        }
        if (!/^\d{10}$/.test(mobile)) {
            return { valid: false, message: "Please enter a valid 10-digit wallet mobile number." };
        }
        return { valid: true };
    }

    return { valid: true };
}

function attachPaymentFieldFormatters() {
    document.querySelectorAll(".card-number-input").forEach(input => {
        input.addEventListener("input", () => {
            const digits = input.value.replace(/\D/g, "").slice(0, 16);
            input.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
            showPaymentError("");
        });
    });

    document.querySelectorAll(".card-expiry-input").forEach(input => {
        input.addEventListener("input", () => {
            const digits = input.value.replace(/\D/g, "").slice(0, 4);
            input.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
            showPaymentError("");
        });
    });

    document.querySelectorAll(".card-cvv-input").forEach(input => {
        input.addEventListener("input", () => {
            input.value = input.value.replace(/\D/g, "").slice(0, 4);
            showPaymentError("");
        });
    });

    const walletMobile = document.getElementById("walletMobileInput");
    walletMobile?.addEventListener("input", () => {
        walletMobile.value = walletMobile.value.replace(/\D/g, "").slice(0, 10);
        showPaymentError("");
    });

    ["upiIdInput", "ccName", "dcName", "netBankSelect", "walletSelect"].forEach(id => {
        const el = document.getElementById(id);
        el?.addEventListener("input", () => showPaymentError(""));
        el?.addEventListener("change", () => showPaymentError(""));
    });
}
attachPaymentFieldFormatters();

async function payy() {

    if (isGuestUser()) {
        openGuestAuthModal("Sign in or create an account to complete your order. Your guest cart items will be saved when you sign in!");
        return;
    }

    await getPriceDetails();

    selectPaymentMode("Cash on Delivery");

    paymentPop.style.display = "block";

    blurr.style.display = "block";

    try {

        const addresses = await loadAddresses();

        if (!addresses.length) {
            addaddress();
        }

    } catch (error) {

        console.error(error);

        showCartMessage("Unable to check delivery address", false);

    }

}

function cloose() {

    paymentPop.style.display = "none";

    blurr.style.display = "none";

    addAddress.style.display = "none";

    showPaymentError("");

}

function addaddress() {

    editingAddressId = null;

    paymentPop.style.display = "none";

    addAddress.style.display = "block";

    blurr.style.display = "block";

    saveaddbtn.style.display = "inline-flex";

    updatebtn.style.display = "none";

    const titleEl = document.getElementById("addressFormTitle");
    if (titleEl) titleEl.textContent = "Add Delivery Address";

    document.getElementById("fullname").value = "";
    document.getElementById("phone").value = "";
    document.getElementById("address").value = "";
    document.getElementById("city").value = "";
    document.getElementById("pincode").value = "";
    document.getElementById("fullname").disabled = false;

}

function editAddress(id) {
    const addr = savedAddresses.find(item => Number(item.id) === Number(id));
    if (!addr) return;

    editingAddressId = Number(id);

    addAddress.style.display = "block";
    paymentPop.style.display = "none";
    blurr.style.display = "block";

    saveaddbtn.style.display = "none";
    updatebtn.style.display = "inline-flex";

    const titleEl = document.getElementById("addressFormTitle");
    if (titleEl) titleEl.textContent = "Edit Delivery Address";

    document.getElementById("fullname").value = addr.fullname || "";
    document.getElementById("phone").value = addr.phone || "";
    document.getElementById("address").value = addr.address || "";
    document.getElementById("city").value = addr.city || "";
    document.getElementById("pincode").value = addr.pincode || "";
    document.getElementById("fullname").disabled = false;
}

async function deleteAddress(id) {
    if (!confirm("Delete this delivery address?")) return;

    const email = localStorage.getItem("email");

    try {
        const response = await fetch(
            `${API_BASE_URL}/addresses/${encodeURIComponent(id)}?email=${encodeURIComponent(email)}`,
            { method: "DELETE" }
        );
        const data = await response.json();

        if (!response.ok) {
            showCartMessage(data.msg || "Unable to delete address", false);
            return;
        }

        if (Number(selectedAddressId) === Number(id)) {
            selectedAddressId = null;
        }

        showCartMessage("Address deleted", true);
        await loadAddresses();
    } catch (error) {
        console.error(error);
        showCartMessage("Failed to delete address", false);
    }
}

function closee() {

    addAddress.style.display = "none";

    paymentPop.style.display = "block";

    blurr.style.display = "block";

}

async function saveAddress() {

    const email = localStorage.getItem("email");

    const fullname = document.getElementById("fullname").value.trim();

    const phno = document.getElementById("phone").value.trim();

    const address = document.getElementById("address").value.trim();

    const city = document.getElementById("city").value.trim();

    const pincode = document.getElementById("pincode").value.trim();

    if (!fullname || !phno || !address || !city || !pincode) {

        alert("Please fill all address fields");

        return;

    }

    if (!/^\d{10}$/.test(phno)) {

        alert("Enter a valid 10-digit phone number");

        return;

    }

    if (!/^\d{6}$/.test(pincode)) {

        alert("Enter a valid 6-digit PIN code");

        return;

    }

    try {

        const response = await fetch(`${API_BASE_URL}/addAddress`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                email,
                fullname,
                phno,
                address,
                city,
                pincode
            })

        });

        const data = await response.json();

        if (!response.ok) {

            alert(data.msg || "Unable to save address");

            return;

        }

        if (data.id) {
            selectedAddressId = Number(data.id);
        }

        showCartMessage(data.msg || "Address saved successfully", true);

        addAddress.style.display = "none";

        paymentPop.style.display = "block";

        blurr.style.display = "block";

        await loadAddresses();

    } catch (error) {

        console.error(error);

        alert("Something went wrong while saving address");

    }

}

async function changeAddress() {
    if (selectedAddressId) {
        editAddress(selectedAddressId);
        return;
    }
    addaddress();
}

async function updateAddress() {

    const email = localStorage.getItem("email");

    const fullname = document.getElementById("fullname").value.trim();

    const phno = document.getElementById("phone").value.trim();

    const address = document.getElementById("address").value.trim();

    const city = document.getElementById("city").value.trim();

    const pincode = document.getElementById("pincode").value.trim();

    if (!fullname || !phno || !address || !city || !pincode) {

        alert("Please fill all address fields");

        return;

    }

    if (!/^\d{10}$/.test(phno)) {

        alert("Enter a valid 10-digit phone number");

        return;

    }

    if (!/^\d{6}$/.test(pincode)) {

        alert("Enter a valid 6-digit PIN code");

        return;

    }

    try {

        const response = await fetch(`${API_BASE_URL}/updateAddress`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                id: editingAddressId,
                email,
                fullname,
                phno,
                address,
                city,
                pincode
            })

        });

        const data = await response.json();

        if (!response.ok) {

            alert(data.msg || "Unable to update address");

            return;

        }

        showCartMessage(data.msg || "Address updated successfully", true);

        editingAddressId = null;

        addAddress.style.display = "none";

        paymentPop.style.display = "block";

        blurr.style.display = "block";

        await loadAddresses();

    } catch (error) {

        console.error(error);

        alert("Something went wrong while updating address");

    }

}

// =========================================
// ORDER CONFIRMATION POPUP
// =========================================

function showOrderSuccessModal({ message, products, paymentMode, originalTotal, onlineDiscount, finalTotal }) {

    const modal = document.getElementById("orderSuccessModal");
    const titleEl = document.getElementById("orderSuccessTitle");
    const detailsEl = document.getElementById("orderSuccessDetails");

    if (!modal || !detailsEl) return;

    if (titleEl) {
        titleEl.textContent = message || "Order Placed Successfully!";
    }

    let itemCount = 0;
    let computedTotal = 0;

    const itemLines = (products || []).map(item => {
        const qty = Number(item.quantity) || 1;
        const price = Number(item.price) || 0;
        const discount = Number(item.discount) || 0;
        const lineTotal = (price - (price * discount / 100)) * qty;

        itemCount += qty;
        computedTotal += lineTotal;

        return `
            <div class="order-summary-row">
                <span>${escapeReviewHTML(item.name)} &times; ${qty}</span>
                <span>₹${lineTotal.toFixed(2)}</span>
            </div>
        `;
    }).join("");

    const baseAmount = typeof originalTotal === "number" ? originalTotal : computedTotal;
    const discountAmount = typeof onlineDiscount === "number" ? onlineDiscount : 0;
    const paidAmount = typeof finalTotal === "number" ? finalTotal : (baseAmount - discountAmount);

    detailsEl.innerHTML = `
        ${itemLines}
        <div class="order-summary-row">
            <span class="order-summary-label">Payment</span>
            <span>${escapeReviewHTML(paymentMode || "Cash on Delivery")}</span>
        </div>
        ${discountAmount > 0 ? `
        <div class="order-summary-row text-success">
            <span>10% Instant Online Discount</span>
            <span>-₹${discountAmount.toFixed(2)}</span>
        </div>` : ""}
        <div class="order-summary-row total">
            <span>Total (${itemCount} ${itemCount === 1 ? "item" : "items"})</span>
            <span>₹${paidAmount.toFixed(2)}</span>
        </div>
    `;

    modal.classList.add("show");

}

function closeOrderSuccessModal() {

    const modal = document.getElementById("orderSuccessModal");

    if (modal) {
        modal.classList.remove("show");
    }

}

function continueShoppingFromOrderModal() {

    closeOrderSuccessModal();

    showProducts();

    getProducts();

    window.scrollTo({ top: 0, behavior: "smooth" });

}

document.getElementById("orderSuccessModal")?.addEventListener("click", function (event) {

    if (event.target === this) {
        closeOrderSuccessModal();
    }

});

document.getElementById("guestAuthModal")?.addEventListener("click", function (event) {

    if (event.target === this) {
        closeGuestAuthModal();
    }

});

document.addEventListener("keydown", function (event) {

    if (event.key === "Escape") {
        closeOrderSuccessModal();
        closeProductModal();
        closeTracking();
        closeReturnReasonModal();
        closeGuestAuthModal();
        closeOrderInvoiceModal();
    }

});

// =========================================
// PLACE ORDER
// =========================================

async function placeOrder() {

    const email = localStorage.getItem("email");
    const selectedMode = document.querySelector('input[name="Payment-Mode"]:checked')?.value || "Cash on Delivery";

    const paymentCheck = validatePaymentModeDetails(selectedMode);
    if (!paymentCheck.valid) {
        showPaymentError(paymentCheck.message);
        return;
    }
    showPaymentError("");

    try {

        const addresses = await loadAddresses();

        if (!addresses.length || !selectedAddressId) {

            alert("Please add and select a delivery address before placing the order");

            addaddress();

            return;

        }

        const cartResponse = await fetch(
            `${API_BASE_URL}/cart?email=${encodeURIComponent(email)}`
        );

        if (!cartResponse.ok) {

            alert("Failed to fetch cart products");

            return;

        }

        const products = await cartResponse.json();

        if (!products.length) {

            alert("Your cart is empty!");

            return;

        }

        const response = await fetch(`${API_BASE_URL}/seller/order`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                email,
                products,
                addressId: selectedAddressId,
                paymentMode: selectedMode
            })

        });

        const data = await response.json();

        if (!response.ok) {

            alert(data.msg || "Order failed");

            return;

        }

        const delQuanRes = await fetch(
            `${API_BASE_URL}/seller/decreaseQuan`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    products
                })

            }
        );

        const result = await delQuanRes.json();

        if (delQuanRes.ok) {

            console.log(result.msg);

        } else {

            console.log(result.msg || "Quantity update failed");

        }

        // The existing backend flow does not clear the cart here.

        // Refresh the displayed cart using the current backend response.

        cloose();

        await refreshCart();

        const originalTotal = products.reduce((sum, item) => {
            const qty = Number(item.quantity) || 1;
            const price = Number(item.price) || 0;
            const discount = Number(item.discount) || 0;
            return sum + (price - (price * discount / 100)) * qty;
        }, 0);
        const isOnlineMode = selectedMode !== "Cash on Delivery";
        const onlineDiscount = isOnlineMode ? originalTotal * 0.1 : 0;
        const finalTotal = originalTotal - onlineDiscount;

        showOrderSuccessModal({
            message: data.msg || "Order placed successfully!",
            products,
            paymentMode: selectedMode,
            originalTotal,
            onlineDiscount,
            finalTotal
        });

    } catch (error) {

        console.error(error);

        alert("Something went wrong while placing the order");

    }

}

// =========================================
// ACCOUNT POPUP
// =========================================

function toggleAccountPopup() {

    document.getElementById("accountPopup").classList.toggle("show");

}

document.addEventListener("click", function (event) {

    const account = document.querySelector(".account-section");

    const popup = document.getElementById("accountPopup");

    if (account && !account.contains(event.target)) {

        popup.classList.remove("show");

    }

});

function logoutUser() {

    localStorage.removeItem("email");
    localStorage.removeItem("username");
    localStorage.removeItem("profilePhoto");
    localStorage.removeItem("actualCount");

    window.location.href = "index.html";

}

function resetPassword() {

    localStorage.setItem("openResetPassword", "true");

    window.location.href = "index.html";

}

// =========================================
// PROFILE POPUP
// =========================================

async function openProfileModal() {

    if (isGuestUser()) {
        document.getElementById("accountPopup")?.classList.remove("show");
        openGuestAuthModal("Sign in or create an account to manage your profile and saved addresses.");
        return;
    }

    document.getElementById("accountPopup").classList.remove("show");

    const modal = document.getElementById("profileModal");

    const email = localStorage.getItem("email");

    modal.classList.add("show");

    document.getElementById("profileMessage").textContent =
        "Loading profile...";

    try {

        const response = await fetch(
            `${API_BASE_URL}/profile?email=${encodeURIComponent(email)}`
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(data.msg || "Unable to retrieve profile");

        }

        document.getElementById("profileUsername").value = data.names || "";

        document.getElementById("profileEmail").value = data.email || "";

        document.getElementById("profileFullname").value = data.fullname || "";

        document.getElementById("profilePhone").value = data.phone || "";

        document.getElementById("profileAddress").value = data.address || "";

        document.getElementById("profileCity").value = data.city || "";

        document.getElementById("profilePincode").value = data.pincode || "";

        // LOAD EXISTING PROFILE PHOTO
const profilePhotoPreview = document.getElementById("profilePhotoPreview");
const profilePhotoInput = document.getElementById("profilePhotoInput");

profilePhotoInput.value = "";

if (data.profile_photo) {

    profilePhotoPreview.src =
        `${API_BASE_URL}/${data.profile_photo.replace(/\\/g, "/")}`;

    profilePhotoPreview.style.display = "block";

} else {

    profilePhotoPreview.src = "";

    profilePhotoPreview.style.display = "none";

}

        document.getElementById("profileMessage").textContent = "";

    } catch (error) {

        console.log(error);

        document.getElementById("profileMessage").textContent =
            error.message;

    }

}

function closeProfileModal() {

    document.getElementById("profileModal").classList.remove("show");

}

// =========================================
// UPDATE PROFILE
// =========================================

// =========================================
// UPDATE PROFILE + PROFILE PHOTO
// =========================================

document.getElementById("profileForm").addEventListener("submit", async function (event) {

    event.preventDefault();

    const email = localStorage.getItem("email");

    const fullname = document.getElementById("profileFullname").value.trim();

    const phone = document.getElementById("profilePhone").value.trim();

    const address = document.getElementById("profileAddress").value.trim();

    const city = document.getElementById("profileCity").value.trim();

    const pincode = document.getElementById("profilePincode").value.trim();

    const photo = document.getElementById("profilePhotoInput").files[0];

    const message = document.getElementById("profileMessage");

    const hasAnyAddressField = Boolean(fullname || phone || address || city || pincode);
    const hasAllAddressFields = Boolean(fullname && phone && address && city && pincode);

    if (!hasAnyAddressField && !photo) {
        message.style.color = "red";
        message.textContent = "Please update your profile details or select a photo";
        return;
    }

    if (hasAnyAddressField) {
        if (!hasAllAddressFields) {
            message.style.color = "red";
            message.textContent = "Please fill all address fields";
            return;
        }

        // PHONE VALIDATION
        if (!/^\d{10}$/.test(phone)) {

            message.style.color = "red";

            message.textContent = "Enter a valid 10-digit phone number";

            return;

        }

        // PINCODE VALIDATION
        if (!/^\d{6}$/.test(pincode)) {

            message.style.color = "red";

            message.textContent = "Enter a valid 6-digit pincode";

            return;

        }
    }

    // PHOTO VALIDATION
    if (photo) {

        if (!photo.type.startsWith("image/")) {

            message.style.color = "red";

            message.textContent = "Please select a valid image";

            return;

        }

        if (photo.size > 5 * 1024 * 1024) {

            message.style.color = "red";

            message.textContent = "Profile photo must be below 5MB";

            return;

        }

    }

    try {

        // CREATE FORMDATA
        const formData = new FormData();

        formData.append("email", email);
        if (hasAllAddressFields) {
            formData.append("fullname", fullname);
            formData.append("phone", phone);
            formData.append("address", address);
            formData.append("city", city);
            formData.append("pincode", pincode);
        }

        // ADD PHOTO ONLY IF SELECTED
        if (photo) {
            formData.append("profilePhoto", photo);
        }

        const response = await fetch(`${API_BASE_URL}/updateProfile`, {

            method: "POST",

            body: formData

        });

        const data = await response.json();

        if (!response.ok) {

            throw new Error(data.msg || "Profile update failed");

        }

        // UPDATE LOCAL PROFILE PHOTO PATH
        if (data.profilePhoto) {

            localStorage.setItem("profilePhoto", data.profilePhoto);

            displayProfilePhoto();

        }

        message.style.color = "green";

        message.textContent = "Profile updated successfully!";

        setTimeout(closeProfileModal, 1500);

    } catch (error) {

        console.log(error);

        message.style.color = "red";

        message.textContent = error.message;

    }

});

// =========================================
// DISPLAY PROFILE PHOTO
// =========================================

function displayProfilePhoto() {

    const photo = localStorage.getItem("profilePhoto");

    const profileImg = document.getElementById("userProfilePhoto");

    const defaultIcon = document.querySelector(
        ".account-profile .material-symbols-outlined"
    );

    if (!profileImg || !defaultIcon) return;

    if (photo && photo !== "null" && photo !== "undefined") {

        const photoPath = photo
            .replace(/\\/g, "/")
            .replace(/^\/+/, "");

        profileImg.src = `${API_BASE_URL}/${photoPath}`;

        profileImg.style.display = "block";

        defaultIcon.style.display = "none";

        // If photo fails to load, show default icon

        profileImg.onerror = function () {

            profileImg.style.display = "none";

            defaultIcon.style.display = "block";

        };

    } else {

        profileImg.style.display = "none";

        defaultIcon.style.display = "block";

    }

}

displayProfilePhoto();

// =========================================
// CUSTOMER NOTIFICATIONS
// =========================================

let notifications = [];

const notificationEmail = localStorage.getItem("email");

const notificationBell = document.getElementById("notificationBell");
const notificationBadge = document.getElementById("notificationBadge");
const notificationPopup = document.getElementById("notificationPopup");
const notificationList = document.getElementById("notificationList");


// FETCH UNREAD NOTIFICATIONS
async function fetchNotifications() {

    if (!notificationEmail) return;

    try {

        const response = await fetch(
            `${API_BASE_URL}/notifications?email=${encodeURIComponent(notificationEmail)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.msg || "Failed to fetch notifications");
        }

        notifications = data;

        updateNotificationBadge();

    } catch (error) {

        console.error("Notification fetch error:", error);

    }

}


// UPDATE BELL BADGE
function updateNotificationBadge() {

    const count = notifications.length;

    notificationBadge.textContent = count;

    notificationBadge.style.display = count > 0 ? "flex" : "none";

}


// DISPLAY NOTIFICATIONS
// DISPLAY NOTIFICATIONS

function displayNotifications() {

    if (!notifications.length) {

        notificationList.innerHTML = `
            <div class="notification-empty">
                No new notifications
            </div>
        `;

        return;
    }

    notificationList.innerHTML = notifications.map(notification => {

        return `
            <div class="notification-item">

                <span class="material-symbols-outlined notification-status-icon">
                    check_circle
                </span>

                <div class="notification-content">

                    <strong>
                        ${escapeReviewHTML(notification.status)}
                    </strong>

                    <div class="notification-message">
                        ${escapeReviewHTML(notification.message)}
                    </div>

                    <small>
                        ${new Date(notification.created_at).toLocaleString()}
                    </small>

                </div>

            </div>
        `;

    }).join("");

}



// MARK NOTIFICATIONS AS SEEN
async function markNotificationsSeen() {

    if (!notifications.length) return;

    const ids = notifications.map(notification => notification.id);

    try {

        const response = await fetch(
            `${API_BASE_URL}/notifications/markSeen`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email: notificationEmail,
                    notificationIds: ids
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.msg || "Failed to mark notifications seen");
        }

        // Remove seen notifications from the unread list
        notifications = [];

        updateNotificationBadge();

    } catch (error) {

        console.error("Mark notification seen error:", error);

    }

}


// OPEN / CLOSE NOTIFICATION POPUP
async function toggleNotifications() {

    if (notificationPopup.classList.contains("show")) {

        notificationPopup.classList.remove("show");

        return;

    }

    if (isGuestUser()) {
        notificationList.innerHTML = `
            <div class="notification-empty p-3 text-center">
                <p class="small text-secondary mb-2">Sign in to view your order notifications.</p>
                <button type="button" class="btn btn-primary btn-sm" onclick="goToLoginFromGuest('login')">Sign In</button>
            </div>
        `;
        notificationPopup.classList.add("show");
        return;
    }

    // Fetch latest notifications before opening
    await fetchNotifications();

    // Display fetched notifications
    displayNotifications();

    notificationPopup.classList.add("show");

    // Mark as seen after opening
    await markNotificationsSeen();

}


// CLOSE POPUP WHEN CLICKING OUTSIDE
document.addEventListener("click", function (event) {

    const notificationSection = document.querySelector(".notification-section");

    if (
        notificationSection &&
        !notificationSection.contains(event.target)
    ) {

        notificationPopup.classList.remove("show");

    }

});


// LOAD NOTIFICATIONS WHEN PAGE OPENS
fetchNotifications();

// =========================================
// PROFILE PHOTO PREVIEW
// =========================================

const profilePhotoInput = document.getElementById("profilePhotoInput");

const profilePhotoPreview = document.getElementById("profilePhotoPreview");

if (profilePhotoInput) {
    profilePhotoInput.addEventListener("change", function () {
        const file = this.files[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            alert("Please select a valid image");
            this.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            alert("Profile photo must be below 5MB");
            this.value = "";
            return;
        }

        profilePhotoPreview.src = URL.createObjectURL(file);
        profilePhotoPreview.style.display = "block";
    });
}

// =========================================
// RECENTLY VIEWED PRODUCTS
// =========================================

async function saveRecentlyViewed(productId) {

    const email = localStorage.getItem("email");

    if (!productId) return;

    if (!email) {
        let guestIds = [];
        try {
            guestIds = JSON.parse(localStorage.getItem("guestRecentlyViewed") || "[]");
            if (!Array.isArray(guestIds)) guestIds = [];
        } catch (_err) {
            guestIds = [];
        }
        const cleanId = Number(productId);
        guestIds = [cleanId, ...guestIds.filter(id => Number(id) !== cleanId)].slice(0, 4);
        localStorage.setItem("guestRecentlyViewed", JSON.stringify(guestIds));
        await loadRecentlyViewed();
        return;
    }

    try {

        const response = await fetch(
            `${API_BASE_URL}/recentlyViewed`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email,
                    productId
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.msg || "Unable to save recently viewed product");
        }

        // Refresh the recently viewed section
        await loadRecentlyViewed();

    } catch (error) {

        console.error("Recently viewed save error:", error);

    }

}


// =========================================
// LOAD RECENTLY VIEWED PRODUCTS
// =========================================

async function loadRecentlyViewed() {

    const email = localStorage.getItem("email");

    const section = document.getElementById("recentlyViewedSection");

    const container = document.getElementById("recentlyViewedProducts");

    if (!section || !container) return;

    try {

        let products = [];
        if (!email) {
            let guestIds = [];
            try {
                guestIds = JSON.parse(localStorage.getItem("guestRecentlyViewed") || "[]");
                if (!Array.isArray(guestIds)) guestIds = [];
            } catch (_err) {
                guestIds = [];
            }
            products = guestIds
                .map(id => (productsData || []).find(p => Number(p.id) === Number(id)))
                .filter(Boolean);
        } else {
            const response = await fetch(
                `${API_BASE_URL}/recentlyViewed?email=${encodeURIComponent(email)}`
            );

            products = await response.json();

            if (!response.ok) {
                throw new Error("Unable to load recently viewed products");
            }
        }

        // Hide the entire section if no products were viewed
        if (!products.length) {

            section.style.display = "none";

            container.innerHTML = "";

            return;

        }

        section.style.display = "block";

        container.innerHTML = "";

        products.forEach(product => {

            const div = document.createElement("div");

            div.className = "col-12 col-sm-6 col-lg-4 col-xl-3 mb-4";

            div.innerHTML = `
                <div class="product-card recently-viewed-card">

                    <img
                        src="${normalizeAssetUrl(product.path)}"
                        alt="${escapeReviewHTML(product.name)}"
                    >

                    <h5 class="mt-2">
                        ${escapeReviewHTML(product.name)}
                    </h5>

                    <p class="product-card-price">₹${product.price}</p>

                    <div class="product-card-rating">
                        <span>⭐ ${Number(product.rating || 0).toFixed(1)}</span>
                    </div>

                    <button class="btn btn-outline-primary mt-auto">
                        View Product
                    </button>

                </div>
            `;

            // Open product details when clicked
            div.querySelector(".recently-viewed-card")
                .addEventListener("click", () => {

                    showProductModal(product);

                });

            container.appendChild(div);

        });

    } catch (error) {

        console.error("Recently viewed loading error:", error);

        section.style.display = "none";

    }

}

// ===== ORDERS PAGE SCRIPT =====

/* ==========================
   DISPLAY ORDERS
========================== */

let cachedCustomerOrders = [];
let activeAmazonOrderTab = "all";

function setAmazonOrderTab(tabKey) {
    activeAmazonOrderTab = tabKey || "all";
    document.querySelectorAll(".amazon-order-tab").forEach(tab => {
        tab.classList.toggle("active", tab.dataset.orderTab === activeAmazonOrderTab);
    });
    renderFilteredOrders();
}

function formatAmazonLongDate(dateVal) {
    if (!dateVal) return "-";
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return String(dateVal).split("T")[0] || "-";
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

function openOrderInvoiceModal(orderId) {
    const order = (cachedCustomerOrders || []).find(o => Number(o.id) === Number(orderId));
    const modal = document.getElementById("orderInvoiceModal");
    const body = document.getElementById("orderInvoiceBody");
    if (!order || !modal || !body) return;

    const qty = Number(order.quantity) || 1;
    const price = Number(order.price) || 0;
    const discount = Number(order.discount) || 0;
    const unitFinal = price - (price * discount / 100);
    const lineTotal = unitFinal * qty;

    body.innerHTML = `
        <div class="border rounded p-3 mb-3">
            <div class="d-flex justify-content-between flex-wrap gap-2 mb-2">
                <div><strong>Order #${order.id}</strong></div>
                <div class="text-secondary">Ordered on ${escapeReviewHTML(formatAmazonLongDate(order.date))}</div>
            </div>
            <div class="mb-1"><strong>Recipient:</strong> ${escapeReviewHTML(order.ship_to || receivedUsername || "Customer")}</div>
            ${order.ship_address ? `<div class="mb-1 text-secondary"><strong>Shipping Address:</strong> ${escapeReviewHTML(order.ship_address)}</div>` : ""}
            ${order.expected_delivery ? `<div class="mb-1 text-primary"><strong>Expected Delivery:</strong> ${escapeReviewHTML(order.expected_delivery)}</div>` : ""}
            <div><strong>Payment Mode:</strong> ${escapeReviewHTML(order.payment_mode || "Cash on Delivery")}</div>
        </div>
        <div class="border rounded p-3">
            <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="fw-bold">${escapeReviewHTML(order.productname)} &times; ${qty}</span>
                <span class="fw-bold">&#8377;${lineTotal.toFixed(2)}</span>
            </div>
            <div class="d-flex justify-content-between text-secondary small mb-1">
                <span>Item Price (after ${discount}% discount)</span>
                <span>&#8377;${unitFinal.toFixed(2)} each</span>
            </div>
            <hr class="my-2">
            <div class="d-flex justify-content-between fw-bold fs-6">
                <span>Order Total</span>
                <span class="text-primary">&#8377;${lineTotal.toFixed(2)}</span>
            </div>
        </div>
    `;

    modal.classList.add("show");
}

function closeOrderInvoiceModal() {
    document.getElementById("orderInvoiceModal")?.classList.remove("show");
}

document.getElementById("orderInvoiceModal")?.addEventListener("click", function (event) {
    if (event.target === this) {
        closeOrderInvoiceModal();
    }
});

async function buyOrderItemAgain(productName) {
    const product = (productsData || []).find(p => p.name === productName);
    if (!product) {
        showCartMessage("Product is currently unavailable.", false);
        return;
    }
    if (Number(product.available_quantity) <= 0) {
        showCartMessage("This product is currently out of stock.", false);
        return;
    }
    const added = await addProductToCart(product, 1);
    if (added) {
        await showCartSection();
    }
}

function openProductFromOrder(productName) {
    const product = (productsData || []).find(p => p.name === productName);
    if (product) {
        showProductModal(product);
    } else {
        showProducts();
    }
}

function renderFilteredOrders() {
    const ordersList = document.getElementById("ordersList");
    const countText = document.getElementById("amazonOrderCountText");
    const filterBar = document.getElementById("orderFilterBar");
    if (!ordersList) return;

    if (filterBar) filterBar.style.display = "flex";

    const query = (document.getElementById("orderSearchInput")?.value || "").trim().toLowerCase();
    const timeVal = document.getElementById("orderTimeFilter")?.value || "all";
    const now = Date.now();
    let cutoffDays = null;
    if (timeVal === "30d") cutoffDays = 30;
    else if (timeVal === "3m") cutoffDays = 90;
    else if (timeVal === "6m") cutoffDays = 180;

    const filtered = (cachedCustomerOrders || []).filter(element => {
        const currentStatus = (element.status || "order placed").trim().toLowerCase();
        const isAssigned = Boolean(Number(element.is_assigned)) ||
            currentStatus === "shipped" ||
            currentStatus === "out for delivery" ||
            currentStatus === "can't reach customer";

        if (activeAmazonOrderTab === "buy-again" && currentStatus !== "delivered") return false;
        if (activeAmazonOrderTab === "not-shipped" && (currentStatus !== "order placed" || isAssigned)) return false;
        if (activeAmazonOrderTab === "cancelled" && currentStatus !== "cancelled") return false;

        if (cutoffDays !== null && element.date) {
            const diffDays = (now - new Date(element.date).getTime()) / (1000 * 60 * 60 * 24);
            if (!Number.isNaN(diffDays) && diffDays > cutoffDays) return false;
        }

        if (query) {
            const matchName = String(element.productname || "").toLowerCase().includes(query);
            const matchId = String(element.id || "").includes(query);
            const matchPay = String(element.payment_mode || "").toLowerCase().includes(query);
            if (!matchName && !matchId && !matchPay) return false;
        }

        return true;
    });

    if (countText) {
        countText.textContent = `${filtered.length} ${filtered.length === 1 ? "order" : "orders"}`;
    }

    ordersList.innerHTML = "";

    if (!filtered.length) {
        ordersList.innerHTML = `
            <div class="card p-4 text-center">
                <h5 class="mb-1">No matching orders found</h5>
                <p class="small text-secondary mb-0">Try changing your order tab, search query, or time range.</p>
            </div>
        `;
        return;
    }

    for (const element of filtered) {
        const currentStatus = (element.status || "order placed").trim().toLowerCase();
        const displayStatus = currentStatus
            .split(" ")
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");

        const isDelivered = currentStatus === "delivered";
        const isCancelled = currentStatus === "cancelled";
        const isReturnRequested = currentStatus === "return requested";
        const isReturned = currentStatus === "returned";
        const isAssigned = Boolean(Number(element.is_assigned)) ||
            currentStatus === "shipped" ||
            currentStatus === "out for delivery" ||
            currentStatus === "can't reach customer";

        let isReturnEligible = false;
        if (isDelivered) {
            const deliveryRef = element.delivered_at || element.date;
            if (deliveryRef) {
                const deliveredTime = new Date(deliveryRef).getTime();
                const diffDays = (Date.now() - deliveredTime) / (1000 * 60 * 60 * 24);
                isReturnEligible = !Number.isNaN(diffDays) && diffDays <= 7;
            }
        }

        let statusClass = "text-success";
        let statusHeadline = displayStatus;
        let statusDescription = `Your order is currently ${displayStatus.toLowerCase()}.`;

        if (isDelivered) {
            statusHeadline = `Delivered ${element.delivered_at ? formatAmazonLongDate(element.delivered_at) : ""}`.trim();
            statusDescription = "Package was delivered.";
        } else if (isCancelled) {
            statusClass = "text-danger";
            statusHeadline = "Cancelled";
            statusDescription = "Your order has been cancelled.";
        } else if (isReturnRequested) {
            statusClass = "text-warning";
            statusHeadline = "Return Requested";
            statusDescription = "Your return request has been submitted.";
        } else if (isReturned) {
            statusClass = "text-secondary";
            statusHeadline = "Returned";
            statusDescription = "Your order has been returned.";
        }

        const qty = Number(element.quantity) || 1;
        const unitPrice = (Number(element.price) || 0) * (1 - (Number(element.discount) || 0) / 100);
        const lineTotal = unitPrice * qty;

        let actionButtonsHtml = "";
        if (isDelivered) {
            actionButtonsHtml = `
                <button type="button" class="btn btn-warning amazon-action-pill mb-2" onclick="openOrderInvoiceModal(${Number(element.id)})">
                    Get product support / Invoice
                </button>
                <button type="button" class="btn btn-outline-secondary amazon-action-pill mb-2 write-review-order-btn">
                    Write a product review
                </button>
                ${isReturnEligible ? `
                <button type="button" class="btn btn-outline-warning amazon-action-pill d-inline-flex align-items-center justify-content-center gap-1"
                        data-order-id="${element.id}"
                        onclick="requestReturn(this)">
                    <span class="material-symbols-outlined" style="font-size:16px;">assignment_return</span>
                    <span>Return item</span>
                </button>` : ""}
            `;
        } else if (isCancelled || isReturnRequested || isReturned) {
            actionButtonsHtml = "";
        } else {
            const canCancel = currentStatus === "order placed" && !isAssigned;
            actionButtonsHtml = `
                <button type="button" class="btn btn-primary amazon-action-pill mb-2 d-inline-flex align-items-center justify-content-center gap-1"
                        data-order-id="${element.id}"
                        onclick="openTracking(this)">
                    <span class="material-symbols-outlined" style="font-size:16px;">local_shipping</span>
                    <span>Track package</span>
                </button>
                ${canCancel ? `
                <button type="button" class="btn btn-outline-danger amazon-action-pill d-inline-flex align-items-center justify-content-center gap-1"
                        data-order-id="${element.id}"
                        onclick="cancelOrder(this)">
                    <span class="material-symbols-outlined" style="font-size:16px;">cancel</span>
                    <span>Cancel order</span>
                </button>` : ""}
            `;
        }

        const card = document.createElement("div");
        card.className = "amazon-order-card";
        card.innerHTML = `
            <div class="amazon-order-card-header">
                <div class="amazon-order-meta-group">
                    <div>
                        <span class="amazon-meta-label">ORDER PLACED</span>
                        <span class="amazon-meta-value">${escapeReviewHTML(formatAmazonLongDate(element.date))}</span>
                    </div>
                    <div>
                        <span class="amazon-meta-label">TOTAL</span>
                        <span class="amazon-meta-value">&#8377;${lineTotal.toFixed(2)}</span>
                    </div>
                    <div title="${escapeReviewHTML(element.ship_address || "")}">
                        <span class="amazon-meta-label">SHIP TO</span>
                        <span class="amazon-meta-value text-primary">${escapeReviewHTML(element.ship_to || receivedUsername || "Customer")}</span>
                    </div>
                    <div>
                        <span class="amazon-meta-label">PAYMENT</span>
                        <span class="amazon-meta-value">${escapeReviewHTML(element.payment_mode || "Cash on Delivery")}</span>
                    </div>
                </div>
                <div class="text-md-end">
                    <div class="fw-semibold">ORDER # ${element.id}</div>
                    <div class="d-flex gap-2 justify-content-md-end mt-1">
                        <a href="#" class="text-primary text-decoration-none" onclick="openOrderInvoiceModal(${Number(element.id)}); return false;">View order details</a>
                        <span class="text-secondary">|</span>
                        <a href="#" class="text-primary text-decoration-none" onclick="openOrderInvoiceModal(${Number(element.id)}); return false;">Invoice</a>
                    </div>
                </div>
            </div>

            <div class="amazon-order-card-body">
                <div class="row align-items-center g-3">
                    <div class="col-md-8">
                        <h5 class="${statusClass} fw-bold mb-1">${escapeReviewHTML(statusHeadline)}</h5>
                        <p class="small text-secondary mb-3">${escapeReviewHTML(statusDescription)}</p>

                        <div class="d-flex gap-3 align-items-start">
                            <img src="${normalizeAssetUrl(element.path)}"
                                 class="rounded border flex-shrink-0"
                                 style="width: 90px; height: 90px; object-fit: cover;"
                                 alt="Product Image">
                            <div>
                                <a href="#" class="fw-semibold text-primary text-decoration-none d-block mb-1 review-order-prod-link">
                                    ${escapeReviewHTML(element.productname)}
                                </a>
                                <div class="small text-secondary mb-1">Quantity: <b class="text-body">${qty}</b></div>
                                ${element.expected_delivery && !isDelivered && !isCancelled && !isReturned ? `
                                <div class="expected-delivery-pill mb-2">
                                    <span class="material-symbols-outlined" style="font-size:15px;">event_available</span>
                                    <span>Expected Delivery: ${escapeReviewHTML(element.expected_delivery)}</span>
                                </div>` : ""}
                                ${isDelivered ? `
                                <div class="small text-secondary mb-2">
                                    ${isReturnEligible ? "Return eligible within 7 days of delivery" : "Return window closed (7 days)"}
                                </div>` : ""}
                                ${(isReturnRequested || isReturned) && element.return_reason ? `
                                <div class="small text-secondary mb-2">
                                    Return Reason: <b class="text-body">${escapeReviewHTML(element.return_reason)}</b>
                                </div>` : ""}
                                <button type="button" class="amazon-buy-again-btn buy-again-action-btn">
                                    <span class="material-symbols-outlined" style="font-size:16px;">replay</span>
                                    <span>Buy It Again</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <div class="col-md-4 d-flex flex-column align-items-stretch">
                        ${actionButtonsHtml}
                    </div>
                </div>
            </div>
        `;

        card.querySelector(".review-order-prod-link")?.addEventListener("click", (e) => {
            e.preventDefault();
            openProductFromOrder(element.productname);
        });
        card.querySelector(".buy-again-action-btn")?.addEventListener("click", () => {
            buyOrderItemAgain(element.productname);
        });
        const writeReviewBtn = card.querySelector(".write-review-order-btn");
        if (writeReviewBtn) {
            writeReviewBtn.addEventListener("click", () => openProductFromOrder(element.productname));
        }

        ordersList.appendChild(card);
    }
}

async function displayOrders() {

    const email = localStorage.getItem("email");
    const ordersList = document.getElementById("ordersList");
    const filterBar = document.getElementById("orderFilterBar");

    if (!email) {
        if (filterBar) filterBar.style.display = "none";
        if (ordersList) {
            ordersList.innerHTML = `
                <div class="container mt-4">
                    <div class="card p-4 text-center">
                        <span class="material-symbols-outlined text-primary mb-2" style="font-size:44px;">receipt_long</span>
                        <h5 class="fw-bold mb-2">Sign in to view your orders</h5>
                        <p class="text-secondary small mb-3">Track packages, cancel eligible orders, and manage 7-day returns after signing in.</p>
                        <div class="d-flex justify-content-center gap-2">
                            <button type="button" class="btn btn-primary btn-sm px-4" onclick="goToLoginFromGuest('login')">Sign In</button>
                            <button type="button" class="btn btn-outline-primary btn-sm px-4" onclick="goToLoginFromGuest('register')">Create Account</button>
                        </div>
                    </div>
                </div>
            `;
        }
        return;
    }

    try {

        const response = await fetch(
            `${API_BASE_URL}/getOrders?email=${encodeURIComponent(email)}`
        );

        const data = await response.json();

        if (!response.ok) {
            console.log(data.msg || "Unable to retrieve orders");
            return;
        }

        cachedCustomerOrders = Array.isArray(data) ? data : [];
        renderFilteredOrders();

    } catch (error) {

        console.log("Unable to display orders:", error);

    }

}


/* ==========================
   CANCEL ORDER
========================== */

async function cancelOrder(button) {

    const orderId = button.dataset.orderId;
    const email = localStorage.getItem("email");

    if (!email || !orderId) return;

    if (!confirm("Are you sure you want to cancel this order?")) {
        return;
    }

    button.disabled = true;

    try {

        const response = await fetch(`${API_BASE_URL}/cancelOrder`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email,
                orderId
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showCartMessage(data.msg || "Unable to cancel order", false);
            await displayOrders();
            return;
        }

        showCartMessage(data.msg || "Order cancelled successfully", true);
        await displayOrders();

    } catch (error) {

        console.error("Cancel order error:", error);
        showCartMessage("Something went wrong while cancelling the order", false);
        button.disabled = false;

    }

}


/* ==========================
   REQUEST RETURN
========================== */

let pendingReturnOrderId = null;

function openReturnReasonModal(orderId) {
    const modal = document.getElementById("returnReasonModal");
    const form = document.getElementById("returnReasonForm");
    const otherWrap = document.getElementById("otherReturnReasonWrap");
    const otherInput = document.getElementById("otherReturnReasonInput");
    const errorEl = document.getElementById("returnReasonError");

    if (!modal || !form) return;

    pendingReturnOrderId = orderId;
    form.reset();
    if (otherWrap) otherWrap.style.display = "none";
    if (otherInput) otherInput.value = "";
    if (errorEl) {
        errorEl.textContent = "";
        errorEl.style.display = "none";
    }

    modal.classList.add("show");
}

function closeReturnReasonModal() {
    const modal = document.getElementById("returnReasonModal");
    if (modal) modal.classList.remove("show");
    pendingReturnOrderId = null;
}

document.querySelectorAll('input[name="returnReasonRadio"]').forEach(radio => {
    radio.addEventListener("change", () => {
        const otherWrap = document.getElementById("otherReturnReasonWrap");
        const errorEl = document.getElementById("returnReasonError");
        if (otherWrap) {
            otherWrap.style.display = radio.value === "Other" ? "block" : "none";
        }
        if (errorEl) {
            errorEl.textContent = "";
            errorEl.style.display = "none";
        }
    });
});

document.getElementById("returnReasonModal")?.addEventListener("click", function (event) {
    if (event.target === this) {
        closeReturnReasonModal();
    }
});

document.getElementById("returnReasonForm")?.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = localStorage.getItem("email");
    const orderId = pendingReturnOrderId;
    const errorEl = document.getElementById("returnReasonError");
    const submitBtn = document.getElementById("submitReturnReasonBtn");

    if (!email || !orderId) return;

    const selectedRadio = document.querySelector('input[name="returnReasonRadio"]:checked');
    if (!selectedRadio) {
        if (errorEl) {
            errorEl.textContent = "Please select a return reason.";
            errorEl.style.display = "block";
        }
        return;
    }

    let returnReason = selectedRadio.value;
    if (returnReason === "Other") {
        const customReason = (document.getElementById("otherReturnReasonInput")?.value || "").trim();
        if (!customReason) {
            if (errorEl) {
                errorEl.textContent = "Please describe your return reason.";
                errorEl.style.display = "block";
            }
            return;
        }
        returnReason = customReason;
    }

    if (submitBtn) submitBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/returnOrder`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email,
                orderId,
                returnReason
            })
        });

        const data = await response.json();

        if (!response.ok) {
            if (errorEl) {
                errorEl.textContent = data.msg || "Unable to submit return request";
                errorEl.style.display = "block";
            }
            return;
        }

        closeReturnReasonModal();
        showCartMessage(data.msg || "Return request submitted successfully", true);
        await displayOrders();
    } catch (error) {
        console.error("Return order error:", error);
        if (errorEl) {
            errorEl.textContent = "Something went wrong while requesting return";
            errorEl.style.display = "block";
        }
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

function requestReturn(button) {

    const orderId = button.dataset.orderId;
    const email = localStorage.getItem("email");

    if (!email || !orderId) return;

    openReturnReasonModal(orderId);

}


/* ==========================
   CLOSE TRACKING POPUP
========================== */

function closeTracking() {

    document.getElementById("tracking").style.display = "none";

    document.getElementById("blur").style.display = "none";

}


/* ==========================
   OPEN TRACKING POPUP
========================== */

async function openTracking(button) {

    const orderId = button.dataset.orderId;

    const email = localStorage.getItem("email");

    try {

        const response = await fetch(
            `${API_BASE_URL}/getOrdersStatus?email=${encodeURIComponent(email)}&orderId=${encodeURIComponent(orderId)}`
        );

        const data = await response.json();

        if (!response.ok) {

            console.log("Error:", data);

            alert(data.msg || "Unable to retrieve order status");

            return;

        }

        console.log("Order Status:", data.status);

        const currentStatus = (data.status || "order placed")
            .trim()
            .toLowerCase();

        /* Reset all steps */

        const steps = [

            { id: "placed", status: "order placed" },

            { id: "shipped", status: "shipped" },

            { id: "out", status: "out for delivery" },

            { id: "delivered", status: "delivered" }

        ];

        /* Find current status index */

        const currentIndex = steps.findIndex(
            step => step.status === currentStatus
        );

        /* Update tracking steps */

        steps.forEach((step, index) => {

            const element = document.getElementById(step.id);

            element.classList.remove("active");

            if (currentIndex !== -1 && index <= currentIndex) {

                element.classList.add("active");

            }

        });

        /* Display current status */

        const statusText = currentStatus
            .split(" ")
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");

        document.getElementById("status").textContent = statusText;

        const expRow = document.getElementById("expectedDeliveryRow");
        const expText = document.getElementById("expectedDeliveryDisplay");
        if (expRow && expText) {
            if (data.expected_delivery && currentStatus !== "delivered" && currentStatus !== "cancelled") {
                expText.textContent = data.expected_delivery;
                expRow.style.display = "block";
            } else {
                expText.textContent = "";
                expRow.style.display = "none";
            }
        }

        /* Show popup */

        document.getElementById("tracking").style.display = "block";

        document.getElementById("blur").style.display = "block";

    } catch (error) {

        console.log("Tracking error:", error);

        alert("Unable to retrieve order status");

    }

}


/* ==========================
   LOAD ORDERS
========================== */

// displayOrders() now runs when the My Orders section is opened


// =========================================
// MERGE GLUE: SHOW ORDERS INSIDE THE SAME PAGE
// (existing functions are wrapped, not edited)
// =========================================
const ordersSection = document.getElementById("ordersSection");

function showOrders() {
    productSection.style.display = "none";
    wishlistSection.style.display = "none";
    cartSection.style.display = "none";
    ordersSection.style.display = "block";
    setActiveNav("navOrders");
    const backBtn = document.getElementById("backToProductsBtn");
    if (backBtn) backBtn.style.display = "inline-flex";
    updatePageHeading('My <span class="text-success">Orders</span>');
    displayOrders();
}

["showProducts", "showWishlist", "showCartSection"].forEach(name => {
    const original = window[name];
    window[name] = function (...args) {
        ordersSection.style.display = "none";
        return original.apply(this, args);
    };
});