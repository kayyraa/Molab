function SvgWrap(Body) {
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">${Body}</svg>`
    )
}

function Pcall(Fn, ...Args) {
    try {
        return [true, Fn(...Args)]
    } catch (Err) {
        return [false, Err]
    }
}

const FailedImages = new Set()

function SafeSetImage(Img, PrimarySrc, FallbackFn, OwnerObj = null) {
    const ApplyFallback = () => {
        Img.onerror = null
        if (OwnerObj) OwnerObj.Image = null
        if (typeof FallbackFn === "function") {
            const [Ok, Url] = Pcall(FallbackFn)
            if (Ok && Url) Pcall(() => { Img.src = Url })
        }
    }
    if (!PrimarySrc || FailedImages.has(PrimarySrc)) {
        ApplyFallback()
        return
    }
    Img.onerror = () => {
        FailedImages.add(PrimarySrc)
        ApplyFallback()
    }
    const [Ok] = Pcall(() => { Img.src = PrimarySrc })
    if (!Ok) ApplyFallback()
}

function ToolIcon(Id) {
    let Body = ""
    if (Id === "PhPaper") {
        Body = `<rect x="12" y="4.5" width="8" height="23" rx="1.4" fill="#fde047" stroke="#ffffff" stroke-width="1.2"/>
          <text x="16" y="18" text-anchor="middle" fill="#1e293b" font-size="6.5" font-weight="bold" font-family="monospace">pH</text>`
    } else if (Id === "Thermometer") {
        Body = `<rect x="14.2" y="4.5" width="3.6" height="19.5" rx="1.8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.1"/>
          <circle cx="16" cy="25.2" r="2.8" fill="#ef4444" stroke="#f8fafc" stroke-width="1.1"/>
          <rect x="15.3" y="12" width="1.4" height="12" fill="#ef4444"/>`
    } else if (Id === "Stir") {
        Body = `<path d="M11 26 L21 6" stroke="rgba(255,255,255,0.92)" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M11 26 L21 6" stroke="rgba(186,230,253,0.45)" stroke-width="1.1" stroke-linecap="round"/>`
    } else if (Id === "Dropper") {
        Body = `<path d="M13.5 11.5 L14.5 23.5 L16 27.5 L17.5 23.5 L18.5 11.5 Z" fill="rgba(255,255,255,0.28)" stroke="#ffffff" stroke-width="1.2"/>
          <path d="M13 11.5 C13 6 14.5 4.2 16 4.2 C17.5 4.2 19 6 19 11.5 Z" fill="#dc2626" stroke="#fca5a5" stroke-width="0.9"/>`
    } else if (Id === "Match") {
        Body = `<path d="M14.8 27 V11.2" stroke="#e7c089" stroke-width="2.35" stroke-linecap="round"/>
          <ellipse cx="15.8" cy="10.2" rx="1.8" ry="2.6" fill="#ea580c" stroke="#fed7aa" stroke-width="0.8"/>
          <path d="M15.4 8.2 C15.6 6.4 16 5.2 16 5.2 C16 5.2 16.4 6.4 16.6 8.2" stroke="#fde68a" stroke-width="1.1" stroke-linecap="round"/>`
    } else if (Id === "Freeze") {
        Body = `<path d="M16 27 V11.5" stroke="#e2e8f0" stroke-width="2.1" stroke-linecap="round"/>
          <circle cx="16" cy="9.5" r="4.8" fill="rgba(125,211,252,0.3)" stroke="#e0f2fe" stroke-width="1.1"/>
          <path d="M16 5.5 V13.5 M12.5 7.5 L19.5 11.5 M19.5 7.5 L12.5 11.5" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>`
    } else if (Id === "Balloon") {
        Body = `<path d="M16 4 C10.6 4 7.5 8 7.5 13 C7.5 18 11.8 22 14.8 24.4 L13.4 27 H18.6 L17.2 24.4 C20.2 22 24.5 18 24.5 13 C24.5 8 21.4 4 16 4 Z" fill="rgba(239,68,68,0.88)" stroke="#ffffff" stroke-width="1.25"/>
          <ellipse cx="12.5" cy="9.8" rx="2" ry="3.2" transform="rotate(-20 12.5 9.8)" fill="rgba(255,255,255,0.45)"/>`
    } else {
        Body = `<path d="M12.1 15.4 V9.3 C12.1 8.5 12.7 7.9 13.5 7.9 C14.3 7.9 14.9 8.5 14.9 9.3 V13.4 M14.9 13.3 V7.5 C14.9 6.7 15.5 6.1 16.3 6.1 C17.1 6.1 17.7 6.7 17.7 7.5 V13.2 M17.7 13.1 V8.8 C17.7 8 18.3 7.4 19.1 7.4 C19.9 7.4 20.5 8 20.5 8.8 V15 M20.5 14.4 V11.6 C20.5 10.9 21 10.4 21.7 10.4 C22.4 10.4 22.9 10.9 22.9 11.6 V18.4 C22.9 21.8 20.6 24.2 17.4 24.2 C15 24.2 13.1 22.8 11.9 20.4 L9.4 16 C9.05 15.4 9.25 14.7 9.85 14.45 C10.35 14.25 10.9 14.45 11.15 14.95 L12.1 16.5 Z" fill="rgba(255,255,255,0.18)" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`
    }
    return SvgWrap(Body)
}

function ApparatusIcon(Kind) {
    let Body = ""
    if (Kind === "BuchnerFunnel") {
        Body = `<path d="M7 7 H25 V14.5 L18 20 V28 H14 V20 L7 14.5 Z" fill="rgba(255,255,255,0.88)" stroke="#e2e8f0" stroke-width="1.2" stroke-linejoin="round"/>
          <line x1="9" y1="14" x2="23" y2="14" stroke="#64748b" stroke-width="1.4" stroke-dasharray="1.5 1.5"/>
          <ellipse cx="16" cy="7" rx="9" ry="1.8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>`
    } else if (Kind === "GraduatedCylinder") {
        Body = `<path d="M12.5 5 H19.5 V26 H12.5 Z" fill="rgba(255,255,255,0.16)" stroke="#ffffff" stroke-width="1.3"/>
          <path d="M9.5 26 H22.5 L23.5 28.5 H8.5 Z" fill="rgba(255,255,255,0.34)" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
          <path d="M14 9 H17 M14 13 H18 M14 17 H17 M14 21 H18" stroke="rgba(255,255,255,0.86)" stroke-width="1.1"/>`
    } else if (Kind === "Crucible") {
        Body = `<path d="M8.5 10 L11 24 C11.4 26 20.6 26 21 24 L23.5 10 Z" fill="rgba(255,255,255,0.9)" stroke="#e2e8f0" stroke-width="1.2" stroke-linejoin="round"/>
          <ellipse cx="16" cy="10" rx="7.5" ry="1.8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>`
    } else if (Kind === "Mortar") {
        Body = `<path d="M6.5 13 C6.5 21 10 25.5 16 25.5 C22 25.5 25.5 21 25.5 13 Z" fill="rgba(255,255,255,0.88)" stroke="#e2e8f0" stroke-width="1.2"/>
          <path d="M17.5 14 L23 6.5" stroke="#f8fafc" stroke-width="3" stroke-linecap="round"/>
          <ellipse cx="16" cy="13" rx="9.5" ry="2.1" fill="#e2e8f0" stroke="#ffffff" stroke-width="1"/>`
    } else if (Kind === "FilterPaper") {
        Body = `<path d="M6.5 9 L16 26.5 L25.5 9 Z" fill="rgba(255,255,255,0.92)" stroke="#e2e8f0" stroke-width="1.2" stroke-linejoin="round"/>
          <ellipse cx="16" cy="9" rx="9.5" ry="2.2" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.1"/>
          <path d="M12 9.5 L16 25 M20 9.5 L16 25" stroke="rgba(148,163,184,0.65)" stroke-width="0.9"/>`
    } else if (Kind === "HotPlate") {
        Body = `<rect x="5" y="13" width="22" height="4.5" rx="1.4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
          <rect x="6" y="17.5" width="20" height="8.5" rx="1.8" fill="#334155" stroke="#94a3b8" stroke-width="1.1"/>
          <circle cx="11.5" cy="21.8" r="1.9" fill="#cbd5e1"/>
          <circle cx="20.5" cy="21.8" r="1.9" fill="#cbd5e1"/>
          <circle cx="16" cy="21.8" r="1" fill="#ef4444"/>`
    } else if (Kind === "Pestle") {
        Body = `<path d="M10.5 24.5 L21.5 7.5" stroke="#f8fafc" stroke-width="4.2" stroke-linecap="round"/>
          <circle cx="10.5" cy="24.5" r="2.9" fill="#e2e8f0" stroke="#ffffff" stroke-width="1"/>`
    } else {
        Body = `<circle cx="16" cy="16" r="10" fill="rgba(255,255,255,0.18)" stroke="#ffffff" stroke-width="1.5"/>`
    }
    return SvgWrap(Body)
}

function PseudoRandomFraction(Seed) {
    const Value = Math.sin(Seed) * 43758.5453
    return Value - Math.floor(Value)
}

function NiceStep(Value) {
    const Steps = globalThis.NiceSteps ?? [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000]
    if (!Number.isFinite(Value) || Value <= 0) return Steps[0]
    for (const Step of Steps) {
        if (Step >= Value) return Step
    }
    return Steps[Steps.length - 1]
}

function Create3DReagentJarUrl(Chem, Index) {
    const W = 112
    const H = 144
    const Canvas = document.createElement("canvas")
    Canvas.width = W
    Canvas.height = H
    const Ctx = Canvas.getContext("2d")

    const TraceJarBody = () => {
        Ctx.beginPath()
        Ctx.moveTo(34, 18)
        Ctx.lineTo(34, 28)
        Ctx.bezierCurveTo(34, 34, 20, 38, 20, 52)
        Ctx.lineTo(20, 118)
        Ctx.quadraticCurveTo(20, 134, 56, 134)
        Ctx.quadraticCurveTo(92, 134, 92, 118)
        Ctx.lineTo(92, 52)
        Ctx.bezierCurveTo(92, 38, 78, 34, 78, 28)
        Ctx.lineTo(78, 18)
        Ctx.closePath()
    }

    Ctx.save()
    TraceJarBody()
    const BackGlass = Ctx.createLinearGradient(20, 0, 92, 0)
    BackGlass.addColorStop(0, "rgba(255, 255, 255, 0.40)")
    BackGlass.addColorStop(0.18, "rgba(255, 255, 255, 0.12)")
    BackGlass.addColorStop(0.82, "rgba(255, 255, 255, 0.08)")
    BackGlass.addColorStop(1, "rgba(255, 255, 255, 0.36)")
    Ctx.fillStyle = BackGlass
    Ctx.fill()
    Ctx.clip()

    const [R, G, B] = Chem.Color.map(V => Math.round(V * 255))

    if (Chem.State === "Gas") {
        const GasGrad = Ctx.createRadialGradient(56, 84, 8, 56, 84, 46)
        const Alpha = Math.max(0.28, 0.88 - (Chem.Transparency ?? 0.6) * 0.70)
        GasGrad.addColorStop(0, `rgba(${R}, ${G}, ${B}, ${Alpha.toFixed(2)})`)
        GasGrad.addColorStop(0.65, `rgba(${R}, ${G}, ${B}, ${(Alpha * 0.6).toFixed(2)})`)
        GasGrad.addColorStop(1, `rgba(${R}, ${G}, ${B}, 0.08)`)
        Ctx.fillStyle = GasGrad
        Ctx.fillRect(20, 36, 72, 98)
    } else if (Chem.State === "Liquid") {
        const TopY = 56
        const Alpha = Math.max(0.55, 0.95 - (Chem.Transparency ?? 0) * 0.40)
        const LiqGrad = Ctx.createLinearGradient(20, 0, 92, 0)
        LiqGrad.addColorStop(0, `rgba(${Math.min(255, R + 35)}, ${Math.min(255, G + 35)}, ${Math.min(255, B + 35)}, ${Alpha})`)
        LiqGrad.addColorStop(0.35, `rgba(${R}, ${G}, ${B}, ${Alpha})`)
        LiqGrad.addColorStop(1, `rgba(${Math.round(R * 0.76)}, ${Math.round(G * 0.76)}, ${Math.round(B * 0.76)}, ${Alpha})`)
        Ctx.fillStyle = LiqGrad
        Ctx.fillRect(20, TopY, 72, 78)

        Ctx.fillStyle = `rgba(${Math.min(255, R + 45)}, ${Math.min(255, G + 45)}, ${Math.min(255, B + 45)}, 0.45)`
        Ctx.beginPath()
        Ctx.ellipse(56, TopY + 2, 34, 4.5, 0, 0, Math.PI * 2)
        Ctx.fill()
    } else {
        const TopY = 52
        const BaseGrad = Ctx.createLinearGradient(20, 0, 92, 0)
        BaseGrad.addColorStop(0, `rgb(${Math.min(255, R + 26)}, ${Math.min(255, G + 26)}, ${Math.min(255, B + 26)})`)
        BaseGrad.addColorStop(0.40, `rgb(${R}, ${G}, ${B})`)
        BaseGrad.addColorStop(1, `rgb(${Math.round(R * 0.78)}, ${Math.round(G * 0.78)}, ${Math.round(B * 0.78)})`)
        Ctx.fillStyle = BaseGrad
        Ctx.beginPath()
        Ctx.moveTo(22, TopY + 8)
        Ctx.lineTo(22, 126)
        Ctx.quadraticCurveTo(22, 132, 56, 132)
        Ctx.quadraticCurveTo(90, 132, 90, 126)
        Ctx.lineTo(90, TopY + 8)
        Ctx.bezierCurveTo(90, TopY, 22, TopY, 22, TopY + 8)
        Ctx.fill()

        Ctx.save()
        Ctx.beginPath()
        Ctx.rect(20, TopY, 72, 82)
        Ctx.clip()
        for (let K = 0; K < 950; K++) {
            const Px = 22 + PseudoRandomFraction(Index * 199.1 + K * 3.7) * 68
            const Py = TopY + 2 + PseudoRandomFraction(Index * 311.3 + K * 7.9) * 76
            const Pr = Math.max(0.25, 0.45 + PseudoRandomFraction(Index * 157.7 + K * 11.3) * 0.9)
            const Tone = PseudoRandomFraction(Index * 421.5 + K * 17.1)
            if (Tone > 0.70) {
                Ctx.fillStyle = `rgba(${Math.min(255, R + 40)}, ${Math.min(255, G + 40)}, ${Math.min(255, B + 40)}, 0.28)`
            } else if (Tone < 0.25) {
                Ctx.fillStyle = `rgba(${Math.round(R * 0.74)}, ${Math.round(G * 0.74)}, ${Math.round(B * 0.74)}, 0.24)`
            } else {
                continue
            }
            Ctx.beginPath()
            Ctx.arc(Px, Py, Pr, 0, Math.PI * 2)
            Ctx.fill()
        }
        Ctx.restore()

        Ctx.fillStyle = "rgba(255, 255, 255, 0.22)"
        Ctx.beginPath()
        Ctx.ellipse(56, TopY + 2, 33, 4, 0, 0, Math.PI * 2)
        Ctx.fill()
    }

    const GlassRefl = Ctx.createLinearGradient(20, 0, 36, 0)
    GlassRefl.addColorStop(0, "rgba(255, 255, 255, 0.55)")
    GlassRefl.addColorStop(1, "rgba(255, 255, 255, 0)")
    Ctx.fillStyle = GlassRefl
    Ctx.fillRect(20, 18, 16, 114)

    const GlassRight = Ctx.createLinearGradient(78, 0, 92, 0)
    GlassRight.addColorStop(0, "rgba(255, 255, 255, 0)")
    GlassRight.addColorStop(1, "rgba(255, 255, 255, 0.32)")
    Ctx.fillStyle = GlassRight
    Ctx.fillRect(78, 18, 14, 114)

    Ctx.restore()

    TraceJarBody()
    Ctx.strokeStyle = "rgba(255, 255, 255, 0.82)"
    Ctx.lineWidth = 2
    Ctx.stroke()

    Ctx.fillStyle = "rgba(255, 255, 255, 0.26)"
    Ctx.strokeStyle = "rgba(255, 255, 255, 0.90)"
    Ctx.lineWidth = 2
    Ctx.beginPath()
    Ctx.ellipse(56, 18, 24, 5.5, 0, 0, Math.PI * 2)
    Ctx.fill()
    Ctx.stroke()

    Ctx.fillStyle = "rgba(255, 255, 255, 0.42)"
    Ctx.beginPath()
    Ctx.ellipse(56, 18, 22, 4.2, 0, 0, Math.PI * 2)
    Ctx.fill()

    return Canvas.toDataURL("image/png")
}

globalThis.Chemicals = [
    { Key: "Calcite", Name: "Calcium Carbonate", Formula: ["Ca", "C", "O-3"], State: "Particle", Color: [0.94, 0.92, 0.88], Roughness: 0.72, Metallic: 0, Transparency: 0.10, Density: 2.71, MolarMass: 100.09, Solubility: 0.001, Melt: 825, Boil: 899, Cation: "Ca2+", Anion: "CO3_2-", BasicSolid: true, GrainSize: 1, Image: "Assets/Images/Calcite.png" },
    { Key: "CopperMetal", Name: "Copper", Formula: ["Cu"], State: "Particle", Color: [0.85, 0.45, 0.28], Roughness: 0.28, Metallic: 1, Transparency: 0, Density: 8.96, MolarMass: 63.55, Solubility: 0, Melt: 1085, Boil: 2562, Element: "Cu", Activity: -1, Metal: true, FlameTint: [0.18, 0.96, 0.56], GrainSize: 2, Image: "Assets/Images/Copper.png" },
    { Key: "Quartz", Name: "Silicon Dioxide", Formula: ["Si", "O-2"], State: "Particle", Color: [0.94, 0.96, 0.98], Roughness: 0.14, Metallic: 0, Transparency: 0.55, Density: 2.65, MolarMass: 60.08, Solubility: 0, Melt: 1710, Boil: 2230, Inert: true, GrainSize: 1, Image: "Assets/Images/Quartz.png" },
    { Key: "Salt", Name: "Sodium Chloride", Formula: ["Na", "Cl"], State: "Particle", Color: [0.96, 0.96, 0.97], Roughness: 0.35, Metallic: 0, Transparency: 0.22, Density: 2.16, MolarMass: 58.44, Solubility: 36, Melt: 801, Boil: 1465, Cation: "Na+", Anion: "Cl-", SolubleSalt: true, GrainSize: 0, Image: "Assets/Images/Salt.png" },
    { Key: "Sulfur", Name: "Sulfur", Formula: ["S"], State: "Particle", Color: [0.92, 0.84, 0.14], Roughness: 0.85, Metallic: 0, Transparency: 0, Density: 2.07, MolarMass: 32.06, Solubility: 0, Melt: 115.2, Boil: 444.6, Element: "S", Combustible: true, FlameTint: [0.28, 0.52, 1.0], GrainSize: 1, Image: "Assets/Images/Sulfur.png" },
    { Key: "Fluorite", Name: "Calcium Fluoride", Formula: ["Ca", "F-2"], State: "Particle", Color: [0.42, 0.82, 0.72], Roughness: 0.2, Metallic: 0, Transparency: 0.45, Density: 3.18, MolarMass: 78.07, Solubility: 0.002, Melt: 1418, Boil: 2533, Cation: "Ca2+", Anion: "F-", Image: "Assets/Images/Fluorite.png" },
    { Key: "Silicon", Name: "Silicon", Formula: ["Si"], State: "Particle", Color: [0.38, 0.41, 0.46], Roughness: 0.25, Metallic: 0.85, Transparency: 0, Density: 2.33, MolarMass: 28.09, Solubility: 0, Melt: 1414, Boil: 3265, Element: "Si", Image: "Assets/Images/Silicon.png" },
    { Key: "Bismuth", Name: "Bismuth", Formula: ["Bi"], State: "Particle", Color: [0.78, 0.76, 0.72], Roughness: 0.22, Metallic: 0.92, Transparency: 0, Density: 9.78, MolarMass: 208.98, Solubility: 0, Melt: 271.4, Boil: 1564, Element: "Bi", Metal: true, Image: "Assets/Images/Bismuth.png" },
    { Key: "Pyrite", Name: "Iron Pyrite", Formula: ["Fe", "S-2"], State: "Particle", Color: [0.72, 0.64, 0.38], Roughness: 0.32, Metallic: 0.85, Transparency: 0, Density: 5.01, MolarMass: 119.98, Solubility: 0, Melt: 1188, Boil: 1200, Image: "Assets/Images/Pyrite.png" },
    { Key: "Chalcanthite", Name: "Copper (II) Sulfate Pentahydrate", Formula: ["Cu", "S", "O-4"], State: "Particle", Color: [0.08, 0.48, 0.92], Roughness: 0.35, Metallic: 0, Transparency: 0.18, Density: 2.28, MolarMass: 249.68, Solubility: 32, Melt: 110, Boil: 650, Cation: "Cu2+", Anion: "SO4_2-", SolubleSalt: true, Image: "Assets/Images/Chalcanthite.png" },
    { Key: "CobaltChloride", Name: "Cobalt (II) Chloride", Formula: ["Co", "Cl-2"], State: "Particle", Color: [0.32, 0.65, 0.88], Roughness: 0.45, Metallic: 0, Transparency: 0.12, Density: 3.35, MolarMass: 129.84, Solubility: 53, Melt: 735, Boil: 1049, Cation: "Co2+", Anion: "Cl-", SolubleSalt: true, Image: "Assets/Images/Cobalt(II)-Chloride.png" },
    { Key: "AnhydrousCopper", Name: "Copper (II) Sulfate", Formula: ["Cu", "S", "O-4"], State: "Particle", Color: [0.84, 0.87, 0.89], Roughness: 0.9, Metallic: 0, Transparency: 0, Density: 3.6, MolarMass: 159.61, Solubility: 22, Melt: 110, Boil: 650, Cation: "Cu2+", Anion: "SO4_2-", SolubleSalt: true, Hydratable: true, Image: "Assets/Images/Anhydrous-Copper(II)-Sulfate.png" },
    { Key: "PermanganateSolid", Name: "Potassium Permanganate", Formula: ["K", "Mn", "O-4"], State: "Particle", Color: [0.34, 0.04, 0.40], Roughness: 0.35, Metallic: 0.25, Transparency: 0, Density: 2.7, MolarMass: 158.03, Solubility: 6.4, Melt: 240, Boil: 240, Cation: "K+", Anion: "MnO4-", SolubleSalt: true, Oxidizer: true, ThermalO2: 210, Image: "Assets/Images/Potassium-Permanganate.png" },
    { Key: "Sodium", Name: "Sodium", Formula: ["Na"], State: "Particle", Color: [0.86, 0.88, 0.92], Roughness: 0.24, Metallic: 0.92, Transparency: 0, Density: 0.968, MolarMass: 22.99, Solubility: 0, Melt: 97.8, Boil: 883, Element: "Na", Activity: 9, Metal: true, WaterMetal: true, FlameTint: [1.0, 0.78, 0.14], Emissive: 0 },
    { Key: "Magnesium", Name: "Magnesium", Formula: ["Mg"], State: "Particle", Color: [0.82, 0.84, 0.88], Roughness: 0.26, Metallic: 0.88, Transparency: 0, Density: 1.74, MolarMass: 24.31, Solubility: 0, Melt: 650, Boil: 1091, Element: "Mg", Activity: 7, Metal: true, Combustible: true, BrightFlame: true, FlameTint: [1.0, 0.98, 0.96], Emissive: 0 },
    { Key: "Zinc", Name: "Zinc", Formula: ["Zn"], State: "Particle", Color: [0.68, 0.73, 0.78], Roughness: 0.32, Metallic: 0.84, Transparency: 0, Density: 7.14, MolarMass: 65.38, Solubility: 0, Melt: 419.5, Boil: 907, Element: "Zn", Activity: 5, Metal: true },
    { Key: "Iron", Name: "Iron", Formula: ["Fe"], State: "Particle", Color: [0.42, 0.43, 0.45], Roughness: 0.45, Metallic: 0.78, Transparency: 0, Density: 7.87, MolarMass: 55.85, Solubility: 0, Melt: 1538, Boil: 2862, Element: "Fe", Activity: 4, Metal: true },
    { Key: "GoldMetal", Name: "Gold", Formula: ["Au"], State: "Particle", Color: [0.96, 0.78, 0.22], Roughness: 0.18, Metallic: 1, Transparency: 0, Density: 19.32, MolarMass: 196.97, Solubility: 0, Melt: 1064, Boil: 2970, Element: "Au", Activity: -4, Metal: true, GrainSize: 2 },
    { Key: "SilverMetal", Name: "Silver", Formula: ["Ag"], State: "Particle", Color: [0.94, 0.95, 0.97], Roughness: 0.22, Metallic: 1, Transparency: 0, Density: 10.49, MolarMass: 107.87, Solubility: 0, Melt: 961.8, Boil: 2162, Element: "Ag", Activity: -2, Metal: true, GrainSize: 2 },
    { Key: "PlatinumMetal", Name: "Platinum", Formula: ["Pt"], State: "Particle", Color: [0.82, 0.84, 0.88], Roughness: 0.24, Metallic: 1, Transparency: 0, Density: 21.45, MolarMass: 195.08, Solubility: 0, Melt: 1768, Boil: 3825, Element: "Pt", Activity: -4, Metal: true, Catalyst: true, GrainSize: 2 },
    { Key: "TinMetal", Name: "Tin", Formula: ["Sn"], State: "Particle", Color: [0.84, 0.86, 0.89], Roughness: 0.28, Metallic: 0.92, Transparency: 0, Density: 7.31, MolarMass: 118.71, Solubility: 0, Melt: 231.9, Boil: 2602, Element: "Sn", Activity: 3, Metal: true, GrainSize: 1 },
    { Key: "LeadMetal", Name: "Lead", Formula: ["Pb"], State: "Particle", Color: [0.55, 0.58, 0.62], Roughness: 0.38, Metallic: 0.82, Transparency: 0, Density: 11.34, MolarMass: 207.2, Solubility: 0, Melt: 327.5, Boil: 1749, Element: "Pb", Activity: 2, Metal: true, GrainSize: 2 },
    { Key: "CalciumOxide", Name: "Calcium Oxide", Formula: ["Ca", "O"], State: "Particle", Color: [0.95, 0.95, 0.92], Roughness: 0.88, Metallic: 0, Transparency: 0, Density: 3.34, MolarMass: 56.08, Solubility: 0.12, Melt: 2572, Boil: 2850, Cation: "Ca2+", Anion: "O_2-", BasicSolid: true, WaterSlake: true },
    { Key: "NaohSolid", Name: "Sodium Hydroxide", Formula: ["Na", "O", "H"], State: "Particle", Color: [0.96, 0.97, 0.98], Roughness: 0.48, Metallic: 0, Transparency: 0.12, Density: 2.13, MolarMass: 40.0, Solubility: 111, Melt: 323, Boil: 1388, Cation: "Na+", Anion: "OH-", SolubleSalt: true, BaseStrength: 1.0, HeatDissolve: 18 },
    { Key: "KohSolid", Name: "Potassium Hydroxide", Formula: ["K", "O", "H"], State: "Particle", Color: [0.96, 0.96, 0.97], Roughness: 0.46, Metallic: 0, Transparency: 0.12, Density: 2.04, MolarMass: 56.11, Solubility: 121, Melt: 360, Boil: 1327, Cation: "K+", Anion: "OH-", SolubleSalt: true, BaseStrength: 1.0, HeatDissolve: 18 },
    { Key: "Agno3Solid", Name: "Silver Nitrate", Formula: ["Ag", "N", "O-3"], State: "Particle", Color: [0.94, 0.95, 0.97], Roughness: 0.28, Metallic: 0, Transparency: 0.25, Density: 4.35, MolarMass: 169.87, Solubility: 216, Melt: 212, Boil: 440, Cation: "Ag+", Anion: "NO3-", SolubleSalt: true },
    { Key: "KiSolid", Name: "Potassium Iodide", Formula: ["K", "I"], State: "Particle", Color: [0.96, 0.96, 0.95], Roughness: 0.34, Metallic: 0, Transparency: 0.18, Density: 3.12, MolarMass: 166.0, Solubility: 140, Melt: 681, Boil: 1330, Cation: "K+", Anion: "I-", SolubleSalt: true },
    { Key: "Pbno3Solid", Name: "Lead (II) Nitrate", Formula: ["Pb", "(NO-3)", "-2"], State: "Particle", Color: [0.95, 0.95, 0.96], Roughness: 0.38, Metallic: 0, Transparency: 0.16, Density: 4.53, MolarMass: 331.2, Solubility: 52, Melt: 470, Boil: 500, Cation: "Pb2+", Anion: "NO3-", SolubleSalt: true },
    { Key: "Mno2Solid", Name: "Manganese Dioxide", Formula: ["Mn", "O-2"], State: "Particle", Color: [0.16, 0.15, 0.16], Roughness: 0.88, Metallic: 0.12, Transparency: 0, Density: 5.03, MolarMass: 86.94, Solubility: 0, Melt: 535, Boil: 1000, Catalyst: true },
    { Key: "Phenolphthalein", Name: "Phenolphthalein", Formula: ["C-20", "H-14", "O-4"], State: "Particle", Color: [0.97, 0.94, 0.96], Roughness: 0.75, Metallic: 0, Transparency: 0, Density: 1.30, MolarMass: 318.32, Solubility: 0.2, Melt: 262, Boil: 450, Indicator: true },
    { Key: "Kclo3", Name: "Potassium Chlorate", Formula: ["K", "Cl", "O-3"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.4, Metallic: 0, Transparency: 0.2, Density: 2.34, MolarMass: 122.55, Solubility: 7, Melt: 356, Boil: 400, Cation: "K+", Anion: "ClO3-", Oxidizer: true, SolubleSalt: true, ThermalO2: 320 },
    { Key: "Kno3Solid", Name: "Potassium Nitrate", Formula: ["K", "N", "O-3"], State: "Particle", Color: [0.95, 0.96, 0.97], Roughness: 0.42, Metallic: 0, Transparency: 0.18, Density: 2.11, MolarMass: 101.10, Solubility: 31.6, Melt: 334, Boil: 400, Cation: "K+", Anion: "NO3-", SolubleSalt: true, Oxidizer: true },
    { Key: "Lithium", Name: "Lithium", Formula: ["Li"], State: "Particle", Color: [0.80, 0.82, 0.85], Roughness: 0.3, Metallic: 0.9, Transparency: 0, Density: 0.534, MolarMass: 6.94, Solubility: 0, Melt: 180.5, Boil: 1342, Element: "Li", Activity: 8.5, Metal: true, WaterMetal: true, FlameTint: [0.95, 0.22, 0.42] },
    { Key: "Potassium", Name: "Potassium", Formula: ["K"], State: "Particle", Color: [0.80, 0.82, 0.86], Roughness: 0.26, Metallic: 0.9, Transparency: 0, Density: 0.862, MolarMass: 39.1, Solubility: 0, Melt: 63.38, Boil: 759, Element: "K", Activity: 10, Metal: true, WaterMetal: true, FlameTint: [0.80, 0.42, 0.98], Emissive: 0 },
    { Key: "Aluminium", Name: "Aluminium", Formula: ["Al"], State: "Particle", Color: [0.78, 0.80, 0.83], Roughness: 0.3, Metallic: 0.9, Transparency: 0, Density: 2.7, MolarMass: 26.98, Solubility: 0, Melt: 660, Boil: 2470, Element: "Al", Activity: 6, Metal: true, Amphoteric: true },
    { Key: "Calcium", Name: "Calcium", Formula: ["Ca"], State: "Particle", Color: [0.84, 0.84, 0.82], Roughness: 0.4, Metallic: 0.8, Transparency: 0, Density: 1.55, MolarMass: 40.08, Solubility: 0, Melt: 842, Boil: 1484, Element: "Ca", Activity: 8, Metal: true, WaterMetal: true, FlameTint: [0.98, 0.48, 0.20] },
    { Key: "Charcoal", Name: "Carbon (Charcoal)", Formula: ["C"], State: "Particle", Color: [0.07, 0.07, 0.08], Roughness: 0.92, Metallic: 0.05, Transparency: 0, Density: 1.8, MolarMass: 12.01, Solubility: 0, Melt: 3550, Boil: 4827, Element: "C", Combustible: true },
    { Key: "Bicarb", Name: "Sodium Bicarbonate", Formula: ["Na", "H", "C", "O-3"], State: "Particle", Color: [0.97, 0.97, 0.96], Roughness: 0.7, Metallic: 0, Transparency: 0.1, Density: 2.2, MolarMass: 84.01, Solubility: 9, Melt: 851, Boil: 1200, Cation: "Na+", Anion: "HCO3-", SolubleSalt: true, ThermalDecomp: 90 },
    { Key: "Na2co3Solid", Name: "Sodium Carbonate", Formula: ["Na-2", "C", "O-3"], State: "Particle", Color: [0.96, 0.96, 0.95], Roughness: 0.7, Metallic: 0, Transparency: 0.1, Density: 2.54, MolarMass: 105.99, Solubility: 21.5, Melt: 851, Boil: 1600, Cation: "Na+", Anion: "CO3_2-", SolubleSalt: true },
    { Key: "Iodine", Name: "Iodine", Formula: ["I-2"], State: "Particle", Color: [0.22, 0.12, 0.30], Roughness: 0.3, Metallic: 0.3, Transparency: 0, Density: 4.93, MolarMass: 253.81, Solubility: 0.03, Melt: 113.7, Boil: 184.3, Halogen: true, Activity: -3, Sublimes: true, VaporKey: "I2Gas" },
    { Key: "CuoSolid", Name: "Copper (II) Oxide", Formula: ["Cu", "O"], State: "Particle", Color: [0.10, 0.09, 0.09], Roughness: 0.85, Metallic: 0.05, Transparency: 0, Density: 6.31, MolarMass: 79.55, Solubility: 0, Melt: 1326, Boil: 2000, Cation: "Cu2+", Anion: "O_2-", BasicSolid: true },
    { Key: "MgoSolid", Name: "Magnesium Oxide", Formula: ["Mg", "O"], State: "Particle", Color: [0.96, 0.96, 0.95], Roughness: 0.85, Metallic: 0.05, Transparency: 0, Density: 3.58, MolarMass: 40.30, Solubility: 0.008, Melt: 2852, Boil: 3600, Cation: "Mg2+", Anion: "O_2-", BasicSolid: true },
    { Key: "Fe2o3Solid", Name: "Iron (III) Oxide", Formula: ["Fe-2", "O-3"], State: "Particle", Color: [0.58, 0.22, 0.10], Roughness: 0.88, Metallic: 0, Transparency: 0, Density: 5.24, MolarMass: 159.69, Solubility: 0, Melt: 1565, Boil: 2000, Cation: "Fe3+", Anion: "O_2-", BasicSolid: true, ThermiteOxide: true },
    { Key: "Sucrose", Name: "Sucrose", Formula: ["C-12", "H-22", "O-11"], State: "Particle", Color: [0.98, 0.98, 0.97], Roughness: 0.5, Metallic: 0, Transparency: 0.05, Density: 1.59, MolarMass: 342.3, Solubility: 200, Melt: 186, Boil: 500, Sugar: true, Caramelize: 186 },
    { Key: "Bacl2Solid", Name: "Barium Chloride", Formula: ["Ba", "Cl-2"], State: "Particle", Color: [0.96, 0.96, 0.97], Roughness: 0.4, Metallic: 0, Transparency: 0.2, Density: 3.86, MolarMass: 208.23, Solubility: 36, Melt: 962, Boil: 1560, Cation: "Ba2+", Anion: "Cl-", SolubleSalt: true },
    { Key: "Cacl2Solid", Name: "Calcium Chloride", Formula: ["Ca", "Cl-2"], State: "Particle", Color: [0.96, 0.97, 0.98], Roughness: 0.45, Metallic: 0, Transparency: 0.15, Density: 2.15, MolarMass: 110.98, Solubility: 74.5, Melt: 772, Boil: 1935, Cation: "Ca2+", Anion: "Cl-", SolubleSalt: true, HeatDissolve: 14 },
    { Key: "Feso4Solid", Name: "Iron (II) Sulfate", Formula: ["Fe", "S", "O-4"], State: "Particle", Color: [0.58, 0.80, 0.68], Roughness: 0.52, Metallic: 0, Transparency: 0.1, Density: 2.84, MolarMass: 151.91, Solubility: 29.5, Melt: 680, Boil: 900, Cation: "Fe2+", Anion: "SO4_2-", SolubleSalt: true },
    { Key: "Cucl2Solid", Name: "Copper (II) Chloride", Formula: ["Cu", "Cl-2"], State: "Particle", Color: [0.22, 0.66, 0.52], Roughness: 0.48, Metallic: 0, Transparency: 0.12, Density: 3.39, MolarMass: 134.45, Solubility: 75.7, Melt: 498, Boil: 993, Cation: "Cu2+", Anion: "Cl-", SolubleSalt: true },
    { Key: "Nh4clSolid", Name: "Ammonium Chloride", Formula: ["N", "H-4", "Cl"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.5, Metallic: 0, Transparency: 0.15, Density: 1.53, MolarMass: 53.49, Solubility: 37, Melt: 338, Boil: 520, Cation: "NH4+", Anion: "Cl-", SolubleSalt: true, EndothermicDissolve: 10, ThermalDissoc: 300 },
    { Key: "PotassiumDichromate", Name: "Potassium Dichromate", Formula: ["K-2", "Cr-2", "O-7"], State: "Particle", Color: [0.96, 0.36, 0.04], Roughness: 0.34, Metallic: 0, Transparency: 0.22, Density: 2.68, MolarMass: 294.18, Solubility: 13, Melt: 398, Boil: 500, Cation: "K+", Anion: "Cr2O7_2-", SolubleSalt: true, Oxidizer: true },
    { Key: "PotassiumChromate", Name: "Potassium Chromate", Formula: ["K-2", "Cr", "O-4"], State: "Particle", Color: [0.98, 0.86, 0.08], Roughness: 0.38, Metallic: 0, Transparency: 0.18, Density: 2.73, MolarMass: 194.19, Solubility: 63, Melt: 968, Boil: 1000, Cation: "K+", Anion: "CrO4_2-", SolubleSalt: true },
    { Key: "PotassiumThiocyanate", Name: "Potassium Thiocyanate", Formula: ["K", "S", "C", "N"], State: "Particle", Color: [0.96, 0.97, 0.98], Roughness: 0.38, Metallic: 0, Transparency: 0.18, Density: 1.89, MolarMass: 97.18, Solubility: 217, Melt: 173, Boil: 500, Cation: "K+", Anion: "SCN-", SolubleSalt: true },
    { Key: "PotassiumFerrocyanide", Name: "Potassium Ferrocyanide", Formula: ["K-4", "Fe", "(CN)", "-6"], State: "Particle", Color: [0.94, 0.90, 0.42], Roughness: 0.42, Metallic: 0, Transparency: 0.15, Density: 1.85, MolarMass: 368.34, Solubility: 28, Melt: 70, Boil: 400, Cation: "K+", Anion: "FeCN6_4-", SolubleSalt: true },
    { Key: "AmmoniumDichromate", Name: "Ammonium Dichromate", Formula: ["(NH-4)", "-2", "Cr-2", "O-7"], State: "Particle", Color: [0.95, 0.38, 0.06], Roughness: 0.44, Metallic: 0, Transparency: 0.12, Density: 2.15, MolarMass: 252.07, Solubility: 36, Melt: 180, Boil: 180, Cation: "NH4+", Anion: "Cr2O7_2-", SolubleSalt: true, VolcanoDecomp: 175 },
    { Key: "CalciumCarbide", Name: "Calcium Carbide", Formula: ["Ca", "C-2"], State: "Particle", Color: [0.24, 0.25, 0.27], Roughness: 0.84, Metallic: 0.1, Transparency: 0, Density: 2.22, MolarMass: 64.10, Solubility: 0, Melt: 2160, Boil: 2300, Carbide: true, GrainSize: 2 },
    { Key: "SodiumThiosulfate", Name: "Sodium Thiosulfate", Formula: ["Na-2", "S-2", "O-3"], State: "Particle", Color: [0.96, 0.97, 0.99], Roughness: 0.30, Metallic: 0, Transparency: 0.26, Density: 1.67, MolarMass: 158.11, Solubility: 70, Melt: 48.3, Boil: 100, Cation: "Na+", Anion: "S2O3_2-", SolubleSalt: true },
    { Key: "NickelSulfate", Name: "Nickel (II) Sulfate", Formula: ["Ni", "S", "O-4"], State: "Particle", Color: [0.16, 0.72, 0.44], Roughness: 0.36, Metallic: 0, Transparency: 0.16, Density: 2.07, MolarMass: 154.75, Solubility: 65, Melt: 53, Boil: 840, Cation: "Ni2+", Anion: "SO4_2-", SolubleSalt: true },
    { Key: "SodiumSulfide", Name: "Sodium Sulfide", Formula: ["Na-2", "S"], State: "Particle", Color: [0.94, 0.90, 0.62], Roughness: 0.56, Metallic: 0, Transparency: 0.08, Density: 1.86, MolarMass: 78.04, Solubility: 18.6, Melt: 1176, Boil: 1500, Cation: "Na+", Anion: "S_2-", SolubleSalt: true },
    { Key: "StrontiumChloride", Name: "Strontium Chloride", Formula: ["Sr", "Cl-2"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.40, Metallic: 0, Transparency: 0.18, Density: 3.05, MolarMass: 158.53, Solubility: 53.8, Melt: 874, Boil: 1250, Cation: "Sr2+", Anion: "Cl-", SolubleSalt: true, FlameTint: [1.0, 0.14, 0.22] },
    { Key: "RedPhosphorus", Name: "Red Phosphorus", Formula: ["P"], State: "Particle", Color: [0.58, 0.10, 0.08], Roughness: 0.86, Metallic: 0, Transparency: 0, Density: 2.34, MolarMass: 30.97, Solubility: 0, Melt: 590, Boil: 417, Element: "P", Combustible: true, FlameTint: [1.0, 0.76, 0.24] },
    { Key: "PotassiumIodate", Name: "Potassium Iodate", Formula: ["K", "I", "O-3"], State: "Particle", Color: [0.97, 0.97, 0.96], Roughness: 0.38, Metallic: 0, Transparency: 0.18, Density: 3.93, MolarMass: 214.0, Solubility: 9.2, Melt: 560, Boil: 560, Cation: "K+", Anion: "IO3-", SolubleSalt: true, Oxidizer: true },
    { Key: "PotassiumFerricyanide", Name: "Potassium Ferricyanide", Formula: ["K-3", "Fe", "(CN)", "-6"], State: "Particle", Color: [0.86, 0.18, 0.12], Roughness: 0.36, Metallic: 0, Transparency: 0.24, Density: 1.89, MolarMass: 329.24, Solubility: 46.4, Melt: 70, Boil: 300, Cation: "K+", Anion: "FeCN6_3-", SolubleSalt: true },
    { Key: "CuNitrateSolid", Name: "Copper (II) Nitrate Trihydrate", Formula: ["Cu", "(NO-3)", "-2"], State: "Particle", Color: [0.10, 0.44, 0.88], Roughness: 0.32, Metallic: 0, Transparency: 0.22, Density: 2.32, MolarMass: 241.6, Solubility: 138, Melt: 114, Boil: 170, Cation: "Cu2+", Anion: "NO3-", SolubleSalt: true, Oxidizer: true },
    { Key: "FeNitrateSolid", Name: "Iron (III) Nitrate Nonahydrate", Formula: ["Fe", "(NO-3)", "-3"], State: "Particle", Color: [0.78, 0.62, 0.58], Roughness: 0.42, Metallic: 0, Transparency: 0.16, Density: 1.68, MolarMass: 404.0, Solubility: 150, Melt: 47.2, Boil: 125, Cation: "Fe3+", Anion: "NO3-", SolubleSalt: true, Oxidizer: true },
    { Key: "ZincOxide", Name: "Zinc Oxide", Formula: ["Zn", "O"], State: "Particle", Color: [0.96, 0.96, 0.95], Roughness: 0.82, Metallic: 0, Transparency: 0, Density: 5.61, MolarMass: 81.38, Solubility: 0.0004, Melt: 1975, Boil: 1975, BasicSolid: true, Amphoteric: true },
    { Key: "BariumHydroxide", Name: "Barium Hydroxide", Formula: ["Ba", "(OH)", "-2"], State: "Particle", Color: [0.96, 0.97, 0.98], Roughness: 0.48, Metallic: 0, Transparency: 0.14, Density: 2.18, MolarMass: 171.34, Solubility: 5.6, Melt: 78, Boil: 780, Cation: "Ba2+", Anion: "OH-", SolubleSalt: true, BaseStrength: 1.0 },
    { Key: "SodiumBorohydride", Name: "Sodium Borohydride", Formula: ["Na", "B", "H-4"], State: "Particle", Color: [0.98, 0.98, 0.97], Roughness: 0.52, Metallic: 0, Transparency: 0.1, Density: 1.07, MolarMass: 37.83, Solubility: 55, Melt: 400, Boil: 500, ReducingAgent: true, SolubleSalt: true },
    { Key: "PotassiumPersulfate", Name: "Potassium Persulfate", Formula: ["K-2", "S-2", "O-8"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.42, Metallic: 0, Transparency: 0.2, Density: 2.48, MolarMass: 270.32, Solubility: 4.7, Melt: 100, Boil: 100, Oxidizer: true, SolubleSalt: true },
    { Key: "SodiumSulfite", Name: "Sodium Sulfite", Formula: ["Na-2", "S", "O-3"], State: "Particle", Color: [0.96, 0.96, 0.95], Roughness: 0.45, Metallic: 0, Transparency: 0.12, Density: 2.63, MolarMass: 126.04, Solubility: 27, Melt: 33.4, Boil: 500, Cation: "Na+", Anion: "SO3_2-", SolubleSalt: true },
    { Key: "BoricAcid", Name: "Boric Acid", Formula: ["H-3", "B", "O-3"], State: "Particle", Color: [0.95, 0.97, 0.98], Roughness: 0.38, Metallic: 0, Transparency: 0.24, Density: 1.44, MolarMass: 61.83, Solubility: 4.7, Melt: 170.9, Boil: 300, FlameTint: [0.22, 0.92, 0.38] },
    { Key: "CobaltNitrate", Name: "Cobalt (II) Nitrate", Formula: ["Co", "(NO-3)", "-2"], State: "Particle", Color: [0.88, 0.24, 0.38], Roughness: 0.38, Metallic: 0, Transparency: 0.18, Density: 2.49, MolarMass: 182.94, Solubility: 134, Melt: 55, Boil: 74, Cation: "Co2+", Anion: "NO3-", SolubleSalt: true },
    { Key: "NickelChloride", Name: "Nickel (II) Chloride", Formula: ["Ni", "Cl-2"], State: "Particle", Color: [0.22, 0.74, 0.38], Roughness: 0.44, Metallic: 0, Transparency: 0.14, Density: 3.55, MolarMass: 129.6, Solubility: 64, Melt: 1001, Boil: 1001, Cation: "Ni2+", Anion: "Cl-", SolubleSalt: true },
    { Key: "MagnesiumSulfate", Name: "Magnesium Sulfate", Formula: ["Mg", "S", "O-4"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.46, Metallic: 0, Transparency: 0.18, Density: 2.66, MolarMass: 120.37, Solubility: 35, Melt: 1124, Boil: 1200, Cation: "Mg2+", Anion: "SO4_2-", SolubleSalt: true },
    { Key: "AluminiumChloride", Name: "Aluminium Chloride", Formula: ["Al", "Cl-3"], State: "Particle", Color: [0.97, 0.96, 0.82], Roughness: 0.50, Metallic: 0, Transparency: 0.14, Density: 2.48, MolarMass: 133.34, Solubility: 45.8, Melt: 192.4, Boil: 180, Cation: "Al3+", Anion: "Cl-", SolubleSalt: true, Catalyst: true, HeatDissolve: 24 },
    { Key: "ZincSulfate", Name: "Zinc Sulfate", Formula: ["Zn", "S", "O-4"], State: "Particle", Color: [0.96, 0.97, 0.98], Roughness: 0.42, Metallic: 0, Transparency: 0.20, Density: 3.54, MolarMass: 161.47, Solubility: 57.7, Melt: 680, Boil: 740, Cation: "Zn2+", Anion: "SO4_2-", SolubleSalt: true },
    { Key: "AmmoniumNitrate", Name: "Ammonium Nitrate", Formula: ["N", "H-4", "N", "O-3"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.38, Metallic: 0, Transparency: 0.22, Density: 1.72, MolarMass: 80.04, Solubility: 150, Melt: 169.6, Boil: 210, Cation: "NH4+", Anion: "NO3-", SolubleSalt: true, Oxidizer: true, EndothermicDissolve: 14 },
    { Key: "AmmoniumSulfate", Name: "Ammonium Sulfate", Formula: ["(NH-4)", "-2", "S", "O-4"], State: "Particle", Color: [0.96, 0.97, 0.98], Roughness: 0.44, Metallic: 0, Transparency: 0.18, Density: 1.77, MolarMass: 132.14, Solubility: 74.4, Melt: 235, Boil: 280, Cation: "NH4+", Anion: "SO4_2-", SolubleSalt: true },
    { Key: "CalciumHydroxideSolid", Name: "Calcium Hydroxide", Formula: ["Ca", "(OH)", "-2"], State: "Particle", Color: [0.97, 0.97, 0.96], Roughness: 0.78, Metallic: 0, Transparency: 0.05, Density: 2.21, MolarMass: 74.09, Solubility: 0.17, Melt: 580, Boil: 580, Cation: "Ca2+", Anion: "OH-", BasicSolid: true, BaseStrength: 0.8 },
    { Key: "SodiumBisulfate", Name: "Sodium Bisulfate", Formula: ["Na", "H", "S", "O-4"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.45, Metallic: 0, Transparency: 0.16, Density: 2.43, MolarMass: 120.06, Solubility: 28.5, Melt: 315, Boil: 460, Cation: "Na+", Anion: "HSO4-", SolubleSalt: true, AcidStrength: 0.55 },
    { Key: "SodiumBromide", Name: "Sodium Bromide", Formula: ["Na", "Br"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.36, Metallic: 0, Transparency: 0.22, Density: 3.21, MolarMass: 102.89, Solubility: 94.3, Melt: 747, Boil: 1390, Cation: "Na+", Anion: "Br-", SolubleSalt: true },
    { Key: "SodiumIodide", Name: "Sodium Iodide", Formula: ["Na", "I"], State: "Particle", Color: [0.97, 0.97, 0.97], Roughness: 0.34, Metallic: 0, Transparency: 0.20, Density: 3.67, MolarMass: 149.89, Solubility: 184, Melt: 661, Boil: 1304, Cation: "Na+", Anion: "I-", SolubleSalt: true },
    { Key: "BariumSulfate", Name: "Barium Sulfate", Formula: ["Ba", "S", "O-4"], State: "Particle", Color: [0.98, 0.98, 0.97], Roughness: 0.74, Metallic: 0, Transparency: 0.04, Density: 4.50, MolarMass: 233.39, Solubility: 0.0002, Melt: 1580, Boil: 1600, Cation: "Ba2+", Anion: "SO4_2-" },
    { Key: "SilverChloride", Name: "Silver Chloride", Formula: ["Ag", "Cl"], State: "Particle", Color: [0.95, 0.95, 0.96], Roughness: 0.65, Metallic: 0, Transparency: 0.08, Density: 5.56, MolarMass: 143.32, Solubility: 0.0002, Melt: 455, Boil: 1547, Cation: "Ag+", Anion: "Cl-" },
    { Key: "LithiumHydroxide", Name: "Lithium Hydroxide", Formula: ["Li", "O", "H"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.48, Metallic: 0, Transparency: 0.14, Density: 1.46, MolarMass: 23.95, Solubility: 12.8, Melt: 462, Boil: 924, Cation: "Li+", Anion: "OH-", SolubleSalt: true, BaseStrength: 1.0, FlameTint: [0.95, 0.22, 0.42] },
    { Key: "PotassiumBromide", Name: "Potassium Bromide", Formula: ["K", "Br"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.35, Metallic: 0, Transparency: 0.22, Density: 2.75, MolarMass: 119.00, Solubility: 67.8, Melt: 734, Boil: 1435, Cation: "K+", Anion: "Br-", SolubleSalt: true },
    { Key: "BariumCarbonate", Name: "Barium Carbonate", Formula: ["Ba", "C", "O-3"], State: "Particle", Color: [0.96, 0.96, 0.95], Roughness: 0.76, Metallic: 0, Transparency: 0.05, Density: 4.29, MolarMass: 197.34, Solubility: 0.002, Melt: 811, Boil: 1360, Cation: "Ba2+", Anion: "CO3_2-", BasicSolid: true, FlameTint: [0.35, 0.95, 0.30] },
    { Key: "AluminiumOxide", Name: "Aluminium Oxide", Formula: ["Al-2", "O-3"], State: "Particle", Color: [0.96, 0.96, 0.97], Roughness: 0.68, Metallic: 0, Transparency: 0.06, Density: 3.95, MolarMass: 101.96, Solubility: 0, Melt: 2072, Boil: 2977, Amphoteric: true, Inert: true },
    { Key: "TitaniumDioxide", Name: "Titanium Dioxide", Formula: ["Ti", "O-2"], State: "Particle", Color: [0.99, 0.99, 0.99], Roughness: 0.72, Metallic: 0, Transparency: 0, Density: 4.23, MolarMass: 79.87, Solubility: 0, Melt: 1843, Boil: 2972, Catalyst: true, Inert: true },
    { Key: "ZincChloride", Name: "Zinc Chloride", Formula: ["Zn", "Cl-2"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.42, Metallic: 0, Transparency: 0.18, Density: 2.91, MolarMass: 136.30, Solubility: 432, Melt: 290, Boil: 732, Cation: "Zn2+", Anion: "Cl-", SolubleSalt: true, Catalyst: true, HeatDissolve: 16 },
    { Key: "TinChloride", Name: "Tin (II) Chloride", Formula: ["Sn", "Cl-2"], State: "Particle", Color: [0.96, 0.96, 0.97], Roughness: 0.44, Metallic: 0, Transparency: 0.16, Density: 3.95, MolarMass: 189.62, Solubility: 83.9, Melt: 247, Boil: 623, Cation: "Sn2+", Anion: "Cl-", SolubleSalt: true, ReducingAgent: true },
    { Key: "SodiumNitrite", Name: "Sodium Nitrite", Formula: ["Na", "N", "O-2"], State: "Particle", Color: [0.96, 0.95, 0.84], Roughness: 0.42, Metallic: 0, Transparency: 0.18, Density: 2.17, MolarMass: 69.00, Solubility: 84.8, Melt: 271, Boil: 320, Cation: "Na+", Anion: "NO2-", SolubleSalt: true, Oxidizer: true },
    { Key: "SodiumNitrate", Name: "Sodium Nitrate", Formula: ["Na", "N", "O-3"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.38, Metallic: 0, Transparency: 0.22, Density: 2.26, MolarMass: 84.99, Solubility: 91.2, Melt: 308, Boil: 380, Cation: "Na+", Anion: "NO3-", SolubleSalt: true, Oxidizer: true },
    { Key: "PotassiumCarbonate", Name: "Potassium Carbonate", Formula: ["K-2", "C", "O-3"], State: "Particle", Color: [0.97, 0.97, 0.96], Roughness: 0.62, Metallic: 0, Transparency: 0.12, Density: 2.43, MolarMass: 138.21, Solubility: 112, Melt: 891, Boil: 1200, Cation: "K+", Anion: "CO3_2-", SolubleSalt: true },
    { Key: "LithiumChloride", Name: "Lithium Chloride", Formula: ["Li", "Cl"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.40, Metallic: 0, Transparency: 0.20, Density: 2.07, MolarMass: 42.39, Solubility: 83.2, Melt: 605, Boil: 1382, Cation: "Li+", Anion: "Cl-", SolubleSalt: true, FlameTint: [0.95, 0.22, 0.42] },
    { Key: "ChromiumMetal", Name: "Chromium", Formula: ["Cr"], State: "Particle", Color: [0.80, 0.83, 0.87], Roughness: 0.20, Metallic: 0.96, Transparency: 0, Density: 7.19, MolarMass: 52.00, Solubility: 0, Melt: 1907, Boil: 2671, Element: "Cr", Activity: 4.5, Metal: true },
    { Key: "NickelMetal", Name: "Nickel", Formula: ["Ni"], State: "Particle", Color: [0.78, 0.77, 0.74], Roughness: 0.24, Metallic: 0.92, Transparency: 0, Density: 8.91, MolarMass: 58.69, Solubility: 0, Melt: 1455, Boil: 2913, Element: "Ni", Activity: 3.5, Metal: true, Catalyst: true },
    { Key: "CobaltMetal", Name: "Cobalt", Formula: ["Co"], State: "Particle", Color: [0.70, 0.75, 0.84], Roughness: 0.26, Metallic: 0.90, Transparency: 0, Density: 8.90, MolarMass: 58.93, Solubility: 0, Melt: 1495, Boil: 2927, Element: "Co", Activity: 3.8, Metal: true },
    { Key: "ManganeseMetal", Name: "Manganese", Formula: ["Mn"], State: "Particle", Color: [0.74, 0.73, 0.76], Roughness: 0.34, Metallic: 0.86, Transparency: 0, Density: 7.21, MolarMass: 54.94, Solubility: 0, Melt: 1246, Boil: 2061, Element: "Mn", Activity: 5.5, Metal: true },
    { Key: "BariumChlorideDihydrate", Name: "Barium Nitrate", Formula: ["Ba", "(NO-3)", "-2"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.38, Metallic: 0, Transparency: 0.20, Density: 3.24, MolarMass: 261.34, Solubility: 9.0, Melt: 592, Boil: 600, Cation: "Ba2+", Anion: "NO3-", SolubleSalt: true, Oxidizer: true, FlameTint: [0.35, 0.95, 0.30] },
    { Key: "SodiumSilicate", Name: "Sodium Silicate", Formula: ["Na-2", "Si", "O-3"], State: "Particle", Color: [0.94, 0.96, 0.98], Roughness: 0.32, Metallic: 0, Transparency: 0.35, Density: 2.40, MolarMass: 122.06, Solubility: 22.2, Melt: 1088, Boil: 1400, Cation: "Na+", Anion: "SiO3_2-", SolubleSalt: true },
    { Key: "SodiumBorate", Name: "Sodium Tetraborate (Borax)", Formula: ["Na-2", "B-4", "O-7"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.54, Metallic: 0, Transparency: 0.14, Density: 1.73, MolarMass: 201.22, Solubility: 3.2, Melt: 743, Boil: 1575, Cation: "Na+", Anion: "B4O7_2-", SolubleSalt: true, FlameTint: [0.22, 0.92, 0.38] },

    { Key: "Water", Name: "Water", Formula: ["H-2", "O"], State: "Liquid", Color: [0.64, 0.88, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.0, MolarMass: 18.02, Solubility: 100, Melt: -0.1, Boil: 100, Hvap: 40.66, Aqueous: true, Solvent: true, VaporKey: "Steam", Image: "Assets/Images/Water.png" },
    { Key: "CopperSolution", Name: "Copper (II) Sulfate Solution", Formula: ["Cu", "S", "O-4", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.12, 0.58, 0.96], Roughness: 0.04, Metallic: 0, Transparency: 0.68, Density: 1.15, MolarMass: 159.61, Solubility: 100, Melt: -2, Boil: 102, Hvap: 40.66, Aqueous: true, VaporKey: "Steam", Cation: "Cu2+", Anion: "SO4_2-", Image: "Assets/Images/Copper(II)-Sulfate.png" },
    { Key: "PermanganateSolution", Name: "Potassium Permanganate Solution", Formula: ["K", "Mn", "O-4", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.74, 0.10, 0.72], Roughness: 0.05, Metallic: 0, Transparency: 0.44, Density: 1.1, MolarMass: 158.03, Solubility: 100, Melt: -1, Boil: 101, Hvap: 40.66, Aqueous: true, VaporKey: "Steam", Cation: "K+", Anion: "MnO4-", Oxidizer: true },
    { Key: "Mercury", Name: "Mercury", Formula: ["Hg"], State: "Liquid", Color: [0.84, 0.86, 0.90], Roughness: 0.04, Metallic: 1, Transparency: 0, Density: 13.5, MolarMass: 200.59, Solubility: 0, Melt: -38.8, Boil: 356.7, Hvap: 59.11, Element: "Hg", Activity: -3, Metal: true, Image: "Assets/Images/Mercury.png" },
    { Key: "Bromine", Name: "Bromine", Formula: ["Br-2"], State: "Liquid", Color: [0.64, 0.13, 0.04], Roughness: 0.08, Metallic: 0, Transparency: 0.34, Density: 3.1, MolarMass: 159.81, Solubility: 3.5, Melt: -7.2, Boil: 58.8, Hvap: 29.96, Halogen: true, Activity: -2, VaporKey: "Br2Gas", Image: "Assets/Images/Bromine.png" },
    { Key: "Hcl", Name: "Hydrochloric Acid", Formula: ["H", "Cl"], State: "Liquid", IsMixture: true, Color: [0.76, 0.90, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.18, MolarMass: 36.46, Solubility: 100, Melt: -27, Boil: 108, Hvap: 40.66, Aqueous: true, VaporKey: "Steam", AcidStrength: 1.0, Cation: "H+", Anion: "Cl-" },
    { Key: "H2so4", Name: "Sulfuric Acid", Formula: ["H-2", "S", "O-4"], State: "Liquid", Color: [0.84, 0.91, 0.98], Roughness: 0.04, Metallic: 0, Transparency: 0.82, Density: 1.84, MolarMass: 98.08, Solubility: 100, Melt: 10, Boil: 337, Hvap: 56.0, Aqueous: true, AcidStrength: 1.0, Dehydrating: true, Cation: "H+", Anion: "SO4_2-" },
    { Key: "H2o2", Name: "Hydrogen Peroxide", Formula: ["H-2", "O-2"], State: "Liquid", IsMixture: true, Color: [0.72, 0.90, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.45, MolarMass: 34.01, Solubility: 100, Melt: -0.4, Boil: 150.2, Hvap: 51.6, Aqueous: true, VaporKey: "Steam", Peroxide: true },
    { Key: "NaohSolution", Name: "Sodium Hydroxide Solution", Formula: ["Na", "O", "H", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.78, 0.92, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.12, MolarMass: 40.0, Solubility: 100, Melt: -12, Boil: 105, Hvap: 40.66, Aqueous: true, VaporKey: "Steam", BaseStrength: 1.0, Cation: "Na+", Anion: "OH-" },
    { Key: "AmmoniaSolution", Name: "Ammonia Solution", Formula: ["N", "H-3", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.80, 0.92, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 0.90, MolarMass: 35.05, Solubility: 100, Melt: -57, Boil: 38, Hvap: 23.3, Aqueous: true, VaporKey: "Nh3", BaseStrength: 0.55, Cation: "NH4+", Anion: "OH-", AmmoniaAq: true },
    { Key: "Fecl3Solution", Name: "Iron (III) Chloride Solution", Formula: ["Fe", "Cl-3", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.88, 0.62, 0.14], Roughness: 0.05, Metallic: 0, Transparency: 0.56, Density: 1.24, MolarMass: 162.2, Solubility: 100, Melt: -10, Boil: 104, Hvap: 40.66, Aqueous: true, VaporKey: "Steam", Cation: "Fe3+", Anion: "Cl-" },
    { Key: "Agno3Solution", Name: "Silver Nitrate Solution", Formula: ["Ag", "N", "O-3", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.75, 0.89, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.15, MolarMass: 169.87, Solubility: 100, Melt: -4, Boil: 102, Hvap: 40.66, Aqueous: true, VaporKey: "Steam", Cation: "Ag+", Anion: "NO3-" },
    { Key: "Caoh2Solution", Name: "Calcium Hydroxide Solution", Formula: ["Ca", "(OH)", "-2", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.80, 0.91, 0.97], Roughness: 0.04, Metallic: 0, Transparency: 0.84, Density: 1.02, MolarMass: 74.09, Solubility: 0.17, Melt: 0, Boil: 100, Hvap: 40.66, Aqueous: true, VaporKey: "Steam", BaseStrength: 0.8, Cation: "Ca2+", Anion: "OH-" },
    { Key: "Ethanol", Name: "Ethanol", Formula: ["C-2", "H-6", "O"], State: "Liquid", Color: [0.90, 0.95, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.90, Density: 0.789, MolarMass: 46.07, Solubility: 100, Melt: -114, Boil: 78.4, Hvap: 38.56, Flammable: { Rate: 3.4, Heat: 35, Blue: true, Soot: false, Eq: "C₂H₅OH + 3O₂ = 2CO₂ + 3H₂O" } },
    { Key: "AceticAcid", Name: "Acetic Acid", Formula: ["C", "H-3", "C", "O", "O", "H"], State: "Liquid", Color: [0.94, 0.97, 0.99], Roughness: 0.04, Metallic: 0, Transparency: 0.88, Density: 1.05, MolarMass: 60.05, Solubility: 100, Melt: 16.6, Boil: 118, Hvap: 23.7, Aqueous: true, AcidStrength: 0.35, Cation: "H+", Anion: "CH3COO-" },
    { Key: "AceticAcidSolution", Name: "Acetic Acid Solution (Vinegar)", Formula: ["C", "H-3", "C", "O", "O", "H", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.91, 0.95, 0.97], Roughness: 0.03, Metallic: 0, Transparency: 0.90, Density: 1.01, MolarMass: 60.05, Solubility: 100, Melt: -2, Boil: 100.6, Hvap: 40.66, Aqueous: true, VaporKey: "Steam", AcidStrength: 0.25, Cation: "H+", Anion: "CH3COO-" },
    { Key: "NitricAcid", Name: "Nitric Acid", Formula: ["H", "N", "O-3"], State: "Liquid", IsMixture: true, Color: [0.96, 0.94, 0.78], Roughness: 0.04, Metallic: 0, Transparency: 0.82, Density: 1.51, MolarMass: 63.01, Solubility: 100, Melt: -42, Boil: 83, Hvap: 39.1, Aqueous: true, AcidStrength: 1.0, OxidizingAcid: true, Cation: "H+", Anion: "NO3-" },
    { Key: "Acetone", Name: "Acetone", Formula: ["C-3", "H-6", "O"], State: "Liquid", Color: [0.92, 0.96, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.90, Density: 0.79, MolarMass: 58.08, Solubility: 100, Melt: -95, Boil: 56.1, Hvap: 29.1, Flammable: { Rate: 4.5, Heat: 42, Blue: false, Soot: true, Eq: "CH₃COCH₃ + 4O₂ = 3CO₂ + 3H₂O" } },
    { Key: "Methanol", Name: "Methanol", Formula: ["C", "H-4", "O"], State: "Liquid", Color: [0.93, 0.96, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.90, Density: 0.79, MolarMass: 32.04, Solubility: 100, Melt: -98, Boil: 64.7, Hvap: 35.2, Flammable: { Rate: 3.8, Heat: 32, Blue: true, Soot: false, Eq: "2CH₃OH + 3O₂ = 2CO₂ + 4H₂O" } },
    { Key: "H3po4", Name: "Phosphoric Acid", Formula: ["H-3", "P", "O-4"], State: "Liquid", Color: [0.90, 0.95, 0.99], Roughness: 0.05, Metallic: 0, Transparency: 0.82, Density: 1.88, MolarMass: 98.00, Solubility: 100, Melt: 42.4, Boil: 158, Hvap: 40.6, Aqueous: true, AcidStrength: 0.65, Cation: "H+", Anion: "PO4_3-" },
    { Key: "PhenolSolution", Name: "Phenolphthalein Solution", Formula: ["C-20", "H-14", "O-4", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.92, 0.95, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 0.98, MolarMass: 318.32, Solubility: 100, Melt: -10, Boil: 85, Aqueous: true, Indicator: true },
    { Key: "BromothymolBlue", Name: "Bromothymol Blue", Formula: ["C-27", "H-28", "Br-2", "O-5", "S"], State: "Liquid", IsMixture: true, Color: [0.16, 0.72, 0.36], Roughness: 0.03, Metallic: 0, Transparency: 0.68, Density: 1.0, MolarMass: 624.38, Solubility: 100, Melt: 0, Boil: 100, Aqueous: true, BtbIndicator: true },
    { Key: "AquaRegia", Name: "Aqua Regia", Formula: ["HNO-3", "+", "3HCl"], State: "Liquid", IsMixture: true, Color: [0.94, 0.62, 0.12], Roughness: 0.04, Metallic: 0, Transparency: 0.68, Density: 1.21, MolarMass: 86.0, Solubility: 100, Melt: -42, Boil: 108, Aqueous: true, AcidStrength: 1.0, OxidizingAcid: true, Cation: "H+", Anion: "Cl-", IsAquaRegia: true, VaporKey: "No2" },
    { Key: "Bleach", Name: "Sodium Hypochlorite Solution", Formula: ["Na", "O", "Cl", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.88, 0.94, 0.82], Roughness: 0.03, Metallic: 0, Transparency: 0.84, Density: 1.08, MolarMass: 74.44, Solubility: 100, Melt: -5, Boil: 101, Aqueous: true, BaseStrength: 0.65, Cation: "Na+", Anion: "ClO-" },
    { Key: "HbrSolution", Name: "Hydrobromic Acid", Formula: ["H", "Br", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.90, 0.92, 0.82], Roughness: 0.03, Metallic: 0, Transparency: 0.86, Density: 1.49, MolarMass: 80.91, Solubility: 100, Melt: -11, Boil: 122, Aqueous: true, AcidStrength: 1.0, Cation: "H+", Anion: "Br-" },
    { Key: "KohSolution", Name: "Potassium Hydroxide Solution", Formula: ["K", "O", "H", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.80, 0.92, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.15, MolarMass: 56.11, Solubility: 100, Melt: -15, Boil: 106, Aqueous: true, BaseStrength: 1.0, Cation: "K+", Anion: "OH-" },
    { Key: "HiSolution", Name: "Hydroiodic Acid", Formula: ["H", "I", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.92, 0.86, 0.64], Roughness: 0.03, Metallic: 0, Transparency: 0.82, Density: 1.70, MolarMass: 127.91, Solubility: 100, Melt: -51, Boil: 127, Aqueous: true, AcidStrength: 1.0, ReducingAgent: true, Cation: "H+", Anion: "I-" },
    { Key: "HfSolution", Name: "Hydrofluoric Acid", Formula: ["H", "F", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.86, 0.95, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.15, MolarMass: 20.01, Solubility: 100, Melt: -35, Boil: 105, Aqueous: true, AcidStrength: 0.45, Cation: "H+", Anion: "F-" },
    { Key: "PerchloricAcid", Name: "Perchloric Acid", Formula: ["H", "Cl", "O-4"], State: "Liquid", IsMixture: true, Color: [0.92, 0.96, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.67, MolarMass: 100.46, Solubility: 100, Melt: -17, Boil: 203, Hvap: 40.66, Aqueous: true, AcidStrength: 1.0, OxidizingAcid: true, Cation: "H+", Anion: "ClO4-" },
    { Key: "CarbonicAcid", Name: "Carbonic Acid", Formula: ["H-2", "C", "O-3", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.84, 0.93, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.90, Density: 1.01, MolarMass: 62.03, Solubility: 100, Melt: 0, Boil: 100, Aqueous: true, VaporKey: "Co2", AcidStrength: 0.2, Cation: "H+", Anion: "HCO3-" },
    { Key: "SulfurousAcid", Name: "Sulfurous Acid", Formula: ["H-2", "S", "O-3", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.88, 0.93, 0.96], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.03, MolarMass: 82.08, Solubility: 100, Melt: 0, Boil: 100, Aqueous: true, VaporKey: "So2", AcidStrength: 0.45, ReducingAgent: true, Cation: "H+", Anion: "HSO3-" },
    { Key: "NaclSolution", Name: "Sodium Chloride Solution (Brine)", Formula: ["Na", "Cl", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.82, 0.92, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.20, MolarMass: 58.44, Solubility: 100, Melt: -21, Boil: 109, Hvap: 40.66, Aqueous: true, VaporKey: "Steam", Cation: "Na+", Anion: "Cl-" },
    { Key: "MethylOrange", Name: "Methyl Orange", Formula: ["C-14", "H-14", "N-3", "Na", "O-3", "S"], State: "Liquid", IsMixture: true, Color: [0.98, 0.56, 0.10], Roughness: 0.03, Metallic: 0, Transparency: 0.64, Density: 1.0, MolarMass: 327.33, Solubility: 100, Melt: 0, Boil: 100, Aqueous: true, Indicator: true },
    { Key: "LitmusSolution", Name: "Litmus Solution", Formula: ["Litmus", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.46, 0.24, 0.74], Roughness: 0.03, Metallic: 0, Transparency: 0.62, Density: 1.0, MolarMass: 330.0, Solubility: 100, Melt: 0, Boil: 100, Aqueous: true, Indicator: true },
    { Key: "Oleum", Name: "Oleum (Fuming Sulfuric Acid)", Formula: ["H-2", "S-2", "O-7"], State: "Liquid", Color: [0.90, 0.91, 0.86], Roughness: 0.05, Metallic: 0, Transparency: 0.76, Density: 1.92, MolarMass: 178.14, Solubility: 100, Melt: 35, Boil: 140, AcidStrength: 1.0, Dehydrating: true, VaporKey: "So3" },
    { Key: "LiquidNitrogen", Name: "Liquid Nitrogen", Formula: ["N-2", "(l)"], State: "Liquid", Color: [0.86, 0.95, 1.0], Roughness: 0.02, Metallic: 0, Transparency: 0.92, Density: 0.808, MolarMass: 28.01, Solubility: 0, Melt: -210, Boil: -195.8, Hvap: 5.56, Inert: true, VaporKey: "Nitrogen" },
    { Key: "CarbonDisulfide", Name: "Carbon Disulfide", Formula: ["C", "S-2"], State: "Liquid", Color: [0.96, 0.95, 0.78], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.26, MolarMass: 76.14, Solubility: 0.2, Melt: -111.6, Boil: 46.3, Hvap: 26.7, Solvent: true, Flammable: { Rate: 5.4, Heat: 38, Blue: true, Soot: false, Eq: "CS₂ + 3O₂ = CO₂ + 2SO₂" } },
    { Key: "CarbonTetrachloride", Name: "Carbon Tetrachloride", Formula: ["C", "Cl-4"], State: "Liquid", Color: [0.93, 0.96, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.92, Density: 1.59, MolarMass: 153.82, Solubility: 0.08, Melt: -22.9, Boil: 76.7, Hvap: 29.8, Solvent: true, Inert: true },
    { Key: "GalliumLiquid", Name: "Gallium", Formula: ["Ga"], State: "Liquid", Color: [0.80, 0.84, 0.89], Roughness: 0.06, Metallic: 1, Transparency: 0, Density: 6.09, MolarMass: 69.72, Solubility: 0, Melt: 29.8, Boil: 2400, Element: "Ga", Activity: 5.2, Metal: true },

    { Key: "Steam", Name: "Steam", Formula: ["H-2", "O"], State: "Gas", Color: [0.92, 0.95, 0.99], Roughness: 0.5, Metallic: 0, Transparency: 0.88, Density: 0.59, MolarMass: 18.02, Solubility: 100, Melt: 0, Boil: 100, CondensesTo: "Water" },
    { Key: "H2", Name: "Hydrogen", Formula: ["H-2"], State: "Gas", Color: [0.90, 0.95, 1.0], Roughness: 0.5, Metallic: 0, Transparency: 0.90, Density: 0.089, MolarMass: 2.02, Solubility: 0.001, Melt: -259, Boil: -253, FuelGas: true },
    { Key: "O2", Name: "Oxygen", Formula: ["O-2"], State: "Gas", Color: [0.76, 0.90, 1.0], Roughness: 0.5, Metallic: 0, Transparency: 0.88, Density: 1.43, MolarMass: 32.00, Solubility: 0.004, Melt: -219, Boil: -183, OxidizerGas: true },
    { Key: "Cl2", Name: "Chlorine", Formula: ["Cl-2"], State: "Gas", Color: [0.74, 0.88, 0.36], Roughness: 0.5, Metallic: 0, Transparency: 0.55, Density: 3.21, MolarMass: 70.91, Solubility: 0.7, Melt: -101, Boil: -34, Halogen: true, Activity: -1, OxidizerGas: true },
    { Key: "Co2", Name: "Carbon Dioxide", Formula: ["C", "O-2"], State: "Gas", Color: [0.88, 0.92, 0.96], Roughness: 0.5, Metallic: 0, Transparency: 0.86, Density: 1.98, MolarMass: 44.01, Solubility: 0.15, Melt: -78, Boil: -57, AcidicGas: true },
    { Key: "Nh3", Name: "Ammonia", Formula: ["N", "H-3"], State: "Gas", Color: [0.86, 0.94, 0.98], Roughness: 0.5, Metallic: 0, Transparency: 0.86, Density: 0.77, MolarMass: 17.03, Solubility: 31, Melt: -77.7, Boil: -33.3, BasicGas: true },
    { Key: "No2", Name: "Nitrogen Dioxide", Formula: ["N", "O-2"], State: "Gas", Color: [0.82, 0.32, 0.10], Roughness: 0.5, Metallic: 0, Transparency: 0.42, Density: 2.05, MolarMass: 46.01, Solubility: 10, Melt: -11.2, Boil: 21.2 },
    { Key: "NitricOxide", Name: "Nitric Oxide", Formula: ["N", "O"], State: "Gas", Color: [0.90, 0.94, 0.96], Roughness: 0.5, Metallic: 0, Transparency: 0.90, Density: 1.34, MolarMass: 30.01, Solubility: 0.006, Melt: -164, Boil: -152 },
    { Key: "Methane", Name: "Methane", Formula: ["C", "H-4"], State: "Gas", Color: [0.92, 0.96, 0.98], Roughness: 0.5, Metallic: 0, Transparency: 0.9, Density: 0.66, MolarMass: 16.04, Solubility: 0.002, Melt: -182, Boil: -162, FuelGas: true },
    { Key: "Nitrogen", Name: "Nitrogen", Formula: ["N-2"], State: "Gas", Color: [0.90, 0.94, 1.0], Roughness: 0.5, Metallic: 0, Transparency: 0.92, Density: 1.25, MolarMass: 28.01, Solubility: 0.002, Melt: -210, Boil: -196, Inert: true },
    { Key: "H2s", Name: "Hydrogen Sulfide", Formula: ["H-2", "S"], State: "Gas", Color: [0.88, 0.90, 0.50], Roughness: 0.5, Metallic: 0, Transparency: 0.75, Density: 1.54, MolarMass: 34.08, Solubility: 0.4, Melt: -85, Boil: -60, FuelGas: true, AcidicGas: true },
    { Key: "So2", Name: "Sulfur Dioxide", Formula: ["S", "O-2"], State: "Gas", Color: [0.88, 0.90, 0.96], Roughness: 0.5, Metallic: 0, Transparency: 0.82, Density: 2.62, MolarMass: 64.07, Solubility: 9.4, Melt: -72, Boil: -10, AcidicGas: true },
    { Key: "Co", Name: "Carbon Monoxide", Formula: ["C", "O"], State: "Gas", Color: [0.90, 0.93, 0.96], Roughness: 0.5, Metallic: 0, Transparency: 0.88, Density: 1.25, MolarMass: 28.01, Solubility: 0.003, Melt: -205, Boil: -191, FuelGas: true },
    { Key: "Helium", Name: "Helium", Formula: ["He"], State: "Gas", Color: [1.0, 0.95, 0.90], Roughness: 0.5, Metallic: 0, Transparency: 0.9, Density: 0.18, MolarMass: 4.0, Solubility: 0.0001, Melt: -272, Boil: -269, Inert: true },
    { Key: "SulfurHexafluoride", Name: "Sulfur Hexafluoride", Formula: ["S", "F-6"], State: "Gas", Color: [0.90, 0.94, 0.98], Roughness: 0.5, Metallic: 0, Transparency: 0.88, Density: 6.17, MolarMass: 146.06, Solubility: 0.003, Melt: -50.8, Boil: -63.8, Inert: true },
    { Key: "HclGas", Name: "Hydrogen Chloride", Formula: ["H", "Cl"], State: "Gas", Color: [0.90, 0.95, 0.90], Roughness: 0.5, Metallic: 0, Transparency: 0.82, Density: 1.64, MolarMass: 36.46, Solubility: 70, Melt: -114, Boil: -85, AcidicGas: true },
    { Key: "I2Gas", Name: "Iodine Vapor", Formula: ["I-2"], State: "Gas", Color: [0.68, 0.16, 0.78], Roughness: 0.5, Metallic: 0, Transparency: 0.36, Density: 4.9, MolarMass: 253.81, Solubility: 0.03, Melt: 113.7, Boil: 184.3, CondensesTo: "Iodine" },
    { Key: "Br2Gas", Name: "Bromine Vapor", Formula: ["Br-2"], State: "Gas", Color: [0.76, 0.18, 0.06], Roughness: 0.5, Metallic: 0, Transparency: 0.30, Density: 3.1, MolarMass: 159.81, Solubility: 3.5, Melt: -7.2, Boil: 58.8, CondensesTo: "Bromine" },
    { Key: "NitrousOxide", Name: "Nitrous Oxide", Formula: ["N-2", "O"], State: "Gas", Color: [0.92, 0.95, 0.98], Roughness: 0.5, Metallic: 0, Transparency: 0.9, Density: 1.98, MolarMass: 44.01, Solubility: 0.15, Melt: -90.8, Boil: -88.5, OxidizerGas: true },
    { Key: "Argon", Name: "Argon", Formula: ["Ar"], State: "Gas", Color: [0.92, 0.95, 1.0], Roughness: 0.5, Metallic: 0, Transparency: 0.92, Density: 1.78, MolarMass: 39.95, Solubility: 0.005, Melt: -189.3, Boil: -185.8, Inert: true },
    { Key: "Ozone", Name: "Ozone", Formula: ["O-3"], State: "Gas", Color: [0.68, 0.86, 0.98], Roughness: 0.5, Metallic: 0, Transparency: 0.65, Density: 2.14, MolarMass: 48.0, Solubility: 0.01, Melt: -192.7, Boil: -111.9, OxidizerGas: true },
    { Key: "So3", Name: "Sulfur Trioxide", Formula: ["S", "O-3"], State: "Gas", Color: [0.94, 0.94, 0.96], Roughness: 0.5, Metallic: 0, Transparency: 0.72, Density: 3.57, MolarMass: 80.06, Solubility: 100, Melt: 16.9, Boil: 45, AcidicGas: true },
    { Key: "HbrGas", Name: "Hydrogen Bromide", Formula: ["H", "Br"], State: "Gas", Color: [0.92, 0.93, 0.88], Roughness: 0.5, Metallic: 0, Transparency: 0.82, Density: 3.61, MolarMass: 80.91, Solubility: 193, Melt: -86.9, Boil: -66.8, AcidicGas: true },
    { Key: "HiGas", Name: "Hydrogen Iodide", Formula: ["H", "I"], State: "Gas", Color: [0.93, 0.90, 0.82], Roughness: 0.5, Metallic: 0, Transparency: 0.80, Density: 5.79, MolarMass: 127.91, Solubility: 234, Melt: -50.8, Boil: -35.4, AcidicGas: true },
    { Key: "HfGas", Name: "Hydrogen Fluoride", Formula: ["H", "F"], State: "Gas", Color: [0.90, 0.96, 0.98], Roughness: 0.5, Metallic: 0, Transparency: 0.86, Density: 0.92, MolarMass: 20.01, Solubility: 100, Melt: -83.6, Boil: 19.5, AcidicGas: true },
    { Key: "FluorineGas", Name: "Fluorine", Formula: ["F-2"], State: "Gas", Color: [0.92, 0.94, 0.54], Roughness: 0.5, Metallic: 0, Transparency: 0.68, Density: 1.70, MolarMass: 38.00, Solubility: 0, Melt: -219.7, Boil: -188.1, Halogen: true, Activity: 2, OxidizerGas: true },
    { Key: "Neon", Name: "Neon", Formula: ["Ne"], State: "Gas", Color: [1.0, 0.90, 0.86], Roughness: 0.5, Metallic: 0, Transparency: 0.92, Density: 0.90, MolarMass: 20.18, Solubility: 0.001, Melt: -248.6, Boil: -246.1, Inert: true },
    { Key: "Krypton", Name: "Krypton", Formula: ["Kr"], State: "Gas", Color: [0.94, 0.95, 1.0], Roughness: 0.5, Metallic: 0, Transparency: 0.92, Density: 3.75, MolarMass: 83.80, Solubility: 0.006, Melt: -157.4, Boil: -153.4, Inert: true },
    { Key: "Xenon", Name: "Xenon", Formula: ["Xe"], State: "Gas", Color: [0.92, 0.93, 1.0], Roughness: 0.5, Metallic: 0, Transparency: 0.92, Density: 5.89, MolarMass: 131.29, Solubility: 0.011, Melt: -111.8, Boil: -108.1, Inert: true },
    { Key: "Phosphine", Name: "Phosphine", Formula: ["P", "H-3"], State: "Gas", Color: [0.90, 0.94, 0.92], Roughness: 0.5, Metallic: 0, Transparency: 0.86, Density: 1.52, MolarMass: 34.00, Solubility: 0.03, Melt: -133.8, Boil: -87.7, FuelGas: true }
]

globalThis.Compounds = globalThis.Chemicals

globalThis.Vessels = [
    { Kind: "Beaker100", Name: "Beaker 100mL", ShortName: "Beaker 100", Shape: "Cylinder", BaseRadius: 0.42, TopRadius: 0.47, NeckRadius: 0.47, Height: 1.15, NeckHeight: 0, Capacity: 100, WidthCm: 5.0, HeightCm: 7.2, Material: "Borosilicate 3.3", MaxTemp: 900, IsPorcelain: false, HasSpout: true, Sealable: false, Graduations: [25, 50, 75, 100], Image: "Assets/Images/Beaker-100.png" },
    { Kind: "Erlenmeyer100", Name: "Erlenmeyer 100mL", ShortName: "Flask 100", Shape: "Conical", BaseRadius: 0.52, TopRadius: 0.18, NeckRadius: 0.18, Height: 1.28, NeckHeight: 0.32, Capacity: 100, WidthCm: 6.4, HeightCm: 11.0, Material: "Borosilicate 3.3", MaxTemp: 900, IsPorcelain: false, HasSpout: false, Sealable: true, Graduations: [25, 50, 75, 100], Image: "Assets/Images/Erlenmeyer-100.png" },
    { Kind: "RoundFlask100", Name: "Boiler 100mL", ShortName: "Boiler 100", Shape: "Round", BaseRadius: 0.48, TopRadius: 0.18, NeckRadius: 0.18, Height: 1.22, NeckHeight: 0.36, Capacity: 100, WidthCm: 6.6, HeightCm: 11.5, Material: "Borosilicate 3.3", MaxTemp: 1200, IsPorcelain: false, HasSpout: false, Sealable: true, Graduations: [], Image: "Assets/Images/Boiler-100.png" },
    { Kind: "TestTube", Name: "Test Tube 50mL", ShortName: "Test Tube", Shape: "Tube", BaseRadius: 0.20, TopRadius: 0.22, NeckRadius: 0.22, Height: 1.54, NeckHeight: 0, Capacity: 50, WidthCm: 2.0, HeightCm: 15.0, Material: "Borosilicate 3.3", MaxTemp: 900, IsPorcelain: false, HasSpout: false, Sealable: true, Graduations: [], Image: "Assets/Images/Test-Tube.png" },
    { Kind: "Beaker250", Name: "Beaker 250mL", ShortName: "Beaker 250", Shape: "Cylinder", BaseRadius: 0.58, TopRadius: 0.64, NeckRadius: 0.64, Height: 1.52, NeckHeight: 0, Capacity: 250, WidthCm: 7.0, HeightCm: 9.5, Material: "Borosilicate 3.3", MaxTemp: 900, IsPorcelain: false, HasSpout: true, Sealable: false, Graduations: [50, 100, 150, 200, 250], Image: "Assets/Images/Beaker-250.png" },
    { Kind: "Erlenmeyer250", Name: "Erlenmeyer 250mL", ShortName: "Flask 250", Shape: "Conical", BaseRadius: 0.68, TopRadius: 0.22, NeckRadius: 0.22, Height: 1.56, NeckHeight: 0.38, Capacity: 250, WidthCm: 8.5, HeightCm: 13.5, Material: "Borosilicate 3.3", MaxTemp: 900, IsPorcelain: false, HasSpout: false, Sealable: true, Graduations: [50, 100, 150, 200, 250], Image: "Assets/Images/Erlenmeyer-250.png" },
    { Kind: "RoundFlask250", Name: "Boiler 250mL", ShortName: "Boiler 250", Shape: "Round", BaseRadius: 0.62, TopRadius: 0.21, NeckRadius: 0.21, Height: 1.52, NeckHeight: 0.44, Capacity: 250, WidthCm: 8.6, HeightCm: 14.0, Material: "Borosilicate 3.3", MaxTemp: 1200, IsPorcelain: false, HasSpout: false, Sealable: true, Graduations: [], Image: "Assets/Images/Boiler-250.png" },
    { Kind: "GraduatedCylinder", Name: "Graduated Cylinder 100mL", ShortName: "Cylinder 100", Shape: "Cylinder", BaseRadius: 0.24, TopRadius: 0.24, NeckRadius: 0.24, Height: 2.15, NeckHeight: 0, Capacity: 100, WidthCm: 3.2, HeightCm: 25.0, Material: "Borosilicate 3.3", MaxTemp: 600, IsPorcelain: false, HasSpout: true, Sealable: false, Graduations: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100], IsCylinderBase: true, Image: "Assets/Images/Cylinder.png" },
    { Kind: "ReagentBottle", Name: "Gas Bottle 250mL", ShortName: "Gas Bottle", Shape: "Bottle", BaseRadius: 0.48, TopRadius: 0.26, NeckRadius: 0.26, Height: 1.35, NeckHeight: 0.42, Capacity: 250, WidthCm: 7.0, HeightCm: 12.0, Material: "Borosilicate 3.3", MaxTemp: 800, IsPorcelain: false, HasSpout: false, Sealable: true, Graduations: [], Image: "Assets/Images/Gas-Bottle.png" },
    { Kind: "Dish", Name: "Evaporating Dish", ShortName: "Dish", Shape: "Dish", BaseRadius: 0.34, TopRadius: 0.76, NeckRadius: 0.76, Height: 0.48, NeckHeight: 0, Capacity: 120, WidthCm: 10.0, HeightCm: 4.0, Material: "Glazed Porcelain", MaxTemp: 1250, IsPorcelain: true, HasSpout: true, Sealable: false, Graduations: [], Image: "Assets/Images/Dish.png" },
    { Kind: "Crucible", Name: "Porcelain Crucible 50mL", ShortName: "Crucible", Shape: "Cylinder", BaseRadius: 0.28, TopRadius: 0.42, NeckRadius: 0.42, Height: 0.72, NeckHeight: 0, Capacity: 50, WidthCm: 5.5, HeightCm: 6.2, Material: "Glazed Porcelain", MaxTemp: 1500, IsPorcelain: true, HasSpout: false, Sealable: false, Graduations: [], Image: "Assets/Images/Crucible.png" },
    { Kind: "Mortar", Name: "Mortar & Pestle", ShortName: "Mortar", Shape: "Dish", BaseRadius: 0.36, TopRadius: 0.68, NeckRadius: 0.68, Height: 0.62, NeckHeight: 0, Capacity: 150, WidthCm: 11.0, HeightCm: 6.5, Material: "Unglazed Porcelain", MaxTemp: 1000, IsPorcelain: true, HasSpout: true, Sealable: false, Graduations: [], IsMortar: true, Image: "Assets/Images/Mortar.png" },
    { Kind: "WatchGlass", Name: "Watch Glass", ShortName: "Watch Glass", Shape: "Watch", BaseRadius: 0.28, TopRadius: 0.72, NeckRadius: 0.72, Height: 0.24, NeckHeight: 0, Capacity: 45, WidthCm: 9.0, HeightCm: 1.5, Material: "Borosilicate 3.3", MaxTemp: 650, IsPorcelain: false, HasSpout: false, Sealable: false, Graduations: [], Image: "Assets/Images/Watch-Glass.png" },
    { Kind: "Funnel", Name: "Glass Funnel", ShortName: "Funnel", Shape: "Funnel", BaseRadius: 0.065, TopRadius: 0.56, NeckRadius: 0.56, Height: 1.12, NeckHeight: 0, Capacity: 80, WidthCm: 7.5, HeightCm: 11.0, Material: "Borosilicate 3.3", MaxTemp: 650, IsPorcelain: false, HasSpout: false, Sealable: false, Graduations: [], IsFunnel: true, Image: "Assets/Images/Funnel.png" },
    { Kind: "BuchnerFunnel", Name: "Büchner Filter Funnel", ShortName: "Büchner", Shape: "Buchner", BaseRadius: 0.065, TopRadius: 0.48, NeckRadius: 0.48, Height: 1.25, NeckHeight: 0, Capacity: 120, WidthCm: 8.5, HeightCm: 13.0, Material: "Glazed Porcelain", MaxTemp: 600, IsPorcelain: true, HasSpout: false, Sealable: false, Graduations: [], IsFunnel: true, IsFilter: true, HasFilter: true, Image: "Assets/Images/Büchner.png" },
    { Kind: "Separatory", Name: "Separatory Funnel 250mL", ShortName: "Sep Funnel", Shape: "Separatory", BaseRadius: 0.36, TopRadius: 0.16, NeckRadius: 0.16, Height: 2.1, NeckHeight: 0, Capacity: 250, WidthCm: 7.5, HeightCm: 26.0, Material: "Borosilicate 3.3 & PTFE", MaxTemp: 400, IsPorcelain: false, HasSpout: false, Sealable: true, Graduations: [], IsSeparatory: true, RingSeat: 0.95, Image: "Assets/Images/Separatory-Funnel.png" }
]

globalThis.Equipment = [
    { Kind: "Stand", Name: "Steel Stand", ShortName: "Stand", Category: "Support", Radius: 0.65, Height: 2.2, SupportHeight: 1.08, BaseSupportHeight: 0.074, TargetTemp: 22, HeatRate: 0, HasFlame: false, WidthCm: 12.5, HeightCm: 45.0, Material: "Cast Iron & Stainless Steel", PowerDesc: "Adjustable Ring", Role: "Holds flasks or funnel above burners", Image: "Assets/Images/Stand.png" },
    { Kind: "Tripod", Name: "Tripod & Gauze", ShortName: "Tripod", Category: "Support", Radius: 0.68, Height: 0.92, SupportHeight: 0.93, BaseSupportHeight: 0, TargetTemp: 22, HeatRate: 0, HasFlame: false, WidthCm: 13.5, HeightCm: 18.0, Material: "Steel & Wire Gauze", PowerDesc: "Passive Support", Role: "Supports vessels above burners", Image: "Assets/Images/Tripod.png" },
    { Kind: "HotPlate", Name: "Magnetic Hot Plate", ShortName: "Hot Plate", Category: "Heater", Radius: 0.72, Height: 0.26, SupportHeight: 0.26, BaseSupportHeight: 0.26, TargetTemp: 380, HeatRate: 2.2, HasFlame: false, IsStirrer: true, WidthCm: 15.0, HeightCm: 5.5, Material: "Ceramic Top & Die-Cast Alloy", PowerDesc: "380°C + Magnetic Stir", Role: "Heats and magnetically stirs vessels placed on top", Image: "Assets/Images/Hot-Plate.png" },
    { Kind: "SpiritLamp", Name: "Alcohol Lamp", ShortName: "Alcohol Lamp", Category: "Heater", Radius: 0.42, Height: 0.56, SupportHeight: 0, TargetTemp: 520, HeatRate: 1.8, HasFlame: true, WidthCm: 8.5, HeightCm: 10.0, Material: "Borosilicate & Ceramic", PowerDesc: "Gentle Ethanol Flame", Role: "Heats vessels up to 520°C", Image: "Assets/Images/Spirit-Stove.png" },
    { Kind: "BunsenBurner", Name: "Bunsen Burner", ShortName: "Bunsen", Category: "Heater", Radius: 0.44, Height: 0.78, SupportHeight: 0, TargetTemp: 1200, HeatRate: 3.3, HasFlame: true, WidthCm: 8.0, HeightCm: 14.5, Material: "Cast Bronze & Steel", PowerDesc: "High Roaring Flame (1200°C)", Role: "Heats vessels up to 1200°C", Image: "Assets/Images/Bunsen-Burner.png" },
    { Kind: "IceBath", Name: "Ice-Water Bath", ShortName: "Ice Bath", Category: "Cooler", Radius: 0.88, Height: 0.48, SupportHeight: 0.14, TargetTemp: 0, HeatRate: 3.6, HasFlame: false, WidthCm: 18.0, HeightCm: 9.0, Material: "Borosilicate & Ice", PowerDesc: "Rapid Chill Bath", Role: "Cools vessels to 0°C", Image: "Assets/Images/Ice-Bath.png" },
    { Kind: "FilterPaper", Name: "Filter Paper", ShortName: "Filter Paper", Category: "Filter", Radius: 0.35, Height: 0.45, SupportHeight: 0, BaseSupportHeight: 0, TargetTemp: 22, HeatRate: 0, HasFlame: false, WidthCm: 11.0, HeightCm: 11.0, Material: "Cellulose Filter Paper", PowerDesc: "Solid-Liquid Separation", Role: "Fits inside funnels to separate solids from liquids", IsToolAction: "FilterPaper", Image: "Assets/Images/Filter-Paper.png" },
    { Kind: "GlassTube", Name: "Glass Tube", ShortName: "Glass Tube", Category: "Connector", Radius: 0.45, Height: 0.6, SupportHeight: 0, TargetTemp: 22, HeatRate: 0, HasFlame: false, WidthCm: 1.0, HeightCm: 18.0, Material: "Borosilicate 3.3", PowerDesc: "Gas Transfer Link", Role: "Connects two sealable vessels", IsConnector: true, Image: "Assets/Images/Glass-Tube.png" },
    { Kind: "Cork", Name: "Cork Stopper", ShortName: "Lid / Cork", Category: "Seal", Radius: 0.25, Height: 0.3, SupportHeight: 0, TargetTemp: 22, HeatRate: 0, HasFlame: false, WidthCm: 3.0, HeightCm: 3.0, Material: "Natural Cork", PowerDesc: "Airtight Seal", Role: "Seals sealable flasks & tubes", IsToolAction: "Cork", Image: "Assets/Images/Cork.png" },
    { Kind: "Balloon", Name: "Latex Balloon", ShortName: "Balloon", Category: "Seal", Radius: 0.24, Height: 0.45, SupportHeight: 0, TargetTemp: 22, HeatRate: 0, HasFlame: false, WidthCm: 5.0, HeightCm: 10.0, Material: "Natural Rubber Latex", PowerDesc: "Expandable Gas Trap", Role: "Attaches to sealable outlets & inflates with gas", IsToolAction: "Balloon", Image: "Assets/Images/Balloon.png" }
]

globalThis.Tools = [
    { Id: "PhPaper", Name: "pH Test Paper", ShortName: "pH Paper", Image: "Assets/Images/Ph.png" },
    { Id: "Thermometer", Name: "Thermometer", ShortName: "Thermometer", Image: "Assets/Images/Thermometer.png" },
    { Id: "Stir", Name: "Glass Rod", ShortName: "Glass Rod", Image: "Assets/Images/Glass-Rod.png" },
    { Id: "Pestle", Name: "Pestle (Crush Solids)", ShortName: "Pestle", Image: "Assets/Images/Pestle.png" },
    { Id: "Dropper", Name: "Dropper", ShortName: "Dropper", Image: "Assets/Images/Dropper.png" },
    { Id: "Match", Name: "Match", ShortName: "Match", Image: "Assets/Images/Match.png" },
    { Id: "Freeze", Name: "Freeze Wand", ShortName: "Freeze", Image: "Assets/Images/Freeze.png" },
    { Id: "Hand", Name: "Move / Pour", ShortName: "Move", Image: "Assets/Images/Hand.png" }
]

globalThis.NiceSteps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000]
globalThis.NiceStep = NiceStep
globalThis.Pcall = Pcall
globalThis.SafeSetImage = SafeSetImage
globalThis.ToolIcon = ToolIcon
globalThis.ApparatusIcon = ApparatusIcon
globalThis.Create3DReagentJarUrl = Create3DReagentJarUrl

for (const Item of [...globalThis.Vessels, ...globalThis.Equipment, ...globalThis.Tools]) {
    Item.Image ??= `Assets/Images/${Item.Name.replace(/\s+/g, "-")}.png`
}