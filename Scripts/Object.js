globalThis.Object = class Object {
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

globalThis.Part = class Part extends globalThis.Object {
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

globalThis.Camera = class Camera extends globalThis.Object {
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

globalThis.Vessel = class Vessel extends globalThis.Object {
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
    Sealed = false
    Pressure = 1.0
    Graduations = []
    Tilt = 0
    TargetTilt = 0
    SloshX = 0
    SloshZ = 0
    SloshVx = 0
    SloshVz = 0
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
        if (this.Shape === "Funnel") {
            if (T < 0.44) return 0.065
            let U = (T - 0.44) / 0.56
            return 0.065 + (this.TopRadius - 0.065) * U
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

    GetMeshKey() {
        return this.Kind
    }
}

globalThis.Apparatus = class Apparatus extends globalThis.Object {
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

globalThis.Object.Register("Part", globalThis.Part)
globalThis.Object.Register("Camera", globalThis.Camera)
globalThis.Object.Register("Vessel", globalThis.Vessel)
globalThis.Object.Register("Apparatus", globalThis.Apparatus)