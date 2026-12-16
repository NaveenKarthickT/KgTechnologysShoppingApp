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

function clearAuthErrors() {
    ["errormsg", "reg-error-msg", "rs-errormsg"].forEach(id => {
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

function register() {
    clearAuthErrors();
    login_page.style.display = "none";
    register_page.style.display = "block";
    fpage.style.display = "none";
}

function loginpage() {
    clearAuthErrors();
    login_page.style.display = "block";
    register_page.style.display = "none";
    fpage.style.display = "none";
}

function forget_page() {
    clearAuthErrors();
    login_page.style.display = "none";
    register_page.style.display = "none";
    fpage.style.display = "block";
}

async function login() {
    const email = document.getElementById("email").value.trim();
    const pass = document.getElementById("password").value;
    clearAuthErrors();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phonePattern = /^\d{10}$/;

    if (email === "" || pass === "") {
        showAuthError("errormsg", "Both email/mobile number and password are required.");
        return;
    }

    if (!emailPattern.test(email) && !phonePattern.test(email)) {
        showAuthError("errormsg", "Enter a valid email address or 10-digit mobile number.");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/agent/user?email=${encodeURIComponent(email)}`);
        const data = await response.json();

        if (response.ok) {
            if (data.password == pass) {
                const approvalStatus = String(data.approval_status || "approved").trim().toLowerCase();
                if (approvalStatus === "pending") {
                    showAuthError("errormsg", "Your agent account is pending admin approval.");
                    return;
                }
                if (approvalStatus === "rejected") {
                    showAuthError("errormsg", "Your agent registration was rejected by admin.");
                    return;
                }
                localStorage.setItem("businessName", data.business_name);
                localStorage.setItem("email", data.email);
                localStorage.setItem("name", data.fullname);

                window.location.href = "AgentDashBoard.html";
            } else {
                showAuthError("errormsg", "Wrong password. Please try again.");
                document.getElementById("password").value = "";
            }
        } else {
            showAuthError("errormsg", data.msg || "Agent not found.");
        }
    } catch (error) {
        console.error("Agent login error:", error);
        showAuthError("errormsg", "Unable to connect to the server.");
    }
}

async function register_suc() {
    const username = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;
    const confirm = document.getElementById("reg-confirm").value;
    const phone = document.getElementById("ph-no").value.trim();

    clearAuthErrors();

    if (username === "" || email === "" || password === "" || confirm === "" || phone === "") {
        showAuthError("reg-error-msg", "All fields are required.");
        return;
    }

    if (!(email.includes("@") && email.includes("."))) {
        showAuthError("reg-error-msg", "Please enter a valid email address.");
        return;
    }

    const specialChars = "@#$%&*!1234567890";
    if (!([...specialChars].some(char => password.includes(char)))) {
        showAuthError("reg-error-msg", "Your password is weak. Include a number or special character (@#$%&*!).");
        return;
    }

    if (password.length < 8) {
        showAuthError("reg-error-msg", "Password should contain a minimum of 8 characters.");
        return;
    }

    if (password !== confirm) {
        showAuthError("reg-error-msg", "Both password and confirm password should be the same.");
        return;
    }

    if (!/^\d{10}$/.test(phone)) {
        showAuthError("reg-error-msg", "Enter a valid 10-digit mobile number.");
        return;
    }

    try {
        const userpresent = await fetch(`${API_BASE_URL}/agent/userexist`);
        const data = await userpresent.json();

        const visited = !Array.isArray(data) || !data.some(element => element.email === email);

        if (!visited) {
            showAuthError("reg-error-msg", "Agent with this email already exists.");
            return;
        }

        const response = await fetch(`${API_BASE_URL}/agent/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username: username,
                email: email,
                pass: password,
                ph: phone
            })
        });

        const result = await response.json();

        if (response.ok) {
            alert(result.msg || "Registration submitted! Waiting for admin approval.");
            document.getElementById("reg-name").value = "";
            document.getElementById("reg-email").value = "";
            document.getElementById("reg-password").value = "";
            document.getElementById("reg-confirm").value = "";
            document.getElementById("ph-no").value = "";
            loginpage();
        } else {
            showAuthError("reg-error-msg", result.msg || "Registration failed.");
        }
    } catch (error) {
        console.error("Agent registration error:", error);
        showAuthError("reg-error-msg", "Unable to connect to the server.");
    }
}

async function forgetpass() {
    const uname = document.getElementById("fmailid").value.trim();
    const fpassword = document.getElementById("fpassword").value;
    const cpassword = document.getElementById("cpassword").value;

    clearAuthErrors();

    if (uname === "" || fpassword === "" || cpassword === "") {
        showAuthError("rs-errormsg", "All fields are required.");
        return;
    }

    if (fpassword !== cpassword) {
        showAuthError("rs-errormsg", "Both password fields must match.");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/agent/forgetpass`, {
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
            alert("Password changed successfully!");
            document.getElementById("fmailid").value = "";
            document.getElementById("fpassword").value = "";
            document.getElementById("cpassword").value = "";
            loginpage();
        } else {
            showAuthError("rs-errormsg", data.msg || "Unable to reset password.");
        }
    } catch (error) {
        console.error("Agent reset password error:", error);
        showAuthError("rs-errormsg", "Unable to connect to the server.");
    }
}
