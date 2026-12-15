const TopDrawer = document.querySelector(".TopDrawer")
const DrawerCollapse = document.querySelector(".DrawerCollapse")
const CircleButtons = document.querySelectorAll(".CircleBtn")
const ShelfTabs = document.querySelectorAll(".ShelfTab")
const ShelfRail = document.querySelector(".ShelfRail")
const SearchInput = document.querySelector(".SearchInput")
const SolidBuilderBar = document.querySelector(".SolidBuilderBar")
const SolidModeButtons = document.querySelectorAll(".SolidModeBtn")
const ShapePickButtons = document.querySelectorAll(".ShapePickBtn")
const SpecDiaRange = document.querySelector(".SpecDiaRange")
const SpecDiaVal = document.querySelector(".SpecDiaVal")
const SpecLenRange = document.querySelector(".SpecLenRange")
const SpecLenVal = document.querySelector(".SpecLenVal")
const ActiveIndicator = document.querySelector(".ActiveIndicator")
const ReactionHistory = document.querySelector(".ReactionHistory")
const HistoryToggle = document.querySelector(".HistoryToggle")
const Popover = document.querySelector(".Popover")
const ContextMenu = document.querySelector(".ContextMenu")
const LabelsBtn = document.querySelector(".LabelsBtn")
const LabelUnitBtn = document.querySelector(".LabelUnitBtn")
const ResetBtn = document.querySelector(".ResetBtn")
const SettingsBtn = document.querySelector(".SettingsBtn")
const SettingsModal = document.querySelector(".SettingsModal")
const ModalClose = document.querySelector(".ModalClose")
const ReportModal = document.querySelector(".ReportModal")
const ReportClose = document.querySelector(".ReportClose")
const ReportBtn = document.querySelector(".ReportBtn")
const ReportBody = document.querySelector(".ReportBody")
const LabTempRange = document.querySelector(".LabTempRange")
const LabTempVal = document.querySelector(".LabTempVal")
const SpeedButtons = document.querySelectorAll(".SpeedBtn")
const AirButtons = document.querySelectorAll(".AirBtn")
const ExplosionsToggle = document.querySelector(".ExplosionsToggle")

let ShelfScrollQueued = 0
let ShelfScrollRaf = 0

function FlushShelfScroll() {
    ShelfScrollRaf = 0
    if (ShelfScrollQueued === 0) return
    ShelfRail.scrollLeft += ShelfScrollQueued
    ShelfScrollQueued = 0
}

ShelfRail.addEventListener("wheel", Event => {
    let Dx = Event.deltaX
    let Dy = Event.deltaY
    if (Event.deltaMode === 1) {
        Dx *= 16
        Dy *= 16
    } else if (Event.deltaMode === 2) {
        Dx *= ShelfRail.clientWidth
        Dy *= ShelfRail.clientWidth
    }
    const Delta = Math.abs(Dx) > Math.abs(Dy) ? Dx : Dy
    if (Math.abs(Delta) < 0.1) return
    Event.preventDefault()
    ShelfScrollQueued += Delta
    if (!ShelfScrollRaf) ShelfScrollRaf = requestAnimationFrame(FlushShelfScroll)
}, { passive: false })

let CurrentDrawer = null
let CurrentChemCategory = "Solid"
let SolidSpawnMode = "Pour"
let SolidSpawnShape = "Rod"
let SolidSpawnRadius = 0.07
let SolidSpawnLength = 1.55
let SearchQuery = ""
let PopCurrentTab = "Properties"
let PopCurrentItem = null
let PopCurrentType = null

function SyncSolidBuilderUi() {
    const ShowBar = CurrentDrawer === "Chemicals" && (CurrentChemCategory === "Solid" || CurrentChemCategory === "Organic" || CurrentChemCategory === "Favorites")
    TopDrawer.dataset.solidBar = ShowBar ? "true" : "false"
    if (SolidBuilderBar) SolidBuilderBar.dataset.solidMode = SolidSpawnMode
    SolidModeButtons.forEach(Btn => Btn.classList.toggle("Active", Btn.dataset.solidMode === SolidSpawnMode))
    ShapePickButtons.forEach(Btn => Btn.classList.toggle("Active", Btn.dataset.shape === SolidSpawnShape))
    if (SpecDiaVal) SpecDiaVal.textContent = `${Math.round(SolidSpawnRadius * 100)}mm`
    if (SpecLenVal) SpecLenVal.textContent = `${Math.round(SolidSpawnLength * 10)}cm`
}

SolidModeButtons.forEach(Btn => {
    Btn.addEventListener("click", () => {
        SolidSpawnMode = Btn.dataset.solidMode
        SyncSolidBuilderUi()
        RenderShelf()
    })
})

ShapePickButtons.forEach(Btn => {
    Btn.addEventListener("click", () => {
        SolidSpawnShape = Btn.dataset.shape
        SyncSolidBuilderUi()
    })
})

if (SpecDiaRange) {
    SpecDiaRange.addEventListener("input", () => {
        SolidSpawnRadius = Number(SpecDiaRange.value)
        SyncSolidBuilderUi()
    })
}

if (SpecLenRange) {
    SpecLenRange.addEventListener("input", () => {
        SolidSpawnLength = Number(SpecLenRange.value)
        SyncSolidBuilderUi()
    })
}

function StateTagForChem(State) {
    if (State === "Gas") return "g"
    if (State === "Liquid") return "l"
    if (State === "Particle") return "s"
    return ""
}

function FormatFormula(Parts, StateTag = "") {
    if (!Parts || !Parts.length) return ""
    const Clean = Parts.filter(Part => !/^\(?(aq|l|g|s)\)?$/i.test(Part))
    const Html = Clean.map(Part => {
        const Match = Part.match(/^([A-Za-z()]+)-(\d+)$/)
        if (Match) return `${Match[1]}<sub>${Match[2]}</sub>`
        if (/^-\d+$/.test(Part)) return `<sub>${Part.slice(1)}</sub>`
        return Part
    }).join("")
    return StateTag ? `${Html}<sub>(${StateTag})</sub>` : Html
}

function GetReagentJarArt(Chem, Index) {
    if (Chem.Image) return Chem.Image
    return globalThis.Create3DReagentJarUrl(Chem, Index)
}

const FavoritesSet = new Set(["Water", "Hcl", "NaohSolid", "CopperMetal", "Magnesium", "PermanganateSolid", "Ethanol", "Agno3Solid"])

function ShowPopover(Item, Type, AnchorRect) {
    PopCurrentItem = Item
    PopCurrentType = Type
    RenderPopoverContent()
    const PopW = 286
    const Left = Math.max(14, Math.min(window.innerWidth - PopW - 14, AnchorRect.left + AnchorRect.width * 0.5 - PopW * 0.5))
    const ArrowX = Math.max(20, Math.min(PopW - 20, (AnchorRect.left + AnchorRect.width * 0.5) - Left))
    Popover.style.setProperty("--PopArrowLeft", `${ArrowX}px`)
    Popover.style.left = `${Left}px`
    Popover.style.top = `${AnchorRect.bottom + 12}px`
    Popover.classList.add("Visible")
}

function RenderPopoverContent() {
    const Item = PopCurrentItem
    const Type = PopCurrentType
    if (!Item) return
    Popover.innerHTML = ""

    const Tabs = document.createElement("div")
    Tabs.className = "PopTabs"
    const TabProp = document.createElement("button")
    TabProp.className = "PopTab" + (PopCurrentTab === "Properties" ? " Active" : "")
    TabProp.textContent = "Properties"
    TabProp.addEventListener("click", () => {
        PopCurrentTab = "Properties"
        RenderPopoverContent()
    })
    Tabs.append(TabProp)

    const ReactCount = Item.Reactions?.length ?? 0
    if (ReactCount > 0) {
        const TabReact = document.createElement("button")
        TabReact.className = "PopTab" + (PopCurrentTab === "Reactions" ? " Active" : "")
        TabReact.textContent = `Reactions ${ReactCount}`
        TabReact.addEventListener("click", () => {
            PopCurrentTab = "Reactions"
            RenderPopoverContent()
        })
        Tabs.append(TabReact)
    }
    Popover.append(Tabs)

    if (PopCurrentTab === "Properties") {
        const Head = document.createElement("div")
        Head.className = "PopHead"
        const HeadLeft = document.createElement("div")
        HeadLeft.className = "PopHeadLeft"
        if (Type === "Chemical") {
            const Star = document.createElement("button")
            Star.className = "PopStar" + (FavoritesSet.has(Item.Key) ? " Active" : "")
            Star.innerHTML = FavoritesSet.has(Item.Key) ? "&#9733;" : "&#9734;"
            Star.addEventListener("click", () => {
                if (FavoritesSet.has(Item.Key)) FavoritesSet.delete(Item.Key)
                else FavoritesSet.add(Item.Key)
                Star.className = "PopStar" + (FavoritesSet.has(Item.Key) ? " Active" : "")
                Star.innerHTML = FavoritesSet.has(Item.Key) ? "&#9733;" : "&#9734;"
                RenderShelf()
            })
            HeadLeft.append(Star)
        }
        const Title = document.createElement("span")
        Title.className = "PopoverTitle"
        Title.textContent = Item.Name
        HeadLeft.append(Title)
        Head.append(HeadLeft)
        if (Item.MolarMass) {
            const Molar = document.createElement("span")
            Molar.className = "PopMolar"
            Molar.textContent = `${Item.MolarMass}`
            Head.append(Molar)
        }
        Popover.append(Head)

        const Sub = document.createElement("div")
        Sub.className = "PopoverFormula"
        if (Item.Formula) Sub.innerHTML = FormatFormula(Item.Formula, StateTagForChem(Item.State))
        else Sub.textContent = Item.Material ?? ""
        Popover.append(Sub)

        let Rows = []
        if (Type === "Chemical") {
            Rows = [
                ["Density (g/cm³)", `${Item.Density ?? 1}`],
                ["Solubility (g/100mL)", `${Item.Solubility ?? 0}`]
            ]
        } else if (Type === "Vessel") {
            Rows = [
                ["Capacity", `${Item.EffectiveCapacity ?? Item.Capacity} mL`],
                ["Width (Dia)", `${Item.WidthCm} cm`],
                ["Height", `${Item.HeightCm} cm`],
                ["Max Temp", `${Item.MaxTemp} °C`]
            ]
        } else {
            Rows = [
                ["Dimensions", `${Item.WidthCm} × ${Item.HeightCm} cm`],
                ["Role", Item.Role]
            ]
        }
        for (const [Label, Val] of Rows) {
            const Row = document.createElement("div")
            Row.className = "PopoverRow"
            const K = document.createElement("span")
            K.textContent = Label
            const V = document.createElement("strong")
            V.textContent = Val
            Row.append(K, V)
            Popover.append(Row)
        }

        if (Item.Melt != null && Item.Boil != null) {
            const Thermal = document.createElement("div")
            Thermal.className = "PopThermal"
            const MeltPart = document.createElement("span")
            MeltPart.innerHTML = `&#128167; ${Item.Melt}&deg;C`
            const BoilPart = document.createElement("span")
            BoilPart.innerHTML = `&#9832; ${Item.Boil}&deg;C`
            Thermal.append(MeltPart, BoilPart)
            Popover.append(Thermal)
        }
    } else {
        const List = document.createElement("div")
        List.className = "PopReactionsList"
        for (const Eq of Item.Reactions || []) {
            const Row = document.createElement("div")
            Row.className = "PopReactionItem"
            Row.textContent = Eq
            List.append(Row)
        }
        Popover.append(List)
    }
}

function HidePopover() {
    Popover.classList.remove("Visible")
    PopCurrentItem = null
}

function RenderShelf() {
    SyncSolidBuilderUi()
    ShelfRail.innerHTML = ""
    ShelfRail.classList.remove("ApparatusGrid")
    const Query = SearchQuery.trim().toLowerCase()

    if (CurrentDrawer === "Apparatus") {
        ShelfRail.classList.add("ApparatusGrid")
        const Row1 = document.createElement("div")
        Row1.className = "ApparatusRow"
        for (const Spec of globalThis.Vessels) {
            if (Query && !Spec.Name.toLowerCase().includes(Query)) continue
            const Card = document.createElement("div")
            Card.className = "ShelfCard"
            const Img = document.createElement("img")
            Img.alt = Spec.Name
            globalThis.SafeSetImage(Img, Spec.Image, () => globalThis.ApparatusIcon ? globalThis.ApparatusIcon(Spec.Kind) : "", Spec)
            const Label = document.createElement("span")
            Label.className = "ShelfLabel"
            Label.textContent = Spec.ShortName
            const Sub = document.createElement("span")
            Sub.className = "ShelfSub"
            Sub.textContent = `${Spec.Capacity}mL`
            const Info = document.createElement("button")
            Info.className = "InfoBtn"
            Info.textContent = "i"
            Info.addEventListener("click", Event => {
                Event.stopPropagation()
                ShowPopover(Spec, "Vessel", Card.getBoundingClientRect())
            })
            Card.append(Info, Img, Label, Sub)
            Card.addEventListener("click", () => {
                HidePopover()
                const Spot = globalThis.FindOpenSpot()
                const Added = globalThis.AppPhysics.AddVessel(Spec.Kind, Spot)
                Added.Highlight = 0.8
            })
            Row1.append(Card)
        }

        const Row2 = document.createElement("div")
        Row2.className = "ApparatusRow"
        for (const Spec of globalThis.Equipment) {
            if (Query && !Spec.Name.toLowerCase().includes(Query)) continue
            const Card = document.createElement("div")
            Card.className = "ShelfCard"
            const Img = document.createElement("img")
            Img.alt = Spec.Name
            globalThis.SafeSetImage(Img, Spec.Image, () => globalThis.ApparatusIcon ? globalThis.ApparatusIcon(Spec.Kind) : "", Spec)
            const Label = document.createElement("span")
            Label.className = "ShelfLabel"
            Label.textContent = Spec.ShortName
            const Sub = document.createElement("span")
            Sub.className = "ShelfSub"
            Sub.textContent = Spec.Category === "Cooler" ? "0°C" : Spec.TargetTemp > 22 ? `${Spec.TargetTemp}°C` : Spec.Category
            const Info = document.createElement("button")
            Info.className = "InfoBtn"
            Info.textContent = "i"
            Info.addEventListener("click", Event => {
                Event.stopPropagation()
                ShowPopover(Spec, "Equipment", Card.getBoundingClientRect())
            })
            Card.append(Info, Img, Label, Sub)
            Card.addEventListener("click", () => {
                HidePopover()
                if (Spec.IsConnector) {
                    globalThis.InteractionMode = "Connect"
                    globalThis.ActiveTool = "GlassTube"
                    globalThis.TubeStartVessel = null
                    globalThis.UpdateActiveIndicator()
                    ToggleDrawer(false)
                    return
                }
                if (Spec.IsToolAction === "Cork" || Spec.IsToolAction === "Balloon" || Spec.IsToolAction === "FilterPaper") {
                    globalThis.InteractionMode = "Tool"
                    globalThis.ActiveTool = Spec.IsToolAction
                    globalThis.UpdateActiveIndicator()
                    ToggleDrawer(false)
                    return
                }
                const Spot = globalThis.FindOpenSpot()
                const Added = globalThis.AppPhysics.AddEquipment(Spec.Kind, Spot)
                Added.Highlight = 0.8
            })
            Row2.append(Card)
        }
        ShelfRail.append(Row1, Row2)
        return
    }

    if (CurrentDrawer === "Chemicals") {
        globalThis.Chemicals.forEach((Chem, Index) => {
            const IsFav = FavoritesSet.has(Chem.Key)
            if (CurrentChemCategory === "Favorites" && !IsFav) return
            if (CurrentChemCategory === "Organic" && !Chem.Organic) return
            if (CurrentChemCategory === "Solid" && Chem.State !== "Particle") return
            if (CurrentChemCategory === "Liquid" && Chem.State !== "Liquid") return
            if (CurrentChemCategory === "Gas" && Chem.State !== "Gas") return

            const FormulaFlat = Chem.Formula.map(Part => Part.replace("-", "")).join("")
            if (Query && !Chem.Name.toLowerCase().includes(Query) && !FormulaFlat.toLowerCase().includes(Query)) return

            const Card = document.createElement("div")
            Card.className = "VialCard" + (globalThis.InteractionMode === "Pour" && globalThis.ActiveChemical === Chem ? " Active" : "")
            Card.title = Chem.Name

            const Img = document.createElement("img")
            Img.className = "VialArt"
            Img.alt = Chem.Name
            globalThis.SafeSetImage(Img, Chem.Image, () => GetReagentJarArt(Chem, Index), Chem)

            const StateTag = StateTagForChem(Chem.State)
            const FormulaEl = document.createElement("span")
            FormulaEl.className = "VialFormula" + (FormulaFlat.length >= 6 ? " Compact" : "")
            FormulaEl.innerHTML = FormatFormula(Chem.Formula, StateTag)
            const Lum = Chem.Color[0] * 0.299 + Chem.Color[1] * 0.587 + Chem.Color[2] * 0.114
            const LightFill = Lum > 0.58 && (Chem.Transparency ?? 0) < 0.65 && Chem.State !== "Gas"
            FormulaEl.style.color = LightFill ? "rgba(18, 32, 54, 0.94)" : "rgba(255, 255, 255, 0.98)"
            FormulaEl.style.textShadow = LightFill ? "none" : "0 1px 3px rgba(6, 18, 38, 0.75)"

            const Info = document.createElement("button")
            Info.className = "InfoBtn"
            Info.textContent = "i"
            Info.addEventListener("click", Event => {
                Event.stopPropagation()
                ShowPopover(Chem, "Chemical", Card.getBoundingClientRect())
            })

            Card.append(Info, Img, FormulaEl)
            Card.addEventListener("click", () => {
                HidePopover()
                if (Chem.State === "Particle" && SolidSpawnMode === "Object") {
                    const Spot = globalThis.FindOpenSpot()
                    const AddedObj = globalThis.AppPhysics.AddSolidObject(Chem, SolidSpawnShape, SolidSpawnRadius, SolidSpawnLength, Spot)
                    AddedObj.Highlight = 0.95
                    globalThis.InteractionMode = "Hand"
                    globalThis.ActiveTool = "Hand"
                    globalThis.TubeStartVessel = null
                    globalThis.UpdateActiveIndicator()
                    ToggleDrawer(false)
                    return
                }
                globalThis.ActiveChemical = Chem
                globalThis.InteractionMode = "Pour"
                globalThis.ActiveTool = "Hand"
                globalThis.TubeStartVessel = null
                globalThis.UpdateActiveIndicator()
                RenderShelf()
                if (globalThis.LabAi && !globalThis.LabAi.GetCachedReactions(Chem.Key)) {
                    globalThis.LabAi.GetChemicalReactions(Chem).catch(() => {})
                }
            })
            ShelfRail.append(Card)
        })
        return
    }

    if (CurrentDrawer === "Tools") {
        for (const Tool of globalThis.Tools) {
            if (Query && !Tool.Name.toLowerCase().includes(Query)) continue
            const Card = document.createElement("div")
            Card.className = "ShelfCard" + (globalThis.InteractionMode === "Tool" && globalThis.ActiveTool === Tool.Id ? " Active" : "")
            const Img = document.createElement("img")
            Img.alt = Tool.Name
            globalThis.SafeSetImage(Img, Tool.Image, () => globalThis.ToolIcon(Tool.Id), Tool)
            const Label = document.createElement("span")
            Label.className = "ShelfLabel"
            Label.textContent = Tool.ShortName
            Card.append(Img, Label)
            Card.addEventListener("click", () => {
                HidePopover()
                globalThis.InteractionMode = Tool.Id === "Hand" ? "Hand" : "Tool"
                globalThis.ActiveTool = Tool.Id
                globalThis.TubeStartVessel = null
                globalThis.UpdateActiveIndicator()
                RenderShelf()
                ToggleDrawer(false)
            })
            ShelfRail.append(Card)
        }
    }
}

function ToggleDrawer(ForceState) {
    const Open = ForceState ?? !TopDrawer.classList.contains("Open")
    TopDrawer.classList.toggle("Open", Open)
    if (!Open) {
        CurrentDrawer = null
        CircleButtons.forEach(Btn => Btn.classList.remove("Active"))
        HidePopover()
    }
    SyncSolidBuilderUi()
}

DrawerCollapse.addEventListener("click", () => ToggleDrawer(false))

CircleButtons.forEach(Btn => {
    Btn.addEventListener("click", Event => {
        Event.stopPropagation()
        const DrawerName = Btn.dataset.drawer
        if (CurrentDrawer === DrawerName && TopDrawer.classList.contains("Open")) {
            ToggleDrawer(false)
            return
        }
        CurrentDrawer = DrawerName
        TopDrawer.dataset.mode = DrawerName
        CircleButtons.forEach(B => B.classList.toggle("Active", B === Btn))
        HidePopover()
        RenderShelf()
        ToggleDrawer(true)
    })
})

ShelfTabs.forEach(Tab => {
    Tab.addEventListener("click", () => {
        ShelfTabs.forEach(Item => Item.classList.remove("Active"))
        Tab.classList.add("Active")
        CurrentChemCategory = Tab.dataset.cat
        HidePopover()
        RenderShelf()
    })
})

SearchInput.addEventListener("input", () => {
    SearchQuery = SearchInput.value
    RenderShelf()
})

LabelsBtn.addEventListener("click", () => {
    globalThis.AppRenderer.ShowLabels = !globalThis.AppRenderer.ShowLabels
    LabelsBtn.classList.toggle("Active", globalThis.AppRenderer.ShowLabels)
})

LabelUnitBtn.addEventListener("click", () => {
    const Cycle = { mL: "g", g: "mol", mol: "mL" }
    globalThis.AppRenderer.LabelUnit = Cycle[globalThis.AppRenderer.LabelUnit] ?? "mL"
    LabelUnitBtn.textContent = globalThis.AppRenderer.LabelUnit
})

ResetBtn.addEventListener("click", () => {
    globalThis.SpawnDefaultBench()
    HidePopover()
    globalThis.HideContextMenu?.()
})

HistoryToggle.addEventListener("click", () => {
    ReactionHistory.classList.toggle("Open")
    UpdateReactionHistoryUi()
})

function UpdateReactionHistoryUi() {
    ReactionHistory.innerHTML = ""
    const List = globalThis.AppPhysics.Chemistry.ReactionHistory
    if (!List.length) {
        const Empty = document.createElement("div")
        Empty.className = "HistoryRow"
        Empty.textContent = "No reactions recorded yet."
        ReactionHistory.append(Empty)
        return
    }
    for (const Eq of List) {
        const Row = document.createElement("div")
        Row.className = "HistoryRow"
        Row.textContent = Eq
        ReactionHistory.append(Row)
    }
}

SettingsBtn.addEventListener("click", () => {
    SettingsModal.classList.add("Visible")
})

ModalClose.addEventListener("click", () => {
    SettingsModal.classList.remove("Visible")
})

ReportClose.addEventListener("click", () => {
    ReportModal.classList.remove("Visible")
})

ReportBtn.addEventListener("click", () => {
    SettingsModal.classList.remove("Visible")
    GenerateLabReport()
    ReportModal.classList.add("Visible")
})

function GenerateLabReport() {
    ReportBody.innerHTML = ""
    const NowDate = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })
    const NowTime = new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })

    const Header = document.createElement("div")
    Header.className = "DocHeader"
    Header.innerHTML = `
      <p class="DocOrg">Department of Chemistry &bull; Quantitative Simulation Laboratory</p>
      <h2 class="DocTitle">Laboratory Experiment &amp; Reaction Report</h2>
      <div class="DocMetaGrid">
        <div><strong>Date:</strong> ${NowDate} (${NowTime})</div>
        <div><strong>Atmosphere:</strong> ${globalThis.AppPhysics.AirComposition} Air</div>
        <div><strong>Ambient Temperature:</strong> ${globalThis.AppPhysics.AmbientTemperature}&deg;C</div>
        <div><strong>Pressure:</strong> 1.00 atm</div>
      </div>
    `
    ReportBody.append(Header)

    const SecReactions = document.createElement("div")
    SecReactions.className = "DocSection"
    SecReactions.innerHTML = `<h3 class="DocSectionHeading">I. Chemical Equations &amp; Synthesis History</h3>`
    const History = globalThis.AppPhysics.Chemistry.ReactionHistory
    if (!History.length) {
        SecReactions.innerHTML += `<p style="font-style: italic; color: #64748b;">No chemical reactions have been triggered in this experiment cycle.</p>`
    } else {
        const Table = document.createElement("table")
        Table.className = "DocTable"
        Table.innerHTML = `
          <thead>
            <tr>
              <th style="width: 38px;">#</th>
              <th>Balanced Chemical Equation</th>
              <th style="width: 140px;">Classification</th>
            </tr>
          </thead>
          <tbody>
            ${History.map((Eq, Idx) => `
              <tr>
                <td>${Idx + 1}</td>
                <td><strong>${Eq}</strong></td>
                <td>${ClassifyEquation(Eq)}</td>
              </tr>
            `).join("")}
          </tbody>
        `
        SecReactions.append(Table)
    }
    ReportBody.append(SecReactions)

    const SecInventory = document.createElement("div")
    SecInventory.className = "DocSection"
    SecInventory.innerHTML = `<h3 class="DocSectionHeading">II. Bench Glassware &amp; Specimens</h3>`
    const Vessels = globalThis.AppPhysics.Vessels.filter(V => !V.IsDestroyed)
    const Solids = globalThis.AppPhysics.SolidObjects.filter(S => !S.IsDestroyed)
    if (!Vessels.length && !Solids.length) {
        SecInventory.innerHTML += `<p style="font-style: italic; color: #64748b;">No vessels or specimens present on benchtop.</p>`
    } else {
        const Table = document.createElement("table")
        Table.className = "DocTable"
        Table.innerHTML = `
          <thead>
            <tr>
              <th>Apparatus / Specimen</th>
              <th>Temp (&deg;C)</th>
              <th>Pressure</th>
              <th>Status</th>
              <th>Composition &amp; Mass</th>
            </tr>
          </thead>
          <tbody>
            ${Vessels.map(V => {
                const Summary = globalThis.AppPhysics.Chemistry.SummarizeVessel(V)
                const CompStr = Summary.length
                    ? Summary.map(S => `${S.Formula.map(P => P.replace("-", "")).join("")}(${S.StateTag}) (${S.Amount.toFixed(1)}mL)`).join(", ")
                    : "Empty"
                const StatusStr = V.HasBalloon ? `Balloon (${Math.round(V.BalloonVolume)}mL)` : V.Sealed ? "Sealed (Stoppered)" : V.HasFilter ? "Filter Fitted" : "Open Vessel"
                return `
                  <tr>
                    <td><strong>${V.Name}</strong>${V.Label ? ` &ldquo;${V.Label}&rdquo;` : ""}</td>
                    <td>${Math.round(V.Temperature)}&deg;C</td>
                    <td>${V.Pressure.toFixed(2)} atm</td>
                    <td>${StatusStr}</td>
                    <td>${CompStr}</td>
                  </tr>
                `
            }).join("")}
            ${Solids.map(S => `
              <tr>
                <td><strong>${S.Name}</strong>${S.Label ? ` &ldquo;${S.Label}&rdquo;` : ""}</td>
                <td>${Math.round(S.Temperature)}&deg;C</td>
                <td>1.00 atm</td>
                <td>${S.SubmergedVesselId !== -1 ? "Submerged" : "On Bench"}</td>
                <td>${S.Formula.map(P => P.replace("-", "")).join("")}(s) (${(S.VolumeMl * S.Density).toFixed(1)}g)</td>
              </tr>
            `).join("")}
          </tbody>
        `
        SecInventory.append(Table)
    }
    ReportBody.append(SecInventory)

    const SignBlock = document.createElement("div")
    SignBlock.className = "DocSignBlock"
    SignBlock.innerHTML = `
      <div class="DocSignLine">
        Principal Investigator / Instructor Signature
      </div>
    `
    ReportBody.append(SignBlock)
}

function ClassifyEquation(Eq) {
    if (Eq.includes("Explosion") || Eq.includes("Burning") || Eq.includes("Bright Flash")) return "Combustion / Redox"
    if (Eq.includes("Neutralization") || Eq.includes("H⁺ + OH⁻")) return "Acid-Base Neutralization"
    if (Eq.includes("Precipitate") || Eq.includes("↓")) return "Precipitation"
    if (Eq.includes("Thermite")) return "High-Exotherm Thermite"
    if (Eq.includes("Dehydration")) return "Acid Dehydration"
    if (Eq.includes("Melting") || Eq.includes("Sublimation") || Eq.includes("Condensation")) return "Phase Change"
    if (Eq.includes("→") || Eq.includes("decomp")) return "Decomposition"
    return "Chemical Reaction"
}

LabTempRange.addEventListener("input", () => {
    const Val = Number(LabTempRange.value)
    globalThis.AppPhysics.AmbientTemperature = Val
    LabTempVal.textContent = `${Val}°C`
})

SpeedButtons.forEach(Btn => {
    Btn.addEventListener("click", () => {
        SpeedButtons.forEach(B => B.classList.remove("Active"))
        Btn.classList.add("Active")
        globalThis.AppPhysics.TimeScale = Number(Btn.dataset.speed)
    })
})

AirButtons.forEach(Btn => {
    Btn.addEventListener("click", () => {
        AirButtons.forEach(B => B.classList.remove("Active"))
        Btn.classList.add("Active")
        globalThis.AppPhysics.AirComposition = Btn.dataset.air
    })
})

ExplosionsToggle.addEventListener("click", () => {
    globalThis.AppPhysics.ExplosionsEnabled = !globalThis.AppPhysics.ExplosionsEnabled
    ExplosionsToggle.classList.toggle("Active", globalThis.AppPhysics.ExplosionsEnabled)
    ExplosionsToggle.textContent = globalThis.AppPhysics.ExplosionsEnabled ? "ON" : "OFF"
})

globalThis.RenderShelf = RenderShelf
globalThis.ToggleDrawer = ToggleDrawer
globalThis.UpdateActiveIndicator = UpdateActiveIndicator
globalThis.FindOpenSpot = FindOpenSpot