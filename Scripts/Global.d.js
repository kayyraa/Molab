const Icon = document.querySelector(".Icon")

new Task("HideIcon", () => {
    Icon.style.filter = "blur(32px)"
    Icon.style.opacity = "0"
    setTimeout(() => Icon.remove(), 250)
})

Remote.On("Document", "Click MouseDown TouchStart", () => Task.Get("HideIcon").Start(), { Once: true })

const Canvas = document.querySelector(".Canvas")
const FpsNav = document.querySelector(".FpsNav")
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
const ReactionBanner = document.querySelector(".ReactionBanner")
const HistoryToggle = document.querySelector(".HistoryToggle")
const ReactionHistory = document.querySelector(".ReactionHistory")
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
const ZoomInBtn = document.getElementById("ZoomIn")
const ZoomOutBtn = document.getElementById("ZoomOut")

let CursorTooltip = document.querySelector(".CursorTooltip")
if (!CursorTooltip) {
    CursorTooltip = document.createElement("div")
    CursorTooltip.className = "CursorTooltip"
    document.body.appendChild(CursorTooltip)
}

const IsSmallScreen = () => window.innerWidth <= 760 || matchMedia("(pointer: coarse)").matches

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

const AppRenderer = new globalThis.Renderer(Canvas)
const AppPhysics = new globalThis.Physics()
AppRenderer.Physics = AppPhysics
globalThis.AppPhysics = AppPhysics
AppRenderer.Start()

globalThis.RefreshShelf = () => {
    try { RenderShelf() } catch (E) {}
}

globalThis.OnRendererReady = () => {
    try { RenderShelf() } catch (E) {}
}

let CamTargetDist = AppRenderer.CamDist
let CamTargetPos = [...AppRenderer.CamTarget]
let CamSmooth = 0.14
let ZoomHold = 0

function ClampCamTarget() {
    CamTargetPos[0] = Math.max(-5.5, Math.min(5.5, CamTargetPos[0]))
    CamTargetPos[2] = Math.max(-3.2, Math.min(3.2, CamTargetPos[2]))
}

function ZoomBy(Delta) {
    CamTargetDist = Math.max(globalThis.CamMinDist, Math.min(globalThis.CamMaxDist, CamTargetDist + Delta))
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

const VialArtCache = new Map()

function GetReagentJarArt(Chem, Index) {
    const CacheKey = Chem.Name + "|3dj"
    if (VialArtCache.has(CacheKey)) return VialArtCache.get(CacheKey)
    const Url = globalThis.Create3DReagentJarUrl(Chem, Index)
    VialArtCache.set(CacheKey, Url)
    return Url
}

function LoadFavorites() {
    try {
        const Raw = localStorage.getItem("MolabFavorites")
        if (Raw) return new Set(JSON.parse(Raw))
    } catch {}
    return new Set(["Water", "Hcl", "NaohSolid", "CopperMetal", "Magnesium", "PermanganateSolid", "Ethanol", "Agno3Solid", "GoldMetal", "Bleach", "Nitroglycerin"])
}

const FavoritesSet = LoadFavorites()

function SaveFavorites() {
    try { localStorage.setItem("MolabFavorites", JSON.stringify([...FavoritesSet])) } catch {}
}

function NormalizeEquation(Text) {
    return Text.replace(/\s*\([^()]*\)\s*$/, "").replace(/\s+/g, "")
}

function GetReactionList(Item, Type) {
    const Entries = new Map()
    for (const Eq of Item.Reactions ?? []) {
        Entries.set(NormalizeEquation(Eq), { Text: Eq, Note: "", Type: "Reaction" })
    }
    if (Type === "Chemical" && Item.Key) {
        const CachedAi = globalThis.LabAi?.GetCachedReactions(Item.Key)
        if (Array.isArray(CachedAi)) {
            for (const Entry of CachedAi) {
                if (Entry?.Equation) {
                    Entries.set(NormalizeEquation(Entry.Equation), {
                        Text: Entry.Equation,
                        Note: Entry.Note ?? "",
                        Type: Entry.Type ?? "Reaction"
                    })
                }
            }
        }
        for (const Recipe of globalThis.Recipes ?? []) {
            const Involved = (Recipe.Reactants ?? []).some(R => R.Key === Item.Key)
                || (Recipe.Products ?? []).some(P => P.Key === Item.Key)
                || (Recipe.Catalysts ?? []).some(C => C.Key === Item.Key)
            if (!Involved) continue
            Entries.set(NormalizeEquation(Recipe.Equation), {
                Text: Recipe.Equation,
                Note: Recipe.Note ?? "",
                Type: Recipe.Name || "Reaction"
            })
        }
    }
    return [...Entries.values()]
}

function SpawnDefaultBench() {
    AppPhysics.Clear()
    AppPhysics.AddVessel("Beaker250", [-1.9, 0, 0.12])
    AppPhysics.AddVessel("Erlenmeyer250", [0.1, 0, -0.22])
    AppPhysics.AddVessel("TestTube", [1.8, 0, 0.20])
}

SpawnDefaultBench()
globalThis.LabAi?.StartBackgroundPreload(["Water", "Hcl", "NitricAcid", "GoldMetal", "H2so4", "NaohSolid", "CopperMetal", "Magnesium"])

let CurrentDrawer = null
let CurrentChemCategory = "Solid"
let SolidSpawnMode = "Pour"
let SolidSpawnShape = "Rod"
let SolidSpawnRadius = 0.07
let SolidSpawnLength = 1.55
let InteractionMode = "Hand"
let ActiveChemical = globalThis.Chemicals.find(C => C.Name === "Water") ?? globalThis.Chemicals[0]
let ActiveTool = "Hand"
let HeldPhColor = null
let HeldPhText = ""
let TubeStartVessel = null
let SearchQuery = ""
let PendingPourVessel = null
let PendingPourRelY = 0.5
let LeftMouseHeld = false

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

function ComputeAddDose(Chemical, Vessel, RelativeY = 0.5) {
    if (!Chemical || !Vessel) return { Ml: 0, Mol: 0 }
    const BypassFunnel = Vessel.IsFunnel && !Vessel.HasFilter
    const Recipient = BypassFunnel ? (AppPhysics.FunnelDestination(Vessel) ?? Vessel) : Vessel
    const Funnelled = Recipient !== Vessel
    const IsGas = Chemical.State === "Gas"
    const Cap = Math.max(0.01, Recipient.EffectiveCapacity ?? Recipient.Capacity ?? 100)
    const T = Math.max(0, Math.min(1, RelativeY))
    const Current = IsGas ? (Recipient.TotalGasVolume ?? 0) : (Recipient.TotalVolume ?? 0)
    let Desired
    if (Funnelled) {
        Desired = Math.max(0, Vessel.EffectiveCapacity * T)
    } else {
        const TargetFill = IsGas ? Cap * T : Cap * Recipient.VolumeFracForHeight(T - 0.008)
        Desired = Math.max(0, TargetFill - Current)
    }
    if (!IsGas) Desired = Math.min(Desired, Math.max(0, Recipient.RemainingCapacity))
    else Desired = Math.min(Desired, Math.max(0, Cap - Current))
    if (Desired > 0 && Desired < 0.1) Desired = 0.1
    const Density = Chemical.Density ?? 1
    const MolarMass = Chemical.MolarMass ?? 18
    const Mol = MolarMass > 0 ? (Desired * Density) / MolarMass : 0
    return { Ml: Desired, Mol }
}

function UpdateActiveIndicator() {
    ActiveIndicator.innerHTML = ""
    const Dot = document.createElement("span")
    Dot.className = "ActiveDot"
    const Text = document.createElement("span")
    if (InteractionMode === "Pour" && ActiveChemical) {
        const [R, G, B] = ActiveChemical.Color.map(V => Math.round(V * 255))
        Dot.style.background = `rgb(${R}, ${G}, ${B})`
        Text.textContent = `Pour: ${ActiveChemical.Name}`
    } else if (InteractionMode === "Tool") {
        Dot.style.background = ActiveTool === "Match" ? "#ea580c" : ActiveTool === "PhPaper" ? "#fde047" : ActiveTool === "Balloon" ? "#ef4444" : "#ffffff"
        const ToolObj = globalThis.Tools.find(T => T.Id === ActiveTool)
        const Fallback = ActiveTool === "Cork" ? "Cork"
            : ActiveTool === "Balloon" ? "Balloon (Tap outlet)"
            : ActiveTool === "FilterPaper" ? "Filter Paper (Tap funnel)"
            : "Move"
        Text.textContent = `Tool: ${ToolObj?.Name ?? Fallback}`
    } else if (InteractionMode === "Connect") {
        Dot.style.background = "#bae6fd"
        Text.textContent = TubeStartVessel ? "Tap 2nd vessel to link tube" : "Tap 1st vessel to link tube"
    } else {
        Dot.style.background = "#ffffff"
        Text.textContent = "Tool: Move / Pour"
    }
    ActiveIndicator.append(Dot, Text)
}

ActiveIndicator.addEventListener("click", () => {
    InteractionMode = "Hand"
    ActiveTool = "Hand"
    TubeStartVessel = null
    UpdateActiveIndicator()
    RenderShelf()
})

let PopCurrentTab = "Properties"
let PopCurrentItem = null
let PopCurrentType = null
let PopLoadingReactions = false

function ShowPopover(Item, Type, AnchorRect) {
    PopCurrentItem = Item
    PopCurrentType = Type
    PopLoadingReactions = false
    RenderPopoverContent()
    const PopW = Math.min(308, window.innerWidth - 24)
    Popover.style.width = `${PopW}px`
    const Left = Math.max(12, Math.min(window.innerWidth - PopW - 12, AnchorRect.left + AnchorRect.width * 0.5 - PopW * 0.5))
    const ArrowX = Math.max(20, Math.min(PopW - 20, (AnchorRect.left + AnchorRect.width * 0.5) - Left))
    Popover.style.setProperty("--PopArrowLeft", `${ArrowX}px`)
    Popover.style.left = `${Left}px`
    Popover.style.top = `${Math.min(window.innerHeight - 220, AnchorRect.bottom + 12)}px`
    Popover.classList.add("Visible")

    if (Type === "Chemical" && Item && globalThis.LabAi && !globalThis.LabAi.GetCachedReactions(Item.Key)) {
        PopLoadingReactions = true
        globalThis.LabAi.GetChemicalReactions(Item).then(() => {
            PopLoadingReactions = false
            if (PopCurrentItem === Item) RenderPopoverContent()
        }).catch(() => {
            PopLoadingReactions = false
        })
    }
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

    const Entries = GetReactionList(Item, Type)
    const ReactCount = Entries.length
    const TabReact = document.createElement("button")
    TabReact.className = "PopTab" + (PopCurrentTab === "Reactions" ? " Active" : "")
    TabReact.textContent = ReactCount > 0 ? `Reactions ${ReactCount}` : "Reactions"
    if (PopLoadingReactions && ReactCount === 0) {
        const TabDot = document.createElement("span")
        TabDot.className = "TabSpin"
        TabReact.append(TabDot)
    }
    TabReact.addEventListener("click", () => {
        PopCurrentTab = "Reactions"
        RenderPopoverContent()
    })
    Tabs.append(TabReact)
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
                SaveFavorites()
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
        if (Entries.length === 0 && PopLoadingReactions) {
            const LoadingCard = document.createElement("div")
            LoadingCard.className = "PopLoader"
            LoadingCard.innerHTML = `<div class="Spinner"></div><div class="PopSkeleton"></div><div class="PopSkeleton Short"></div><div class="PopSkeleton"></div>`
            List.append(LoadingCard)
        } else if (Entries.length === 0) {
            const EmptyCard = document.createElement("div")
            EmptyCard.className = "PopReactionItem"
            EmptyCard.style.fontStyle = "italic"
            EmptyCard.style.opacity = "0.75"
            EmptyCard.textContent = "No documented reaction kinetics for this specimen."
            List.append(EmptyCard)
        } else {
            for (const Entry of Entries) {
                const Row = document.createElement("div")
                Row.className = "PopReactionItem"
                if (Entry.Type) {
                    const TypeTag = document.createElement("span")
                    TypeTag.className = "PopReactionType"
                    TypeTag.textContent = Entry.Type
                    Row.append(TypeTag)
                }
                const Eq = document.createElement("div")
                Eq.className = "PopReactionEq"
                Eq.textContent = Entry.Text
                Row.append(Eq)
                if (Entry.Note) {
                    const Note = document.createElement("div")
                    Note.className = "PopReactionNote"
                    Note.textContent = Entry.Note
                    Row.append(Note)
                }
                List.append(Row)
            }
        }
        Popover.append(List)
    }
}

function HidePopover() {
    Popover.classList.remove("Visible")
    PopCurrentItem = null
}

function FindOpenSpot() {
    const Cx = AppRenderer?.CamTarget?.[0] ?? 0
    const Cz = AppRenderer?.CamTarget?.[2] ?? 0
    const IsFree = (X, Z) => {
        if (X < -5.5 || X > 5.5 || Z < -1.8 || Z > 1.6) return false
        const OccupiedV = AppPhysics.Vessels.some(V => Math.hypot(V.Position[0] - X, V.Position[2] - Z) < 0.85)
        const OccupiedE = AppPhysics.Equipment.some(E => Math.hypot(E.Position[0] - X, E.Position[2] - Z) < 0.85)
        const OccupiedS = AppPhysics.SolidObjects.some(S => Math.hypot(S.Position[0] - X, S.Position[2] - Z) < 0.7)
        return !OccupiedV && !OccupiedE && !OccupiedS
    }
    for (let Ring = 0; Ring < 10; Ring++) {
        const Radius = Ring * 0.55
        const Steps = Math.max(1, Ring * 8)
        for (let I = 0; I < Steps; I++) {
            const Ang = (I / Steps) * Math.PI * 2 + Ring * 0.35
            const X = Cx + Math.cos(Ang) * Radius
            const Z = Cz + Math.sin(Ang) * Radius * 0.55 + 0.35
            if (IsFree(X, Z)) return [X, 0.55, Z]
        }
    }
    for (let Try = 0; Try < 24; Try++) {
        const X = Cx + (Math.random() - 0.5) * 4.5
        const Z = 0.4 + (Math.random() - 0.5) * 1.6
        if (IsFree(X, Z)) return [X, 0.55, Z]
    }
    return [Cx + (Math.random() - 0.5) * 1.2, 0.55, 0.9]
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
                const Spot = FindOpenSpot()
                const Added = AppPhysics.AddVessel(Spec.Kind, Spot)
                Added.Highlight = 0.8
                if (IsSmallScreen()) ToggleDrawer(false)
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
                    InteractionMode = "Connect"
                    ActiveTool = "GlassTube"
                    TubeStartVessel = null
                    UpdateActiveIndicator()
                    ToggleDrawer(false)
                    return
                }
                if (Spec.IsToolAction === "Cork" || Spec.IsToolAction === "Balloon" || Spec.IsToolAction === "FilterPaper") {
                    InteractionMode = "Tool"
                    ActiveTool = Spec.IsToolAction
                    UpdateActiveIndicator()
                    ToggleDrawer(false)
                    return
                }
                const Spot = FindOpenSpot()
                const Added = AppPhysics.AddEquipment(Spec.Kind, Spot)
                Added.Highlight = 0.8
                if (IsSmallScreen()) ToggleDrawer(false)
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
            Card.className = "VialCard" + (InteractionMode === "Pour" && ActiveChemical === Chem ? " Active" : "")
            Card.title = Chem.Name

            const Img = document.createElement("img")
            Img.className = "VialArt"
            Img.alt = Chem.Name
            globalThis.SafeSetImage(Img, Chem.Image, () => GetReagentJarArt(Chem, Index), Chem)

            const StateTag = StateTagForChem(Chem.State)
            const FormulaEl = document.createElement("span")
            FormulaEl.className = "VialFormula" + (FormulaFlat.length >= 5 ? " Compact" : "")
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
            if (Chem.Library && Chem.OwnerSeed != null && globalThis.LabCloud) {
                const Badge = document.createElement("span")
                Badge.className = "AuthorBadge"
                Badge.title = `Invented by ${Chem.Owner || "unknown"}`
                const BadgeUrl = globalThis.LabCloud.AvatarFromSeed(Chem.OwnerSeed)
                if (BadgeUrl) Badge.style.backgroundImage = `url("${BadgeUrl}")`
                Card.append(Badge)
            }
            Card.addEventListener("click", () => {
                HidePopover()
                if (Chem.State === "Particle" && SolidSpawnMode === "Object") {
                    const Spot = FindOpenSpot()
                    const AddedObj = AppPhysics.AddSolidObject(Chem, SolidSpawnShape, SolidSpawnRadius, SolidSpawnLength, Spot)
                    AddedObj.Highlight = 0.95
                    InteractionMode = "Hand"
                    ActiveTool = "Hand"
                    TubeStartVessel = null
                    UpdateActiveIndicator()
                    ToggleDrawer(false)
                    return
                }
                ActiveChemical = Chem
                InteractionMode = "Pour"
                ActiveTool = "Hand"
                TubeStartVessel = null
                UpdateActiveIndicator()
                RenderShelf()
                if (IsSmallScreen()) ToggleDrawer(false)
            })
            ShelfRail.append(Card)
        })
        return
    }

    if (CurrentDrawer === "Tools") {
        for (const Tool of globalThis.Tools) {
            if (Query && !Tool.Name.toLowerCase().includes(Query)) continue
            const Card = document.createElement("div")
            Card.className = "ShelfCard" + (InteractionMode === "Tool" && ActiveTool === Tool.Id ? " Active" : "")
            const Img = document.createElement("img")
            Img.alt = Tool.Name
            globalThis.SafeSetImage(Img, Tool.Image, () => globalThis.ToolIcon(Tool.Id), Tool)
            const Label = document.createElement("span")
            Label.className = "ShelfLabel"
            Label.textContent = Tool.ShortName
            Card.append(Img, Label)
            Card.addEventListener("click", () => {
                HidePopover()
                InteractionMode = Tool.Id === "Hand" ? "Hand" : "Tool"
                ActiveTool = Tool.Id
                TubeStartVessel = null
                UpdateActiveIndicator()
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
        HideContextMenu()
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
    AppRenderer.ShowLabels = !AppRenderer.ShowLabels
    LabelsBtn.classList.toggle("Active", AppRenderer.ShowLabels)
})

LabelUnitBtn.addEventListener("click", () => {
    const Cycle = { mL: "g", g: "mol", mol: "mL" }
    AppRenderer.LabelUnit = Cycle[AppRenderer.LabelUnit] ?? "mL"
    LabelUnitBtn.textContent = AppRenderer.LabelUnit
})

ResetBtn.addEventListener("click", () => {
    SpawnDefaultBench()
    HidePopover()
    HideContextMenu()
})

HistoryToggle.addEventListener("click", () => {
    ReactionHistory.classList.toggle("Open")
    UpdateReactionHistoryUi()
})

function UpdateReactionHistoryUi() {
    ReactionHistory.innerHTML = ""
    const List = AppPhysics.Chemistry.ReactionHistory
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
    HideContextMenu()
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
        <div><strong>Atmosphere:</strong> ${AppPhysics.AirComposition}</div>
        <div><strong>Ambient Temperature:</strong> ${AppPhysics.AmbientTemperature}&deg;C</div>
        <div><strong>Pressure:</strong> 1.00 atm</div>
      </div>
    `
    ReportBody.append(Header)

    const SecReactions = document.createElement("div")
    SecReactions.className = "DocSection"
    SecReactions.innerHTML = `<h3 class="DocSectionHeading">I. Chemical Equations &amp; Synthesis History</h3>`
    const History = AppPhysics.Chemistry.ReactionHistory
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
        const Wrap = document.createElement("div")
        Wrap.className = "DocTableWrap"
        Wrap.append(Table)
        SecReactions.append(Wrap)
    }
    ReportBody.append(SecReactions)

    const SecInventory = document.createElement("div")
    SecInventory.className = "DocSection"
    SecInventory.innerHTML = `<h3 class="DocSectionHeading">II. Bench Glassware &amp; Specimens</h3>`
    const Vessels = AppPhysics.Vessels.filter(V => !V.IsDestroyed)
    const Solids = AppPhysics.SolidObjects.filter(S => !S.IsDestroyed)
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
                const Summary = AppPhysics.Chemistry.SummarizeVessel(V)
                const CompStr = Summary.length
                    ? Summary.map(S => `${S.Formula.map(P => P.replace("-", "")).join("")}(${S.StateTag}) (${S.Amount.toFixed(1)}mL)`).join(", ")
                    : "Empty"
                const StatusStr = V.HasBalloon ? `Balloon (${Math.round(V.BalloonVolume)}mL)` : V.Sealed ? "Stoppered" : V.HasFilter ? "Filter Fitted" : "Open Vessel"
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
        const Wrap = document.createElement("div")
        Wrap.className = "DocTableWrap"
        Wrap.append(Table)
        SecInventory.append(Wrap)
    }
    ReportBody.append(SecInventory)

    const AnalysisSection = document.createElement("div")
    AnalysisSection.className = "DocSection"
    AnalysisSection.innerHTML = `
      <h3 class="DocSectionHeading">III. Analytical Kinetics &amp; Stoichiometric Investigation</h3>
      <div class="DocLoadingCard">Synthesizing quantitative analytical report &amp; thermodynamic kinetics...</div>
    `
    ReportBody.append(AnalysisSection)

    const Snapshot = {
        AmbientTemp: AppPhysics.AmbientTemperature,
        AirComposition: AppPhysics.AirComposition,
        History: [...AppPhysics.Chemistry.ReactionHistory],
        Vessels: Vessels.map(V => ({
            Name: V.Name,
            Label: V.Label || "",
            Temp: V.Temperature,
            Pressure: V.Pressure,
            Sealed: V.Sealed,
            HasBalloon: V.HasBalloon,
            BalloonVolume: V.BalloonVolume,
            Contents: AppPhysics.Chemistry.SummarizeVessel(V)
        })),
        SolidObjects: Solids.map(S => ({
            Name: S.Name,
            Shape: S.Shape,
            Temp: S.Temperature,
            MassGrams: S.VolumeMl * S.Density,
            Submerged: S.SubmergedVesselId !== -1,
            Formula: S.Formula.join("")
        }))
    }

    LabAi.GenerateLabReportAnalysis(Snapshot).then(Analysis => {
        AnalysisSection.innerHTML = `
          <h3 class="DocSectionHeading">III. Analytical Kinetics &amp; Stoichiometric Investigation</h3>
          <div class="DocAbstractBox">${Analysis.Abstract || "Laboratory synthesis and reaction kinetics verified."}</div>
          ${Analysis.Observations?.length ? `
            <div style="margin-bottom: 14px;">
              <strong style="display: block; font-family: 'Fragment Mono', monospace; font-size: 10.5px; text-transform: uppercase; color: #475569; margin-bottom: 6px;">Empirical Observations &amp; Physical State Transformations</strong>
              <ul class="DocObsList">
                ${Analysis.Observations.map(Obs => `<li>${Obs}</li>`).join("")}
              </ul>
            </div>
          ` : ""}
          ${Analysis.ReactionAnalyses?.length ? `
            <div style="margin-bottom: 14px;">
              <strong style="display: block; font-family: 'Fragment Mono', monospace; font-size: 10.5px; text-transform: uppercase; color: #475569; margin-bottom: 6px;">Reaction Mechanisms &amp; Thermodynamic Profiles</strong>
              <div class="DocAnalysisGrid">
                ${Analysis.ReactionAnalyses.map(R => `
                  <div class="DocAnalysisCard">
                    <div class="DocAnalysisHead">
                      <span class="DocAnalysisEq">${R.Equation}</span>
                      <span class="DocAnalysisTag">${R.Type}</span>
                    </div>
                    <p class="DocAnalysisText"><strong>Mechanism:</strong> ${R.Mechanism}</p>
                    <p class="DocAnalysisText"><strong>Thermodynamics:</strong> ${R.Thermodynamics}</p>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
          ${Analysis.SafetyNotes?.length ? `
            <div class="DocSafetyBox">
              <strong>Laboratory Safety &amp; Protocol Guidelines:</strong>
              <ul>
                ${Analysis.SafetyNotes.map(Note => `<li>${Note}</li>`).join("")}
              </ul>
            </div>
          ` : ""}
          ${Analysis.NextExperiments?.length ? `
            <div style="margin-bottom: 14px;">
              <strong style="display: block; font-family: 'Fragment Mono', monospace; font-size: 10.5px; text-transform: uppercase; color: #475569; margin-bottom: 6px;">Proposed Follow-up Experimental Protocols</strong>
              <div class="DocNextGrid">
                ${Analysis.NextExperiments.map(Ex => `
                  <div class="DocNextCard">
                    <div class="DocNextTitle">${Ex.Title}</div>
                    <div class="DocNextReagents">${Ex.Reagents}</div>
                    <div class="DocNextOutcome">${Ex.ExpectedOutcome}</div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
          ${Analysis.Conclusion ? `
            <div class="DocConclusionBox">
              <strong>Analytical Conclusion:</strong> ${Analysis.Conclusion}
            </div>
          ` : ""}
        `
        const SignBlock = document.createElement("div")
        SignBlock.className = "DocSignBlock"
        SignBlock.innerHTML = `
          <div class="DocFooterMeta">Certified Analytical Report &bull; Document Verified</div>
          <div class="DocSignLine">Principal Investigator / Analyst Signature</div>
        `
        AnalysisSection.append(SignBlock)
    }).catch(() => {
        const Fallback = LabAi.BuildFallbackReport(Snapshot)
        AnalysisSection.innerHTML = `
          <h3 class="DocSectionHeading">III. Analytical Kinetics &amp; Stoichiometric Investigation</h3>
          <div class="DocAbstractBox">${Fallback.Abstract}</div>
          <ul class="DocObsList">
            ${Fallback.Observations.map(Obs => `<li>${Obs}</li>`).join("")}
          </ul>
          <div class="DocSafetyBox">
            <strong>Laboratory Safety &amp; Protocol Guidelines:</strong>
            <ul>
              ${Fallback.SafetyNotes.map(Note => `<li>${Note}</li>`).join("")}
            </ul>
          </div>
          <div class="DocConclusionBox">
            <strong>Analytical Conclusion:</strong> ${Fallback.Conclusion}
          </div>
        `
    })
}

function ClassifyEquation(Eq) {
    if (Eq.includes("Esterification") || Eq.includes("Acetylation")) return "Esterification"
    if (Eq.includes("Fermentation")) return "Fermentation"
    if (Eq.includes("Saponification")) return "Saponification"
    if (Eq.includes("Oxidation")) return "Oxidation"
    if (Eq.includes("Bromination")) return "Addition Reaction"
    if (Eq.includes("Benedict")) return "Redox Test"
    if (Eq.includes("Synthesis")) return "Combination"
    if (Eq.includes("Redox")) return "Redox"
    if (Eq.includes("Blood Red") || Eq.includes("Royal Blue") || Eq.includes("Blue") || Eq.includes("Complex")) return "Complexation"
    if (Eq.includes("Volcano")) return "Thermal Decomposition"
    if (Eq.includes("Explosion") || Eq.includes("Burning") || Eq.includes("Combustion") || Eq.includes("Detonation") || Eq.includes("Bright Flash")) return "Combustion / Redox"
    if (Eq.includes("Neutralization") || Eq.includes("H⁺ + OH⁻")) return "Acid-Base Neutralization"
    if (Eq.includes("Precipitate") || Eq.includes("↓")) return "Precipitation"
    if (Eq.includes("Thermite")) return "High-Exotherm Thermite"
    if (Eq.includes("Dehydration")) return "Acid Dehydration"
    if (Eq.includes("Melting") || Eq.includes("Freezing") || Eq.includes("Sublimation") || Eq.includes("Condensation") || Eq.includes("Flash Vaporization")) return "Phase Change"
    if (Eq.includes("→") || Eq.includes("decomp")) return "Decomposition"
    return "Chemical Reaction"
}

LabTempRange.addEventListener("input", () => {
    const Val = Number(LabTempRange.value)
    AppPhysics.AmbientTemperature = Val
    LabTempVal.textContent = `${Val}°C`
})

SpeedButtons.forEach(Btn => {
    Btn.addEventListener("click", () => {
        SpeedButtons.forEach(B => B.classList.remove("Active"))
        Btn.classList.add("Active")
        AppPhysics.TimeScale = Number(Btn.dataset.speed)
    })
})

const AirGases = [
    { Key: "O2", Label: "O₂", Color: "#ef4444" },
    { Key: "N2", Label: "N₂", Color: "#3b82f6" },
    { Key: "CO2", Label: "CO₂", Color: "#64748b" },
    { Key: "Ar", Label: "Ar", Color: "#a855f7" }
]

const AirPresets = {
    Normal: { O2: 20.9, N2: 78.1, CO2: 0, Ar: 1 },
    Oxygen: { O2: 100, N2: 0, CO2: 0, Ar: 0 },
    Nitrogen: { O2: 0, N2: 100, CO2: 0, Ar: 0 },
    Carbon: { O2: 0, N2: 0, CO2: 100, Ar: 0 }
}

const AirBar = document.querySelector(".AirBar")
const AirSliders = document.querySelector(".AirSliders")
const HumidityRange = document.querySelector(".HumidityRange")
const HumidityVal = document.querySelector(".HumidityVal")
const AirInputs = {}
const AirVals = {}

function SyncAirUi() {
    const Mix = AppPhysics.AirMix
    AirBar.innerHTML = AirGases.map(G => `<div class="AirSeg" style="width: ${Mix[G.Key]}%; background: ${G.Color}">${Mix[G.Key] >= 8 ? G.Label : ""}</div>`).join("")
    for (const G of AirGases) {
        AirInputs[G.Key].value = Mix[G.Key]
        AirVals[G.Key].textContent = `${Mix[G.Key].toFixed(1)}%`
    }
}

function SetAirGas(Key, Value) {
    const Mix = { ...AppPhysics.AirMix }
    const NewValue = Math.max(0, Math.min(100, Value))
    const Others = AirGases.filter(G => G.Key !== Key)
    const Rest = 100 - NewValue
    let Sum = 0
    for (const G of Others) Sum += Mix[G.Key]
    for (const G of Others) Mix[G.Key] = Sum > 0.0001 ? (Mix[G.Key] / Sum) * Rest : Rest / Others.length
    Mix[Key] = NewValue
    AppPhysics.SetAir(Mix, AppPhysics.Humidity)
    AirButtons.forEach(B => B.classList.remove("Active"))
    SyncAirUi()
}

for (const G of AirGases) {
    const Row = document.createElement("div")
    Row.className = "AirSliderRow"
    const Lab = document.createElement("label")
    const Dot = document.createElement("span")
    Dot.className = "AirDot"
    Dot.style.background = G.Color
    Lab.append(Dot, document.createTextNode(G.Label))
    const Input = document.createElement("input")
    Input.type = "range"
    Input.min = "0"
    Input.max = "100"
    Input.step = "0.1"
    Input.addEventListener("input", () => SetAirGas(G.Key, Number(Input.value)))
    const Val = document.createElement("strong")
    Row.append(Lab, Input, Val)
    AirSliders.append(Row)
    AirInputs[G.Key] = Input
    AirVals[G.Key] = Val
}

AirButtons.forEach(Btn => {
    Btn.addEventListener("click", () => {
        AirButtons.forEach(B => B.classList.remove("Active"))
        Btn.classList.add("Active")
        AppPhysics.SetAir(AirPresets[Btn.dataset.air], AppPhysics.Humidity)
        SyncAirUi()
    })
})

HumidityRange.addEventListener("input", () => {
    const Val = Number(HumidityRange.value)
    AppPhysics.SetAir(AppPhysics.AirMix, Val)
    HumidityVal.textContent = `${Val}%`
})

SyncAirUi()

globalThis.SyncAirUi = SyncAirUi

ExplosionsToggle.addEventListener("click", () => {
    AppPhysics.ExplosionsEnabled = !AppPhysics.ExplosionsEnabled
    ExplosionsToggle.classList.toggle("Active", AppPhysics.ExplosionsEnabled)
    ExplosionsToggle.textContent = AppPhysics.ExplosionsEnabled ? "ON" : "OFF"
})

function BindZoomButton(Button, Dir) {
    if (!Button) return
    const Stop = () => { ZoomHold = 0 }
    Button.addEventListener("pointerdown", Event => {
        Event.preventDefault()
        Event.stopPropagation()
        ZoomBy(Dir * 0.7)
        ZoomHold = Dir
        try { Button.setPointerCapture(Event.pointerId) } catch {}
    })
    Button.addEventListener("pointerup", Stop)
    Button.addEventListener("pointercancel", Stop)
    Button.addEventListener("lostpointercapture", Stop)
    Button.addEventListener("contextmenu", Event => Event.preventDefault())
}

BindZoomButton(ZoomInBtn, -1)
BindZoomButton(ZoomOutBtn, 1)

let MenuTarget = null
let MenuHovering = false
let HoverCandidate = null
let HoverStartTime = 0
let LastHoverObj = null
let LastPointerX = 0
let LastPointerY = 0
let HoverTimer = 0
let HideMenuTimer = 0

function RgbToHex(Rgb) {
    if (!Rgb) return "#ffffff"
    const Hex = V => Math.round(Math.max(0, Math.min(1, V)) * 255).toString(16).padStart(2, "0")
    return `#${Hex(Rgb[0])}${Hex(Rgb[1])}${Hex(Rgb[2])}`
}

function HexToRgb(HexStr) {
    const Clean = HexStr.replace("#", "")
    return [
        parseInt(Clean.slice(0, 2), 16) / 255,
        parseInt(Clean.slice(2, 4), 16) / 255,
        parseInt(Clean.slice(4, 6), 16) / 255
    ]
}

function AddSliderRow(Parent, LabelText, Value, Min, Max, Step, Unit, OnChange) {
    const Row = document.createElement("div")
    Row.className = "MenuRow"
    const Lab = document.createElement("label")
    Lab.textContent = LabelText
    const Input = document.createElement("input")
    Input.type = "range"
    Input.min = String(Min)
    Input.max = String(Max)
    Input.step = String(Step)
    Input.value = String(Value)
    const Val = document.createElement("span")
    Val.className = "MenuVal"
    Val.textContent = `${Number(Value).toFixed(Step >= 1 ? 0 : 2)}${Unit}`
    Input.addEventListener("input", () => {
        const Num = Number(Input.value)
        Val.textContent = `${Num.toFixed(Step >= 1 ? 0 : 2)}${Unit}`
        OnChange(Num)
    })
    Row.append(Lab, Input, Val)
    Parent.append(Row)
}

function OpenContextMenu(Target) {
    if (!Target || Target.IsDestroyed) return
    MenuTarget = Target
    ContextMenu.innerHTML = ""

    const Header = document.createElement("div")
    Header.className = "MenuHeader"
    const Title = document.createElement("span")
    Title.className = "MenuTitle"
    Title.textContent = Target.Name
    const HeadBtns = document.createElement("div")
    HeadBtns.className = "MenuHeadBtns"
    const DelBtn = document.createElement("button")
    DelBtn.className = "MenuDelete"
    DelBtn.textContent = "Remove"
    DelBtn.addEventListener("click", () => {
        if (Target.ClassName === "Vessel") AppPhysics.RemoveVessel(Target)
        else if (Target.ClassName === "SolidObject") AppPhysics.RemoveSolidObject(Target)
        else AppPhysics.RemoveEquipment(Target)
        HideContextMenu()
    })
    const CloseBtn = document.createElement("button")
    CloseBtn.className = "MenuClose"
    CloseBtn.innerHTML = "&times;"
    CloseBtn.addEventListener("click", () => HideContextMenu())
    HeadBtns.append(DelBtn, CloseBtn)
    Header.append(Title, HeadBtns)
    ContextMenu.append(Header)

    const LabelInput = document.createElement("input")
    LabelInput.className = "MenuInput"
    LabelInput.type = "text"
    LabelInput.placeholder = "Custom label..."
    LabelInput.value = Target.Label ?? ""
    LabelInput.addEventListener("input", () => {
        Target.Label = LabelInput.value
    })
    ContextMenu.append(LabelInput)

    if (Target.ClassName === "Vessel") {
        const SolBox = document.createElement("div")
        SolBox.className = "SolutionBox"
        ContextMenu.append(SolBox)
        SolutionHtml = ""
        RefreshSolutionBox()
    }

    if (Target.ClassName === "SolidObject") {
        const ShapeActions = document.createElement("div")
        ShapeActions.className = "MenuActions"
        for (const Sh of ["Rod", "Strip", "Wire", "Cube", "Sphere"]) {
            const Sb = document.createElement("button")
            Sb.className = "MenuBtn" + (Target.Shape === Sh ? " Active" : "")
            Sb.textContent = Sh
            Sb.addEventListener("click", () => {
                Target.Shape = Sh
                const Chem = globalThis.Chemicals[Target.Kind]
                Target.Name = `${Chem?.Name ?? Target.ChemicalKey} ${Sh}`
                Target.UpdateInertia()
                OpenContextMenu(Target)
            })
            ShapeActions.append(Sb)
        }
        ContextMenu.append(ShapeActions)

        const CrushRow = document.createElement("div")
        CrushRow.className = "MenuActions"
        const CrushBtn = document.createElement("button")
        CrushBtn.className = "MenuBtn"
        CrushBtn.textContent = "Crush to Powder"
        CrushBtn.addEventListener("click", () => {
            AppPhysics.Chemistry.CrushSolidObject(Target)
            HideContextMenu()
        })
        CrushRow.append(CrushBtn)
        ContextMenu.append(CrushRow)

        AddSliderRow(ContextMenu, "Dia", Target.Radius, 0.03, 0.22, 0.01, "m", Val => {
            Target.Radius = Val
            Target.UpdateInertia()
        })
        if (Target.Shape !== "Cube" && Target.Shape !== "Sphere") {
            AddSliderRow(ContextMenu, "Len", Target.Length, 0.25, 2.4, 0.05, "m", Val => {
                Target.Length = Val
                Target.UpdateInertia()
            })
        }
    } else if (Target.ClassName === "Apparatus") {
        if (Target.Category === "Heater") {
            const Actions = document.createElement("div")
            Actions.className = "MenuActions"
            const PowerBtn = document.createElement("button")
            PowerBtn.className = "MenuBtn" + (Target.Active ? " Active" : "")
            PowerBtn.textContent = Target.IsStirrer
                ? (Target.Active ? "Heat: ON" : "Heat: OFF")
                : (Target.Active ? "Flame: ON" : "Flame: OFF")
            PowerBtn.addEventListener("click", () => {
                Target.Active = !Target.Active
                PowerBtn.classList.toggle("Active", Target.Active)
                PowerBtn.textContent = Target.IsStirrer
                    ? (Target.Active ? "Heat: ON" : "Heat: OFF")
                    : (Target.Active ? "Flame: ON" : "Flame: OFF")
            })
            Actions.append(PowerBtn)
            if (Target.IsStirrer) {
                const StirBtn = document.createElement("button")
                StirBtn.className = "MenuBtn" + (Target.StirActive ? " Active" : "")
                StirBtn.textContent = Target.StirActive ? "Stir: ON" : "Stir: OFF"
                StirBtn.addEventListener("click", () => {
                    Target.StirActive = !Target.StirActive
                    StirBtn.classList.toggle("Active", Target.StirActive)
                    StirBtn.textContent = Target.StirActive ? "Stir: ON" : "Stir: OFF"
                })
                Actions.append(StirBtn)
            }
            ContextMenu.append(Actions)
            AddSliderRow(ContextMenu, "Temp", Target.TargetTemp, 50, 1500, 10, "°C", Val => {
                Target.TargetTemp = Val
            })
        } else if (Target.Category === "Cooler") {
            AddSliderRow(ContextMenu, "Temp", Target.TargetTemp, -20, 20, 1, "°C", Val => {
                Target.TargetTemp = Val
            })
        } else if (Target.Kind === "Stand") {
            AddSliderRow(ContextMenu, "Ring Height", Target.RingHeight ?? 1.05, 0.45, 2.0, 0.05, "m", Val => {
                Target.RingHeight = Val
            })
        }
    } else {
        const Actions = document.createElement("div")
        Actions.className = "MenuActions"
        if (Target.IsFunnel) {
            const FilterBtn = document.createElement("button")
            FilterBtn.className = "MenuBtn" + (Target.HasFilter ? " Active" : "")
            FilterBtn.textContent = Target.HasFilter ? "Remove Filter" : "Fit Filter Paper"
            FilterBtn.addEventListener("click", () => {
                Target.HasFilter = !Target.HasFilter
                OpenContextMenu(Target)
            })
            Actions.append(FilterBtn)
        }
        if (Target.Sealable) {
            const CorkBtn = document.createElement("button")
            CorkBtn.className = "MenuBtn" + (Target.Sealed ? " Active" : "")
            CorkBtn.textContent = Target.Sealed ? "Uncork" : "Cork Lid"
            CorkBtn.addEventListener("click", () => {
                Target.Sealed = !Target.Sealed
                if (Target.Sealed) {
                    Target.HasBalloon = false
                } else if (AppPhysics.Particles) {
                    AppPhysics.Particles.ReleaseVesselPlume(Target)
                    AppPhysics.Chemistry.ReleaseSuperheatedVessel(Target)
                }
                OpenContextMenu(Target)
            })
            Actions.append(CorkBtn)

            const BalloonBtn = document.createElement("button")
            BalloonBtn.className = "MenuBtn" + (Target.HasBalloon ? " Active" : "")
            BalloonBtn.textContent = Target.HasBalloon ? "Pop/Remove Balloon" : "Attach Balloon"
            BalloonBtn.addEventListener("click", () => {
                Target.HasBalloon = !Target.HasBalloon
                if (Target.HasBalloon) {
                    Target.Sealed = false
                } else {
                    if (AppPhysics.Particles && Target.BalloonVolume > 2) {
                        AppPhysics.Particles.ReleaseVesselPlume(Target)
                    }
                    Target.BalloonVolume = 0
                    Target.BalloonInflation = 0
                }
                OpenContextMenu(Target)
            })
            Actions.append(BalloonBtn)
        }
        const EmptyBtn = document.createElement("button")
        EmptyBtn.className = "MenuBtn"
        EmptyBtn.textContent = "Empty"
        EmptyBtn.addEventListener("click", () => {
            Target.Liquids.length = 0
            Target.Solids.length = 0
            Target.Gases.length = 0
            Target.Ripples.length = 0
            Target.SwirlOmega = 0
            Target.BalloonVolume = 0
            Target.BalloonInflation = 0
            Target.Condensation = 0
            Target.Foam = 0
            Target.FoamColumn = 0
            Target.Mixed = false
            Target.Burning = false
            Target.IgniteTimer = 0
            Target.ShockLevel = 0
        })
        Actions.append(EmptyBtn)
        ContextMenu.append(Actions)
    }

    const ColorRow = document.createElement("div")
    ColorRow.className = "MenuRow"
    const ColorLabel = document.createElement("label")
    ColorLabel.textContent = "Color"
    const Swatches = document.createElement("div")
    Swatches.className = "MenuColors"
    for (const Hex of ["#60a5fa", "#34d399", "#fbbf24", "#f87171", "#c084fc"]) {
        const Btn = document.createElement("button")
        Btn.className = "Swatch"
        Btn.style.background = Hex
        Btn.addEventListener("click", () => { Target.CustomColor = HexToRgb(Hex) })
        Swatches.append(Btn)
    }
    const Picker = document.createElement("input")
    Picker.className = "MenuColorPicker"
    Picker.type = "color"
    Picker.value = RgbToHex(Target.CustomColor)
    Picker.addEventListener("input", () => { Target.CustomColor = HexToRgb(Picker.value) })
    const ResetColBtn = document.createElement("button")
    ResetColBtn.className = "MenuBtn"
    ResetColBtn.textContent = "Auto"
    ResetColBtn.addEventListener("click", () => { Target.CustomColor = null })
    Swatches.append(Picker, ResetColBtn)
    ColorRow.append(ColorLabel, Swatches)
    ContextMenu.append(ColorRow)

    PositionContextMenu(Target)
    ContextMenu.classList.add("Visible")
}

function PositionContextMenu(Target) {
    if (!Target || Target.IsDestroyed) return
    if (IsSmallScreen()) {
        ContextMenu.style.left = ""
        ContextMenu.style.top = ""
        return
    }
    const H = Target.EffectiveHeight ?? Target.EffectiveLength ?? Target.Height ?? 1.0
    const R = Target.EffectiveTopRadius ?? Target.EffectiveRadius ?? 0.5
    const Pt = AppRenderer.ProjectToScreen(Target.Position[0] + R, Target.Position[1] + H * 0.65, Target.Position[2])
    if (!Pt) return
    const MenuW = ContextMenu.offsetWidth || 256
    const Left = Math.max(12, Math.min(window.innerWidth - MenuW - 12, Pt.X + 18))
    const Top = Math.max(56, Math.min(window.innerHeight - 320, Pt.Y - 40))
    ContextMenu.style.left = `${Left}px`
    ContextMenu.style.top = `${Top}px`
}

let SolutionHtml = ""
let LastSolutionRefresh = 0

function RefreshSolutionBox() {
    const Box = ContextMenu.querySelector(".SolutionBox")
    if (!Box || !MenuTarget || MenuTarget.ClassName !== "Vessel") return
    const Info = AppPhysics.Chemistry.GetDissolvedSummary(MenuTarget)
    if (!Info || (!Info.Compounds.length && !Info.Free.length)) {
        SolutionHtml = ""
        Box.innerHTML = ""
        Box.style.display = "none"
        return
    }
    Box.style.display = "flex"
    let Html = `<div class="SolTitle">Dissolved in the liquid</div>`
    {
        Html += `<div class="SolSub">${Info.Volume.toFixed(1)} mL of solution</div>`
        for (const C of Info.Compounds) {
            const Full = C.Percent >= 98
            Html += `
              <div class="SolItem">
                <div class="SolRow"><span>${C.Name}</span><strong>${C.Grams.toFixed(1)} g</strong></div>
                <div class="SolBar"><div class="SolFill${Full ? " Full" : ""}" style="width:${C.Percent.toFixed(0)}%"></div></div>
                <div class="SolNote">${Full ? "Saturated, any extra settles out" : `${C.Percent.toFixed(0)}% of the most this liquid can hold`}</div>
                <div class="SolChips">${C.Ions.map(I => `<span class="SolChip">${I}</span>`).join('<span class="SolPlus">+</span>')}</div>
              </div>`
        }
        if (Info.Free.length) {
            Html += `<div class="SolItem"><div class="SolRow"><span>Other free ions</span></div><div class="SolChips">${Info.Free.map(I => `<span class="SolChip">${I}</span>`).join("")}</div></div>`
        }
        if (Info.Settled.length) {
            Html += `<div class="SolItem"><div class="SolRow"><span>Not dissolved (settled)</span></div>${Info.Settled.map(S => `<div class="SolNote">${S.Name}: ${S.Grams.toFixed(1)} g</div>`).join("")}</div>`
        }
    }
    if (Html !== SolutionHtml) {
        SolutionHtml = Html
        Box.innerHTML = Html
    }
}

function HideContextMenu() {
    MenuTarget = null
    clearTimeout(HoverTimer)
    clearTimeout(HideMenuTimer)
    ContextMenu.classList.remove("Visible")
}

ContextMenu.addEventListener("pointerenter", () => {
    MenuHovering = true
    clearTimeout(HideMenuTimer)
})

ContextMenu.addEventListener("pointerleave", Event => {
    if (Event.pointerType !== "mouse") return
    MenuHovering = false
    HideMenuTimer = setTimeout(() => {
        if (!MenuHovering && !HoverCandidate) HideContextMenu()
    }, 260)
})

document.addEventListener("pointerdown", Event => {
    if (Event.pointerType === "mouse" && Event.button === 0) LeftMouseHeld = true
    const InsidePopover = Popover.contains(Event.target)
    if (Popover.classList.contains("Visible") && !InsidePopover && !Event.target.closest(".InfoBtn")) {
        HidePopover()
    }
    if (TopDrawer.classList.contains("Open") && !TopDrawer.contains(Event.target) && !InsidePopover && !Event.target.closest(".CircleBtn")) {
        ToggleDrawer(false)
    }
    if (ContextMenu.classList.contains("Visible") && !ContextMenu.contains(Event.target) && !Event.target.closest(".MenuBtn")) {
        HideContextMenu()
    }
})

window.addEventListener("pointerup", Event => {
    if (Event.pointerType === "mouse" && Event.button === 0) LeftMouseHeld = false
})

window.addEventListener("pointercancel", Event => {
    if (Event.pointerType === "mouse") LeftMouseHeld = false
})

window.addEventListener("blur", () => {
    LeftMouseHeld = false
})

UpdateActiveIndicator()
RenderShelf()

let GrabbedItem = null
let GrabbedKind = ""
let DipLatched = false
let Panning = false
let PanLastX = 0
let PanLastY = 0
let GrabOffsetX = 0
let GrabOffsetY = 0
let GrabOffsetZ = 0
let GrabPlaneY = 0.5
let GrabVelX = 0
let GrabVelY = 0
let GrabVelZ = 0
let GrabLastX = 0
let GrabLastY = 0
let GrabLastZ = 0
let GrabLastTime = 0
let PouringActive = false
let ToolTargetVessel = null
let PointerX = 0
let PointerY = 0
let DownX = 0
let DownY = 0
let DownTime = 0
const ActivePointers = new Map()
let PinchDist = 0

function ClearToolStates() {
    for (const V of AppPhysics.Vessels) {
        V.Stirring = false
    }
}

function LightVessel(Vessel) {
    if (!Vessel || Vessel.IsDestroyed) return
    if (!Vessel.Sealed) Vessel.IgniteTimer = Math.max(Vessel.IgniteTimer || 0, 1.4)
    Vessel.Highlight = 1
}

function LightSolidObject(Obj, LocalY = null) {
    if (!Obj || Obj.IsDestroyed) return
    Obj.IgniteTimer = Math.max(Obj.IgniteTimer || 0, 1.4)
    Obj.Temperature = Math.max(Obj.Temperature, 520)
    if (LocalY !== null && !Obj.Burning) {
        Obj.BurnEnd = LocalY >= 0 ? 1 : -1
    }
    Obj.Highlight = 1
}

function FreezeVessel(Vessel) {
    if (!Vessel || Vessel.IsDestroyed) return
    Vessel.Temperature = Math.max(-25, Vessel.Temperature - 2.2)
    Vessel.Highlight = 0.8
}

function ReleaseGrab() {
    if (GrabbedItem) {
        if (GrabbedKind === "SolidObject") {
            const Idle = performance.now() - GrabLastTime
            const Placing = (GrabbedItem.DropDepth ?? 0) > 0.02 || Idle > 90
            if (Placing) {
                GrabVelX = 0
                GrabVelY = 0
                GrabVelZ = 0
            }
            const Spd = Math.hypot(GrabVelX, GrabVelY, GrabVelZ)
            if (Spd > 8) {
                const S = 8 / Spd
                GrabVelX *= S
                GrabVelY *= S
                GrabVelZ *= S
            }
            GrabbedItem.Velocity[0] = GrabVelX
            GrabbedItem.Velocity[1] = Placing ? -0.15 : Math.min(-0.4, GrabVelY - 0.6)
            GrabbedItem.Velocity[2] = GrabVelZ
            const Spin = Placing ? 0.1 : 1
            GrabbedItem.AngularVelocity[0] = (Math.random() - 0.5) * 1.2 * Spin
            GrabbedItem.AngularVelocity[1] = (Math.random() - 0.5) * 0.8 * Spin
            GrabbedItem.AngularVelocity[2] = (Math.random() - 0.5) * 1.2 * Spin
            GrabbedItem.TargetPos[0] = GrabbedItem.Position[0]
            GrabbedItem.TargetPos[1] = GrabbedItem.Position[1]
            GrabbedItem.TargetPos[2] = GrabbedItem.Position[2]
        }
        GrabbedItem.Grabbed = false
        GrabbedItem = null
        GrabbedKind = ""
        DipLatched = false
        DropDragging = false
        GrabVelX = 0
        GrabVelY = 0
        GrabVelZ = 0
    }
}

const MaxDropDepth = 2.4
const DropW = 52
const DropH = 208
const DropPad = 7
const DropKnobSize = 38
const DropTravel = 112
let DropDragging = false

const DropStyle = document.createElement("style")
DropStyle.textContent = `
.DropSlider {
    position: fixed;
    left: 0;
    top: 0;
    width: ${DropW}px;
    height: ${DropH}px;
    z-index: 6;
    display: none;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.97);
    box-shadow: 0 10px 28px rgba(8, 24, 52, 0.32);
    touch-action: none;
    cursor: ns-resize;
}
.DropSlider.Visible {
    display: block;
}
.DropTrack {
    position: absolute;
    left: 50%;
    top: ${DropPad + DropKnobSize / 2}px;
    height: ${DropTravel}px;
    width: 3px;
    transform: translateX(-50%);
    border-radius: 2px;
    background: rgba(46, 120, 214, 0.16);
}
.DropKnob {
    position: absolute;
    left: ${DropPad}px;
    top: ${DropPad}px;
    width: ${DropKnobSize}px;
    height: ${DropKnobSize}px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(46, 120, 214, 0.1);
    border: 1.5px solid rgba(46, 120, 214, 0.55);
    color: rgb(46, 120, 214);
    pointer-events: none;
}
.DropKnob svg {
    width: 62%;
    height: 62%;
}
.DropRelease {
    position: absolute;
    left: ${DropPad}px;
    top: ${DropPad + DropKnobSize + DropTravel + 6}px;
    width: ${DropKnobSize}px;
    height: ${DropKnobSize}px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    border: none;
    background: rgb(46, 120, 214);
    color: #ffffff;
    padding: 0;
    cursor: pointer;
}
.DropRelease svg {
    width: 58%;
    height: 58%;
}
`
document.head.appendChild(DropStyle)

const DropSlider = document.createElement("div")
DropSlider.className = "DropSlider"
DropSlider.title = "Drag down to lower the held part. Tap the check to release it. Mouse wheel and W / S also work."
const DropTrack = document.createElement("div")
DropTrack.className = "DropTrack"
const DropKnob = document.createElement("div")
DropKnob.className = "DropKnob"
DropKnob.innerHTML = `<svg viewBox="0 0 24 24" fill="none"><path d="M5 9 L12 16 L19 9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const DropRelease = document.createElement("button")
DropRelease.className = "DropRelease"
DropRelease.type = "button"
DropRelease.title = "Release part"
DropRelease.innerHTML = `<svg viewBox="0 0 24 24" fill="none"><path d="M5 12.5 L10 17.5 L19 7.5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
DropSlider.append(DropTrack, DropKnob, DropRelease)
document.body.appendChild(DropSlider)

function ReleaseDip() {
    DipLatched = false
    DropDragging = false
    ReleaseGrab()
}

function SetDropDepth(Value) {
    if (!GrabbedItem || GrabbedKind !== "SolidObject") return
    GrabbedItem.DropDepth = Math.max(0, Math.min(MaxDropDepth, Value))
}

function AdjustDropDepth(Delta) {
    if (!GrabbedItem || GrabbedKind !== "SolidObject") return
    SetDropDepth((GrabbedItem.DropDepth ?? 0) + Delta)
}

function DropDepthFromEvent(Event) {
    if (!GrabbedItem) return 0
    const Rect = DropSlider.getBoundingClientRect()
    const Frac = Math.max(0, Math.min(1, (Event.clientY - (Rect.top + DropPad + DropKnobSize / 2)) / DropTravel))
    return Frac * (GrabbedItem.DropRange || MaxDropDepth)
}

function FindDipVessel(Obj) {
    let Best = null
    let BestDist = Infinity
    for (const V of AppPhysics.Vessels) {
        if (V.IsDestroyed) continue
        const Dist = Math.hypot(Obj.Position[0] - V.Position[0], Obj.Position[2] - V.Position[2])
        if (Dist < BestDist) {
            BestDist = Dist
            Best = V
        }
    }
    return Best
}

function SyncDropSlider() {
    if (GrabbedItem && GrabbedItem.IsDestroyed) {
        GrabbedItem = null
        GrabbedKind = ""
        DipLatched = false
    }
    if (DipLatched && (!GrabbedItem || GrabbedItem.DipHint !== "dip")) ReleaseDip()
    const Active = DipLatched && !!GrabbedItem && GrabbedKind === "SolidObject"
    DropSlider.classList.toggle("Visible", Active)
    if (!Active) return
    const V = FindDipVessel(GrabbedItem)
    const Anchor = V ? AppRenderer.ProjectToScreen(V.Position[0] + V.EffectiveTopRadius + 0.5, V.Position[1] + V.EffectiveHeight * 0.55, V.Position[2]) : null
    const X = Anchor ? Math.max(8, Math.min(window.innerWidth - DropW - 8, Anchor.X - DropW * 0.5)) : window.innerWidth - DropW - 16
    const Y = Anchor ? Math.max(8, Math.min(window.innerHeight - DropH - 8, Anchor.Y - DropH * 0.5)) : (window.innerHeight - DropH) * 0.5
    DropSlider.style.transform = `translate(${X}px, ${Y}px)`
    const Range = GrabbedItem.DropRange || MaxDropDepth
    const Frac = Math.max(0, Math.min(1, (GrabbedItem.DropDepth ?? 0) / Range))
    DropKnob.style.top = `${DropPad + Frac * DropTravel}px`
}

DropSlider.addEventListener("pointerdown", Event => {
    Event.preventDefault()
    Event.stopPropagation()
    DropDragging = true
    try { DropSlider.setPointerCapture(Event.pointerId) } catch {}
    SetDropDepth(DropDepthFromEvent(Event))
})

DropSlider.addEventListener("pointermove", Event => {
    if (!DropDragging) return
    Event.stopPropagation()
    SetDropDepth(DropDepthFromEvent(Event))
})

DropRelease.addEventListener("pointerdown", Event => {
    Event.preventDefault()
    Event.stopPropagation()
    ReleaseDip()
})

const EndDropDrag = Event => {
    Event.stopPropagation()
    DropDragging = false
}
DropSlider.addEventListener("pointerup", EndDropDrag)
DropSlider.addEventListener("pointercancel", EndDropDrag)

function PinchDistance() {
    const Pts = [...ActivePointers.values()]
    if (Pts.length < 2) return 0
    return Math.hypot(Pts[0].X - Pts[1].X, Pts[0].Y - Pts[1].Y)
}

function StartPan(Event) {
    Panning = true
    PanLastX = Event.clientX
    PanLastY = Event.clientY
}

Canvas.addEventListener("contextmenu", Event => {
    Event.preventDefault()
    const HitS = AppRenderer.HitTestSolidObject(Event.clientX, Event.clientY)
    const HitV = AppRenderer.HitTestVessel(Event.clientX, Event.clientY)
    const HitE = AppRenderer.HitTestEquipment(Event.clientX, Event.clientY)
    let Closest = null
    let BestDist = Infinity
    if (HitS && HitS.Dist < BestDist) { BestDist = HitS.Dist; Closest = HitS.SolidObject }
    if (HitE && HitE.Dist < BestDist) { BestDist = HitE.Dist; Closest = HitE.Equipment }
    if (HitV && HitV.Dist < BestDist - (HitS ? 0.35 : 0)) { Closest = HitV.Vessel }
    if (Closest) {
        OpenContextMenu(Closest)
    }
})

Canvas.addEventListener("wheel", Event => {
    Event.preventDefault()
    if (GrabbedItem && GrabbedKind === "SolidObject") {
        AdjustDropDepth(Event.deltaY * 0.0008)
        return
    }
    ZoomBy(Event.deltaY * 0.006)
}, { passive: false })

Canvas.addEventListener("pointerdown", Event => {
    if (Event.pointerType === "mouse" && Event.button === 0) LeftMouseHeld = true
    HidePopover()
    PointerX = Event.clientX
    PointerY = Event.clientY
    DownX = Event.clientX
    DownY = Event.clientY
    DownTime = performance.now()
    ActivePointers.set(Event.pointerId, { X: Event.clientX, Y: Event.clientY })
    try { Canvas.setPointerCapture(Event.pointerId) } catch {}

    if (ActivePointers.size >= 2) {
        if (!DipLatched) ReleaseGrab()
        Panning = false
        PouringActive = false
        PendingPourVessel = null
        PinchDist = PinchDistance()
        return
    }

    if (Event.button === 1 || Event.button === 2) {
        StartPan(Event)
        return
    }

    if (DipLatched && GrabbedItem) {
        const HitHeld = AppRenderer.HitTestSolidObject(Event.clientX, Event.clientY)
        if (HitHeld && HitHeld.SolidObject === GrabbedItem) {
            ReleaseDip()
            return
        }
        StartPan(Event)
        return
    }

    const HitS = AppRenderer.HitTestSolidObject(Event.clientX, Event.clientY)
    const HitV = AppRenderer.HitTestVessel(Event.clientX, Event.clientY)
    const HitE = AppRenderer.HitTestEquipment(Event.clientX, Event.clientY)
    const HitAnySolid = HitS && (!HitV || HitS.Dist <= HitV.Dist + 0.35) && (!HitE || HitS.Dist <= HitE.Dist + 0.35)
    const HitAnyVessel = !HitAnySolid && HitV && (!HitE || HitV.Dist <= HitE.Dist)

    if (InteractionMode === "Connect") {
        if (HitV && HitV.Vessel.Sealable) {
            if (!TubeStartVessel) {
                TubeStartVessel = HitV.Vessel
                HitV.Vessel.Highlight = 1
                UpdateActiveIndicator()
            } else if (TubeStartVessel !== HitV.Vessel) {
                AppPhysics.AddConnector(TubeStartVessel, HitV.Vessel)
                TubeStartVessel.Highlight = 1
                HitV.Vessel.Highlight = 1
                TubeStartVessel = null
                InteractionMode = "Hand"
                UpdateActiveIndicator()
            }
        } else if (!HitV && !HitE && !HitS) {
            StartPan(Event)
        }
        return
    }

    if (HitAnySolid && InteractionMode !== "Connect" && InteractionMode !== "Tool") {
        InteractionMode = "Hand"
        ActiveTool = "Hand"
        GrabbedItem = HitS.SolidObject
        GrabbedKind = "SolidObject"
        GrabbedItem.Grabbed = true
        GrabbedItem.DropDepth = 0
        GrabbedItem.Velocity = [0, 0, 0]
        GrabbedItem.AngularVelocity = [0, 0, 0]
        const BenchPt = AppRenderer.ScreenToBench(Event.clientX, Event.clientY, 0)
        GrabOffsetX = GrabbedItem.Position[0] - BenchPt[0]
        GrabOffsetZ = GrabbedItem.Position[2] - BenchPt[2]
        GrabPlaneY = Math.max(0.35, GrabbedItem.Position[1])
        GrabbedItem.TargetPos = [GrabbedItem.Position[0], GrabPlaneY, GrabbedItem.Position[2]]
        GrabLastTime = performance.now()
        GrabVelX = 0
        GrabVelY = 0
        GrabVelZ = 0
        UpdateActiveIndicator()
        return
    }

    if (InteractionMode === "Hand") {
        if (HitAnyVessel) {
            GrabbedItem = HitV.Vessel
            GrabbedKind = "Vessel"
            GrabbedItem.Grabbed = true
            const BenchPt = AppRenderer.ScreenToBench(Event.clientX, Event.clientY, GrabbedItem.Position[1])
            GrabOffsetX = GrabbedItem.Position[0] - BenchPt[0]
            GrabOffsetZ = GrabbedItem.Position[2] - BenchPt[2]
            GrabbedItem.TargetPos = [GrabbedItem.Position[0], GrabbedItem.Position[1], GrabbedItem.Position[2]]
        } else if (HitE) {
            GrabbedItem = HitE.Equipment
            GrabbedKind = "Equipment"
            GrabbedItem.Grabbed = true
            const BenchPt = AppRenderer.ScreenToBench(Event.clientX, Event.clientY, 0)
            GrabOffsetX = GrabbedItem.Position[0] - BenchPt[0]
            GrabOffsetZ = GrabbedItem.Position[2] - BenchPt[2]
            GrabbedItem.TargetPos = [GrabbedItem.Position[0], GrabbedItem.Position[1], GrabbedItem.Position[2]]
        } else {
            StartPan(Event)
        }
        return
    }

    if (InteractionMode === "Pour") {
        if (HitV && !HitV.Vessel.Sealed && !HitV.Vessel.HasBalloon && (ActiveChemical?.State === "Gas" || HitV.Vessel.RemainingCapacity > 0.05)) {
            PouringActive = true
            PendingPourVessel = HitV.Vessel
            PendingPourRelY = HitV.RelativeY ?? 0.5
        } else if (!HitV && !HitE) {
            StartPan(Event)
        }
        return
    }

    if (InteractionMode === "Tool") {
        if (ActiveTool === "Match") {
            if (HitS) LightSolidObject(HitS.SolidObject, HitS.LocalY)
            else if (HitV) LightVessel(HitV.Vessel)
            else if (HitE && HitE.Equipment.HasFlame) {
                HitE.Equipment.Active = true
                HitE.Equipment.Highlight = 1
            }
            return
        }
        if (ActiveTool === "Pestle") {
            if (HitS) {
                AppPhysics.Chemistry.CrushSolidObject(HitS.SolidObject)
            } else if (HitV) {
                for (const S of HitV.Vessel.Solids) S.GrainSize = 0
                HitV.Vessel.ShockLevel = Math.max(HitV.Vessel.ShockLevel ?? 0, 8.0)
                HitV.Vessel.Highlight = 0.8
            } else if (!HitE) {
                StartPan(Event)
            }
            return
        }
        if (ActiveTool === "FilterPaper") {
            if (HitV && HitV.Vessel.IsFunnel) {
                HitV.Vessel.HasFilter = !HitV.Vessel.HasFilter
                HitV.Vessel.Highlight = 0.9
            } else if (!HitE) {
                StartPan(Event)
            }
            return
        }
        if (ActiveTool === "Freeze") {
            if (HitV) FreezeVessel(HitV.Vessel)
            return
        }
        if (ActiveTool === "Dropper") {
            if (HitV && !HitV.Vessel.Sealed && !HitV.Vessel.HasBalloon && HitV.Vessel.RemainingCapacity > 0.05) {
                AppPhysics.Pour(ActiveChemical ?? globalThis.Chemicals[0], HitV.Vessel, 1.2)
                HitV.Vessel.Highlight = 0.8
            } else if (!HitV && !HitE) {
                StartPan(Event)
            }
            return
        }
        if (ActiveTool === "PhPaper") {
            HeldPhColor = [0.3, 0.85, 0.35]
            HeldPhText = "pH ~7"
            if (HitV && HitV.Vessel.TotalLiquidVolume > 0.05) {
                const Chem = AppPhysics.Chemistry
                const Aq = HitV.Vessel.Liquids.find(L => Chem.Aqueous.has(L.Kind))
                let Ph = 7
                if (Aq && Aq.Ions) {
                    const H = Aq.Ions["H+"] || 0
                    const Oh = Aq.Ions["OH-"] || 0
                    if (H > 0.01) Ph = Math.max(0.5, 7 - Math.log10(1 + H * 12))
                    else if (Oh > 0.01) Ph = Math.min(14, 7 + Math.log10(1 + Oh * 12))
                }
                if (Ph < 3) HeldPhColor = [0.95, 0.18, 0.20]
                else if (Ph < 6) HeldPhColor = [0.98, 0.60, 0.16]
                else if (Ph < 8) HeldPhColor = [0.32, 0.88, 0.38]
                else if (Ph < 11) HeldPhColor = [0.22, 0.60, 0.98]
                else HeldPhColor = [0.42, 0.18, 0.82]
                HeldPhText = `pH ~${Ph.toFixed(1)}`
                HitV.Vessel.AddRipple(0, 0, 0.011, AppPhysics.Time)
                HitV.Vessel.Highlight = 0.8
            }
            return
        }
        if (ActiveTool === "Thermometer") {
            if (HitS) {
                HitS.SolidObject.Highlight = 0.8
            } else if (HitV) {
                if (HitV.Vessel.TotalLiquidVolume > 0.05) {
                    HitV.Vessel.AddRipple(0, 0, 0.009, AppPhysics.Time)
                }
                HitV.Vessel.Highlight = 0.8
            } else if (!HitE) StartPan(Event)
            return
        }
        if (HitV) {
            if (ActiveTool === "Cork") {
                if (HitV.Vessel.Sealable) {
                    HitV.Vessel.Sealed = !HitV.Vessel.Sealed
                    if (HitV.Vessel.Sealed) {
                        HitV.Vessel.HasBalloon = false
                    } else if (AppPhysics.Particles) {
                        AppPhysics.Particles.ReleaseVesselPlume(HitV.Vessel)
                        AppPhysics.Chemistry.ReleaseSuperheatedVessel(HitV.Vessel)
                    }
                    HitV.Vessel.Highlight = 0.9
                }
                return
            }
            if (ActiveTool === "Balloon") {
                if (HitV.Vessel.Sealable) {
                    HitV.Vessel.HasBalloon = !HitV.Vessel.HasBalloon
                    if (HitV.Vessel.HasBalloon) {
                        HitV.Vessel.Sealed = false
                    } else {
                        if (AppPhysics.Particles && HitV.Vessel.BalloonVolume > 2) {
                            AppPhysics.Particles.ReleaseVesselPlume(HitV.Vessel)
                        }
                        HitV.Vessel.BalloonVolume = 0
                        HitV.Vessel.BalloonInflation = 0
                    }
                    HitV.Vessel.Highlight = 0.9
                }
                return
            }
            ToolTargetVessel = HitV.Vessel
            if (ActiveTool === "Stir") {
                ToolTargetVessel.Stirring = true
            }
        } else if (!HitE) {
            StartPan(Event)
        }
    }
})

window.addEventListener("pointermove", Event => {
    PointerX = Event.clientX
    PointerY = Event.clientY

    if (ActivePointers.has(Event.pointerId)) {
        ActivePointers.set(Event.pointerId, { X: Event.clientX, Y: Event.clientY })
        if (ActivePointers.size >= 2) {
            const NewDist = PinchDistance()
            if (PinchDist > 0 && NewDist > 0) {
                const Ratio = PinchDist / NewDist
                CamTargetDist = Math.max(globalThis.CamMinDist, Math.min(globalThis.CamMaxDist, CamTargetDist * Ratio))
            }
            PinchDist = NewDist
            return
        }
    }

    if (Panning) {
        const Prev = AppRenderer.ScreenToBench(PanLastX, PanLastY, 0)
        const Cur = AppRenderer.ScreenToBench(Event.clientX, Event.clientY, 0)
        PanLastX = Event.clientX
        PanLastY = Event.clientY
        CamTargetPos[0] -= Cur[0] - Prev[0]
        ClampCamTarget()
        return
    }

    if (GrabbedItem && !DipLatched) {
        if (GrabbedKind === "SolidObject") {
            const BenchPt = AppRenderer.ScreenToBench(Event.clientX, Event.clientY, 0)
            let NextX = BenchPt[0] + GrabOffsetX
            let NextZ = BenchPt[2] + GrabOffsetZ
            NextX = Math.max(-5.5, Math.min(5.5, NextX))
            NextZ = Math.max(-2.0, Math.min(2.0, NextZ))
            const Now = performance.now()
            const Dt = Math.max(0.008, Math.min(0.05, (Now - (GrabLastTime || Now)) * 0.001))
            GrabVelX = (NextX - GrabbedItem.Position[0]) / Dt
            GrabVelY = 0
            GrabVelZ = (NextZ - GrabbedItem.Position[2]) / Dt
            GrabLastTime = Now
            GrabbedItem.TargetPos[0] = NextX
            GrabbedItem.TargetPos[1] = GrabPlaneY
            GrabbedItem.TargetPos[2] = NextZ
            GrabbedItem.Position[0] = NextX
            GrabbedItem.Position[2] = NextZ
            GrabbedItem.Position[1] = GrabPlaneY + (GrabbedItem.HoverLift || 0)

            let NearVessel = null
            for (const V of AppPhysics.Vessels) {
                if (V.IsDestroyed || V.Sealed || V.HasBalloon) continue
                const D = Math.hypot(NextX - V.Position[0], NextZ - V.Position[2])
                if (D < V.EffectiveTopRadius + 0.35) {
                    NearVessel = V
                    break
                }
            }

            if (NearVessel) {
                globalThis.Quat.Identity(GrabbedItem.TargetQuat)
            } else if (GrabbedItem.Shape !== "Cube" && GrabbedItem.Shape !== "Sphere") {
                globalThis.Quat.FromAxisAngle([0, 0, 1], Math.PI * 0.5, GrabbedItem.TargetQuat)
            }
            return
        }

        const BenchPt = AppRenderer.ScreenToBench(Event.clientX, Event.clientY, 0)
        const NextX = Math.max(-6.2, Math.min(6.2, BenchPt[0] + GrabOffsetX))
        const NextZ = Math.max(-2.6, Math.min(2.6, BenchPt[2] + GrabOffsetZ))
        if (GrabbedKind === "Vessel") {
            const Dx = NextX - GrabbedItem.TargetPos[0]
            const Dz = NextZ - GrabbedItem.TargetPos[2]
            GrabbedItem.SloshVx += Dx * 6
            GrabbedItem.SloshVz -= Dz * 6
            const Speed = Math.hypot(Dx, Dz)
            if (Speed > 0.035 && GrabbedItem.TotalLiquidVolume > 0.05 && Math.random() < 0.35) {
                GrabbedItem.AddRipple((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, Math.min(0.012, Speed * 0.09), AppPhysics.Time)
            }
        }
        GrabbedItem.TargetPos[0] = NextX
        GrabbedItem.TargetPos[2] = NextZ
        return
    }

    if (PouringActive && PendingPourVessel) {
        const HitV = AppRenderer.HitTestVessel(Event.clientX, Event.clientY)
        if (HitV && HitV.Vessel === PendingPourVessel) {
            PendingPourRelY = HitV.RelativeY ?? 0.5
        } else {
            const EffH = PendingPourVessel.EffectiveHeight
            const Ray = AppRenderer.ScreenRay(Event.clientX, Event.clientY)
            const T = (PendingPourVessel.Position[2] - Ray.Origin[2]) / (Ray.Direction[2] || 1)
            const Y = Ray.Origin[1] + Ray.Direction[1] * T
            PendingPourRelY = Math.max(0.02, Math.min(0.96, (Y - PendingPourVessel.Position[1]) / EffH))
        }
        return
    }
})

function EndPointer(Event) {
    if (Event.pointerType === "mouse" && Event.button === 0) LeftMouseHeld = false
    const WasMulti = ActivePointers.size >= 2
    ActivePointers.delete(Event.pointerId)
    if (WasMulti) {
        PinchDist = 0
        if (ActivePointers.size === 1) {
            const [Remaining] = ActivePointers.values()
            Panning = true
            PanLastX = Remaining.X
            PanLastY = Remaining.Y
        }
        return
    }

    Panning = false
    const Moved = Math.hypot(Event.clientX - DownX, Event.clientY - DownY)
    const Quick = performance.now() - DownTime < 450

    if (Event.button === 2 && Moved < 8) {
        const HitS = AppRenderer.HitTestSolidObject(Event.clientX, Event.clientY)
        const HitV = AppRenderer.HitTestVessel(Event.clientX, Event.clientY)
        const HitE = AppRenderer.HitTestEquipment(Event.clientX, Event.clientY)
        let Closest = null
        let BestDist = Infinity
        if (HitS && HitS.Dist < BestDist) { BestDist = HitS.Dist; Closest = HitS.SolidObject }
        if (HitE && HitE.Dist < BestDist) { BestDist = HitE.Dist; Closest = HitE.Equipment }
        if (HitV && HitV.Dist < BestDist - (HitS ? 0.35 : 0)) { Closest = HitV.Vessel }
        if (Closest) OpenContextMenu(Closest)
        return
    }

    if (GrabbedItem && !DipLatched) {
        if (GrabbedKind === "SolidObject" && GrabbedItem.DipHint === "dip") {
            DipLatched = true
        } else {
            const Tapped = GrabbedItem
            ReleaseGrab()
            if (Moved < 8 && Quick && InteractionMode === "Hand") {
                OpenContextMenu(Tapped)
            }
        }
    }

    if (PouringActive && PendingPourVessel) {
        const Dose = ComputeAddDose(ActiveChemical, PendingPourVessel, PendingPourRelY)
        if (Dose.Ml > 0.01) {
            AppPhysics.Pour(ActiveChemical, PendingPourVessel, Dose.Ml)
            PendingPourVessel.Highlight = 1.0
        }
        PouringActive = false
        PendingPourVessel = null
    }

    ToolTargetVessel = null
    ClearToolStates()
}

window.addEventListener("pointerup", EndPointer)
window.addEventListener("pointercancel", EndPointer)

window.addEventListener("keydown", Event => {
    if (Event.target && /^(input|textarea|select)$/i.test(Event.target.tagName ?? "")) return
    if (GrabbedItem && GrabbedKind === "SolidObject") {
        const Fine = Event.shiftKey ? 0.01 : 0.04
        if (Event.code === "KeyS" || Event.code === "ArrowDown") {
            Event.preventDefault()
            AdjustDropDepth(Fine)
            return
        }
        if (Event.code === "KeyW" || Event.code === "ArrowUp") {
            Event.preventDefault()
            AdjustDropDepth(-Fine)
            return
        }
    }
    if (Event.code === "Escape") {
        if (DipLatched) ReleaseDip()
        InteractionMode = "Hand"
        ActiveTool = "Hand"
        TubeStartVessel = null
        PouringActive = false
        PendingPourVessel = null
        UpdateActiveIndicator()
        RenderShelf()
        ToggleDrawer(false)
        HideContextMenu()
        SettingsModal.classList.remove("Visible")
        ReportModal.classList.remove("Visible")
    } else if (Event.code === "KeyL") {
        AppRenderer.ShowLabels = !AppRenderer.ShowLabels
        LabelsBtn.classList.toggle("Active", AppRenderer.ShowLabels)
    } else if (Event.code === "Equal" || Event.code === "NumpadAdd") {
        ZoomBy(-0.7)
    } else if (Event.code === "Minus" || Event.code === "NumpadSubtract") {
        ZoomBy(0.7)
    } else if (Event.code === "ArrowLeft") {
        CamTargetPos[0] -= 0.4
        ClampCamTarget()
    } else if (Event.code === "ArrowRight") {
        CamTargetPos[0] += 0.4
        ClampCamTarget()
    }
})

window.addEventListener("resize", () => {
    if (MenuTarget) PositionContextMenu(MenuTarget)
    if (Popover.classList.contains("Visible")) HidePopover()
})

let LastTime = performance.now()

function Frame(Now) {
    const Dt = Now - LastTime
    LastTime = Now
    FpsNav.textContent = `${Dt.toFixed(1).padStart(4, "0")}ms`

    const DtSec = Math.min(Dt * 0.001, 0.05)
    const Smooth = 1 - Math.pow(1 - CamSmooth, DtSec * 60)
    if (ZoomHold !== 0) ZoomBy(ZoomHold * DtSec * 6)

    AppRenderer.CamDist += (CamTargetDist - AppRenderer.CamDist) * Smooth
    AppRenderer.CamTarget[0] += (CamTargetPos[0] - AppRenderer.CamTarget[0]) * Smooth
    AppRenderer.CamTarget[1] += (CamTargetPos[1] - AppRenderer.CamTarget[1]) * Smooth
    AppRenderer.CamTarget[2] += (CamTargetPos[2] - AppRenderer.CamTarget[2]) * Smooth

    if (MenuTarget && !IsSmallScreen() && !GrabbedItem && !Panning) PositionContextMenu(MenuTarget)
    if (MenuTarget && Now - LastSolutionRefresh > 250) {
        LastSolutionRefresh = Now
        RefreshSolutionBox()
    }

    const HoverHit = AppRenderer.HitTestVessel(PointerX, PointerY)
    const HoverSolid = AppRenderer.HitTestSolidObject(PointerX, PointerY)
    const HoverEquip = AppRenderer.HitTestEquipment(PointerX, PointerY)
    let Closest = null
    let BestDist = Infinity
    if (HoverSolid && HoverSolid.Dist < BestDist) { BestDist = HoverSolid.Dist; Closest = HoverSolid.SolidObject }
    if (HoverEquip && HoverEquip.Dist < BestDist) { BestDist = HoverEquip.Dist; Closest = HoverEquip.Equipment }
    if (HoverHit && HoverHit.Dist < BestDist - (HoverSolid ? 0.35 : 0)) { Closest = HoverHit.Vessel }

    if (Closest) Closest.Highlight = Math.max(Closest.Highlight, 0.55)

    const PointerMoved = Math.hypot(PointerX - LastPointerX, PointerY - LastPointerY) > 4
    if (PointerMoved) {
        LastPointerX = PointerX
        LastPointerY = PointerY
        LastHoverObj = Closest
        HoverStartTime = Now
    } else if (Closest && Closest === LastHoverObj && !GrabbedItem && !Panning && !AppPhysics.PourSession && !AppPhysics.PourCandidate) {
        if (Now - HoverStartTime > 320 && MenuTarget !== Closest && InteractionMode === "Hand") {
            OpenContextMenu(Closest)
        }
    } else if (!Closest) {
        LastHoverObj = null
    }

    AppRenderer.CursorPour = null

    let TooltipText = ""
    let TooltipVisible = false

    if (GrabbedItem && GrabbedKind === "SolidObject") {
        const Hint = GrabbedItem.DipHint
        const Depth = GrabbedItem.DropDepth ?? 0
        if (Hint === "narrow") TooltipText = "Too wide for this opening"
        else if (Hint === "sealed") TooltipText = "Vessel is sealed"
        else if (Hint === "dip") TooltipText = DipLatched ? (Depth > 0.005 ? `Lowered ${Math.round(Depth * 10)} cm` : "Drag the slider to lower") : "Release to hold it over the vessel"
        TooltipVisible = !!TooltipText
        AppRenderer.ActiveCursor = null
    } else if (InteractionMode === "Tool" && ActiveTool === "Match") {
        AppRenderer.ActiveCursor = {
            X: PointerX,
            Y: PointerY,
            Text: "Match",
            Valid: !!(HoverHit || HoverSolid),
            Color: "rgba(255, 140, 40, 0.95)",
            DoseLabel: false
        }
        if (LeftMouseHeld && AppPhysics.Particles) {
            const Bench = AppRenderer.ScreenToBench(PointerX, PointerY, 0.25)
            if (Math.random() < 0.9) AppPhysics.Particles.EmitFlame(-1, Bench[0], 0.28, Bench[2], false, 0.55)
            if (Math.random() < 0.55) AppPhysics.Particles.EmitSmoke(Bench[0], 0.34, Bench[2], [0.1, 0.1, 0.11], 1.0, -1)
        }
        if (LeftMouseHeld) {
            if (HoverSolid) LightSolidObject(HoverSolid.SolidObject, HoverSolid.LocalY)
            else if (HoverHit) LightVessel(HoverHit.Vessel)
        }
    } else if (InteractionMode === "Tool" && ActiveTool === "Pestle") {
        TooltipText = HoverSolid
            ? `Tap to crush ${HoverSolid.SolidObject.Name} into powder`
            : HoverHit
                ? "Tap a solid part (or vessel solids) to crush"
                : "Tap a solid part to crush to powder"
        TooltipVisible = true
        AppRenderer.ActiveCursor = {
            X: PointerX,
            Y: PointerY,
            Valid: !!(HoverSolid || HoverHit),
            Color: "#ffffff",
            DoseLabel: false
        }
    } else if (InteractionMode === "Tool" && ActiveTool === "FilterPaper") {
        TooltipText = HoverHit
            ? (HoverHit.Vessel.IsFunnel ? (HoverHit.Vessel.HasFilter ? "Tap to remove filter paper" : "Tap to fit filter paper") : "Needs a funnel")
            : "Tap a funnel to insert filter paper"
        TooltipVisible = true
        AppRenderer.ActiveCursor = {
            X: PointerX,
            Y: PointerY,
            Valid: !!(HoverHit && HoverHit.Vessel.IsFunnel),
            Color: "#ffffff",
            DoseLabel: false
        }
    } else if (InteractionMode === "Tool" && ActiveTool === "Freeze") {
        AppRenderer.ActiveCursor = {
            X: PointerX,
            Y: PointerY,
            Text: "Freeze",
            Valid: !!HoverHit,
            Color: "rgba(140, 220, 255, 0.95)",
            DoseLabel: false
        }
        if (HoverHit) FreezeVessel(HoverHit.Vessel)
    } else if (InteractionMode === "Tool" && ActiveTool === "PhPaper") {
        const [R, G, B] = (HeldPhColor || [0.98, 0.88, 0.28]).map(V => Math.round(V * 255))
        AppRenderer.ActiveCursor = {
            X: PointerX,
            Y: PointerY,
            Text: HeldPhText || "pH Paper",
            Valid: true,
            Color: `rgba(${R}, ${G}, ${B}, 0.95)`,
            DoseLabel: false
        }
        TooltipText = HeldPhText || "pH Paper (Dip into liquid)"
        TooltipVisible = true
    } else if (InteractionMode === "Tool" && ActiveTool === "Thermometer") {
        if (HoverSolid) {
            TooltipText = `${HoverSolid.SolidObject.Temperature.toFixed(1)}°C (${HoverSolid.SolidObject.Name})`
            TooltipVisible = true
            AppRenderer.ActiveCursor = { X: PointerX, Y: PointerY, Valid: true, Color: "rgba(240, 80, 80, 0.95)", DoseLabel: false }
        } else if (HoverHit) {
            TooltipText = `${HoverHit.Vessel.Temperature.toFixed(1)}°C  ${HoverHit.Vessel.Pressure.toFixed(2)} atm`
            TooltipVisible = true
            AppRenderer.ActiveCursor = {
                X: PointerX,
                Y: PointerY,
                Valid: true,
                Color: "rgba(240, 80, 80, 0.95)",
                DoseLabel: false
            }
        } else {
            TooltipText = "Aim at liquid, specimen or vessel"
            TooltipVisible = true
            AppRenderer.ActiveCursor = {
                X: PointerX,
                Y: PointerY,
                Valid: false,
                Color: "#ffffff",
                DoseLabel: false
            }
        }
    } else if (InteractionMode === "Tool" && ActiveTool === "Balloon") {
        TooltipText = HoverHit
            ? (HoverHit.Vessel.Sealable ? (HoverHit.Vessel.HasBalloon ? "Tap to remove balloon" : "Tap to attach balloon") : "Needs sealable vessel")
            : "Tap a sealable flask or tube"
        TooltipVisible = true
        AppRenderer.ActiveCursor = {
            X: PointerX,
            Y: PointerY,
            Valid: !!(HoverHit && HoverHit.Vessel.Sealable),
            Color: "#ef4444",
            DoseLabel: false
        }
    } else if (InteractionMode === "Connect") {
        TooltipText = TubeStartVessel ? "Tap destination vessel" : "Tap source vessel"
        TooltipVisible = true
        AppRenderer.ActiveCursor = {
            X: PointerX,
            Y: PointerY,
            Valid: !!HoverHit,
            Color: "#bae6fd",
            DoseLabel: false
        }
    } else if (InteractionMode === "Pour" && ActiveChemical) {
        const ActiveVessel = PouringActive && PendingPourVessel ? PendingPourVessel : HoverHit?.Vessel
        const ActiveRelY = PouringActive && PendingPourVessel ? PendingPourRelY : (HoverHit?.RelativeY ?? 0.5)

        if (ActiveVessel) {
            const V = ActiveVessel
            const IsGas = ActiveChemical.State === "Gas"
            if (V.Sealed || V.HasBalloon) {
                TooltipText = V.HasBalloon ? "Balloon attached (remove first)" : "Stoppered (uncork first)"
                TooltipVisible = true
                AppRenderer.ActiveCursor = {
                    X: PointerX,
                    Y: PointerY,
                    Valid: false,
                    Color: "#ffffff",
                    DoseLabel: false
                }
            } else if (!IsGas && V.RemainingCapacity <= 0.05) {
                TooltipText = `Full (${V.EffectiveCapacity}mL)`
                TooltipVisible = true
                AppRenderer.ActiveCursor = {
                    X: PointerX,
                    Y: PointerY,
                    Valid: false,
                    Color: "#ffffff",
                    DoseLabel: false
                }
            } else {
                const Dose = ComputeAddDose(ActiveChemical, V, ActiveRelY)
                const MlStr = Dose.Ml.toFixed(1)
                const MolStr = Dose.Mol.toFixed(1)
                const [R, G, B] = ActiveChemical.Color.map(Val => Math.round(Val * 255))
                AppRenderer.ActiveCursor = {
                    X: PointerX,
                    Y: PointerY,
                    Valid: true,
                    Color: `rgb(${R}, ${G}, ${B})`,
                    DoseLabel: true,
                    Vessel: V,
                    RelativeY: ActiveRelY,
                    Chemical: ActiveChemical,
                    DoseValues: { MlStr, MolStr }
                }
                V.Highlight = Math.max(V.Highlight, 0.55)
            }
        } else {
            TooltipText = IsSmallScreen() ? "Tap a vessel" : "Aim at a vessel"
            TooltipVisible = !IsSmallScreen() || PouringActive
            AppRenderer.ActiveCursor = {
                X: PointerX,
                Y: PointerY,
                Valid: false,
                Color: "#ffffff",
                DoseLabel: false
            }
        }
    } else {
        AppRenderer.ActiveCursor = null
    }

    if (TooltipVisible && TooltipText) {
        CursorTooltip.textContent = TooltipText
        const TipX = Math.min(PointerX, window.innerWidth - 180)
        const TipY = Math.max(PointerY, 40)
        CursorTooltip.style.left = `${TipX}px`
        CursorTooltip.style.top = `${TipY}px`
        CursorTooltip.classList.add("Visible")
    } else {
        CursorTooltip.classList.remove("Visible")
    }

    AppPhysics.Step(DtSec)
    SyncDropSlider()

    const Eq = AppPhysics.Chemistry.ActiveEquation
    if (Eq) {
        ReactionBanner.textContent = Eq
        ReactionBanner.classList.add("Visible")
        HistoryToggle.classList.add("Visible")
    } else {
        ReactionBanner.classList.remove("Visible")
        if (!AppPhysics.Chemistry.ReactionHistory.length) {
            HistoryToggle.classList.remove("Visible")
        }
    }

    AppRenderer.Render(Now)
    requestAnimationFrame(Frame)
}

requestAnimationFrame(Frame)