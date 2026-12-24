globalThis.LabObject = class Object {
    static #Registry = new Map()
    static #Classes = new Map()
    static #NextId = 1

    static Register(ClassName, TargetClass) {
        Object.#Classes.set(ClassName, TargetClass)
    }

    static New(NameOrClass = "Part", ClassName) {
        let ResolvedClass = "Part"
        let ResolvedName = NameOrClass
        if (ClassName && Object.#Classes.has(ClassName)) {
            ResolvedClass = ClassName
        } else if (Object.#Classes.has(NameOrClass)) {
            ResolvedClass = NameOrClass
            ResolvedName = ClassName ?? NameOrClass
        }
        let TargetClass = Object.#Classes.get(ResolvedClass) ?? Part
        return new TargetClass(ResolvedName)
    }

    static Get(Id) {
        return Object.#Registry.get(Id)
    }

    static get All() {
        return [...Object.#Registry.values()]
    }

    static Clear() {
        for (let Inst of Object.#Registry.values()) Inst.Destroy()
        Object.#Registry.clear()
    }

    Id
    Name
    ClassName = "Object"
    Size = [1, 1, 1]
    Position = [0, 0, 0]
    Rotation = [0, 0, 0]
    Color = [1, 1, 1]
    Transparency = 0
    Reflectivity = 0
    Roughness = 0.5
    Metallic = 0
    Emissive = 0
    Anchored = true
    CanCollide = true
    Visible = true
    Mesh = null
    Parent = null
    #Destroyed = false

    constructor(Name = "Object") {
        this.Id = Object.#NextId++
        this.Name = Name
        Object.#Registry.set(this.Id, this)
    }

    IsA(Type) {
        return this.ClassName === Type || Type === "Object"
    }

    Destroy() {
        if (this.#Destroyed) return
        this.#Destroyed = true
        Object.#Registry.delete(this.Id)
        this.Parent = null
    }

    Clone() {
        let Copy = Object.New(this.Name + "_Clone", this.ClassName)
        Copy.Size = [...this.Size]
        Copy.Position = [...this.Position]
        Copy.Rotation = [...this.Rotation]
        Copy.Color = [...this.Color]
        Copy.Transparency = this.Transparency
        Copy.Reflectivity = this.Reflectivity
        Copy.Roughness = this.Roughness
        Copy.Metallic = this.Metallic
        Copy.Emissive = this.Emissive
        Copy.Anchored = this.Anchored
        Copy.CanCollide = this.CanCollide
        Copy.Visible = this.Visible
        if (this.Mesh) Copy.Mesh = JSON.parse(JSON.stringify(this.Mesh))
        return Copy
    }

    SetMesh(Table) {
        this.Mesh = Table
        return this
    }

    get CFrame() {
        return {
            Position: this.Position,
            Rotation: this.Rotation
        }
    }

    set CFrame(Value) {
        if (Value.Position) this.Position = [...Value.Position]
        if (Value.Rotation) this.Rotation = [...Value.Rotation]
    }

    get IsDestroyed() {
        return this.#Destroyed
    }
}

globalThis.Part = class Part extends globalThis.LabObject {
    ClassName = "Part"

    constructor(Name = "Part") {
        super(Name)
        this.Mesh = {
            Vertices: [
                [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5],
                [-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]
            ],
            Faces: [
                [0, 1, 2], [0, 2, 3],
                [4, 6, 5], [4, 7, 6],
                [0, 4, 5], [0, 5, 1],
                [2, 6, 7], [2, 7, 3],
                [0, 3, 7], [0, 7, 4],
                [1, 5, 6], [1, 6, 2]
            ]
        }
    }
}

globalThis.Camera = class Camera extends globalThis.LabObject {
    ClassName = "Camera"
    Fov = Math.PI / 3
    Near = 0.1
    Far = Infinity

    constructor(Name = "Camera") {
        super(Name)
        this.Position = [0, 3.2, 8]
        this.Rotation = [-0.42, 0, 0]
        this.Visible = false
        this.CanCollide = false
        this.Mesh = null
    }

    Clone() {
        let Copy = super.Clone()
        Copy.Fov = this.Fov
        Copy.Near = this.Near
        Copy.Far = this.Far
        return Copy
    }

    SetRotation(Pitch, Yaw, Roll = 0) {
        this.Rotation[0] = Math.max(-1.55, Math.min(1.55, Pitch))
        this.Rotation[1] = Yaw
        this.Rotation[2] = Roll
        return this
    }

    LookAt(Target) {
        let DeltaX = Target[0] - this.Position[0]
        let DeltaY = Target[1] - this.Position[1]
        let DeltaZ = Target[2] - this.Position[2]
        let Horiz = Math.hypot(DeltaX, DeltaZ) || 1e-6
        return this.SetRotation(Math.atan2(DeltaY, Horiz), Math.atan2(-DeltaX, -DeltaZ), 0)
    }

    GetForward(Out = [0, 0, -1]) {
        let CosPitch = Math.cos(this.Rotation[0])
        Out[0] = -Math.sin(this.Rotation[1]) * CosPitch
        Out[1] = Math.sin(this.Rotation[0])
        Out[2] = -Math.cos(this.Rotation[1]) * CosPitch
        return Out
    }

    GetRight(Out = [1, 0, 0]) {
        Out[0] = Math.cos(this.Rotation[1])
        Out[1] = 0
        Out[2] = -Math.sin(this.Rotation[1])
        return Out
    }
}

globalThis.Vessel = class Vessel extends globalThis.LabObject {
    static #Luts = new Map()

    ClassName = "Vessel"
    Kind = "Beaker250"
    Shape = "Cylinder"
    BaseRadius = 0.58
    TopRadius = 0.64
    NeckRadius = 0.64
    Height = 1.52
    NeckHeight = 0
    Capacity = 250
    WidthCm = 7.0
    HeightCm = 9.5
    Material = "Borosilicate 3.3"
    MaxTemp = 900
    IsPorcelain = false
    HasSpout = false
    Sealable = true
    IsFunnel = false
    IsFilter = false
    HasFilter = false
    IsCylinderBase = false
    IsMortar = false
    IsSeparatory = false
    RingSeat = 0
    Valve = 0
    ValveVisual = 0
    ValveRate = 0
    ValveFlow = 0
    DripAcc = 0
    FilterAcc = 0
    DropQueue = 0
    DropGap = 0
    DropCount = 0
    DispensedMl = 0
    Sealed = false
    HasBalloon = false
    BalloonColor = [0.94, 0.28, 0.32]
    BalloonVolume = 0
    BalloonInflation = 0
    BalloonDroop = 0
    BalloonWobbleX = 0
    BalloonWobbleZ = 0
    BalloonWobbleVx = 0
    BalloonWobbleVz = 0
    Condensation = 0
    PowderBeta = 0
    PlaneCache = null
    Pressure = 1.0
    Graduations = []
    Tilt = 0
    TargetTilt = 0
    SloshX = 0
    SloshZ = 0
    SloshVx = 0
    SloshVz = 0
    InternalSloshX = 0
    InternalSloshZ = 0
    InternalSloshVx = 0
    InternalSloshVz = 0
    SwirlOmega = 0
    SwirlAngle = 0
    StirBarAngle = 0
    Foam = 0
    FoamColumn = 0
    OnStandBase = false
    Ripples = []
    Temperature = 22
    PrevTemperature = 22
    Grabbed = false
    Heating = false
    Cooling = false
    Stirring = false
    Burning = false
    IgniteTimer = 0
    Highlight = 0
    Mixed = false
    RenderAgitation = 0
    RenderFoam = 0
    Liquids = []
    Solids = []
    Gases = []
    TargetPos = [0, 0, 0]
    PrevPosition = [0, 0, 0]
    Velocity = [0, 0, 0]
    Label = ""
    Scale = 1.0
    WidthScale = 1.0
    HeightScale = 1.0
    CustomColor = null

    constructor(Spec = "Beaker250") {
        let Config = typeof Spec === "string"
            ? (globalThis.Vessels?.find(Item => Item.Kind === Spec) ?? globalThis.Vessels?.[0])
            : Spec
        super(Config?.Name ?? "Beaker 250mL")
        if (Config) {
            this.Kind = Config.Kind
            this.Shape = Config.Shape
            this.BaseRadius = Config.BaseRadius
            this.TopRadius = Config.TopRadius
            this.NeckRadius = Config.NeckRadius
            this.Height = Config.Height
            this.NeckHeight = Config.NeckHeight
            this.Capacity = Config.Capacity
            this.WidthCm = Config.WidthCm ?? 7.0
            this.HeightCm = Config.HeightCm ?? 10.0
            this.Material = Config.Material ?? "Borosilicate 3.3"
            this.MaxTemp = Config.MaxTemp ?? 900
            this.IsPorcelain = !!Config.IsPorcelain
            this.HasSpout = !!Config.HasSpout
            this.Sealable = Config.Sealable ?? true
            this.Graduations = [...(Config.Graduations ?? [])]
            this.IsFunnel = !!Config.IsFunnel
            this.IsFilter = !!Config.IsFilter
            this.HasFilter = !!Config.HasFilter
            this.IsCylinderBase = !!Config.IsCylinderBase
            this.IsMortar = !!Config.IsMortar
            this.IsSeparatory = !!Config.IsSeparatory
            this.RingSeat = Config.RingSeat ?? 0
        }
        this.Anchored = false
        this.Mesh = null
        this.Position = [0, 0, 0]
    }

    get EffectiveScaleX() { return this.Scale * this.WidthScale }
    get EffectiveScaleY() { return this.Scale * this.HeightScale }
    get EffectiveBaseRadius() { return this.BaseRadius * this.EffectiveScaleX }
    get EffectiveTopRadius() { return this.TopRadius * this.EffectiveScaleX }
    get EffectiveNeckRadius() { return this.NeckRadius * this.EffectiveScaleX }
    get EffectiveHeight() { return this.Height * this.EffectiveScaleY }
    get EffectiveCapacity() { return Math.max(1, Math.round(this.Capacity * this.EffectiveScaleX * this.EffectiveScaleX * this.EffectiveScaleY)) }

    get TotalLiquidVolume() {
        let Sum = 0
        for (let Item of this.Liquids) Sum += Item.Volume
        return Sum
    }

    get TotalSolidVolume() {
        let Sum = 0
        for (let Item of this.Solids) Sum += Item.Volume
        return Sum
    }

    get TotalGasVolume() {
        let Sum = 0
        for (let Item of this.Gases) Sum += Item.Volume
        return Sum
    }

    get TotalVolume() {
        return this.TotalLiquidVolume + this.TotalSolidVolume
    }

    get RemainingCapacity() {
        return Math.max(0, this.EffectiveCapacity - this.TotalVolume)
    }

    AddRipple(NormX, NormZ, Amp = 0.014, BirthTime = 0) {
        const Len = Math.hypot(NormX, NormZ)
        let X = NormX
        let Z = NormZ
        if (Len > 0.90) {
            const S = 0.90 / Len
            X *= S
            Z *= S
        }
        for (let I = this.Ripples.length - 1; I >= 0; I--) {
            if (BirthTime - this.Ripples[I].BirthTime > 2.4) this.Ripples.splice(I, 1)
        }
        if (this.Ripples.length >= 6) {
            let ReplaceIdx = 0
            let LowestScore = Infinity
            for (let I = 0; I < this.Ripples.length; I++) {
                const Age = BirthTime - this.Ripples[I].BirthTime
                const Score = this.Ripples[I].Amp * Math.exp(-Age * 2.0)
                if (Score < LowestScore) {
                    LowestScore = Score
                    ReplaceIdx = I
                }
            }
            this.Ripples.splice(ReplaceIdx, 1)
        }
        this.Ripples.push({ X, Z, BirthTime, Amp: Math.min(0.026, Amp) })
    }

    GetLayerLayout() {
        const Cap = Math.max(1, this.EffectiveCapacity)
        const BaseFloor = this.Shape === "Funnel" ? 0.45 : this.Shape === "Buchner" ? 0.57 : 0.028
        const SortedLiq = [...this.Liquids].sort((A, B) => B.Density - A.Density)
        const TopLiqDensity = SortedLiq.length > 0 ? (SortedLiq[SortedLiq.length - 1].Density ?? 1.0) : 0
        const BottomSolids = []
        const TopSolids = []
        for (let I = 0; I < this.Solids.length; I++) {
            const S = this.Solids[I]
            if (SortedLiq.length > 0 && (S.Density ?? 2.0) < TopLiqDensity - 0.005) {
                TopSolids.push(S)
            } else {
                BottomSolids.push(S)
            }
        }
        const SolidLayers = []
        let Cursor = BaseFloor
        let Used = 0
        for (let I = 0; I < BottomSolids.length; I++) {
            const S = BottomSolids[I]
            Used += S.Volume
            const Top = Math.min(0.90, Math.max(Cursor + 0.006, BaseFloor + this.HeightForVolumeFrac(Used / Cap) * (1 - BaseFloor)))
            SolidLayers.push({
                Solid: S,
                BottomT: Cursor,
                TopT: Top,
                IsTop: I === BottomSolids.length - 1 && SortedLiq.length === 0 && TopSolids.length === 0,
                Buoyant: false
            })
            Cursor = Top
        }
        const SolidTopT = Cursor
        const LiquidLayers = []
        let LiqCursor = SolidTopT > BaseFloor + 0.002 ? SolidTopT : BaseFloor
        for (let I = 0; I < SortedLiq.length; I++) {
            const L = SortedLiq[I]
            Used += L.Volume
            const Top = Math.min(0.92, Math.max(SolidTopT + 0.008, LiqCursor + 0.005, BaseFloor + this.HeightForVolumeFrac(Used / Cap) * (1 - BaseFloor)))
            LiquidLayers.push({ Liquid: L, BottomT: LiqCursor, TopT: Top, IsTop: I === SortedLiq.length - 1 })
            LiqCursor = Top
        }
        const LiquidTopT = LiqCursor
        let SurfaceTopT = Math.max(SolidTopT, LiquidTopT)
        for (let I = 0; I < TopSolids.length; I++) {
            const S = TopSolids[I]
            Used += S.Volume
            const Top = Math.min(0.92, Math.max(SurfaceTopT + 0.008, BaseFloor + this.HeightForVolumeFrac(Used / Cap) * (1 - BaseFloor)))
            SolidLayers.push({
                Solid: S,
                BottomT: SurfaceTopT,
                TopT: Top,
                IsTop: I === TopSolids.length - 1,
                Buoyant: true
            })
            SurfaceTopT = Top
        }
        return {
            SolidLayers,
            LiquidLayers,
            SolidTopT,
            LiquidTopT,
            SurfaceTopT,
            HasLiquid: LiquidLayers.length > 0
        }
    }

    BottomFillet(Radius, HeightFrac) {
        let Corner = Math.min(0.05, this.Height * 0.08)
        let Y = HeightFrac * this.Height
        if (Y >= Corner) return Radius
        let Dy = Corner - Y
        return Math.max(0.012, Radius - Corner + Math.sqrt(Math.max(0, Corner * Corner - Dy * Dy)))
    }

    RadiusAt(HeightFrac) {
        let T = Math.max(0, Math.min(1, HeightFrac))
        if (this.Shape === "Cylinder") {
            return this.BottomFillet(this.BaseRadius + (this.TopRadius - this.BaseRadius) * T, T)
        }
        if (this.Shape === "Conical") {
            let NeckFrac = this.NeckHeight / Math.max(this.Height, 0.01)
            let BodyTop = 1 - NeckFrac
            if (T >= BodyTop) return this.NeckRadius
            let U = T / Math.max(BodyTop, 0.01)
            let Lin = this.BaseRadius + (this.NeckRadius - this.BaseRadius) * U
            let Blend = Math.max(0, Math.min(1, (T - (BodyTop - 0.1)) / 0.1))
            let Smooth = Blend * Blend * (3 - 2 * Blend)
            let Body = Lin + (this.NeckRadius - Lin) * Smooth
            return this.BottomFillet(Body, T)
        }
        if (this.Shape === "Round") {
            let NeckFrac = this.NeckHeight / Math.max(this.Height, 0.01)
            let BodyTop = 1 - NeckFrac
            if (T >= BodyTop) return this.NeckRadius
            let U = (T / Math.max(BodyTop, 0.01)) * 2 - 1
            let Circle = Math.sqrt(Math.max(0.08, 1 - U * U))
            return Math.max(this.NeckRadius * 0.9, this.BaseRadius * Circle)
        }
        if (this.Shape === "Tube") {
            let RoundPart = (this.BaseRadius * 0.9) / Math.max(this.Height, 0.01)
            if (T < RoundPart) {
                let U = 1 - T / Math.max(RoundPart, 0.01)
                return Math.max(0.02, this.BaseRadius * Math.sqrt(Math.max(0, 1 - U * U)))
            }
            return this.BaseRadius + (this.TopRadius - this.BaseRadius) * T
        }
        if (this.Shape === "Dish" || this.Shape === "Watch") {
            let Curve = Math.pow(T, 0.62)
            return this.BaseRadius + (this.TopRadius - this.BaseRadius) * Curve
        }
        if (this.Shape === "Bottle") {
            let NeckFrac = this.NeckHeight / Math.max(this.Height, 0.01)
            let ShoulderStart = 1 - NeckFrac - 0.14
            if (T >= 1 - NeckFrac) return this.NeckRadius
            if (T >= ShoulderStart) {
                let U = (T - ShoulderStart) / Math.max(0.01, 1 - NeckFrac - ShoulderStart)
                let Smooth = U * U * (3 - 2 * U)
                return this.BaseRadius + (this.NeckRadius - this.BaseRadius) * Smooth
            }
            return this.BottomFillet(this.BaseRadius * (0.94 + 0.06 * Math.sin(T * Math.PI)), T)
        }
        if (this.Shape === "Separatory") {
            const Stem = 0.042
            if (T < 0.26) return Stem
            if (T < 0.68) return Stem + (this.BaseRadius - Stem) * Math.sin(((T - 0.26) / 0.42) * Math.PI * 0.5)
            if (T < 0.88) {
                const U = (T - 0.68) / 0.20
                return this.BaseRadius + (this.NeckRadius - this.BaseRadius) * U * U * (3 - 2 * U)
            }
            return this.NeckRadius
        }
        if (this.Shape === "Funnel") {
            if (T < 0.44) return 0.065
            let U = (T - 0.44) / 0.56
            return 0.065 + (this.TopRadius - 0.065) * U
        }
        if (this.Shape === "Buchner") {
            if (T < 0.40) return 0.065
            if (T < 0.56) return 0.065 + (this.TopRadius - 0.065) * ((T - 0.40) / 0.16)
            return this.TopRadius
        }
        return this.BaseRadius
    }

    get VolumeLut() {
        let Lut = Vessel.#Luts.get(this.Kind)
        if (Lut) return Lut
        const Steps = 160
        const MaxT = 0.81
        const Cum = new Float32Array(Steps + 1)
        for (let I = 1; I <= Steps; I++) {
            const T0 = ((I - 1) / Steps) * MaxT
            const T1 = (I / Steps) * MaxT
            const R0 = this.RadiusAt(T0)
            const R1 = this.RadiusAt(T1)
            Cum[I] = Cum[I - 1] + (R0 * R0 + R1 * R1) * 0.5 * (T1 - T0)
        }
        Lut = { Cum, Steps, MaxT, TopRadius: this.RadiusAt(MaxT) }
        Vessel.#Luts.set(this.Kind, Lut)
        return Lut
    }

    VolumeFracForHeight(Height) {
        const { Cum, Steps, MaxT, TopRadius } = this.VolumeLut
        const Total = Math.max(1e-9, Cum[Steps])
        const H = Math.max(0, Height)
        if (H >= MaxT) return (Total + (H - MaxT) * TopRadius * TopRadius) / Total
        const F = (H / MaxT) * Steps
        const I = Math.min(Steps - 1, Math.floor(F))
        const U = F - I
        return (Cum[I] + (Cum[I + 1] - Cum[I]) * U) / Total
    }

    HeightForVolumeFrac(Frac) {
        const { Cum, Steps, MaxT, TopRadius } = this.VolumeLut
        const Total = Cum[Steps]
        const Target = Math.max(0, Frac) * Total
        if (Target >= Total) {
            return MaxT + (Target - Total) / Math.max(TopRadius * TopRadius, 0.001)
        }
        let Lo = 0
        let Hi = Steps
        while (Hi - Lo > 1) {
            const Mid = (Lo + Hi) >> 1
            if (Cum[Mid] < Target) Lo = Mid
            else Hi = Mid
        }
        const Span = Cum[Hi] - Cum[Lo]
        const U = Span > 1e-9 ? (Target - Cum[Lo]) / Span : 0
        return ((Lo + U) / Steps) * MaxT
    }

    VolumeUnderPlane(Beta, D) {
        const Sx = this.EffectiveScaleX
        const H = Math.max(0.05, this.EffectiveHeight)
        const Lut = this.VolumeLut
        const MlPerGeo = this.EffectiveCapacity / (Math.PI * Sx * Sx * H * Math.max(1e-6, Lut.Cum[Lut.Steps]))
        const S = Math.sin(Beta)
        const C = Math.cos(Beta)
        const Slices = 30
        const Strips = 30
        const Dy = H / Slices
        let Geo = 0
        for (let I = 0; I < Slices; I++) {
            const Y0 = I * Dy
            const R = Math.max(0.01, this.RadiusAt((Y0 + Dy * 0.5) / H) * Sx)
            const Dx = (2 * R) / Strips
            for (let J = 0; J < Strips; J++) {
                const X = -R + (J + 0.5) * Dx
                const F0 = -S * X + C * Y0 - D
                const F1 = F0 + C * Dy
                let Cover
                if (F0 <= 0 && F1 <= 0) Cover = Dy
                else if (F0 > 0 && F1 > 0) continue
                else {
                    const T = F0 / (F0 - F1)
                    Cover = F0 <= 0 ? T * Dy : (1 - T) * Dy
                }
                Geo += 2 * Math.sqrt(Math.max(0, R * R - X * X)) * Dx * Cover
            }
        }
        return Geo * MlPerGeo
    }

    PlaneOffsetForVolume(Beta, Volume) {
        const B = Math.round(Beta * 500) / 500
        const Vol = Math.round(Volume * 10) / 10
        const Key = `${B}|${Vol}|${this.EffectiveScaleX.toFixed(3)}|${this.EffectiveScaleY.toFixed(3)}`
        this.PlaneCache ??= new Map()
        const Cached = this.PlaneCache.get(Key)
        if (Cached !== undefined) return Cached
        const Sx = this.EffectiveScaleX
        const H = this.EffectiveHeight
        let MaxR = 0.05
        for (let K = 0; K <= 10; K++) MaxR = Math.max(MaxR, this.RadiusAt(K / 10) * Sx)
        const S = Math.sin(B)
        const C = Math.cos(B)
        let Lo = -Math.abs(S) * MaxR + Math.min(0, C * H) - 0.01
        let Hi = Math.abs(S) * MaxR + Math.max(0, C * H) + 0.01
        let Out = Lo
        if (Vol > 0) {
            for (let I = 0; I < 20; I++) {
                const Mid = (Lo + Hi) * 0.5
                if (this.VolumeUnderPlane(B, Mid) < Vol) Lo = Mid
                else Hi = Mid
            }
            Out = (Lo + Hi) * 0.5
        }
        if (this.PlaneCache.size > 60) this.PlaneCache.clear()
        this.PlaneCache.set(Key, Out)
        return Out
    }

    GetMeshKey() {
        return this.Kind
    }
}

globalThis.Apparatus = class Apparatus extends globalThis.LabObject {
    ClassName = "Apparatus"
    Kind = "BunsenBurner"
    Category = "Heater"
    Radius = 0.42
    Height = 0.76
    SupportHeight = 0
    BaseSupportHeight = 0
    RingHeight = 1.05
    TargetTemp = 900
    HeatRate = 2.8
    HasFlame = true
    IsStirrer = false
    StirActive = true
    WidthCm = 8.0
    HeightCm = 14.5
    Material = "Cast Iron & Brass"
    PowerDesc = "High Roaring Flame"
    Role = "Under-tripod / stand heater"
    Active = true
    FlameLevel = 1
    Fuel = 1
    Grabbed = false
    Highlight = 0
    TargetPos = [0, 0, 0]
    Label = ""
    Scale = 1.0
    WidthScale = 1.0
    HeightScale = 1.0
    CustomColor = null

    constructor(Spec = "BunsenBurner") {
        let Config = typeof Spec === "string"
            ? (globalThis.Equipment?.find(Item => Item.Kind === Spec) ?? globalThis.Equipment?.[0])
            : Spec
        super(Config?.Name ?? "Bunsen Burner")
        if (Config) {
            this.Kind = Config.Kind
            this.Category = Config.Category
            this.Radius = Config.Radius
            this.Height = Config.Height
            this.SupportHeight = Config.SupportHeight
            this.BaseSupportHeight = Config.BaseSupportHeight ?? 0
            this.RingHeight = Config.SupportHeight || 1.05
            this.TargetTemp = Config.TargetTemp
            this.HeatRate = Config.HeatRate
            this.HasFlame = Config.HasFlame
            this.IsStirrer = !!Config.IsStirrer
            this.WidthCm = Config.WidthCm ?? 8.0
            this.HeightCm = Config.HeightCm ?? 10.0
            this.Material = Config.Material ?? "Lab Alloy"
            this.PowerDesc = Config.PowerDesc ?? ""
            this.Role = Config.Role ?? ""
        }
        this.Anchored = false
        this.Mesh = null
        this.Position = [0, 0, 0]
    }

    get EffectiveScaleX() { return this.Scale * this.WidthScale }
    get EffectiveScaleY() { return this.Scale * this.HeightScale }
    get EffectiveRadius() { return this.Radius * this.EffectiveScaleX }
    get EffectiveHeight() { return this.Height * this.EffectiveScaleY }
    get EffectiveSupportHeight() {
        const H = this.Kind === "Stand" ? this.RingHeight : this.SupportHeight
        return H * this.EffectiveScaleY
    }
    get EffectiveBaseSupportHeight() {
        return this.BaseSupportHeight * this.EffectiveScaleY
    }

    GetMeshKey() {
        return this.Kind
    }
}

globalThis.SolidObject = class SolidObject extends globalThis.LabObject {
    ClassName = "SolidObject"
    ChemicalKey = "Iron"
    Kind = 0
    Formula = ["Fe"]
    Shape = "Rod"
    Radius = 0.07
    Length = 1.55
    RemainingFrac = 1.0
    Velocity = [0, 0, 0]
    Orientation = new Float32Array([0, 0, 0, 1])
    AngularVelocity = [0, 0, 0]
    TargetQuat = new Float32Array([0, 0, 0, 1])
    Mass = 1.0
    InvMass = 1.0
    InvInertiaLocal = new Float32Array([1, 1, 1])
    InvInertiaWorld = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1])
    Temperature = 22
    Grabbed = false
    Highlight = 0
    TargetPos = [0, 0, 0]
    ContainingVesselId = -1
    SubmergedVesselId = -1
    SubmergedFrac = 0
    WetWorldY = -10
    WetMemory = 0
    CoatMinY = 1.0
    CoatMaxY = -1.0
    CoatColor = [0.85, 0.45, 0.28]
    TaperEnd = -1
    TaperTip = 1.0
    TaperSpan = 0.45
    BurnEnd = 0
    Label = ""
    CustomColor = null
    Burning = false
    IgniteTimer = 0

    constructor(Chemical, Shape = "Rod", Radius = 0.07, Length = 1.55) {
        const Chem = typeof Chemical === "string"
            ? (globalThis.Chemicals?.find(C => C.Key === Chemical || C.Name === Chemical) ?? globalThis.Chemicals?.[0])
            : Chemical
        super(`${Chem?.Name ?? "Iron"} ${Shape}`)
        this.Shape = Shape
        this.Radius = Radius
        this.Length = Length
        if (Chem) {
            this.ChemicalKey = Chem.Key
            this.Kind = globalThis.Chemicals.indexOf(Chem)
            this.Formula = Chem.Formula ?? [Chem.Name]
            this.Color = [...(Chem.Color ?? [0.7, 0.7, 0.75])]
            this.Roughness = Chem.Roughness ?? 0.5
            this.Metallic = Chem.Metallic ?? 0
            this.Transparency = Chem.Transparency ?? 0
            this.Density = Chem.Density ?? 2.5
            this.MolarMass = Chem.MolarMass ?? 56
        }
        this.Anchored = false
        this.Mesh = null
        this.Position = [0, 0, 0]
        this.UpdateInertia()
    }

    get IsElongated() {
        return this.Shape === "Rod" || this.Shape === "Wire" || this.Shape === "Strip"
    }

    get EffectiveRadius() {
        const Base = this.Shape === "Wire" ? this.Radius * 0.45 : this.Radius
        if (this.IsElongated) return Base
        return Base * Math.cbrt(Math.max(0.05, this.RemainingFrac))
    }

    get EffectiveLength() {
        if (this.Shape === "Cube" || this.Shape === "Sphere") {
            return this.EffectiveRadius * 2.0
        }
        return this.Length * Math.max(0.02, this.RemainingFrac)
    }

    get HalfExtents() {
        const R = this.EffectiveRadius
        const L = this.EffectiveLength
        if (this.Shape === "Strip") return [R * 1.25, L * 0.5, R * 0.24]
        if (this.Shape === "Cube") return [R, R, R]
        return [R, L * 0.5, R]
    }

    get VolumeMl() {
        const R = this.EffectiveRadius * 5.2
        const L = this.EffectiveLength * 8.5
        if (this.Shape === "Cube") return Math.pow(R * 2, 3)
        if (this.Shape === "Sphere") return (4 / 3) * Math.PI * Math.pow(R, 3)
        if (this.Shape === "Strip") return (R * 2.5) * (R * 0.48) * L
        return Math.PI * R * R * L
    }

    UpdateInertia() {
        const [Hx, Hy, Hz] = this.HalfExtents
        const M = Math.max(0.04, this.VolumeMl * (this.Density ?? 2.5) * 0.04)
        this.Mass = M
        this.InvMass = 1 / M
        let Ix, Iy, Iz
        if (this.Shape === "Sphere") {
            const I = 0.4 * M * Math.max(Hx * Hx, 0.002)
            Ix = I; Iy = I; Iz = I
        } else if (this.Shape === "Strip" || this.Shape === "Cube") {
            const W = Hx * 2, L = Hy * 2, D = Hz * 2
            Ix = (M * (L * L + D * D)) / 12
            Iy = (M * (W * W + D * D)) / 12
            Iz = (M * (W * W + L * L)) / 12
        } else {
            const R = Math.max(Hx, 0.03)
            const L = Hy * 2
            Ix = (M * (3 * R * R + L * L)) / 12
            Iz = Ix
            Iy = 0.5 * M * R * R
        }
        this.InvInertiaLocal[0] = 1 / Math.max(0.0005, Ix)
        this.InvInertiaLocal[1] = 1 / Math.max(0.0005, Iy)
        this.InvInertiaLocal[2] = 1 / Math.max(0.0005, Iz)
    }

    get BenchRestY() {
        const [Hx, Hy, Hz] = this.HalfExtents
        if (this.Shape === "Cube" || this.Shape === "Sphere") return Hy
        if (this.Shape === "Strip") {
            const Half = [0, 0, 0]
            globalThis.Quat.RotateVec(this.Orientation, [0, 0, Hz], Half)
            return Math.abs(Half[1]) + Math.max(Hx, Hy) * 0.15
        }
        const Tip = [0, 0, 0]
        globalThis.Quat.RotateVec(this.Orientation, [0, Hy, 0], Tip)
        const Side = [0, 0, 0]
        globalThis.Quat.RotateVec(this.Orientation, [Hx, 0, 0], Side)
        return Math.abs(Tip[1]) + Math.abs(Side[1]) * 0.35 + Hx * 0.15
    }
}

globalThis.LabObject.Register("Part", globalThis.Part)
globalThis.LabObject.Register("Camera", globalThis.Camera)
globalThis.LabObject.Register("Vessel", globalThis.Vessel)
globalThis.LabObject.Register("Apparatus", globalThis.Apparatus)
globalThis.LabObject.Register("SolidObject", globalThis.SolidObject)