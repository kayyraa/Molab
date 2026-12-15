const Cloud = globalThis.LabCloud
const Phys = globalThis.AppPhysics

const Btn = document.querySelector(".ProjectsBtn")
const Modal = document.querySelector(".ProjectsModal")
const CloseBtn = Modal.querySelector(".ProjClose")
const NameInput = Modal.querySelector(".ProjNameInput")
const SaveBtn = Modal.querySelector(".ProjSaveBtn")
const SaveRow = Modal.querySelector(".ProjSave")
const MsgEl = Modal.querySelector(".ProjMsg")
const ListEl = Modal.querySelector(".ProjList")

let CurrentId = null

const Clone = V => JSON.parse(JSON.stringify(V))
const KeyOf = Kind => (Kind >= 0 ? globalThis.Chemicals[Kind]?.Key ?? null : null)
const KindOf = Key => globalThis.Chemicals.findIndex(C => C.Key === Key)
const Copy = V => (V ? Array.from(V) : null)

function Say(Text, IsError = false) {
    MsgEl.textContent = Text
    MsgEl.classList.toggle("Error", IsError)
}

function PackLayer(Layer) {
    const Out = Clone(Layer)
    Out.Key = KeyOf(Layer.Kind)
    return Out
}

function UnpackLayers(List) {
    const Out = []
    for (const Layer of List ?? []) {
        const Item = Clone(Layer)
        if (Item.Key) {
            const Kind = KindOf(Item.Key)
            if (Kind < 0) continue
            Item.Kind = Kind
        } else if (!(Item.Kind < 0)) {
            continue
        }
        delete Item.Key
        Out.push(Item)
    }
    return Out
}

function Capture() {
    const Vessels = Phys.Vessels.filter(V => !V.IsDestroyed)
    const Index = new Map(Vessels.map((V, I) => [V.Id, I]))
    return {
        Version: 1,
        Ambient: Phys.AmbientTemperature,
        Air: { ...Phys.AirMix },
        Humidity: Phys.Humidity,
        Equipment: Phys.Equipment.filter(E => !E.IsDestroyed).map(E => ({
            Kind: E.Kind,
            Position: Copy(E.Position),
            Active: E.Active,
            StirActive: E.StirActive,
            TargetTemp: E.TargetTemp,
            Scale: E.Scale,
            WidthScale: E.WidthScale,
            HeightScale: E.HeightScale,
            RingHeight: E.RingHeight,
            Label: E.Label,
            CustomColor: Copy(E.CustomColor)
        })),
        Vessels: Vessels.map(V => ({
            Kind: V.Kind,
            Position: Copy(V.Position),
            Temperature: V.Temperature,
            Pressure: V.Pressure,
            Sealed: V.Sealed,
            HasBalloon: V.HasBalloon,
            HasFilter: V.HasFilter,
            OnStandBase: V.OnStandBase,
            Label: V.Label,
            Scale: V.Scale,
            WidthScale: V.WidthScale,
            HeightScale: V.HeightScale,
            CustomColor: Copy(V.CustomColor),
            Valve: V.Valve,
            Liquids: V.Liquids.map(PackLayer),
            Solids: V.Solids.map(PackLayer),
            Gases: V.Gases.map(PackLayer)
        })),
        Connectors: Phys.Connectors
            .map(C => [Index.get(C.VesselAId), Index.get(C.VesselBId)])
            .filter(P => P[0] !== undefined && P[1] !== undefined),
        Solids: Phys.SolidObjects.filter(S => !S.IsDestroyed).map(S => ({
            Key: S.ChemicalKey,
            Shape: S.Shape,
            Radius: S.Radius,
            Length: S.Length,
            Position: Copy(S.Position),
            Orientation: Copy(S.Orientation),
            Temperature: S.Temperature,
            RemainingFrac: S.RemainingFrac,
            TaperTip: S.TaperTip,
            Label: S.Label,
            CustomColor: Copy(S.CustomColor)
        }))
    }
}

function Restore(D) {
    Phys.Clear()
    Phys.AmbientTemperature = D.Ambient ?? 22
    Phys.SetAir(D.Air ?? Phys.AirMix, D.Humidity ?? 40)

    const TempRange = document.querySelector(".LabTempRange")
    const TempVal = document.querySelector(".LabTempVal")
    const HumRange = document.querySelector(".HumidityRange")
    const HumVal = document.querySelector(".HumidityVal")
    if (TempRange) TempRange.value = Phys.AmbientTemperature
    if (TempVal) TempVal.textContent = `${Phys.AmbientTemperature}°C`
    if (HumRange) HumRange.value = Phys.Humidity
    if (HumVal) HumVal.textContent = `${Math.round(Phys.Humidity)}%`
    document.querySelectorAll(".AirBtn").forEach(B => B.classList.remove("Active"))
    globalThis.SyncAirUi?.()

    for (const E of D.Equipment ?? []) {
        const Item = Phys.AddEquipment(E.Kind, E.Position)
        Item.Active = E.Active ?? Item.Active
        Item.StirActive = E.StirActive ?? Item.StirActive
        Item.TargetTemp = E.TargetTemp ?? Item.TargetTemp
        Item.Scale = E.Scale ?? 1
        Item.WidthScale = E.WidthScale ?? 1
        Item.HeightScale = E.HeightScale ?? 1
        Item.RingHeight = E.RingHeight ?? Item.RingHeight
        Item.Label = E.Label ?? ""
        Item.CustomColor = E.CustomColor ?? null
    }

    const Made = []
    for (const VD of D.Vessels ?? []) {
        const Item = Phys.AddVessel(VD.Kind, VD.Position)
        Item.Temperature = VD.Temperature ?? Phys.AmbientTemperature
        Item.PrevTemperature = Item.Temperature
        Item.Pressure = VD.Pressure ?? 1
        Item.Sealed = !!VD.Sealed
        Item.HasBalloon = !!VD.HasBalloon
        if (VD.HasFilter !== undefined) Item.HasFilter = !!VD.HasFilter
        Item.OnStandBase = !!VD.OnStandBase
        Item.Label = VD.Label ?? ""
        Item.Scale = VD.Scale ?? 1
        Item.WidthScale = VD.WidthScale ?? 1
        Item.HeightScale = VD.HeightScale ?? 1
        Item.CustomColor = VD.CustomColor ?? null
        Item.Valve = VD.Valve ?? 0
        Item.Liquids = UnpackLayers(VD.Liquids)
        Item.Solids = UnpackLayers(VD.Solids)
        Item.Gases = UnpackLayers(VD.Gases)
        Made.push(Item)
    }

    for (const [A, B] of D.Connectors ?? []) {
        if (Made[A] && Made[B]) Phys.AddConnector(Made[A], Made[B])
    }

    for (const S of D.Solids ?? []) {
        const Chem = globalThis.Chemicals.find(C => C.Key === S.Key)
        if (!Chem) continue
        const Item = Phys.AddSolidObject(Chem, S.Shape, S.Radius, S.Length, S.Position)
        for (let I = 0; I < 3; I++) {
            Item.Position[I] = S.Position[I]
            Item.TargetPos[I] = S.Position[I]
        }
        if (S.Orientation) {
            Item.Orientation.set(S.Orientation)
            Item.TargetQuat.set(S.Orientation)
        }
        Item.Velocity = [0, 0, 0]
        Item.AngularVelocity = [0, 0, 0]
        Item.Temperature = S.Temperature ?? Phys.AmbientTemperature
        Item.RemainingFrac = S.RemainingFrac ?? 1
        Item.TaperTip = S.TaperTip ?? 1
        Item.Label = S.Label ?? ""
        Item.CustomColor = S.CustomColor ?? null
        Item.UpdateInertia()
    }
}

function Pack() {
    const Text = JSON.stringify(Capture())
    if (Text.length > 900000) throw new Error("This lab is too large to save")
    return Text
}

function SyncLock() {
    const LoggedIn = !!Cloud?.User
    SaveRow.classList.toggle("Locked", !LoggedIn)
    if (!LoggedIn) Say("Log in to save projects. You can still open anyone's project.")
    else if (MsgEl.textContent.startsWith("Log in")) Say("")
}

function MakeBtn(Label, Cls, OnClick) {
    const B = document.createElement("button")
    B.type = "button"
    B.className = "ProjBtn" + (Cls ? " " + Cls : "")
    B.textContent = Label
    B.addEventListener("click", async () => {
        B.disabled = true
        try {
            await OnClick()
        } catch (Err) {
            Say(Err?.message || "Something went wrong", true)
        } finally {
            B.disabled = false
        }
    })
    return B
}

function RenderList(Docs) {
    ListEl.innerHTML = ""
    if (!Docs.length) {
        const Empty = document.createElement("div")
        Empty.className = "ProjEmpty"
        Empty.textContent = "No projects yet."
        ListEl.append(Empty)
        return
    }
    for (const P of Docs) {
        const Row = document.createElement("div")
        Row.className = "ProjRow" + (P.id === CurrentId ? " Current" : "")

        const Avatar = document.createElement("div")
        Avatar.className = "ProjAvatar"
        const Url = Cloud.AvatarFromSeed(P.AuthorSeed)
        if (Url) Avatar.style.backgroundImage = `url("${Url}")`
        else Avatar.textContent = (P.AuthorName || "?").charAt(0).toUpperCase()

        const Info = document.createElement("div")
        Info.className = "ProjInfo"
        const Title = document.createElement("span")
        Title.className = "ProjTitle"
        Title.textContent = P.Name || "Untitled"
        const Meta = document.createElement("span")
        Meta.className = "ProjMeta"
        Meta.textContent = `${P.AuthorName || "unknown"} • ${P.Updated ? new Date(P.Updated).toLocaleDateString() : ""}`
        Info.append(Title, Meta)

        const Actions = document.createElement("div")
        Actions.className = "ProjActions"
        Actions.append(MakeBtn("Open", "Primary", async () => {
            let Data
            try { Data = JSON.parse(P.Data) } catch { throw new Error("This project is corrupted or empty") }
            Restore(Data)
            CurrentId = P.id
            NameInput.value = P.Name || ""
            CloseModal()
        }))

        if (Cloud.Owns(P)) {
            Actions.append(MakeBtn("Overwrite", "", async () => {
                if (!confirm(`Overwrite "${P.Name}" with the current lab?`)) return
                await Cloud.UpdateProject(P.id, { Data: Pack() })
                CurrentId = P.id
                Say(`Overwrote "${P.Name}"`)
                await Refresh()
            }))
            Actions.append(MakeBtn("Rename", "", async () => {
                const Next = prompt("New project name", P.Name || "")
                if (Next === null) return
                const Clean = Next.trim().slice(0, 40)
                if (!Clean) throw new Error("Name cannot be empty")
                await Cloud.UpdateProject(P.id, { Name: Clean })
                if (CurrentId === P.id) NameInput.value = Clean
                Say("Renamed")
                await Refresh()
            }))
            Actions.append(MakeBtn("Delete", "Danger", async () => {
                if (!confirm(`Delete "${P.Name}" permanently?`)) return
                await Cloud.DeleteProject(P.id)
                if (CurrentId === P.id) CurrentId = null
                Say("Deleted")
                await Refresh()
            }))
        }

        Row.append(Avatar, Info, Actions)
        ListEl.append(Row)
    }
}

async function Refresh() {
    if (!ListEl.children.length) {
        const Loading = document.createElement("div")
        Loading.className = "ProjEmpty"
        Loading.textContent = "Loading..."
        ListEl.append(Loading)
    }
    try {
        RenderList(await Cloud.ListProjects())
    } catch (Err) {
        ListEl.innerHTML = ""
        Say("Could not load projects", true)
    }
}

function OpenModal() {
    Say("")
    SyncLock()
    Modal.classList.add("Visible")
    Refresh()
}

function CloseModal() {
    Modal.classList.remove("Visible")
}

SaveBtn.addEventListener("click", async () => {
    const Name = NameInput.value.trim()
    if (!Name) return Say("Enter a project name first", true)
    SaveBtn.disabled = true
    try {
        CurrentId = await Cloud.SaveProject(Name, Pack())
        Say(`Saved "${Name}"`)
        await Refresh()
    } catch (Err) {
        Say(Err?.message || "Save failed", true)
    } finally {
        SaveBtn.disabled = false
    }
})

NameInput.addEventListener("keydown", Event => {
    if (Event.key === "Enter") SaveBtn.click()
})

Btn.addEventListener("click", OpenModal)
CloseBtn.addEventListener("click", CloseModal)
Modal.addEventListener("pointerdown", Event => {
    if (Event.target === Modal) CloseModal()
})
window.addEventListener("keydown", Event => {
    if (Event.code === "Escape") CloseModal()
})

Cloud?.OnChange(() => {
    SyncLock()
    if (Modal.classList.contains("Visible")) Refresh()
})