const login_page = document.getElementById("login-page")
const register_page = document.getElementById("register-page")
const fpage=document.getElementById("fpage")

function register(){
     login_page.style.display = "none";
     register_page.style.display="block";
}
function loginpage(){
    login_page.style.display = "block";
    register_page.style.display="none";
     fpage.style.display="none";
}
function forget_page(){
     login_page.style.display = "none";
      fpage.style.display="block";
}

async function login(){
    const email = document.getElementById("email").value;
    const pass = document.getElementById("password").value;
    const errorMsg=document.getElementById("errormsg")
    const response = await fetch(`http://localhost:5000/seller/user?email=${email}`);

    
    const data = await response.json();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (email === "") {
          errorMsg.style.display="block"
           errorMsg.textContent ="Enter your mail id !"
        return;
    }

    if (!emailPattern.test(email)) {
         errorMsg.style.display="block"
        errorMsg.textContent ="Enter a Valid email Address!"
        return;
    }
    
    if (email =="" || pass ==""){
        errorMsg.style.display="block";
         errorMsg.textContent ="! Both email and password are required"
         document.getElementById("email").value="";
         document.getElementById("password").value="";
         console.log(`${email.value} console`)
         return;
    }
    if(response.ok){
        if(data.password == pass){
            localStorage.setItem("businessName",data.business_name) 
            localStorage.setItem("email", data.email);
            localStorage.setItem("name",data.name);
            localStorage.setItem("businessLogo", data.business_logo || "");
            localStorage.setItem("profilePhoto", data.profile_photo || "");
            window.location.href="seller.html";
            
        }
        else{
            errorMsg.style.display="block"
           errorMsg.textContent ="! Wrong Password . Try Again"
            document.getElementById("email").value="";
             document.getElementById("password").value="";
        }
    }
    else{
         errorMsg.style.display="block"
        errorMsg.textContent=`! ${data.msg}`
         document.getElementById("email").value="";
          document.getElementById("password").value="";
    }

}



async function register_suc() {

    const username = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;
    const confirm = document.getElementById("reg-confirm").value;
    const buisnessName = document.getElementById("Buisness-Name").value.trim();
    const phone = document.getElementById("ph-no").value.trim();
    const logo = document.getElementById("business-logo").files[0];
    const profilePhoto = document.getElementById("profile-photo").files[0];
    const errorMsg = document.getElementById("reg-error-msg");

    if (
        username === "" ||
        email === "" ||
        password === "" ||
        confirm === "" ||
        buisnessName === "" ||
        phone === "" ||
        !logo ||
        !profilePhoto
    ) {
        errorMsg.style.display = "block";
        errorMsg.textContent = "! All fields including business logo and profile photo are required";
        return;
    }

    // Password validation
    let specialChars = "@#$%&*!1234567890";

    if (!([...specialChars].some(char => password.includes(char)))) {
        errorMsg.style.display = "block";
        errorMsg.textContent = "! Your password is weak";
        return;
    }

    if (password.length < 8) {
        errorMsg.style.display = "block";
        errorMsg.textContent = "! Password should contain minimum 8 characters";
        return;
    }

    if (password !== confirm) {
        errorMsg.style.display = "block";
        errorMsg.textContent = "! Both passwords should be the same";
        return;
    }

    if (phone.length !== 10 || !/^\d{10}$/.test(phone)) {
        errorMsg.style.display = "block";
        errorMsg.textContent = "! Invalid mobile number";
        return;
    }

    if (!logo.type.startsWith("image/")) {
        errorMsg.style.display = "block";
        errorMsg.textContent = "! Please upload a valid image";
        return;
    }

    if (logo.size > 2 * 1024 * 1024) {
        errorMsg.style.display = "block";
        errorMsg.textContent = "! Logo size should be less than 2MB";
        return;
    }
    if (!profilePhoto.type.startsWith("image/")) {
    errorMsg.style.display = "block";
    errorMsg.textContent = "! Please upload a valid profile photo";
    return;
}

if (profilePhoto.size > 2 * 1024 * 1024) {
    errorMsg.style.display = "block";
    errorMsg.textContent = "! Profile photo size should be less than 2MB";
    return;
}
    // Check existing seller
    const userpresent = await fetch("http://localhost:5000/seller/userexist");
    const data = await userpresent.json();

    const visited = !data.some(element => element.email === email);

    if (!visited) {
        errorMsg.style.display = "block";
        errorMsg.textContent = "! User already exists";
        return;
    }

    // Create FormData
    const formData = new FormData();

    formData.append("username", username);
    formData.append("email", email);
    formData.append("pass", password);
    formData.append("buis", buisnessName);
    formData.append("ph", phone);
    formData.append("logo", logo);
    formData.append("profilePhoto", profilePhoto);
    // Register seller
    const response = await fetch("http://localhost:5000/seller/register", {
        method: "POST",
        body: formData
    });

    const result = await response.json();

    if (response.ok) {
        errorMsg.style.display = "none";
        alert("Registration Successful!");

        login_page.style.display = "block";
        register_page.style.display = "none";
        fpage.style.display = "none";

        // Clear registration fields
        document.getElementById("reg-name").value = "";
        document.getElementById("reg-email").value = "";
        document.getElementById("reg-password").value = "";
        document.getElementById("reg-confirm").value = "";
        document.getElementById("Buisness-Name").value = "";
        document.getElementById("ph-no").value = "";
        document.getElementById("business-logo").value = "";
        logoPreview.style.display = "none";
        document.getElementById("profile-photo").value = "";
profilePreview.style.display = "none";
profilePreview.src = "";
    }
    else {
        errorMsg.style.display = "block";
        errorMsg.textContent = result.msg || "! Registration failed";
    }
}


if (localStorage.getItem("openResetPassword") === "true") {

    login_page.style.display = "none";
    register_page.style.display = "none";
    fpage.style.display = "block";

    localStorage.removeItem("openResetPassword");
}
const logoInput = document.getElementById("business-logo");
const logoPreview = document.getElementById("logo-preview");

logoInput.addEventListener("change", function () {

    const file = this.files[0];

    if (file) {
        logoPreview.src = URL.createObjectURL(file);
        logoPreview.style.display = "block";
    }
});

// ================= PROFILE PHOTO PREVIEW =================

const profileInput = document.getElementById("profile-photo");
const profilePreview = document.getElementById("profile-preview");

profileInput.addEventListener("change", function () {

    const file = this.files[0];

    if (file) {
        profilePreview.src = URL.createObjectURL(file);
        profilePreview.style.display = "block";
    }

});