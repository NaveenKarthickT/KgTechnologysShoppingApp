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

const login_page = document.getElementById("login-page");
const register_page = document.getElementById("register-page");
const fpage = document.getElementById("fpage");
const admin_login = document.getElementById("admin-login");

function clearAuthErrors() {
    ["errormsg", "reg-error-msg", "rs-errormsg", "admin-errormsg"].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.style.display = "none";
            el.textContent = "";
        }
    });
}

function showAuthError(id, message) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = "block";
    el.textContent = message;
}

function showAuthSection(activeEl) {
    clearAuthErrors();
    [login_page, register_page, fpage, admin_login].forEach(el => {
        if (el) el.style.display = el === activeEl ? "block" : "none";
    });
}

function togglePassword(inputId, btn) {
    const input = document.getElementById(inputId);
    const icon = btn?.querySelector(".material-symbols-outlined");
    if (!input) return;

    if (input.type === "password") {
        input.type = "text";
        if (icon) icon.textContent = "visibility_off";
    } else {
        input.type = "password";
        if (icon) icon.textContent = "visibility";
    }
}

function isValidEmailOrPhone(value) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phonePattern = /^\d{10}$/;
    return emailPattern.test(value) || phonePattern.test(value);
}

function continueAsGuest() {
    localStorage.removeItem("email");
    localStorage.removeItem("username");
    localStorage.removeItem("profilePhoto");
    localStorage.removeItem("actualCount");
    localStorage.setItem("guestMode", "true");
    window.location.href = "final.html";
}

async function mergeGuestCartOnLogin(userEmail, userName) {
    let guestCart = [];
    try {
        guestCart = JSON.parse(localStorage.getItem("guestCart") || "[]");
    } catch (_err) {
        guestCart = [];
    }
    if (!Array.isArray(guestCart) || !guestCart.length) return;

    try {
        const existingRes = await fetch(`${API_BASE_URL}/cart?email=${encodeURIComponent(userEmail)}`);
        const existingItems = existingRes.ok ? await existingRes.json() : [];
        const existingNames = new Set((existingItems || []).map(i => i.name));

        for (const item of guestCart) {
            if (!item?.name || existingNames.has(item.name)) continue;
            await fetch(`${API_BASE_URL}/cart`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: userEmail,
                    username: userName,
                    productName: item.name,
                    quantity: Number(item.quantity) || 1,
                    cartCount: Number(item.quantity) || 1
                })
            });
            await fetch(`${API_BASE_URL}/addquan?email=${encodeURIComponent(userEmail)}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" }
            });
        }
        localStorage.removeItem("guestCart");
    } catch (err) {
        console.warn("Guest cart sync skipped:", err);
    }
}

async function login() {
    const email = document.getElementById("email").value.trim();
    const pass = document.getElementById("password").value;
    clearAuthErrors();

    if (email === "" || pass === "") {
        showAuthError("errormsg", "Both email/mobile number and password are required.");
        return;
    }

    if (!isValidEmailOrPhone(email)) {
        showAuthError("errormsg", "Enter a valid email address or 10-digit mobile number.");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/user?email=${encodeURIComponent(email)}`);
        const data = await response.json();

        if (response.ok) {
            if (data.password == pass) {
                const resolvedEmail = data.email || data.phone || email;
                localStorage.removeItem("guestMode");
                localStorage.setItem("username", data.names);
                localStorage.setItem("email", resolvedEmail);
                localStorage.setItem("profilePhoto", data.profile_photo || "");
                await mergeGuestCartOnLogin(resolvedEmail, data.names);
                window.location.href = "final.html";
            } else {
                showAuthError("errormsg", "Wrong password. Please try again.");
                document.getElementById("password").value = "";
            }
        } else {
            showAuthError("errormsg", data.msg || "User not found.");
        }
    } catch (error) {
        console.error("Login error:", error);
        showAuthError("errormsg", "Unable to connect to the server. Please try again.");
    }
}

function register() {
    showAuthSection(register_page);
}

async function register_suc() {
    const username = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;
    const confirm = document.getElementById("reg-confirm").value;

    clearAuthErrors();

    if (username === "" || email === "" || password === "" || confirm === "") {
        showAuthError("reg-error-msg", "All fields are required.");
        return;
    }

    if (!isValidEmailOrPhone(email)) {
        showAuthError("reg-error-msg", "Please enter a valid email address or 10-digit mobile number.");
        return;
    }

    const specialChars = "@#$%&*!1234567890";
    if (![...specialChars].some(char => password.includes(char))) {
        showAuthError("reg-error-msg", "Your password is weak. Include a number or special character (@#$%&*!).");
        return;
    }

    if (password.length < 8) {
        showAuthError("reg-error-msg", "Password should contain a minimum of 8 characters.");
        return;
    }

    if (password !== confirm) {
        showAuthError("reg-error-msg", "Password and confirm password must match.");
        return;
    }

    try {
        const userpresent = await fetch(`${API_BASE_URL}/userexist`);
        const data = await userpresent.json();

        if (!userpresent.ok) {
            showAuthError("reg-error-msg", data.msg || "Unable to verify user. Please try again.");
            return;
        }

        if (
            Array.isArray(data) &&
            data.some(element => element.email === email || element.phone === email)
        ) {
            showAuthError("reg-error-msg", "An account with this email or mobile number already exists.");
            return;
        }

        const formData = new FormData();
        formData.append("username", username);
        formData.append("email", email);
        formData.append("pass", password);
        formData.append("cartCount", 0);

        const response = await fetch(`${API_BASE_URL}/register`, {
            method: "POST",
            body: formData
        });

        const result = await response.json();

        if (response.ok) {
            alert("Registration Successful");
            showAuthSection(login_page);
            document.getElementById("reg-name").value = "";
            document.getElementById("reg-email").value = "";
            document.getElementById("reg-password").value = "";
            document.getElementById("reg-confirm").value = "";
        } else {
            showAuthError("reg-error-msg", result.msg || "Registration failed.");
        }
    } catch (error) {
        console.error("Registration error:", error);
        showAuthError("reg-error-msg", "Unable to connect to the server.");
    }
}

function loginpage() {
    showAuthSection(login_page);
}

async function forgetpass() {
    const fpassword = document.getElementById("fpassword").value;
    const cpassword = document.getElementById("cpassword").value;
    const uname = document.getElementById("fmailid").value.trim();

    clearAuthErrors();

    if (fpassword === "" || cpassword === "" || uname === "") {
        showAuthError("rs-errormsg", "All fields are required.");
        return;
    }

    if (!isValidEmailOrPhone(uname)) {
        showAuthError("rs-errormsg", "Enter a valid email address or 10-digit mobile number.");
        return;
    }

    if (fpassword !== cpassword) {
        showAuthError("rs-errormsg", "Both password fields must match.");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/forgetpass`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                newpass: fpassword,
                uname: uname
            })
        });

        const data = await response.json();

        if (response.ok) {
            alert("Password changed successfully");
            document.getElementById("fmailid").value = "";
            document.getElementById("fpassword").value = "";
            document.getElementById("cpassword").value = "";
            loginpage();
        } else {
            showAuthError("rs-errormsg", data.msg || "Unable to reset password.");
        }
    } catch (error) {
        console.error("Reset password error:", error);
        showAuthError("rs-errormsg", "Unable to connect to the server.");
    }
}

function forget_page() {
    showAuthSection(fpage);
}

function adminlogin() {
    showAuthSection(admin_login);
}

function adminLoginsuc() {
    const email = document.getElementById("admin-email").value.trim();
    const pass = document.getElementById("admin-password").value;
    clearAuthErrors();

    if (email === "" || pass === "") {
        showAuthError("admin-errormsg", "Admin email and password are required.");
        return;
    }

    if ((email === "admin@cheapbuy.com" || email === "admin@gmail.com") && pass === "admin123") {
        window.location.href = "admin.html";
    } else {
        showAuthError("admin-errormsg", "Invalid admin email or password.");
    }
}

if (localStorage.getItem("openResetPassword") === "true") {
    showAuthSection(fpage);
    localStorage.removeItem("openResetPassword");
} else if (localStorage.getItem("openRegister") === "true") {
    showAuthSection(register_page);
    localStorage.removeItem("openRegister");
}

// =========================================
// AMAZON-STYLE LOGIN ADVERTISEMENT CAROUSEL
// =========================================

let loginAdCurrentIndex = 0;
let loginAdTimer = null;

function renderLoginAdSlide(index) {
    const slides = document.querySelectorAll("#loginAdCarousel .login-ad-slide");
    const dots = document.querySelectorAll("#loginAdDots .ad-dot");
    if (!slides.length) return;

    loginAdCurrentIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, idx) => {
        slide.classList.toggle("active", idx === loginAdCurrentIndex);
    });
    dots.forEach((dot, idx) => {
        dot.classList.toggle("active", idx === loginAdCurrentIndex);
    });
}

function nextLoginAd() {
    renderLoginAdSlide(loginAdCurrentIndex + 1);
    restartLoginAdTimer();
}

function prevLoginAd() {
    renderLoginAdSlide(loginAdCurrentIndex - 1);
    restartLoginAdTimer();
}

function goToLoginAd(index) {
    renderLoginAdSlide(index);
    restartLoginAdTimer();
}

function focusLoginFromAd() {
    showAuthSection(login_page);
    document.getElementById("email")?.focus();
}

function restartLoginAdTimer() {
    if (loginAdTimer) clearInterval(loginAdTimer);
    loginAdTimer = setInterval(() => {
        renderLoginAdSlide(loginAdCurrentIndex + 1);
    }, 4500);
}

(function initLoginAdCarousel() {
    const carousel = document.getElementById("loginAdCarousel");
    if (!carousel) return;
    carousel.addEventListener("mouseenter", () => {
        if (loginAdTimer) clearInterval(loginAdTimer);
    });
    carousel.addEventListener("mouseleave", restartLoginAdTimer);
    restartLoginAdTimer();
})();
