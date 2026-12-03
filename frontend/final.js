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

    try {

        const response = await fetch(
            `http://localhost:5000/user?email=${encodeURIComponent(receivedEmail)}`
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

});

// =========================================
// PRODUCT QUANTITY
// =========================================

function addQuan(btn) {

    const input = btn.parentElement.querySelector("input");

    input.value = Number(input.value) + 1;

}

function delQuan(btn) {

    const input = btn.parentElement.querySelector("input");

    if (Number(input.value) > 1) {

        input.value = Number(input.value) - 1;

    }

}

// =========================================
// PRODUCT SEARCH + PRICE FILTER
// =========================================

const search = document.getElementById("search");

search.addEventListener("input", function () {

    const value = search.value.trim().toLowerCase();

    const productCards = document.querySelectorAll("#container .col-md-3");

    // Detect price filter keywords

    const aboveMatch = value.match(/above\s*\*(\d+)/);

    const belowMatch = value.match(/below\s*\*(\d+)/);

    const abovePrice = aboveMatch
        ? Number(aboveMatch[1])
        : null;

    const belowPrice = belowMatch
        ? Number(belowMatch[1])
        : null;

    // Remove price filter text to get product name

    let productName = value
        .replace(/above\s*\*\d+/g, "")
        .replace(/below\s*\*\d+/g, "")
        .trim();

    // Exact price search (only if no above/below keyword)

    const exactPriceMatch = !aboveMatch && !belowMatch
        ? productName.match(/\b\d+\b/)
        : null;

    const exactPrice = exactPriceMatch
        ? Number(exactPriceMatch[0])
        : null;

    // Remove exact price from product name

    if (exactPriceMatch) {

        productName = productName
            .replace(exactPriceMatch[0], "")
            .trim();

    }

    productCards.forEach(card => {

        const name = card.querySelector("h5").textContent.toLowerCase();

        const product = productsData.find(item =>
            item.name.toLowerCase() === name
        );

        if (!product) {

            card.style.display = "none";

            return;

        }

        const price = Number(product.price);

        // Product name matching

        const nameMatch =
            productName === "" || name.includes(productName);

        // Price matching

        let priceMatch = true;

        if (abovePrice !== null) {

            priceMatch = price > abovePrice;

        }

        if (belowPrice !== null) {

            priceMatch = price < belowPrice;

        }

        if (exactPrice !== null) {

            priceMatch = price === exactPrice;

        }

        // Show or hide product

        card.style.display = nameMatch && priceMatch ? "" : "none";

    });

});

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

    try {

        const exists = await fetch(
            `http://localhost:5000/cart?email=${encodeURIComponent(email)}`
        );

        if (!exists.ok) {

            throw new Error("Unable to check cart");

        }

        const existsRes = await exists.json();

        if (existsRes.some(item => item.name === product.name)) {

            showCartMessage("Product already added to cart!", false);

            return false;

        }

        const response = await fetch("http://localhost:5000/cart", {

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
            `http://localhost:5000/addquan?email=${encodeURIComponent(email)}`,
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

// =========================================
// GET PRODUCTS
// =========================================

async function getProducts() {

    try {

        const response = await fetch("http://localhost:5000/products");

        const data = await response.json();

        if (!response.ok) {

            throw new Error("Unable to load products");

        }

        productsData = data;

        const container = document.getElementById("container");

        container.innerHTML = "";

        data.forEach(product => {

            const divouter = document.createElement("div");

            const divinner = document.createElement("div");

            divouter.className = "col-md-3 mb-4";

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

                <img src="http://localhost:5000/${product.path}" alt="Product">

                <h5>${escapeReviewHTML(product.name)}</h5>

                <p>Price: ₹${product.price}</p>

                <p>${escapeReviewHTML(product.description || "")}</p>

                <p>⭐ ${Number(product.rating || 0).toFixed(1)}</p>

                <div class="text-secondary d-flex justify-content-between align-items-center m-2">
                    <label>Quantity:</label>
                    <label>
                        <span class="inc" onclick="addQuan(this)">+</span>
                        <input type="number" value="1" min="1" class="quan-input">
                        <span class="dec" onclick="delQuan(this)">−</span>
                    </label>
                </div>

                <button class="btn btn-primary" onclick="cart(this)">
                    Add to Cart
                </button>

                <p class="text-danger stockmsg">
                    Only ${product.available_quantity} are left
                </p>
            `;

            divouter.appendChild(divinner);

            container.appendChild(divouter);

            const stockmsg = divinner.querySelector(".stockmsg");

            stockmsg.style.display =
                Number(product.available_quantity) <= 5
                    ? "block"
                    : "none";

        });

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

    const ContinueShopping = document.getElementById("ContinueShopping");

    ContinueShopping.style.display = "none";

    updatePageHeading(
        'Search For - <span class="text-primary">Products</span>'
    );

}

async function showWishlist() {

    productSection.style.display = "none";

    wishlistSection.style.display = "block";

    cartSection.style.display = "none";

    const ContinueShopping = document.getElementById("ContinueShopping");

    ContinueShopping.style.display = "block";

    updatePageHeading(
        'My - <span class="text-danger">Wishlist</span>'
    );

    await loadWishlist();

}

async function showCartSection() {

    productSection.style.display = "none";

    wishlistSection.style.display = "none";

    cartSection.style.display = "block";

    const ContinueShopping = document.getElementById("ContinueShopping");

    ContinueShopping.style.display = "block";

    updatePageHeading(
        'My - <span class="text-primary">Cart</span>'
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

    details.innerHTML = `
        <div class="product-popup-main">
            <div class="product-popup-image">
                <img src="http://localhost:5000/${product.path}"
                     alt="${escapeReviewHTML(product.name)}">
            </div>

            <div class="product-popup-info">
                <h2 class="product-popup-name">
                    ${escapeReviewHTML(product.name)}
                </h2>

                <h3 class="product-popup-price">
                    ₹${product.price}
                </h3>

                <div class="product-popup-rating">
                    ⭐ ${Number(product.rating || 0).toFixed(1)} / 5
                </div>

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
                        <button onclick="decreasePopupQuantity()">−</button>
                        <input type="number"
                               id="popupQuantity"
                               value="1"
                               min="1"
                               max="${product.available_quantity}">
                        <button onclick="increasePopupQuantity()">+</button>
                    </div>
                </div>

                <div class="product-popup-buttons">
                    <button class="popup-cart-btn btn btn-primary"
                            onclick="addPopupProductToCart()">
                        Add to Cart
                    </button>

                    <button class="popup-order-btn btn btn-success"
                            onclick="placeOrderFromPopup()">
                        Place Order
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

// =========================================
// PRODUCT REVIEWS
// =========================================

async function loadProductReviews(productId) {

    const reviewsList = document.getElementById("reviewsList");

    try {

        const response = await fetch(
            `http://localhost:5000/products/${encodeURIComponent(productId)}/reviews`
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

        reviewsList.innerHTML = reviews.map(review => `
            <div class="review">
                <strong>${escapeReviewHTML(review.username)}</strong>

                <div class="review-stars">
                    ${"★".repeat(Number(review.rating))}
                    ${"☆".repeat(5 - Number(review.rating))}
                </div>

                <p>${escapeReviewHTML(review.comment)}</p>

                ${review.image ? `
                    <div class="review-image">
                        <img src="http://localhost:5000/images/${encodeURIComponent(review.image)}"
                             alt="Customer uploaded product image">
                    </div>
                ` : ""}

                <small class="text-secondary">
                    ${new Date(review.created_at).toLocaleDateString()}
                </small>
            </div>
        `).join("");

    } catch (error) {

        console.error("Review loading error:", error);

        reviewsList.innerHTML = "<p>Unable to load reviews.</p>";

    }

}

async function submitProductReview() {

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

        const response = await fetch("http://localhost:5000/reviews", {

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

    try {

        const response = await fetch(
            `http://localhost:5000/wishlist?email=${encodeURIComponent(email)}`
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

        alert("Please login to use wishlist");

        return;

    }

    const isAdded = wishlistIds.has(Number(productId));

    try {

        let response;

        if (isAdded) {

            response = await fetch(
                `http://localhost:5000/wishlist/${productId}?email=${encodeURIComponent(email)}`,
                {
                    method: "DELETE"
                }
            );

        } else {

            response = await fetch("http://localhost:5000/wishlist", {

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
            `http://localhost:5000/wishlist?email=${encodeURIComponent(email)}`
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

            div.className = "col-md-3 mb-4";

            div.innerHTML = `
                <div class="product-card">
                    <img src="http://localhost:5000/${product.path}"
                         alt="${escapeReviewHTML(product.name)}">

                    <h5 class="mt-2">
                        ${escapeReviewHTML(product.name)}
                    </h5>

                    <p>Price: ₹${product.price}</p>

                    <p>${escapeReviewHTML(product.description || "")}</p>

                    <button class="btn btn-danger"
                            onclick="removeWishlist(${Number(product.id)})">
                        Remove ♥
                    </button>
                </div>
            `;

            wishlistContainer.appendChild(div);

        });

    } catch (error) {

        console.log(error);

        wishlistContainer.innerHTML = "<p>Unable to load wishlist.</p>";

    }

}

async function removeWishlist(productId) {

    const email = localStorage.getItem("email");

    try {

        const response = await fetch(
            `http://localhost:5000/wishlist/${productId}?email=${encodeURIComponent(email)}`,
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

        const response = await fetch(
            `http://localhost:5000/cart?email=${encodeURIComponent(email)}`
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error("Unable to load cart");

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
                <img src="http://localhost:5000/${product.path}"
                     alt="Product">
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

                <button class="btn btn-danger" onclick="deletecart(this)">
                    Remove From Cart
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

        const response = await fetch(
            `http://localhost:5000/cart?email=${encodeURIComponent(email)}`
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error("Unable to calculate cart total");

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

        document.getElementById("online-amount").textContent =
            `₹${onlineAmount.toFixed(2)}`;

        document.getElementById("online-amount").style.color = "green";

        document.getElementById("online-o").textContent =
            `₹${oTotal.toFixed(2)}`;

        document.getElementById("sav-cash").textContent =
            `You have saved ₹${tDis.toFixed(2)} 🎉`;

        document.getElementById("sav-online").textContent =
            `You have saved ₹${(tDis + oTotal * 0.1).toFixed(2)} 🎉`;

        document.getElementById("sav-cash").style.color = "green";

        document.getElementById("sav-online").style.color = "green";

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

        const response = await fetch(
            `http://localhost:5000/cart?email=${encodeURIComponent(receivedEmail)}`
        );

        const data = await response.json();

        if (!response.ok || !data || data.length === 0) {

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

    try {

        const response = await fetch("http://localhost:5000/deletecart", {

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
            `http://localhost:5000/delquan?email=${encodeURIComponent(receivedEmail)}`,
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

async function payy() {

    const email = localStorage.getItem("email");

    await getPriceDetails();

    paymentPop.style.display = "block";

    blurr.style.display = "block";

    try {

        const response = await fetch(
            `http://localhost:5000/checkAddress?email=${encodeURIComponent(email)}`
        );

        const data = await response.json();

        const addressLine = document.getElementById("payment-address-line");

        const changeButton = document.getElementById("changebtn");

        if (response.ok) {

            addressLine.textContent =
                `${data.fullname}, ${data.address}, ${data.city} - ${data.pincode}`;

            changeButton.style.display = "block";

        } else {

            addressLine.textContent = "Please add your delivery address";

            changeButton.style.display = "none";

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

}

function addaddress() {

    paymentPop.style.display = "none";

    addAddress.style.display = "block";

    blurr.style.display = "block";

    saveaddbtn.style.display = "block";

    updatebtn.style.display = "none";

    document.getElementById("fullname").disabled = false;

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

        const response = await fetch("http://localhost:5000/addAddress", {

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

        alert(data.msg || "Address saved successfully");

        addAddress.style.display = "none";

        paymentPop.style.display = "block";

        blurr.style.display = "block";

        await payy();

    } catch (error) {

        console.error(error);

        alert("Something went wrong while saving address");

    }

}

async function changeAddress() {

    addAddress.style.display = "block";

    paymentPop.style.display = "none";

    blurr.style.display = "block";

    saveaddbtn.style.display = "none";

    updatebtn.style.display = "block";

    const email = localStorage.getItem("email");

    try {

        const response = await fetch(
            `http://localhost:5000/checkAddress?email=${encodeURIComponent(email)}`
        );

        const data = await response.json();

        if (!response.ok) {

            alert(data.msg || "Address not found");

            return;

        }

        document.getElementById("fullname").value = data.fullname || "";

        document.getElementById("phone").value = data.phone || "";

        document.getElementById("address").value = data.address || "";

        document.getElementById("city").value = data.city || "";

        document.getElementById("pincode").value = data.pincode || "";

        document.getElementById("fullname").disabled = true;

    } catch (error) {

        console.error(error);

        alert("Unable to load address");

    }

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

        const response = await fetch("http://localhost:5000/updateAddress", {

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

            alert(data.msg || "Unable to update address");

            return;

        }

        alert(data.msg || "Address updated successfully");

        addAddress.style.display = "none";

        paymentPop.style.display = "block";

        blurr.style.display = "block";

        await payy();

    } catch (error) {

        console.error(error);

        alert("Something went wrong while updating address");

    }

}

// =========================================
// PLACE ORDER
// =========================================

async function placeOrder() {

    const email = localStorage.getItem("email");

    try {

        const addressResponse = await fetch(
            `http://localhost:5000/checkAddress?email=${encodeURIComponent(email)}`
        );

        const addressData = await addressResponse.json();

        if (!addressResponse.ok || !addressData) {

            alert("Please add your delivery address before placing the order");

            addaddress();

            return;

        }

        const cartResponse = await fetch(
            `http://localhost:5000/cart?email=${encodeURIComponent(email)}`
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

        const response = await fetch("http://localhost:5000/seller/order", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                email,
                products
            })

        });

        const data = await response.json();

        if (!response.ok) {

            alert(data.msg || "Order failed");

            return;

        }

        alert(data.msg || "Order placed successfully");

        const delQuanRes = await fetch(
            "http://localhost:5000/seller/decreaseQuan",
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

    window.location.href = "index.html";

}

function resetPassword() {

    window.location.href = "index.html";

    localStorage.setItem("openResetPassword", "true");

}

// =========================================
// PROFILE POPUP
// =========================================

async function openProfileModal() {

    document.getElementById("accountPopup").classList.remove("show");

    const modal = document.getElementById("profileModal");

    const email = localStorage.getItem("email");

    modal.classList.add("show");

    document.getElementById("profileMessage").textContent =
        "Loading profile...";

    try {

        const response = await fetch(
            `http://localhost:5000/profile?email=${encodeURIComponent(email)}`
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
        `http://localhost:5000/${data.profile_photo.replace(/\\/g, "/")}`;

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
        formData.append("fullname", fullname);
        formData.append("phone", phone);
        formData.append("address", address);
        formData.append("city", city);
        formData.append("pincode", pincode);

        // ADD PHOTO ONLY IF SELECTED
        if (photo) {
            formData.append("profilePhoto", photo);
        }

        const response = await fetch("http://localhost:5000/updateProfile", {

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

        profileImg.src = `http://localhost:5000/${photoPath}`;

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
            `http://localhost:5000/notifications?email=${encodeURIComponent(notificationEmail)}`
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
            "http://localhost:5000/notifications/markSeen",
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

    if (!email || !productId) return;

    try {

        const response = await fetch(
            "http://localhost:5000/recentlyViewed",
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

    if (!section || !container || !email) return;

    try {

        const response = await fetch(
            `http://localhost:5000/recentlyViewed?email=${encodeURIComponent(email)}`
        );

        const products = await response.json();

        if (!response.ok) {
            throw new Error("Unable to load recently viewed products");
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

            div.className = "col-md-3 mb-4";

            div.innerHTML = `
                <div class="product-card recently-viewed-card">

                    <img
                        src="http://localhost:5000/${product.path}"
                        alt="${escapeReviewHTML(product.name)}"
                    >

                    <h5 class="mt-2">
                        ${escapeReviewHTML(product.name)}
                    </h5>

                    <p>Price: ₹${product.price}</p>

                    <p>
                        ⭐ ${Number(product.rating || 0).toFixed(1)}
                    </p>

                    <button class="btn btn-primary">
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

async function displayOrders() {

    const email = localStorage.getItem("email");

    if (!email) {
        console.log("User email not found");
        return;
    }

    const ordersList = document.getElementById("ordersList");

    try {

        const response = await fetch(
            `http://localhost:5000/getOrders?email=${encodeURIComponent(email)}`
        );

        const data = await response.json();

        if (!response.ok) {
            console.log(data.msg || "Unable to retrieve orders");
            return;
        }

        ordersList.innerHTML = "";

        if (data.length === 0) {
            ordersList.innerHTML = `
                <div class="container mt-4">
                    <div class="card p-4 text-center">
                        <h5>No orders found</h5>
                    </div>
                </div>
            `;
            return;
        }

        for (const element of data) {

            const currentStatus = (element.status || "order placed")
                .trim()
                .toLowerCase();

            const displayStatus = currentStatus
                .split(" ")
                .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                .join(" ");

            const isDelivered = currentStatus === "delivered";

            const container = document.createElement("div");

            container.className = "container mt-4";

            container.innerHTML = `

                <div class="card p-3">

                    <div class="row align-items-center">

                        <div class="col-md-2">

                            <img src="http://localhost:5000/${element.path || ''}"
                                 class="img-fluid"
                                 style="width: 100px; height: 100px; object-fit: contain;"
                                 alt="Product Image">

                        </div>

                        <div class="col-md-6">

                            <h4>${element.productname}</h4>

                            <p class="mb-1">
                                Quantity: <b>${element.quantity}</b>
                            </p>

                            <p class="mb-1">
                                Order ID: <b>${element.id}</b>
                            </p>

                        </div>

                        <div class="col-md-4 text-md-end">

                            <h5 class="text-success">
                                ${displayStatus}
                            </h5>

                            <p>
                                ${isDelivered
                                    ? "Your order has been delivered."
                                    : "Your order is currently " + displayStatus.toLowerCase() + "."}
                            </p>

                            <button class="btn btn-primary"
                                    data-order-id="${element.id}"
                                    onclick="openTracking(this)"
                                    ${isDelivered ? "disabled" : ""}>

                                ${isDelivered ? "Delivered" : "Track Order"}

                            </button>

                        </div>

                    </div>

                </div>

            `;

            ordersList.appendChild(container);

        }

    } catch (error) {

        console.log("Unable to display orders:", error);

    }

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
            `http://localhost:5000/getOrdersStatus?email=${encodeURIComponent(email)}&orderId=${encodeURIComponent(orderId)}`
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
    document.getElementById("ContinueShopping").style.display = "block";
    updatePageHeading('My - <span class="text-success">Orders</span>');
    displayOrders();
}

["showProducts", "showWishlist", "showCartSection"].forEach(name => {
    const original = window[name];
    window[name] = function (...args) {
        ordersSection.style.display = "none";
        return original.apply(this, args);
    };
});