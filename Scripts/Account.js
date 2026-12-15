const Cloud = globalThis.LabCloud
const Btn = document.querySelector(".AccountBtn")
const BtnAvatar = Btn.querySelector(".AccAvatar")
const Modal = document.querySelector(".AccountModal")
const CloseBtn = Modal.querySelector(".AccClose")
const Tabs = Modal.querySelectorAll(".AccTab")
const GuestBox = Modal.querySelector(".AccGuest")
const UserBox = Modal.querySelector(".AccUser")
const NameInput = Modal.querySelector(".AccName")
const PassInput = Modal.querySelector(".AccPass")
const ErrorBox = Modal.querySelector(".AccError")
const SubmitBtn = Modal.querySelector(".AccSubmit")
const LogoutBtn = Modal.querySelector(".AccLogout")
const BigAvatar = Modal.querySelector(".AccBig")
const UserNameEl = Modal.querySelector(".AccUserName")
const StatEl = Modal.querySelector(".AccStat")
const Letters = document.querySelectorAll(".AccLetter")

let Mode = "login"

function Sync() {
    const User = Cloud?.User
    Btn.classList.toggle("LoggedIn", !!User)
    GuestBox.style.display = User ? "none" : "flex"
    UserBox.style.display = User ? "flex" : "none"
    if (!User) {
        BtnAvatar.style.backgroundImage = ""
        BigAvatar.style.backgroundImage = ""
        return
    }
    const Url = `url("${Cloud.AvatarUrl()}")`
    BtnAvatar.style.backgroundImage = Url
    BigAvatar.style.backgroundImage = Url
    const Letter = (User.Name.trim().charAt(0) || "?").toUpperCase()
    Letters.forEach(El => { El.textContent = Letter })
    UserNameEl.textContent = User.Name
    const Count = Cloud.LibraryCount()
    StatEl.textContent = `${Count} invented chemical${Count === 1 ? "" : "s"} in the library`
}

function SetMode(Next) {
    Mode = Next
    Tabs.forEach(T => T.classList.toggle("Active", T.dataset.tab === Next))
    SubmitBtn.textContent = Next === "signup" ? "Create account" : "Log in"
    PassInput.autocomplete = Next === "signup" ? "new-password" : "current-password"
    ErrorBox.textContent = ""
}

function OpenModal() {
    Sync()
    ErrorBox.textContent = ""
    Modal.classList.add("Visible")
    if (!Cloud?.User) setTimeout(() => NameInput.focus(), 50)
}

function CloseModal() {
    Modal.classList.remove("Visible")
}

async function Submit() {
    if (!Cloud) {
        ErrorBox.textContent = "Cloud is unavailable right now"
        return
    }
    ErrorBox.textContent = ""
    SubmitBtn.disabled = true
    const Label = SubmitBtn.textContent
    SubmitBtn.textContent = "..."
    try {
        if (Mode === "signup") await Cloud.SignUp(NameInput.value, PassInput.value)
        else await Cloud.LogIn(NameInput.value, PassInput.value)
        PassInput.value = ""
        CloseModal()
    } catch (Err) {
        ErrorBox.textContent = Err?.message || "Something went wrong"
    } finally {
        SubmitBtn.disabled = false
        SubmitBtn.textContent = Label
    }
}

Btn.addEventListener("click", OpenModal)
CloseBtn.addEventListener("click", CloseModal)
Modal.addEventListener("pointerdown", Event => {
    if (Event.target === Modal) CloseModal()
})
Tabs.forEach(T => T.addEventListener("click", () => SetMode(T.dataset.tab)))
SubmitBtn.addEventListener("click", Submit)
for (const Input of [NameInput, PassInput]) {
    Input.addEventListener("keydown", Event => {
        if (Event.key === "Enter") Submit()
    })
}
LogoutBtn.addEventListener("click", () => {
    Cloud?.LogOut()
    CloseModal()
})
window.addEventListener("keydown", Event => {
    if (Event.code === "Escape") CloseModal()
})

Cloud?.OnChange(Sync)
Sync()