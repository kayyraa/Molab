globalThis.Physics = class Physics {
    static #HullCache = new WeakMap()
    static #ProfileCache = new WeakMap()
    static #WallHalf = 0.03
    static #ProfileSteps = 14
    static #PourHold = 0.5
    static #PourMaxTilt = 2.6
    static #DropMl = 0.05

    Time = 0
    Vessels = []
    VesselMap = new Map()
    Equipment = []
    EquipmentMap = new Map()
    SolidObjects = []
    SolidObjectMap = new Map()
    Connectors = []
    PourStreams = []
    PourSession = null
    PourCandidate = null
    Particles = null
    AmbientTemperature = 22
    AirComposition = "O₂ 20.9%, N₂ 78.1%, Ar 1.0%, 40% humidity"
    AirMix = { O2: 20.9, N2: 78.1, CO2: 0, Ar: 1 }
    Humidity = 40
    ExplosionsEnabled = true
    TimeScale = 1.0

    #Contacts = []
    #ContactCount = 0
    #LiquidInfo = new Map()
    #Loc = [0, 0, 0]
    #Rot = [0, 0, 0]
    #Vel = [0, 0, 0]
    #Tmp = [0, 0, 0]

    constructor() {
        this.Chemistry = new globalThis.Chemistry(this)
        this.Particles = new globalThis.ParticleSystem(this)
    }

    SetAir(Mix, Humidity = this.Humidity) {
        this.AirMix = { O2: Mix.O2, N2: Mix.N2, CO2: Mix.CO2, Ar: Mix.Ar }
        this.Humidity = Math.max(0, Math.min(100, Humidity))
        const Parts = [["O₂", Mix.O2], ["N₂", Mix.N2], ["CO₂", Mix.CO2], ["Ar", Mix.Ar]]
            .filter(Part => Part[1] >= 0.05)
            .map(Part => `${Part[0]} ${Part[1].toFixed(1)}%`)
        this.AirComposition = `${Parts.join(", ")}, ${Math.round(this.Humidity)}% humidity`
    }

    get Bubbles() { return this.Particles.Bubbles }
    get Sparks() { return this.Particles.Sparks }

    AddVessel(Spec, Position = [0, 0, 0]) {
        const Item = Spec instanceof globalThis.Vessel ? Spec : new globalThis.Vessel(Spec)
        Item.Position[0] = Position[0]
        Item.Position[1] = Position[1]
        Item.Position[2] = Position[2]
        Item.TargetPos = [Position[0], Position[1], Position[2]]
        Item.PrevPosition = [Position[0], Position[1], Position[2]]
        Item.Velocity = [0, 0, 0]
        Item.Temperature = this.AmbientTemperature
        Item.PrevTemperature = this.AmbientTemperature
        Item.ParentVessel = null
        Item.ParentSupport = null
        Item.OnStandBase = false
        Item.ShockLevel = 0
        this.Vessels.push(Item)
        this.VesselMap.set(Item.Id, Item)
        return Item
    }

    AddEquipment(Spec, Position = [0, 0, 0]) {
        const Item = Spec instanceof globalThis.Apparatus ? Spec : new globalThis.Apparatus(Spec)
        Item.Position[0] = Position[0]
        Item.Position[1] = Position[1]
        Item.Position[2] = Position[2]
        Item.TargetPos = [Position[0], Position[1], Position[2]]
        this.Equipment.push(Item)
        this.EquipmentMap.set(Item.Id, Item)
        return Item
    }

    AddSolidObject(Chemical, Shape = "Rod", Radius = 0.07, Length = 1.55, Position = [0, 0, 0]) {
        const Item = Chemical instanceof globalThis.SolidObject
            ? Chemical
            : new globalThis.SolidObject(Chemical, Shape, Radius, Length)
        if (Shape === "Cube" || Shape === "Sphere") {
            globalThis.Quat.Identity(Item.Orientation)
        } else {
            globalThis.Quat.FromAxisAngle([0, 0, 1], Math.PI * 0.5, Item.Orientation)
        }
        Item.TargetQuat.set(Item.Orientation)
        Item.Position[0] = Position[0]
        Item.Position[1] = Math.max(Position[1] || 0, Item.BenchRestY + 0.35)
        Item.Position[2] = Position[2]
        Item.TargetPos = [Item.Position[0], Item.Position[1], Item.Position[2]]
        Item.Velocity = [0, -0.15, 0]
        Item.AngularVelocity = [0, 0, 0]
        Item.Temperature = this.AmbientTemperature
        Item.UpdateInertia()
        this.SolidObjects.push(Item)
        this.SolidObjectMap.set(Item.Id, Item)
        return Item
    }

    AddConnector(VesselA, VesselB) {
        if (!VesselA || !VesselB || VesselA === VesselB) return null
        const Existing = this.Connectors.find(C =>
            (C.VesselAId === VesselA.Id && C.VesselBId === VesselB.Id) ||
            (C.VesselAId === VesselB.Id && C.VesselBId === VesselA.Id)
        )
        if (Existing) return Existing
        const Conn = {
            Id: Math.floor(Math.random() * 1000000),
            VesselAId: VesselA.Id,
            VesselBId: VesselB.Id
        }
        this.Connectors.push(Conn)
        VesselA.HasBalloon = false
        VesselB.HasBalloon = false
        VesselA.Sealed = true
        VesselB.Sealed = true
        return Conn
    }

    RemoveVessel(Vessel) {
        if (this.PourSession && (this.PourSession.Source === Vessel || this.PourSession.Target === Vessel)) {
            this.PourSession = null
        }
        if (this.PourCandidate && (this.PourCandidate.Source === Vessel || this.PourCandidate.Target === Vessel)) {
            this.PourCandidate = null
        }
        const Index = this.Vessels.indexOf(Vessel)
        if (Index !== -1) this.Vessels.splice(Index, 1)
        this.VesselMap.delete(Vessel.Id)
        this.Connectors = this.Connectors.filter(C => C.VesselAId !== Vessel.Id && C.VesselBId !== Vessel.Id)
        for (const Other of this.Vessels) {
            if (Other.ParentVessel === Vessel) Other.ParentVessel = null
        }
        for (const Obj of this.SolidObjects) {
            if (Obj.SubmergedVesselId === Vessel.Id) Obj.SubmergedVesselId = -1
            if (Obj.ContainingVesselId === Vessel.Id) Obj.ContainingVesselId = -1
        }
        Vessel.Destroy()
    }

    RemoveEquipment(Item) {
        const Index = this.Equipment.indexOf(Item)
        if (Index !== -1) this.Equipment.splice(Index, 1)
        this.EquipmentMap.delete(Item.Id)
        for (const V of this.Vessels) {
            if (V.ParentSupport === Item) {
                V.ParentSupport = null
                V.OnStandBase = false
            }
        }
        Item.Destroy()
    }

    RemoveSolidObject(Item) {
        const Index = this.SolidObjects.indexOf(Item)
        if (Index !== -1) this.SolidObjects.splice(Index, 1)
        this.SolidObjectMap.delete(Item.Id)
        Item.Destroy()
    }

    RemoveConnector(Conn) {
        const Index = this.Connectors.indexOf(Conn)
        if (Index !== -1) this.Connectors.splice(Index, 1)
    }

    Clear() {
        this.PourSession = null
        this.PourCandidate = null
        this.Particles.Clear()
        this.PourStreams.length = 0
        this.Connectors.length = 0
        for (const Item of [...this.Vessels]) Item.Destroy()
        for (const Item of [...this.Equipment]) Item.Destroy()
        for (const Item of [...this.SolidObjects]) Item.Destroy()
        this.Vessels.length = 0
        this.VesselMap.clear()
        this.Equipment.length = 0
        this.EquipmentMap.clear()
        this.SolidObjects.length = 0
        this.SolidObjectMap.clear()
        this.Chemistry.ActiveEquation = ""
        this.Chemistry.EquationTimer = 0
        this.Chemistry.ReactionHistory.length = 0
    }

    Pour(Compound, Vessel, VolumeMl = 2.5) {
        const BypassFunnel = Vessel.IsFunnel && !Vessel.HasFilter
        const Destination = BypassFunnel ? (this.FunnelDestination(Vessel) ?? Vessel) : Vessel
        const VolBefore = Destination.TotalVolume
        const Added = this.Chemistry.AddChemical(Destination, Compound, VolumeMl)
        if (Added > 0.01 && Compound.State !== "Gas") {
            Destination.Temperature = (Destination.Temperature * VolBefore + this.AmbientTemperature * Added) / Math.max(0.01, VolBefore + Added)
            Destination.PrevTemperature = Destination.Temperature
        }
        if (Added > 0.01 && Compound.State !== "Gas" && Destination.TotalLiquidVolume > 0.05) {
            const Amp = Math.min(0.022, 0.008 + Math.sqrt(Added) * 0.0022)
            Destination.AddRipple((Math.random() - 0.5) * 0.24, (Math.random() - 0.5) * 0.24, Amp, this.Time)
        }
        Destination.Highlight = Math.max(Destination.Highlight, 0.7)
        if (Destination !== Vessel && Added > 0.01 && Compound.State !== "Gas" && this.Particles) {
            const Layout = Destination.GetLayerLayout()
            const SurfaceT = Layout.SurfaceTopT ?? (Layout.HasLiquid ? Layout.LiquidTopT : Math.max(0.05, Layout.SolidTopT))
            const ToY = Destination.Position[1] + SurfaceT * Destination.EffectiveHeight
            const FromY = Vessel.Position[1] + 0.02
            if (FromY > ToY + 0.05) {
                const Color = [Math.round(Compound.Color[0] * 255), Math.round(Compound.Color[1] * 255), Math.round(Compound.Color[2] * 255)]
                this.Particles.EmitPourStream(
                    [Vessel.Position[0], FromY, Vessel.Position[2]],
                    [Vessel.Position[0], ToY, Vessel.Position[2]],
                    Color,
                    Compound.State === "Particle",
                    false,
                    0.016
                )
            }
        }
        return Added
    }

    StartPour(Source, Target) {
        if (!Source || !Target || Source === Target || Source.IsDestroyed || Target.IsDestroyed) return null
        this.PourCandidate = null
        this.PourSession = {
            Source,
            Target,
            Dest: Target,
            Dir: Source.Position[0] <= Target.Position[0] ? 1 : -1,
            Level: 0,
            Poured: 0,
            Flow: 0,
            Age: 0,
            LiquidOnly: Source.Liquids.length > 0,
            AutoPour: false,
            TargetAmount: null,
            DoseTargetEnd: 0,
            StopReason: "",
            UiX: Target.Position[0],
            UiY: Target.Position[1] + Target.EffectiveHeight,
            UiZ: Target.Position[2]
        }
        return this.PourSession
    }

    TogglePourLiquidOnly() {
        const Session = this.PourSession
        if (!Session) return
        Session.LiquidOnly = !Session.LiquidOnly
        Session.StopReason = ""
    }

    ToggleAutoPour() {
        const Session = this.PourSession
        if (!Session) return
        if (Session.AutoPour) {
            Session.AutoPour = false
            Session.TargetAmount = null
            Session.Level = 0
            return
        }
        Session.StopReason = ""
        Session.TargetAmount = null
        Session.AutoPour = true
        Session.Level = Math.max(0.38, Session.Level)
    }

    StartPourDose(AmountMl) {
        const Session = this.PourSession
        if (!Session || AmountMl <= 0) return
        Session.StopReason = ""
        Session.TargetAmount = AmountMl
        Session.DoseTargetEnd = Session.Poured + AmountMl
        Session.AutoPour = true
        Session.Level = Math.max(0.38, Session.Level)
    }

    CancelPour() {
        const Session = this.PourSession
        this.PourSession = null
        this.PourCandidate = null
        if (Session && !Session.Source.IsDestroyed) Session.Source.TargetTilt = 0
    }

    SetPourLevel(Level) {
        if (!this.PourSession) return
        this.PourSession.StopReason = ""
        this.PourSession.Level = Math.max(0, Math.min(1, Level))
    }

    AdjustPourLevel(Delta) {
        if (!this.PourSession) return
        this.SetPourLevel(this.PourSession.Level + Delta)
    }

    EmitBubble(VesselId, X, Y, Z, Color = [0.95, 0.98, 1.0], Scale = 1.0) {
        this.Particles.EmitBubble(VesselId, X, Y, Z, Color, Scale)
    }

    EmitSpark(VesselId, X, Y, Z) {
        this.Particles.EmitSpark(VesselId, X, Y, Z)
    }

    #StandRingSupportY(Eq, Item) {
        if (Item.IsSeparatory) {
            return Math.max(0, Eq.Position[1] + Eq.EffectiveSupportHeight - Item.RingSeat * Item.EffectiveScaleY)
        }
        if (Item.IsFunnel) {
            const Sink = Item.IsFilter ? 0.14 : 0.18
            return Math.max(0, Eq.Position[1] + Eq.EffectiveSupportHeight - Sink * Item.EffectiveScaleY)
        }
        const RingTopY = Eq.Position[1] + Eq.EffectiveSupportHeight + 0.022
        if (Item.Shape === "Round") {
            return Math.max(0, RingTopY - 0.09 * Item.EffectiveScaleY)
        }
        if (Item.Shape === "Dish" || Item.Kind === "Crucible" || Item.IsMortar) {
            return Math.max(0, RingTopY - 0.02 * Item.EffectiveScaleY)
        }
        if (Item.EffectiveBaseRadius < 0.36) {
            return Math.max(0, Eq.Position[1] + Eq.EffectiveSupportHeight - 0.25 * Item.EffectiveHeight)
        }
        return RingTopY
    }

    FindEquipmentSnap(Item, X, Z) {
        if (Item.ClassName === "Apparatus") {
            if (Item.Category === "Heater" && !Item.IsStirrer) {
                let Best = null
                let BestDist = Infinity
                for (const Other of this.Equipment) {
                    if (Other.Id === Item.Id || Other.Category !== "Support") continue
                    const D = Math.hypot(X - Other.Position[0], Z - Other.Position[2])
                    if (D < Other.EffectiveRadius + 0.35 && D < BestDist) {
                        BestDist = D
                        Best = Other
                    }
                }
                if (Best) {
                    const BaseY = Best.Kind === "Stand" ? Best.Position[1] + 0.074 * Best.EffectiveScaleY : 0
                    return { X: Best.Position[0], Z: Best.Position[2], SupportY: BaseY, Support: Best, VesselHost: null, OnStandBase: false }
                }
            }
            return { X, Z, SupportY: 0, Support: null, VesselHost: null, OnStandBase: false }
        }

        const RingOccupant = (Eq, Except) => this.Vessels.find(V =>
            V !== Except && !V.IsDestroyed && !V.Grabbed && V.ParentSupport === Eq && !V.OnStandBase
        ) ?? null

        const BaseOccupant = (Eq, Except) => this.Vessels.find(V =>
            V !== Except && !V.IsDestroyed && !V.Grabbed && V.ParentSupport === Eq && V.OnStandBase
        ) ?? null

        const HasHeaterOnStand = Eq => this.Equipment.some(Other =>
            Other.Category === "Heater" && !Other.IsStirrer &&
            Math.hypot(Other.Position[0] - Eq.Position[0], Other.Position[2] - Eq.Position[2]) < Eq.EffectiveRadius + 0.35
        )

        const FindRing = Reach => {
            let Best = null
            let BestDist = Infinity
            for (const Eq of this.Equipment) {
                if (Eq.Kind !== "Stand") continue
                const D = Math.hypot(X - Eq.Position[0], Z - Eq.Position[2])
                if (D >= Eq.EffectiveRadius + Reach || D >= BestDist || RingOccupant(Eq, Item)) continue
                BestDist = D
                Best = Eq
            }
            return Best ? { Eq: Best, Dist: BestDist } : null
        }

        if (Item.IsSeparatory) {
            const Ring = FindRing(0.5)
            if (Ring) {
                return {
                    X: Ring.Eq.Position[0],
                    Z: Ring.Eq.Position[2],
                    SupportY: this.#StandRingSupportY(Ring.Eq, Item),
                    Support: Ring.Eq,
                    VesselHost: null,
                    OnStandBase: false
                }
            }
            return { X, Z, SupportY: 0, Support: null, VesselHost: null, OnStandBase: false }
        }

        if (Item.IsFunnel) {
            let BestHost = null
            let BestHostDist = Infinity
            for (const TargetV of this.Vessels) {
                if (TargetV === Item || TargetV.IsFunnel || TargetV.IsDestroyed || TargetV.Grabbed) continue
                const D = Math.hypot(X - TargetV.Position[0], Z - TargetV.Position[2])
                const CatchRadius = Math.max(TargetV.EffectiveTopRadius, TargetV.EffectiveNeckRadius) + 0.38
                if (D < CatchRadius && D < BestHostDist) {
                    BestHostDist = D
                    BestHost = TargetV
                }
            }
            const Ring = FindRing(0.42)
            if (Ring && (!BestHost || BestHost.OnStandBase || Ring.Dist <= BestHostDist + 0.1)) {
                return {
                    X: Ring.Eq.Position[0],
                    Z: Ring.Eq.Position[2],
                    SupportY: this.#StandRingSupportY(Ring.Eq, Item),
                    Support: Ring.Eq,
                    VesselHost: null,
                    OnStandBase: false
                }
            }
            if (BestHost) {
                return {
                    X: BestHost.Position[0],
                    Z: BestHost.Position[2],
                    SupportY: BestHost.Position[1] + BestHost.EffectiveHeight - 0.22,
                    Support: null,
                    VesselHost: BestHost,
                    OnStandBase: false
                }
            }
        }

        let BestStand = null
        let BestStandDist = Infinity
        for (const Eq of this.Equipment) {
            if (Eq.Kind !== "Stand") continue
            const D = Math.hypot(X - Eq.Position[0], Z - Eq.Position[2])
            if (D < Eq.EffectiveRadius + 0.42 && D < BestStandDist) {
                BestStandDist = D
                BestStand = Eq
            }
        }

        if (BestStand) {
            const Occupant = RingOccupant(BestStand, Item)
            if (!Occupant) {
                return {
                    X: BestStand.Position[0],
                    Z: BestStand.Position[2],
                    SupportY: this.#StandRingSupportY(BestStand, Item),
                    Support: BestStand,
                    VesselHost: null,
                    OnStandBase: false
                }
            }
            if (!HasHeaterOnStand(BestStand) && !BaseOccupant(BestStand, Item)) {
                return {
                    X: BestStand.Position[0],
                    Z: BestStand.Position[2],
                    SupportY: BestStand.Position[1] + 0.074 * BestStand.EffectiveScaleY,
                    Support: BestStand,
                    VesselHost: null,
                    OnStandBase: true
                }
            }
        }

        let BestSupport = null
        let BestDist = Infinity
        for (const Eq of this.Equipment) {
            if (Eq.Kind === "Stand" || Eq.EffectiveSupportHeight <= 0) continue
            const D = Math.hypot(X - Eq.Position[0], Z - Eq.Position[2])
            if (D >= Eq.EffectiveRadius + 0.42 || D >= BestDist) continue
            const SupportY = Eq.Position[1] + Eq.EffectiveSupportHeight
            const Occupied = this.Vessels.some(V => {
                if (V === Item || V.Grabbed || V.IsDestroyed) return false
                const H = Math.hypot(V.Position[0] - Eq.Position[0], V.Position[2] - Eq.Position[2])
                const Vy = Math.abs(V.Position[1] - SupportY)
                return H < Eq.EffectiveRadius * 0.75 && Vy < 0.35
            })
            if (Occupied) continue
            BestDist = D
            BestSupport = Eq
        }
        if (BestSupport) {
            return {
                X: BestSupport.Position[0],
                Z: BestSupport.Position[2],
                SupportY: BestSupport.Position[1] + BestSupport.EffectiveSupportHeight,
                Support: BestSupport,
                VesselHost: null,
                OnStandBase: false
            }
        }

        return { X, Z, SupportY: 0, Support: null, VesselHost: null, OnStandBase: false }
    }

    #StepEquipment(Dt) {
        const Smooth = 1 - Math.exp(-18 * Dt)
        for (const Eq of this.Equipment) {
            Eq.Highlight = Math.max(0, Eq.Highlight - Dt * 4)
            if (Eq.HasFlame) {
                const Target = Eq.Active ? 1 : 0
                Eq.FlameLevel = (Eq.FlameLevel ?? Target) + (Target - (Eq.FlameLevel ?? Target)) * Math.min(1, Dt * 3.4)
            }
            if (Eq.Grabbed) {
                const Snap = this.FindEquipmentSnap(Eq, Eq.TargetPos[0], Eq.TargetPos[2])
                const LiftY = 0.55
                Eq.Position[0] += (Snap.X - Eq.Position[0]) * Smooth
                Eq.Position[1] += (LiftY - Eq.Position[1]) * Smooth
                Eq.Position[2] += (Snap.Z - Eq.Position[2]) * Smooth
            } else {
                const Snap = this.FindEquipmentSnap(Eq, Eq.Position[0], Eq.Position[2])
                Eq.Position[0] += (Snap.X - Eq.Position[0]) * Smooth
                Eq.Position[1] += (Snap.SupportY - Eq.Position[1]) * Smooth
                Eq.Position[2] += (Snap.Z - Eq.Position[2]) * Smooth
            }
            Eq.Position[0] = Math.max(-6.4, Math.min(6.4, Eq.Position[0]))
            Eq.Position[2] = Math.max(-2.6, Math.min(2.6, Eq.Position[2]))
        }
    }

    static #Smooth01(X) {
        const T = Math.max(0, Math.min(1, X))
        return T * T * (3 - 2 * T)
    }

    #PourAngle(V, LiquidOnly = false) {
        const Total = LiquidOnly && V.Liquids.length > 0 ? V.TotalVolume : V.TotalVolume
        if (Total <= 0.05) return V.TotalGasVolume > 0.05 ? 1.3 : 0
        const StopVol = LiquidOnly && V.Liquids.length > 0 ? V.TotalSolidVolume + 0.12 : 0.25
        let Found = Physics.#PourMaxTilt
        for (let T = 0.12; T <= Physics.#PourMaxTilt; T += 0.06) {
            if (Total - this.#RetainedVolume(V, T) > StopVol) {
                Found = T + 0.08
                break
            }
        }
        if (!LiquidOnly && V.Liquids.length === 0 && V.Solids.length > 0) Found += 0.65
        return Math.min(Physics.#PourMaxTilt, Found)
    }

    #PoseSource(Session, Dt) {
        const V = Session.Source
        const T = Session.Target
        const Dir = Session.Dir
        const EffH = V.EffectiveHeight
        const Pivot = EffH * 0.45
        const Lx = Dir * V.EffectiveTopRadius
        const Tilt = V.Tilt
        const C = Math.cos(Tilt)
        const S = Math.sin(Tilt)
        const Open = 1 - Physics.#Smooth01(Math.abs(Tilt) / 0.9)
        const Clear = 0.2 + Open * EffH * 0.9
        const AnchorX = T.Position[0] - Dir * T.EffectiveTopRadius * 0.45
        const AnchorY = T.Position[1] + T.EffectiveHeight + Clear
        const AnchorZ = T.Position[2]
        const GoalX = AnchorX - (C * Lx + S * EffH - S * Pivot)
        const GoalY = Math.max(0.05, AnchorY - (Pivot * (1 - C) - S * Lx + C * EffH))
        const K = Math.min(16, 5 + Session.Age * 12)
        const Lerp = 1 - Math.exp(-K * Dt)
        V.Position[0] += (GoalX - V.Position[0]) * Lerp
        V.Position[1] += (GoalY - V.Position[1]) * Lerp
        V.Position[2] += (AnchorZ - V.Position[2]) * Lerp

        if (Session.AutoPour) {
            const HasMore = Session.LiquidOnly
                ? V.Liquids.length > 0
                : (V.Liquids.length > 0 || V.Solids.length > 0 || V.Gases.length > 0)
            if (!HasMore) {
                Session.AutoPour = false
                Session.Level = 0
                Session.TargetAmount = null
                if (Session.LiquidOnly && V.Solids.length > 0) Session.StopReason = "LiquidFinished"
            } else {
                const TargetLvl = Session.TargetAmount != null ? Math.min(0.55, 0.22 + (Session.DoseTargetEnd - Session.Poured) * 0.03) : 0.55
                Session.Level += (TargetLvl - Session.Level) * Math.min(1, Dt * 6)
            }
        }

        if (Session.Level > 0.001) {
            const StartAngle = this.#PourAngle(V, Session.LiquidOnly)
            const Extra = Session.Level * 0.65
            V.TargetTilt = Dir * Math.min(Physics.#PourMaxTilt, StartAngle * (0.86 + Session.Level * 0.18) + Extra)
        } else {
            V.TargetTilt = 0
        }

        Session.UiX = AnchorX - Dir * (Math.max(V.EffectiveBaseRadius, V.EffectiveTopRadius) * 2 + 0.75)
        Session.UiY = T.Position[1] + Math.max(0.6, T.EffectiveHeight * 0.75)
        Session.UiZ = AnchorZ
    }

    #ComputeThermalCapacity(V) {
        let Cap = (V.EffectiveCapacity * 0.6 * 2.2) * 0.84
        for (const L of V.Liquids) {
            const Chem = globalThis.Chemicals[L.Kind]
            const SpecificHeat = Chem?.Aqueous || L.Kind === 0 ? 4.18 : 1.8
            Cap += L.Volume * (L.Density ?? 1.0) * SpecificHeat
        }
        for (const S of V.Solids) {
            const Chem = globalThis.Chemicals[S.Kind]
            const SpecificHeat = Chem?.Metal ? 0.38 : 0.80
            Cap += S.Volume * (S.Density ?? 2.5) * SpecificHeat
        }
        return Math.max(1.0, Cap)
    }

    #StepVessels(Dt) {
        const Smooth = 1 - Math.exp(-18 * Dt)
        for (const V of this.Vessels) {
            V.Highlight = Math.max(0, V.Highlight - Dt * 4)
            V.PrevTemperature = V.Temperature
            V.Heating = false
            V.Cooling = false
            V.MagneticStirring = false

            const ThermalCap = this.#ComputeThermalCapacity(V)
            let HeatEnergy = V.Temperature * ThermalCap

            for (const Eq of this.Equipment) {
                if (!Eq.Active) continue
                const Dx = V.Position[0] - Eq.Position[0]
                const Dz = V.Position[2] - Eq.Position[2]
                const Dist = Math.hypot(Dx, Dz)

                if (Eq.IsStirrer && Dist < Eq.EffectiveRadius * 0.95) {
                    const Dy = Math.abs(V.Position[1] - (Eq.Position[1] + Eq.EffectiveSupportHeight))
                    if (Dy < 0.22) {
                        V.Heating = true
                        if (Eq.StirActive) V.MagneticStirring = true
                        if (V.Temperature < Eq.TargetTemp) {
                            HeatEnergy += (Eq.TargetTemp - V.Temperature) * Eq.HeatRate * 28.0 * Dt
                        }
                    }
                } else if (Eq.Category === "Heater" && !Eq.IsStirrer && Dist < Eq.EffectiveRadius + V.EffectiveBaseRadius * 1.1) {
                    const Dy = V.Position[1] - Eq.Position[1]
                    if (Dy >= -0.05 && Dy <= Eq.EffectiveHeight + 1.8) {
                        V.Heating = true
                        if (V.Temperature < Eq.TargetTemp) {
                            HeatEnergy += (Eq.TargetTemp - V.Temperature) * Eq.HeatRate * 32.0 * Dt
                        }
                    }
                } else if (Eq.Category === "Cooler" && Dist < Eq.EffectiveRadius + 0.38) {
                    const Dy = Math.abs(V.Position[1] - (Eq.Position[1] + Eq.EffectiveSupportHeight))
                    if (Dy < 0.38) {
                        V.Cooling = true
                        HeatEnergy += (Eq.TargetTemp - V.Temperature) * 45.0 * Dt
                    }
                }
            }

            const SurfaceArea = Math.PI * V.EffectiveBaseRadius * V.EffectiveBaseRadius + 2.0 * Math.PI * V.EffectiveBaseRadius * V.EffectiveHeight
            const HeatLoss = SurfaceArea * 0.045 * (V.Temperature - this.AmbientTemperature) * Dt
            HeatEnergy -= HeatLoss

            V.Temperature = HeatEnergy / ThermalCap

            if (!V.Sealed && !V.HasBalloon && V.Gases.length > 0) {
                const TotalFill = (V.TotalVolume + V.TotalGasVolume) / Math.max(1, V.EffectiveCapacity)
                const Tilted = Math.abs(V.Tilt) > 0.25
                for (let I = V.Gases.length - 1; I >= 0; I--) {
                    const G = V.Gases[I]
                    const IsHeavy = G.Density > 1.4
                    let EscapeRate = G.Density < 1.2 ? 3.2 : 0.7
                    if (IsHeavy && !Tilted) {
                        EscapeRate = TotalFill > 0.88 ? 1.5 : 0.05
                    } else if (Tilted) {
                        EscapeRate *= 3.5
                    }
                    G.Volume -= EscapeRate * Dt
                    if (IsHeavy && TotalFill > 0.88 && this.Particles && Math.random() < 0.25) {
                        const Ang = Math.random() * Math.PI * 2
                        const Rim = V.EffectiveTopRadius * 0.96
                        this.Particles.EmitVapour(
                            -1,
                            V.Position[0] + Math.cos(Ang) * Rim,
                            V.Position[1] + V.EffectiveHeight + 0.03,
                            V.Position[2] + Math.sin(Ang) * Rim,
                            [G.R, G.G, G.B],
                            0.72,
                            G.Density
                        )
                    }
                    if (G.Volume <= 0.005) V.Gases.splice(I, 1)
                }
            }

            if (V.HasBalloon) {
                const Headspace = Math.max(5, V.EffectiveCapacity - V.TotalVolume)
                const ThermalExp = Headspace * Math.max(0, (V.Temperature + 273.15) / 295.15 - 1.0)
                V.BalloonVolume = Math.max(0, V.TotalGasVolume * 0.92 + ThermalExp)
                const TargetInf = V.BalloonVolume <= 0.4 ? 0 : Math.pow(Math.min(2.2, V.BalloonVolume / 160), 0.42)
                V.BalloonInflation += (TargetInf - V.BalloonInflation) * Math.min(1, Dt * 6.0)

                let AvgDensity = 1.2
                if (V.TotalGasVolume > 0.2) {
                    let MassSum = 0
                    for (const G of V.Gases) MassSum += G.Density * G.Volume
                    AvgDensity = MassSum / V.TotalGasVolume
                }
                const DroopTarget = AvgDensity < 0.95
                    ? -0.34 * Math.min(1.0, V.BalloonInflation)
                    : AvgDensity > 1.3
                        ? Math.min(0.32, (AvgDensity - 1.3) * 0.10)
                        : 0
                V.BalloonDroop += (DroopTarget - V.BalloonDroop) * Math.min(1, Dt * 4.0)

                const BSpring = 26
                const BDamp = 4.2
                V.BalloonWobbleVx += (-BSpring * V.BalloonWobbleX - BDamp * V.BalloonWobbleVx - V.SloshVx * 0.45) * Dt
                V.BalloonWobbleVz += (-BSpring * V.BalloonWobbleZ - BDamp * V.BalloonWobbleVz - V.SloshVz * 0.45) * Dt
                V.BalloonWobbleX = Math.max(-0.22, Math.min(0.22, V.BalloonWobbleX + V.BalloonWobbleVx * Dt))
                V.BalloonWobbleZ = Math.max(-0.22, Math.min(0.22, V.BalloonWobbleZ + V.BalloonWobbleVz * Dt))

                const TargetP = 1.0 + Math.min(0.65, V.BalloonVolume / 520)
                V.Pressure += (TargetP - V.Pressure) * Math.min(1, Dt * 6)
                if (this.ExplosionsEnabled && V.BalloonVolume > 540) {
                    V.HasBalloon = false
                    V.BalloonVolume = 0
                    V.BalloonInflation = 0
                    V.Gases.length = 0
                    V.Pressure = 1.0
                    if (this.Particles) {
                        this.Particles.EmitBurst(V.Position[0], V.Position[1] + V.EffectiveHeight + 0.25, V.Position[2], 0.9, V.BalloonColor)
                    }
                    this.Chemistry.SetEquation("Balloon popped from excessive gas pressure!")
                }
            } else {
                V.BalloonVolume = 0
                V.BalloonInflation = 0
                if (V.Sealed) {
                    const PrevK = Math.max(240, V.PrevTemperature + 273.15)
                    const CurrK = Math.max(240, V.Temperature + 273.15)
                    V.Pressure = Math.max(1.0, V.Pressure * (CurrK / PrevK))
                    const HasLiquid = V.TotalLiquidVolume > 0.1
                    let MinBoil = Infinity
                    let MaxVp = 0
                    if (HasLiquid) {
                        for (const L of V.Liquids) {
                            const Chem = globalThis.Chemicals[L.Kind]
                            if (!Chem) continue
                            const EffBoil = this.Chemistry.EffectiveBoilingPoint(Chem, V.Pressure)
                            if (EffBoil < MinBoil) MinBoil = EffBoil
                            const BoilK = Math.max(50, (Chem.Boil ?? 100) + 273.15)
                            const Hvap = Math.max(10, Chem.Hvap ?? 40.66)
                            const Vp = Math.min(10.0, Math.exp((Hvap * 1000 / 8.31446) * (1 / BoilK - 1 / CurrK)))
                            if (Vp > MaxVp) MaxVp = Vp
                        }
                    }
                    if (HasLiquid && MaxVp > 1.0) {
                        const TargetVp = 1.0 + (MaxVp - 1.0) * 0.85
                        if (V.Pressure < TargetVp) V.Pressure += (TargetVp - V.Pressure) * Math.min(1, Dt * 1.4)
                    }
                    if (HasLiquid && Number.isFinite(MinBoil) && V.Temperature >= MinBoil - 2) {
                        V.Pressure += (V.Temperature - (MinBoil - 5)) * 0.030 * Dt
                    }
                    if (V.Pressure > 3.4) {
                        if (this.ExplosionsEnabled) {
                            this.Chemistry.ShatterVessel(V)
                            continue
                        } else {
                            V.Sealed = false
                            V.Pressure = 1.0
                            if (this.Particles) {
                                this.Particles.EmitBurst(V.Position[0], V.Position[1] + V.EffectiveHeight, V.Position[2], 0.9, [0.92, 0.96, 1.0])
                            }
                            this.Chemistry.ReleaseSuperheatedVessel(V)
                        }
                    }
                } else {
                    V.Pressure += (1.0 - V.Pressure) * Math.min(1, Dt * 5)
                }
            }

            V.PrevPosition[0] = V.Position[0]
            V.PrevPosition[1] = V.Position[1]
            V.PrevPosition[2] = V.Position[2]

            if (V.Grabbed) {
                V.ParentVessel = null
                V.ParentSupport = null
                V.OnStandBase = false
                const Snap = this.FindEquipmentSnap(V, V.TargetPos[0], V.TargetPos[2])
                const HoverY = Math.max(0.65, Snap.SupportY + 0.45)
                V.Position[0] += (Snap.X - V.Position[0]) * Smooth
                V.Position[1] += (HoverY - V.Position[1]) * Smooth
                V.Position[2] += (Snap.Z - V.Position[2]) * Smooth
                V.TargetTilt = 0
            } else {
                const Session = this.PourSession
                if (Session && Session.Source === V) {
                    V.ParentVessel = null
                    V.ParentSupport = null
                    V.OnStandBase = false
                    this.#PoseSource(Session, Dt)
                } else {
                    if (V.ParentVessel && !V.ParentVessel.IsDestroyed) {
                        V.Position[0] = V.ParentVessel.Position[0]
                        V.Position[1] = V.ParentVessel.Position[1] + V.ParentVessel.EffectiveHeight - 0.22
                        V.Position[2] = V.ParentVessel.Position[2]
                        V.OnStandBase = false
                    } else {
                        const Snap = this.FindEquipmentSnap(V, V.Position[0], V.Position[2])
                        if (V.IsSeparatory && Snap.Support && Snap.Support !== V.ParentSupport) {
                            Snap.Support.RingHeight = Math.min(2.0, Math.max(Snap.Support.RingHeight, V.RingSeat * V.EffectiveScaleY + 1.2))
                        }
                        V.ParentVessel = Snap.VesselHost
                        V.ParentSupport = Snap.Support
                        V.OnStandBase = !!Snap.OnStandBase
                        V.Position[0] += (Snap.X - V.Position[0]) * Smooth
                        V.Position[1] += (Snap.SupportY - V.Position[1]) * Smooth
                        V.Position[2] += (Snap.Z - V.Position[2]) * Smooth
                    }
                    V.TargetTilt = 0
                }
            }

            V.Position[0] = Math.max(-6.4, Math.min(6.4, V.Position[0]))
            V.Position[2] = Math.max(-2.6, Math.min(2.6, V.Position[2]))

            const InvDt = Dt > 1e-4 ? 1 / Dt : 0
            V.Velocity[0] = (V.Position[0] - V.PrevPosition[0]) * InvDt
            V.Velocity[1] = (V.Position[1] - V.PrevPosition[1]) * InvDt
            V.Velocity[2] = (V.Position[2] - V.PrevPosition[2]) * InvDt

            V.Tilt += (V.TargetTilt - V.Tilt) * Math.min(1, Dt * 12)
            {
                const Repose = 0.62
                let Pb = V.PowderBeta ?? 0
                Pb = Math.max(V.Tilt - Repose, Math.min(V.Tilt + Repose, Pb))
                if (Math.abs(V.Tilt) < 0.25 || V.Grabbed || V.Stirring || V.MagneticStirring) {
                    Pb += (V.Tilt - Pb) * Math.min(1, Dt * (V.Grabbed || V.Stirring || V.MagneticStirring ? 2.0 : 0.35))
                }
                V.PowderBeta = Pb
            }
            const EffR = Math.max(0.16, V.EffectiveBaseRadius)
            const SpringK = 22.0 / EffR
            const Damp = 4.6
            V.SloshVx += (-SpringK * V.SloshX - Damp * V.SloshVx) * Dt
            V.SloshVz += (-SpringK * V.SloshZ - Damp * V.SloshVz) * Dt
            V.SloshX = Math.max(-0.45, Math.min(0.45, V.SloshX + V.SloshVx * Dt))
            V.SloshZ = Math.max(-0.45, Math.min(0.45, V.SloshZ + V.SloshVz * Dt))

            const SloshSpd = Math.hypot(V.SloshVx, V.SloshVz)
            if (SloshSpd > 2.4) {
                V.ShockLevel = Math.max(V.ShockLevel ?? 0, SloshSpd * 0.85)
            }

            const IntSpring = 9.5 / EffR
            const IntDamp = 3.2
            V.InternalSloshVx += (-IntSpring * (V.InternalSloshX - V.SloshX * 0.68) - IntDamp * V.InternalSloshVx) * Dt
            V.InternalSloshVz += (-IntSpring * (V.InternalSloshZ - V.SloshZ * 0.68) - IntDamp * V.InternalSloshVz) * Dt
            V.InternalSloshX = Math.max(-0.40, Math.min(0.40, V.InternalSloshX + V.InternalSloshVx * Dt))
            V.InternalSloshZ = Math.max(-0.40, Math.min(0.40, V.InternalSloshZ + V.InternalSloshVz * Dt))

            if (V.Stirring || V.MagneticStirring) {
                V.SwirlOmega += (9.5 - V.SwirlOmega) * Math.min(1, Dt * 4.5)
                if (V.MagneticStirring) V.StirBarAngle = (V.StirBarAngle + 14.0 * Dt) % (Math.PI * 2)
                const HasLiquid = V.TotalLiquidVolume > 0.1
                if (HasLiquid && Math.random() < 7.0 * Dt) {
                    V.AddRipple((Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35, 0.008, this.Time)
                }
            } else {
                V.SwirlOmega *= Math.exp(-1.25 * Dt)
            }
            V.SwirlAngle = (V.SwirlAngle + V.SwirlOmega * Dt) % (Math.PI * 2)

            this.#StepVesselCondensation(V, Dt)
        }
    }

    #StepVesselCondensation(V, Dt) {
        if (V.IsPorcelain || V.IsDestroyed) return
        const HasLiquid = V.TotalLiquidVolume > 0.1
        const HasCondensableGas = V.Gases.some(G => !!this.Chemistry.FindCondensationTarget(globalThis.Chemicals[G.Kind]))

        let OuterCond = 0
        if (this.Humidity > 0.5) {
            const Rh = Math.max(0.5, Math.min(100, this.Humidity))
            const Tamb = this.AmbientTemperature
            const Gamma = Math.log(Rh / 100) + (17.625 * Tamb) / (243.04 + Tamb)
            const DewPoint = (243.04 * Gamma) / (17.625 - Gamma)
            if (V.Temperature < DewPoint) {
                OuterCond = Math.min(1.0, (DewPoint - V.Temperature) * 0.08 * (Rh / 70))
            }
        }

        let InnerCond = 0
        if ((HasLiquid || HasCondensableGas) && !(V.Heating && V.Temperature > 115)) {
            if (V.Temperature > 42) {
                const HeatDelta = Math.max(0, V.Temperature - Math.max(20, this.AmbientTemperature))
                const BoilBoost = V.Temperature > 88 ? 1.45 : 1.0
                const SealedBoost = (V.Sealed || V.HasBalloon) ? 1.4 : 1.0
                InnerCond = Math.min(1.0, HeatDelta * 0.014 * BoilBoost * SealedBoost)
            }
        }

        const TargetCond = Math.max(OuterCond, InnerCond)
        const PrevCond = V.Condensation ?? 0
        const Rate = TargetCond > PrevCond ? 0.35 : 0.22
        V.Condensation = Math.max(0, Math.min(1, PrevCond + (TargetCond - PrevCond) * Math.min(1, Dt * Rate)))
    }

    static #GetHull(Obj) {
        const [Hx, Hy, Hz] = Obj.HalfExtents
        const Key = `${Obj.Shape}|${Hx.toFixed(3)}|${Hy.toFixed(3)}|${Hz.toFixed(3)}`
        const Cached = Physics.#HullCache.get(Obj)
        if (Cached && Cached.Key === Key) return Cached

        const Points = []
        let Bound = 0

        if (Obj.Shape === "Sphere") {
            const R = Math.max(Hx, 0.03)
            Points.push(0, 0, 0, R)
            Bound = R
        } else if (Obj.Shape === "Strip" || Obj.Shape === "Cube") {
            const Pr = 0.012
            const Nx = Math.max(2, Math.min(10, Math.ceil((Hx * 2) / 0.07) + 1))
            const Ny = Math.max(2, Math.min(16, Math.ceil((Hy * 2) / 0.07) + 1))
            const Nz = Math.max(2, Math.min(10, Math.ceil((Hz * 2) / 0.07) + 1))
            for (let I = 0; I < Nx; I++) {
                for (let J = 0; J < Ny; J++) {
                    for (let K = 0; K < Nz; K++) {
                        const Edge = I === 0 || I === Nx - 1 || J === 0 || J === Ny - 1 || K === 0 || K === Nz - 1
                        if (!Edge) continue
                        Points.push(
                            -Hx + (2 * Hx * I) / (Nx - 1),
                            -Hy + (2 * Hy * J) / (Ny - 1),
                            -Hz + (2 * Hz * K) / (Nz - 1),
                            Pr
                        )
                    }
                }
            }
            Bound = Math.hypot(Hx, Hy, Hz) + Pr
        } else {
            const R = Math.max(Hx, 0.02)
            const Half = Math.max(0, Hy - R)
            if (Half <= 0.001) {
                Points.push(0, 0, 0, Math.max(R, Hy))
            } else {
                const Count = Math.max(2, Math.min(40, Math.ceil((Half * 2) / Math.min(0.1, R * 1.6)) + 1))
                for (let I = 0; I < Count; I++) {
                    Points.push(0, -Half + (2 * Half * I) / (Count - 1), 0, R)
                }
            }
            Bound = Hy + 0.01
        }

        const Count = Points.length / 4
        const Hull = {
            Key,
            Points: new Float32Array(Points),
            Count,
            Bound,
            World: new Float32Array(Count * 3)
        }
        Physics.#HullCache.set(Obj, Hull)
        return Hull
    }

    static #GetProfile(V) {
        const Sx = V.EffectiveScaleX
        const Sy = V.EffectiveScaleY
        const Key = `${V.Kind}|${Sx.toFixed(3)}|${Sy.toFixed(3)}`
        const Cached = Physics.#ProfileCache.get(V)
        if (Cached && Cached.Key === Key) return Cached

        const Steps = Physics.#ProfileSteps
        const Wall = Physics.#WallHalf
        const EffH = V.EffectiveHeight
        const Ys = new Float32Array(Steps + 1)
        const Rc = new Float32Array(Steps + 1)
        let MaxR = 0
        for (let I = 0; I <= Steps; I++) {
            const T = I / Steps
            Ys[I] = Wall + T * Math.max(0.01, EffH - Wall * 2)
            Rc[I] = Math.max(0.03, V.RadiusAt(T) * Sx - Wall)
            MaxR = Math.max(MaxR, Rc[I] + Wall)
        }

        const Segs = new Float32Array((Steps + 1) * 4)
        Segs[0] = 0
        Segs[1] = Wall
        Segs[2] = Rc[0]
        Segs[3] = Ys[0]
        for (let I = 0; I < Steps; I++) {
            Segs[(I + 1) * 4] = Rc[I]
            Segs[(I + 1) * 4 + 1] = Ys[I]
            Segs[(I + 1) * 4 + 2] = Rc[I + 1]
            Segs[(I + 1) * 4 + 3] = Ys[I + 1]
        }

        const Profile = { Key, Steps, Ys, Rc, Segs, SegCount: Steps + 1, MaxR }
        Physics.#ProfileCache.set(V, Profile)
        return Profile
    }

    static #InnerRadiusAt(Profile, RelY) {
        const Ys = Profile.Ys
        const Rc = Profile.Rc
        const N = Profile.Steps
        const Wall = Physics.#WallHalf
        if (RelY <= Ys[0]) return Math.max(0.01, Rc[0] - Wall)
        if (RelY >= Ys[N]) return Math.max(0.01, Rc[N] - Wall)
        const F = ((RelY - Ys[0]) / (Ys[N] - Ys[0])) * N
        const I = Math.min(N - 1, Math.floor(F))
        const U = F - I
        return Math.max(0.01, Rc[I] + (Rc[I + 1] - Rc[I]) * U - Wall)
    }

    #MulInvInertia(Inv, X, Y, Z, Out) {
        Out[0] = Inv[0] * X + Inv[1] * Y + Inv[2] * Z
        Out[1] = Inv[3] * X + Inv[4] * Y + Inv[5] * Z
        Out[2] = Inv[6] * X + Inv[7] * Y + Inv[8] * Z
    }

    #UpdateHullWorld(Obj, Hull) {
        const Quat = globalThis.Quat
        const P = Hull.Points
        const W = Hull.World
        const Loc = this.#Loc
        const Rot = this.#Rot
        for (let I = 0; I < Hull.Count; I++) {
            Loc[0] = P[I * 4]
            Loc[1] = P[I * 4 + 1]
            Loc[2] = P[I * 4 + 2]
            Quat.RotateVec(Obj.Orientation, Loc, Rot)
            W[I * 3] = Obj.Position[0] + Rot[0]
            W[I * 3 + 1] = Obj.Position[1] + Rot[1]
            W[I * 3 + 2] = Obj.Position[2] + Rot[2]
        }
    }

    #AddContact(A, B, Px, Py, Pz, Nx, Ny, Nz, Depth, E, Mu, Kx = 0, Ky = 0, Kz = 0) {
        let C = this.#Contacts[this.#ContactCount]
        if (!C) {
            C = {}
            this.#Contacts[this.#ContactCount] = C
        }
        this.#ContactCount++
        C.A = A
        C.B = B
        C.Px = Px
        C.Py = Py
        C.Pz = Pz
        C.Nx = Nx
        C.Ny = Ny
        C.Nz = Nz
        C.Depth = Depth
        C.E = E
        C.Mu = Mu
        C.Kx = Kx
        C.Ky = Ky
        C.Kz = Kz
        C.Jn = 0
        C.Bias = 0
        C.KN = 1
        A.ContactNum = (A.ContactNum ?? 0) + 1
        if (B) B.ContactNum = (B.ContactNum ?? 0) + 1
    }

    #EffectiveMass(C, Dx, Dy, Dz) {
        const T = this.#Tmp
        let K = C.A.InvMass
        let Cx = C.RAy * Dz - C.RAz * Dy
        let Cy = C.RAz * Dx - C.RAx * Dz
        let Cz = C.RAx * Dy - C.RAy * Dx
        this.#MulInvInertia(C.A.InvInertiaWorld, Cx, Cy, Cz, T)
        K += (T[1] * C.RAz - T[2] * C.RAy) * Dx + (T[2] * C.RAx - T[0] * C.RAz) * Dy + (T[0] * C.RAy - T[1] * C.RAx) * Dz
        if (C.B) {
            K += C.B.InvMass
            Cx = C.RBy * Dz - C.RBz * Dy
            Cy = C.RBz * Dx - C.RBx * Dz
            Cz = C.RBx * Dy - C.RBy * Dx
            this.#MulInvInertia(C.B.InvInertiaWorld, Cx, Cy, Cz, T)
            K += (T[1] * C.RBz - T[2] * C.RBy) * Dx + (T[2] * C.RBx - T[0] * C.RBz) * Dy + (T[0] * C.RBy - T[1] * C.RBx) * Dz
        }
        return Math.max(K, 1e-4)
    }

    #RelativeVelocity(C) {
        const A = C.A
        const Va = A.Velocity
        const Wa = A.AngularVelocity
        let X = Va[0] + (Wa[1] * C.RAz - Wa[2] * C.RAy)
        let Y = Va[1] + (Wa[2] * C.RAx - Wa[0] * C.RAz)
        let Z = Va[2] + (Wa[0] * C.RAy - Wa[1] * C.RAx)
        if (C.B) {
            const Vb = C.B.Velocity
            const Wb = C.B.AngularVelocity
            X -= Vb[0] + (Wb[1] * C.RBz - Wb[2] * C.RBy)
            Y -= Vb[1] + (Wb[2] * C.RBx - Wb[0] * C.RBz)
            Z -= Vb[2] + (Wb[0] * C.RBy - Wb[1] * C.RBx)
        } else {
            X -= C.Kx
            Y -= C.Ky
            Z -= C.Kz
        }
        this.#Vel[0] = X
        this.#Vel[1] = Y
        this.#Vel[2] = Z
    }

    #ApplyImpulse(C, Px, Py, Pz) {
        const T = this.#Tmp
        const A = C.A
        A.Velocity[0] += Px * A.InvMass
        A.Velocity[1] += Py * A.InvMass
        A.Velocity[2] += Pz * A.InvMass
        this.#MulInvInertia(A.InvInertiaWorld, C.RAy * Pz - C.RAz * Py, C.RAz * Px - C.RAx * Pz, C.RAx * Py - C.RAy * Px, T)
        A.AngularVelocity[0] += T[0]
        A.AngularVelocity[1] += T[1]
        A.AngularVelocity[2] += T[2]
        if (C.B) {
            const B = C.B
            B.Velocity[0] -= Px * B.InvMass
            B.Velocity[1] -= Py * B.InvMass
            B.Velocity[2] -= Pz * B.InvMass
            this.#MulInvInertia(B.InvInertiaWorld, C.RBy * Pz - C.RBz * Py, C.RBz * Px - C.RBx * Pz, C.RBx * Py - C.RBy * Px, T)
            B.AngularVelocity[0] -= T[0]
            B.AngularVelocity[1] -= T[1]
            B.AngularVelocity[2] -= T[2]
        }
    }

    #PrepareContact(C) {
        const A = C.A
        C.RAx = C.Px - A.Position[0]
        C.RAy = C.Py - A.Position[1]
        C.RAz = C.Pz - A.Position[2]
        if (C.B) {
            C.RBx = C.Px - C.B.Position[0]
            C.RBy = C.Py - C.B.Position[1]
            C.RBz = C.Pz - C.B.Position[2]
        }
        C.KN = this.#EffectiveMass(C, C.Nx, C.Ny, C.Nz)
        this.#RelativeVelocity(C)
        const Vel = this.#Vel
        const Vn = Vel[0] * C.Nx + Vel[1] * C.Ny + Vel[2] * C.Nz
        C.Bias = Vn < -0.35 ? -C.E * Vn : 0
        C.Jn = 0
    }

    #ResolveContact(C) {
        const Vel = this.#Vel
        this.#RelativeVelocity(C)
        const Vn = Vel[0] * C.Nx + Vel[1] * C.Ny + Vel[2] * C.Nz
        let Dj = (C.Bias - Vn) / C.KN
        const NewJn = Math.max(0, C.Jn + Dj)
        Dj = NewJn - C.Jn
        C.Jn = NewJn
        if (Dj !== 0) this.#ApplyImpulse(C, C.Nx * Dj, C.Ny * Dj, C.Nz * Dj)
        if (C.Jn <= 0 || C.Mu <= 0) return

        this.#RelativeVelocity(C)
        const Vn2 = Vel[0] * C.Nx + Vel[1] * C.Ny + Vel[2] * C.Nz
        const Tx = Vel[0] - Vn2 * C.Nx
        const Ty = Vel[1] - Vn2 * C.Ny
        const Tz = Vel[2] - Vn2 * C.Nz
        const Len = Math.hypot(Tx, Ty, Tz)
        if (Len < 1e-6) return
        const Ux = Tx / Len
        const Uy = Ty / Len
        const Uz = Tz / Len
        const Kt = this.#EffectiveMass(C, Ux, Uy, Uz)
        const Jt = Math.min(Len / Kt, C.Mu * C.Jn)
        this.#ApplyImpulse(C, -Ux * Jt, -Uy * Jt, -Uz * Jt)
    }

    #AccumulateCorrection(Obj, Nx, Ny, Nz, Amount) {
        const Corr = Obj.PosCorr
        const X = Nx * Amount
        const Y = Ny * Amount
        const Z = Nz * Amount
        if (Math.abs(X) > Math.abs(Corr[0])) Corr[0] = X
        if (Math.abs(Y) > Math.abs(Corr[1])) Corr[1] = Y
        if (Math.abs(Z) > Math.abs(Corr[2])) Corr[2] = Z
    }

    #CollectSolidContacts(Obj, Hull) {
        const W = Hull.World
        const P = Hull.Points
        const Wall = Physics.#WallHalf

        for (let I = 0; I < Hull.Count; I++) {
            const Wx = W[I * 3]
            const Wy = W[I * 3 + 1]
            const Wz = W[I * 3 + 2]
            const Pr = P[I * 4 + 3]
            if (Wy - Pr < 0) {
                this.#AddContact(Obj, null, Wx, Wy - Pr, Wz, 0, 1, 0, Pr - Wy, 0.14, 0.52)
            }
        }

        for (const V of this.Vessels) {
            if (V.IsDestroyed) continue
            const Profile = Physics.#GetProfile(V)
            const EffH = V.EffectiveHeight
            const Vx = V.Position[0]
            const Vy = V.Position[1]
            const Vz = V.Position[2]
            const CenterDist = Math.hypot(Obj.Position[0] - Vx, Obj.Position[2] - Vz)
            if (CenterDist > Profile.MaxR + Hull.Bound + 0.1) continue
            if (Obj.Position[1] - Hull.Bound > Vy + EffH + 0.2 || Obj.Position[1] + Hull.Bound < Vy - 0.1) continue

            const Capped = V.Sealed || V.HasBalloon
            const CapY = EffH - Wall
            const CapR = Profile.Rc[Profile.Steps]
            const Segs = Profile.Segs

            for (let I = 0; I < Hull.Count; I++) {
                const Wx = W[I * 3]
                const Wy = W[I * 3 + 1]
                const Wz = W[I * 3 + 2]
                const Pr = P[I * 4 + 3]
                const Rx = Wx - Vx
                const Ry = Wy - Vy
                const Rz = Wz - Vz
                if (Ry < -0.1 || Ry > EffH + Pr + 0.2) continue
                const R = Math.hypot(Rx, Rz)

                let BestD2 = Infinity
                let BestCx = 0
                let BestCy = 0
                for (let S = 0; S < Profile.SegCount + (Capped ? 1 : 0); S++) {
                    let Ax
                    let Ay
                    let Bx
                    let By
                    if (S < Profile.SegCount) {
                        Ax = Segs[S * 4]
                        Ay = Segs[S * 4 + 1]
                        Bx = Segs[S * 4 + 2]
                        By = Segs[S * 4 + 3]
                    } else {
                        Ax = 0
                        Ay = CapY
                        Bx = CapR
                        By = CapY
                    }
                    const Dx = Bx - Ax
                    const Dy = By - Ay
                    const L2 = Dx * Dx + Dy * Dy
                    let T = L2 > 1e-9 ? ((R - Ax) * Dx + (Ry - Ay) * Dy) / L2 : 0
                    T = Math.max(0, Math.min(1, T))
                    const Cx = Ax + Dx * T
                    const Cy = Ay + Dy * T
                    const D2 = (R - Cx) * (R - Cx) + (Ry - Cy) * (Ry - Cy)
                    if (D2 < BestD2) {
                        BestD2 = D2
                        BestCx = Cx
                        BestCy = Cy
                    }
                }

                const Reach = Wall + Pr
                if (BestD2 >= Reach * Reach) continue
                const D = Math.sqrt(BestD2)
                let Nr
                let Ny
                if (D > 1e-5) {
                    Nr = (R - BestCx) / D
                    Ny = (Ry - BestCy) / D
                } else {
                    Nr = R < Physics.#InnerRadiusAt(Profile, Ry) + Wall ? -1 : 1
                    Ny = 0
                }
                const Ux = R > 1e-5 ? Rx / R : 1
                const Uz = R > 1e-5 ? Rz / R : 0
                const Nx = Ux * Nr
                const Nz = Uz * Nr
                this.#AddContact(
                    Obj, null,
                    Wx - Nx * Pr, Wy - Ny * Pr, Wz - Nz * Pr,
                    Nx, Ny, Nz,
                    Reach - D, 0.12, 0.45,
                    V.Velocity[0], V.Velocity[1], V.Velocity[2]
                )
            }
        }

        for (const Eq of this.Equipment) {
            if (Eq.Category !== "Heater") continue
            const R = Eq.EffectiveRadius * 0.85
            const Base = Eq.Position[1]
            const Top = Base + Eq.EffectiveHeight
            if (Math.hypot(Obj.Position[0] - Eq.Position[0], Obj.Position[2] - Eq.Position[2]) > R + Hull.Bound + 0.1) continue
            for (let I = 0; I < Hull.Count; I++) {
                const Wx = W[I * 3]
                const Wy = W[I * 3 + 1]
                const Wz = W[I * 3 + 2]
                const Pr = P[I * 4 + 3]
                const Dx = Wx - Eq.Position[0]
                const Dz = Wz - Eq.Position[2]
                const Horiz = Math.hypot(Dx, Dz)
                if (Horiz >= R + Pr || Wy < Base - Pr || Wy > Top + Pr) continue
                const DepthTop = Top + Pr - Wy
                const DepthSide = R + Pr - Horiz
                if (DepthTop <= DepthSide) {
                    this.#AddContact(Obj, null, Wx, Wy - Pr, Wz, 0, 1, 0, DepthTop, 0.1, 0.5)
                } else {
                    const Ux = Horiz > 1e-5 ? Dx / Horiz : 1
                    const Uz = Horiz > 1e-5 ? Dz / Horiz : 0
                    this.#AddContact(Obj, null, Wx - Ux * Pr, Wy, Wz - Uz * Pr, Ux, 0, Uz, DepthSide, 0.1, 0.5)
                }
            }
        }
    }

    #CollectPairContacts(EntryA, EntryB) {
        const A = EntryA.Obj
        const B = EntryB.Obj
        const Ha = EntryA.Hull
        const Hb = EntryB.Hull
        const Dx = A.Position[0] - B.Position[0]
        const Dy = A.Position[1] - B.Position[1]
        const Dz = A.Position[2] - B.Position[2]
        const Reach = Ha.Bound + Hb.Bound
        if (Dx * Dx + Dy * Dy + Dz * Dz > Reach * Reach) return
        const Wa = Ha.World
        const Wb = Hb.World
        let Count = 0
        for (let I = 0; I < Ha.Count; I++) {
            const Ax = Wa[I * 3]
            const Ay = Wa[I * 3 + 1]
            const Az = Wa[I * 3 + 2]
            const Ra = Ha.Points[I * 4 + 3]
            for (let J = 0; J < Hb.Count; J++) {
                const Bx = Wb[J * 3]
                const By = Wb[J * 3 + 1]
                const Bz = Wb[J * 3 + 2]
                const Rb = Hb.Points[J * 4 + 3]
                const Ex = Ax - Bx
                const Ey = Ay - By
                const Ez = Az - Bz
                const SumR = Ra + Rb
                const D2 = Ex * Ex + Ey * Ey + Ez * Ez
                if (D2 >= SumR * SumR) continue
                const D = Math.sqrt(D2)
                let Nx = 0
                let Ny = 1
                let Nz = 0
                if (D > 1e-5) {
                    Nx = Ex / D
                    Ny = Ey / D
                    Nz = Ez / D
                }
                this.#AddContact(A, B, Bx + Nx * Rb, By + Ny * Rb, Bz + Nz * Rb, Nx, Ny, Nz, SumR - D, 0.1, 0.4)
                Count++
                if (Count >= 10) return
            }
        }
    }

    #DetectContainingVessel(Obj, Hull) {
        const W = Hull.World
        let BestId = -1
        let BestCount = 0
        for (const V of this.Vessels) {
            if (V.IsDestroyed) continue
            const Profile = Physics.#GetProfile(V)
            const TopY = V.Position[1] + V.EffectiveHeight + 0.06
            const BotY = V.Position[1]
            let Count = 0
            for (let I = 0; I < Hull.Count; I++) {
                const Wy = W[I * 3 + 1]
                if (Wy < BotY || Wy > TopY) continue
                const Horiz = Math.hypot(W[I * 3] - V.Position[0], W[I * 3 + 2] - V.Position[2])
                if (Horiz < Physics.#InnerRadiusAt(Profile, Wy - V.Position[1]) + 0.02) Count++
            }
            if (Count > BestCount) {
                BestCount = Count
                BestId = V.Id
            }
        }
        Obj.ContainingVesselId = BestId
    }

    #LiquidPass(Obj, Hull, SubDt, ApplyForces) {
        const W = Hull.World
        let BestVessel = null
        let BestInfo = null
        let BestCount = 0

        for (const V of this.Vessels) {
            if (V.IsDestroyed) continue
            const Info = this.#LiquidInfo.get(V.Id)
            if (!Info) continue
            let Count = 0
            for (let I = 0; I < Hull.Count; I++) {
                const Wy = W[I * 3 + 1]
                const Pr = Hull.Points[I * 4 + 3]
                if (Wy - Pr >= Info.Top || Wy + Pr <= Info.Bot) continue
                const Horiz = Math.hypot(W[I * 3] - V.Position[0], W[I * 3 + 2] - V.Position[2])
                if (Horiz < Physics.#InnerRadiusAt(Info.Profile, Wy - V.Position[1])) Count++
            }
            if (Count > BestCount) {
                BestCount = Count
                BestVessel = V
                BestInfo = Info
            }
        }

        if (!BestVessel) {
            Obj.SubmergedVesselId = -1
            Obj.SubmergedFrac = 0
            return
        }

        const V = BestVessel
        const Frac = BestCount / Math.max(1, Hull.Count)
        Obj.SubmergedVesselId = V.Id
        Obj.SubmergedFrac = Frac
        Obj.WetWorldY = BestInfo.Top
        Obj.WetMemory = 1.0

        if (!ApplyForces) return

        const RelX = Obj.Position[0] - V.Position[0]
        const RelZ = Obj.Position[2] - V.Position[2]
        const Horiz = Math.hypot(RelX, RelZ)
        const InnerR = Physics.#InnerRadiusAt(BestInfo.Profile, Obj.Position[1] - V.Position[1])

        const Keep = Math.exp(-4.8 * Frac * SubDt)
        const Rvx = Obj.Velocity[0] - V.Velocity[0]
        const Rvy = Obj.Velocity[1] - V.Velocity[1]
        const Rvz = Obj.Velocity[2] - V.Velocity[2]
        const ImpactSpd = Math.hypot(Rvx, Rvy, Rvz)
        if (ImpactSpd > 2.2) {
            V.ShockLevel = Math.max(V.ShockLevel ?? 0, ImpactSpd * 1.45)
        }
        Obj.Velocity[0] = V.Velocity[0] + Rvx * Keep
        Obj.Velocity[1] = V.Velocity[1] + Rvy * Keep
        Obj.Velocity[2] = V.Velocity[2] + Rvz * Keep

        const AngKeep = Math.exp(-3.2 * Frac * SubDt)
        Obj.AngularVelocity[0] *= AngKeep
        Obj.AngularVelocity[1] *= AngKeep
        Obj.AngularVelocity[2] *= AngKeep

        const SolidDensity = Math.max(0.05, Obj.Density ?? 2.5)
        Obj.Velocity[1] += 9.81 * (BestInfo.Density / SolidDensity) * Frac * SubDt

        if (Math.abs(V.SwirlOmega) > 0.05) {
            const SwirlSpd = V.SwirlOmega * (Math.min(Horiz, InnerR) / Math.max(InnerR, 0.01)) * 0.45
            const TangX = (-RelZ / Math.max(Horiz, 1e-4)) * SwirlSpd
            const TangZ = (RelX / Math.max(Horiz, 1e-4)) * SwirlSpd
            Obj.Velocity[0] += (TangX - Obj.Velocity[0]) * Math.min(1, SubDt * 3.0)
            Obj.Velocity[2] += (TangZ - Obj.Velocity[2]) * Math.min(1, SubDt * 3.0)
            Obj.AngularVelocity[1] += (-V.SwirlOmega * 0.45 - Obj.AngularVelocity[1]) * Math.min(1, SubDt * 3.5)
        }

        if (Math.hypot(Rvx, Rvz) > 0.14 && Math.random() < 20 * SubDt) {
            V.AddRipple(RelX / Math.max(InnerR, 0.01), RelZ / Math.max(InnerR, 0.01), 0.010, this.Time)
        }
    }

    #StepSolidObjects(Dt) {
        const Quat = globalThis.Quat

        this.#LiquidInfo.clear()
        for (const V of this.Vessels) {
            if (V.IsDestroyed) continue
            const Layout = V.GetLayerLayout()
            if (!Layout.HasLiquid) continue
            let Mass = 0
            let Vol = 0
            for (const L of V.Liquids) {
                Mass += (L.Density ?? 1) * L.Volume
                Vol += L.Volume
            }
            this.#LiquidInfo.set(V.Id, {
                Top: V.Position[1] + Layout.LiquidTopT * V.EffectiveHeight,
                Bot: V.Position[1] + Math.max(0.028, Layout.SolidTopT) * V.EffectiveHeight,
                Density: Vol > 0 ? Mass / Vol : 1,
                Profile: Physics.#GetProfile(V)
            })
        }

        const Live = []
        for (const Obj of this.SolidObjects) {
            if (Obj.IsDestroyed) continue
            Obj.PosCorr ??= [0, 0, 0]
            Obj.HoverLift ??= 0
            const Hull = Physics.#GetHull(Obj)
            Quat.TransformInertiaInv(Obj.Orientation, Obj.InvInertiaLocal, Obj.InvInertiaWorld)

            if (Obj.Grabbed) {
                if (Obj.TargetQuat) {
                    Obj.Orientation[0] = Obj.TargetQuat[0]
                    Obj.Orientation[1] = Obj.TargetQuat[1]
                    Obj.Orientation[2] = Obj.TargetQuat[2]
                    Obj.Orientation[3] = Obj.TargetQuat[3]
                }
                Obj.Position[0] = Obj.TargetPos[0]
                Obj.Position[2] = Obj.TargetPos[2]
                Obj.Position[1] = Obj.TargetPos[1] + Obj.HoverLift
                Obj.Velocity[0] = 0
                Obj.Velocity[1] = 0
                Obj.Velocity[2] = 0
                Obj.AngularVelocity[0] = 0
                Obj.AngularVelocity[1] = 0
                Obj.AngularVelocity[2] = 0

                this.#UpdateHullWorld(Obj, Hull)
                let Lowest = Infinity
                let ObjReach = 0
                for (let I = 0; I < Hull.Count; I++) {
                    const Pr = Hull.Points[I * 4 + 3]
                    Lowest = Math.min(Lowest, Hull.World[I * 3 + 1] - Pr)
                    ObjReach = Math.max(ObjReach, Math.hypot(Hull.World[I * 3] - Obj.Position[0], Hull.World[I * 3 + 2] - Obj.Position[2]) + Pr)
                }
                const Offset = Lowest - Obj.Position[1]
                const Wall = Physics.#WallHalf

                const Near = []
                let OverSealed = false
                let OverNarrow = false
                for (const V of this.Vessels) {
                    if (V.IsDestroyed) continue
                    const Horiz = Math.hypot(Obj.Position[0] - V.Position[0], Obj.Position[2] - V.Position[2])
                    if (Horiz > V.EffectiveTopRadius + 0.3) continue
                    const Needed = V.Position[1] + V.EffectiveHeight + 0.14 - Offset - Obj.TargetPos[1]
                    let FloorNeeded = null
                    const Profile = Physics.#GetProfile(V)
                    const OpenR = Profile.Rc[Profile.Steps] - Wall
                    if (Horiz < OpenR) {
                        if (V.Sealed || V.HasBalloon) {
                            OverSealed = true
                        } else {
                            let FloorRel = -1
                            for (let I = Profile.Steps; I >= 0; I--) {
                                if (Profile.Rc[I] - Wall < ObjReach) break
                                FloorRel = Profile.Ys[I]
                            }
                            if (FloorRel >= 0) FloorNeeded = V.Position[1] + FloorRel - Offset - Obj.TargetPos[1]
                            else OverNarrow = true
                        }
                    }
                    Near.push({ V, Horiz, Needed, FloorNeeded })
                }

                let DipCandidate = null
                for (const N of Near) {
                    if (N.FloorNeeded !== null && (!DipCandidate || N.Horiz < DipCandidate.Horiz)) DipCandidate = N
                }
                Obj.DipHint = DipCandidate ? "dip" : OverNarrow ? "narrow" : OverSealed ? "sealed" : ""
                if (DipCandidate) {
                    Obj.DropRange = Math.max(0.05, DipCandidate.Needed - DipCandidate.FloorNeeded)
                    Obj.DropDepth = Math.min(Math.max(0, Obj.DropDepth ?? 0), Obj.DropRange)
                }
                const Drop = Math.max(0, Obj.DropDepth ?? 0)
                const DipV = DipCandidate && Drop > 0.001 ? DipCandidate : null

                let Others = -Infinity
                for (const N of Near) {
                    if (N !== DipV && N.Needed > Others) Others = N.Needed
                }
                let Desired = Math.max(0, Others)
                if (DipV) {
                    const DipLift = Math.min(DipV.Needed, Math.max(DipV.Needed - Drop, DipV.FloorNeeded))
                    const Shrink = Obj.IsElongated ? Math.max(0, (Obj.DipRefLength ?? Obj.EffectiveLength) - Obj.EffectiveLength) : 0
                    Desired = Math.max(DipLift + Shrink, Others)
                } else {
                    Obj.DipRefLength = Obj.EffectiveLength
                }

                Obj.HoverLift += (Desired - Obj.HoverLift) * (1 - Math.exp(-14 * Dt))
                Obj.Position[1] = Obj.TargetPos[1] + Obj.HoverLift
                this.#UpdateHullWorld(Obj, Hull)

                let ClampV = DipV ? DipV.V : null
                if (!ClampV && Obj.DipVesselId > 0) ClampV = this.VesselMap.get(Obj.DipVesselId) ?? null
                Obj.DipVesselId = -1
                if (ClampV && !ClampV.IsDestroyed) {
                    const Profile = Physics.#GetProfile(ClampV)
                    const RimY = ClampV.Position[1] + ClampV.EffectiveHeight
                    const Ax = ClampV.Position[0]
                    const Az = ClampV.Position[2]
                    let LowestNow = Infinity
                    let Overflow = 0
                    for (let I = 0; I < Hull.Count; I++) {
                        const Pr = Hull.Points[I * 4 + 3]
                        const Wy = Hull.World[I * 3 + 1]
                        LowestNow = Math.min(LowestNow, Wy - Pr)
                        if (Wy - Pr >= RimY) continue
                        const Inner = Physics.#InnerRadiusAt(Profile, Wy - ClampV.Position[1])
                        const Reach = Math.hypot(Hull.World[I * 3] - Ax, Hull.World[I * 3 + 2] - Az) + Pr
                        if (Reach - Inner > Overflow) Overflow = Reach - Inner
                    }
                    if (LowestNow < RimY - 0.001) {
                        Obj.DipVesselId = ClampV.Id
                        if (Overflow > 0) {
                            const Dx = Obj.Position[0] - Ax
                            const Dz = Obj.Position[2] - Az
                            const Len = Math.hypot(Dx, Dz)
                            if (Len > 1e-4) {
                                const Pull = Math.min(Overflow, Len)
                                Obj.Position[0] -= (Dx / Len) * Pull
                                Obj.Position[2] -= (Dz / Len) * Pull
                                this.#UpdateHullWorld(Obj, Hull)
                            }
                        }
                    }
                }
                this.#DetectContainingVessel(Obj, Hull)
                this.#LiquidPass(Obj, Hull, Dt, false)
                continue
            }

            Obj.HoverLift = 0
            Obj.DipVesselId = -1
            Obj.DipHint = ""
            Live.push({ Obj, Hull })
        }

        let MaxTravel = 0
        for (const Entry of Live) {
            const Obj = Entry.Obj
            const Spd = Math.hypot(Obj.Velocity[0], Obj.Velocity[1], Obj.Velocity[2])
            if (Spd > 6) {
                const Scale = 6 / Spd
                Obj.Velocity[0] *= Scale
                Obj.Velocity[1] *= Scale
                Obj.Velocity[2] *= Scale
            }
            const AngSpd = Math.hypot(Obj.AngularVelocity[0], Obj.AngularVelocity[1], Obj.AngularVelocity[2])
            if (AngSpd > 20) {
                const Scale = 20 / AngSpd
                Obj.AngularVelocity[0] *= Scale
                Obj.AngularVelocity[1] *= Scale
                Obj.AngularVelocity[2] *= Scale
            }
            const Travel = (Math.min(Spd, 6) + Math.min(AngSpd, 20) * Entry.Hull.Bound + 1.5) * Dt
            if (Travel > MaxTravel) MaxTravel = Travel
        }
        const SubSteps = Math.max(4, Math.min(14, Math.ceil(MaxTravel / 0.035)))
        const SubDt = Dt / SubSteps

        for (let S = 0; S < SubSteps && Live.length > 0; S++) {
            this.#ContactCount = 0

            for (const Entry of Live) {
                const Obj = Entry.Obj
                Quat.TransformInertiaInv(Obj.Orientation, Obj.InvInertiaLocal, Obj.InvInertiaWorld)
                Obj.Velocity[1] -= 9.81 * SubDt
                Obj.Velocity[0] *= Math.exp(-0.08 * SubDt)
                Obj.Velocity[2] *= Math.exp(-0.08 * SubDt)
                Obj.AngularVelocity[0] *= Math.exp(-0.2 * SubDt)
                Obj.AngularVelocity[1] *= Math.exp(-0.2 * SubDt)
                Obj.AngularVelocity[2] *= Math.exp(-0.2 * SubDt)
                Obj.ContactNum = 0
                Obj.PosCorr[0] = 0
                Obj.PosCorr[1] = 0
                Obj.PosCorr[2] = 0
                this.#UpdateHullWorld(Obj, Entry.Hull)
            }

            for (const Entry of Live) this.#CollectSolidContacts(Entry.Obj, Entry.Hull)
            for (let I = 0; I < Live.length; I++) {
                for (let J = I + 1; J < Live.length; J++) {
                    this.#CollectPairContacts(Live[I], Live[J])
                }
            }

            for (let I = 0; I < this.#ContactCount; I++) this.#PrepareContact(this.#Contacts[I])
            for (let Iter = 0; Iter < 8; Iter++) {
                for (let I = 0; I < this.#ContactCount; I++) this.#ResolveContact(this.#Contacts[I])
            }

            for (let I = 0; I < this.#ContactCount; I++) {
                const C = this.#Contacts[I]
                const Push = Math.max(0, C.Depth - 0.004) * 0.7
                if (Push <= 0) continue
                const Share = C.B ? 0.5 : 1
                this.#AccumulateCorrection(C.A, C.Nx, C.Ny, C.Nz, Push * Share)
                if (C.B) this.#AccumulateCorrection(C.B, -C.Nx, -C.Ny, -C.Nz, Push * Share)
            }

            for (const Entry of Live) {
                const Obj = Entry.Obj
                const Corr = Obj.PosCorr
                Obj.Position[0] += Math.max(-0.08, Math.min(0.08, Corr[0]))
                Obj.Position[1] += Math.max(-0.08, Math.min(0.08, Corr[1]))
                Obj.Position[2] += Math.max(-0.08, Math.min(0.08, Corr[2]))

                this.#UpdateHullWorld(Obj, Entry.Hull)
                this.#DetectContainingVessel(Obj, Entry.Hull)
                this.#LiquidPass(Obj, Entry.Hull, SubDt, true)

                if (Obj.ContactNum > 0 && Obj.SubmergedVesselId === -1) {
                    const Lin = Math.hypot(Obj.Velocity[0], Obj.Velocity[1], Obj.Velocity[2])
                    const Ang = Math.hypot(Obj.AngularVelocity[0], Obj.AngularVelocity[1], Obj.AngularVelocity[2])
                    if (Lin < 0.05 && Ang < 0.12) {
                        Obj.Velocity[0] = 0
                        Obj.Velocity[1] = 0
                        Obj.Velocity[2] = 0
                        Obj.AngularVelocity[0] = 0
                        Obj.AngularVelocity[1] = 0
                        Obj.AngularVelocity[2] = 0
                    } else {
                        const Roll = Math.exp(-1.5 * SubDt)
                        Obj.AngularVelocity[0] *= Roll
                        Obj.AngularVelocity[1] *= Roll
                        Obj.AngularVelocity[2] *= Roll
                    }
                }

                Obj.Position[0] += Obj.Velocity[0] * SubDt
                Obj.Position[1] += Obj.Velocity[1] * SubDt
                Obj.Position[2] += Obj.Velocity[2] * SubDt
                Quat.Integrate(Obj.Orientation, Obj.AngularVelocity, SubDt, Obj.Orientation)

                Obj.Position[0] = Math.max(-5.9, Math.min(5.9, Obj.Position[0]))
                Obj.Position[2] = Math.max(-2.3, Math.min(2.3, Obj.Position[2]))
                if (Obj.Position[1] < -0.5) {
                    Obj.Position[1] = 0.6
                    Obj.Velocity[1] = 0
                }
            }
        }

        for (const Obj of this.SolidObjects) {
            Obj.Highlight = Math.max(0, Obj.Highlight - Dt * 4)
            if (Obj.IgniteTimer > 0) Obj.IgniteTimer = Math.max(0, Obj.IgniteTimer - Dt)
            Obj.WetMemory = Math.max(0, Obj.WetMemory - Dt * 0.08)

            const Hull = Physics.#GetHull(Obj)
            let Heated = false
            for (const Eq of this.Equipment) {
                if (!Eq.Active || Eq.Category !== "Heater") continue
                const MaxFlameY = Eq.Position[1] + Eq.EffectiveHeight + (Eq.IsStirrer ? 0.35 : 1.05)
                const MinFlameY = Eq.Position[1] + 0.05
                for (let I = 0; I < Hull.Count; I++) {
                    const Wx = Hull.World[I * 3]
                    const Wy = Hull.World[I * 3 + 1]
                    const Wz = Hull.World[I * 3 + 2]
                    const D = Math.hypot(Wx - Eq.Position[0], Wz - Eq.Position[2])
                    if (D < Eq.EffectiveRadius + 0.38 && Wy >= MinFlameY && Wy <= MaxFlameY) {
                        Heated = true
                        if (!Obj.Burning && !Obj.BurnEnd) {
                            Obj.BurnEnd = Hull.Points[I * 4 + 1] >= 0 ? 1 : -1
                        }
                        Obj.Temperature += (Eq.TargetTemp - Obj.Temperature) * Math.min(1, 0.55 * Eq.HeatRate * Dt)
                        break
                    }
                }
            }

            const HostId = Obj.SubmergedVesselId !== -1 ? Obj.SubmergedVesselId : Obj.ContainingVesselId
            const HostV = HostId !== -1 ? this.VesselMap.get(HostId) : null
            if (HostV && !HostV.IsDestroyed) {
                const Diff = HostV.Temperature - Obj.Temperature
                Obj.Temperature += Diff * Math.min(1, Dt * 1.8)
                if (Obj.Temperature > HostV.Temperature) {
                    HostV.Temperature += (Obj.Temperature - HostV.Temperature) * Math.min(1, Dt * 0.25)
                }
            } else if (!Heated && !Obj.Burning) {
                Obj.Temperature += (this.AmbientTemperature - Obj.Temperature) * Math.min(1, Dt * 0.25)
            }
        }
    }

    #UpdatePourCandidate(Dt) {
        const Session = this.PourSession
        if (Session) {
            if (Session.Source.IsDestroyed || Session.Target.IsDestroyed || Session.Source.Grabbed) this.CancelPour()
            this.PourCandidate = null
            return
        }

        const Prev = this.PourCandidate
        if (Prev && !Prev.Source.Grabbed) {
            this.PourCandidate = null
            if (Prev.Ready && !Prev.Source.IsDestroyed && !Prev.Target.IsDestroyed) this.StartPour(Prev.Source, Prev.Target)
            return
        }

        let Source = null
        for (const V of this.Vessels) {
            if (V.Grabbed && !V.IsDestroyed && !V.IsSeparatory) {
                if (V.IsFunnel && !V.HasFilter) continue
                Source = V
                break
            }
        }
        if (!Source || Source.Sealed || Source.HasBalloon || (Source.TotalVolume <= 0.05 && Source.TotalGasVolume <= 0.05)) {
            this.PourCandidate = null
            return
        }

        let Target = null
        let Best = Infinity
        for (const V of this.Vessels) {
            if (V === Source || V.IsDestroyed || V.Grabbed || V.Sealed || V.HasBalloon) continue
            const D = Math.hypot(V.Position[0] - Source.Position[0], V.Position[2] - Source.Position[2])
            const Reach = Source.EffectiveTopRadius + V.EffectiveTopRadius + 0.25
            if (D < Reach && D < Best) {
                Best = D
                Target = V
            }
        }
        if (!Target) {
            this.PourCandidate = null
            return
        }

        let Candidate = this.PourCandidate
        if (!Candidate || Candidate.Source !== Source || Candidate.Target !== Target) {
            this.PourCandidate = {
                Source,
                Target,
                Time: 0,
                Progress: 0,
                Ready: false,
                AnchorX: Source.TargetPos[0],
                AnchorZ: Source.TargetPos[2]
            }
            return
        }

        if (Math.hypot(Source.TargetPos[0] - Candidate.AnchorX, Source.TargetPos[2] - Candidate.AnchorZ) > 0.08) {
            Candidate.AnchorX = Source.TargetPos[0]
            Candidate.AnchorZ = Source.TargetPos[2]
            Candidate.Time = 0
        } else {
            Candidate.Time += Dt
        }
        Candidate.Ready = Candidate.Time >= Physics.#PourHold
        Candidate.Progress = Math.min(1, Candidate.Time / Physics.#PourHold)
    }

    #RetainedVolume(V, Theta) {
        if (Theta <= 0.001) return Infinity
        if (Theta >= 3.0) return 0
        const Sx = V.EffectiveScaleX
        const H = Math.max(0.05, V.EffectiveHeight)
        const RTop = V.RadiusAt(1) * Sx
        const D = -Math.sin(Theta) * RTop + Math.cos(Theta) * H
        return V.VolumeUnderPlane(Theta, D)
    }

    #TransferLiquid(Layer, Dest, Amt) {
        const Chem = globalThis.Chemicals[Layer.Kind]
        if (!Chem || Amt <= 0) return 0
        const Chemistry = this.Chemistry
        const Fraction = Amt / Math.max(Layer.Volume, 1e-4)
        let Added = 0
        if (Chemistry.Aqueous.has(Layer.Kind)) {
            Added = Chemistry.AddChemical(Dest, globalThis.Chemicals[Chemistry.Water], Amt)
            if (Added <= 0) return 0
            const DestLayer = Dest.Liquids.find(L => Chemistry.Aqueous.has(L.Kind))
            if (DestLayer && Layer.Parts) {
                if (!DestLayer.Parts) DestLayer.Parts = {}
                DestLayer.Parts.Water = Math.max(0, (DestLayer.Parts.Water || 0) - Added)
                let PartSum = 0
                for (const K in Layer.Parts) PartSum += Layer.Parts[K]
                for (const K in Layer.Parts) {
                    const Moved = (Layer.Parts[K] / Math.max(0.01, PartSum)) * Added
                    Layer.Parts[K] = Math.max(0, Layer.Parts[K] - Moved)
                    DestLayer.Parts[K] = (DestLayer.Parts[K] || 0) + Moved
                }
            }
            if (DestLayer && Layer.Ions) {
                if (!DestLayer.Ions) DestLayer.Ions = {}
                for (const Key in Layer.Ions) {
                    const Moved = Layer.Ions[Key] * Fraction * (Added / Amt)
                    Layer.Ions[Key] -= Moved
                    DestLayer.Ions[Key] = (DestLayer.Ions[Key] || 0) + Moved
                }
                Chemistry.UpdateAqueousAppearance(DestLayer)
            }
            Layer.Volume -= Added
            Chemistry.UpdateAqueousAppearance(Layer)
        } else {
            Added = Chemistry.AddChemical(Dest, Chem, Amt)
            Layer.Volume -= Added
        }
        return Added
    }

    #StepPourSession(Dt) {
        this.PourStreams.length = 0
        const Session = this.PourSession
        if (!Session) return
        const Source = Session.Source
        const Target = Session.Target
        if (Source.IsDestroyed || Target.IsDestroyed) {
            this.CancelPour()
            return
        }
        Session.Age += Dt
        Session.Flow = 0
        let Dest = Target
        if (Target.IsFunnel && !Target.HasFilter) Dest = this.FunnelDestination(Target) ?? Target
        Session.Dest = Dest
        if (Source.Sealed || Source.HasBalloon || Dest.Sealed || Dest.HasBalloon) return

        const Dir = Session.Dir
        const Theta = Math.max(0, Source.Tilt * Dir)
        if (Theta < 0.03 || Session.Age < 0.35 || Session.Level < 0.01) return

        if (Session.LiquidOnly && Source.Liquids.length === 0) {
            Session.Level = 0
            Session.AutoPour = false
            Session.TargetAmount = null
            Session.StopReason = "LiquidFinished"
            Source.TargetTilt = 0
            return
        }

        if (Dest.RemainingCapacity <= 0.05 && (Source.Liquids.length > 0 || Source.Solids.length > 0)) {
            Session.Level = 0
            Session.AutoPour = false
            Session.TargetAmount = null
            Session.StopReason = "TargetFull"
            Source.TargetTilt = 0
            return
        }

        const EffH = Source.EffectiveHeight
        const Pivot = EffH * 0.45
        const Lx = Dir * Source.EffectiveTopRadius
        const C = Math.cos(Source.Tilt)
        const S = Math.sin(Source.Tilt)
        const LipX = Source.Position[0] + C * Lx + S * EffH - S * Pivot
        const LipY = Source.Position[1] + Pivot * (1 - C) - S * Lx + C * EffH

        const DestVolBefore = Dest.TotalVolume
        let Amt = 0
        let R = 0.6
        let G = 0.85
        let B = 0.98
        let IsSolid = false
        let IsGas = false
        const Room = Dest.RemainingCapacity
        const DoseRemaining = Session.TargetAmount != null ? Math.max(0, Session.DoseTargetEnd - Session.Poured) : Infinity

        if (Source.Liquids.length > 0) {
            const Layout = Source.GetLayerLayout()
            const Top = Layout.LiquidLayers[Layout.LiquidLayers.length - 1].Liquid
            const Excess = Source.TotalVolume - this.#RetainedVolume(Source, Theta)
            if (Excess > 0.01 && Room > 0.02 && DoseRemaining > 0.005) {
                const Want = Math.min(Dt * Session.Level * 38, Excess, Top.Volume, Room, DoseRemaining)
                R = Top.R
                G = Top.G
                B = Top.B
                Amt = this.#TransferLiquid(Top, Dest, Want)
                if (Top.Volume <= 0.005) {
                    const Index = Source.Liquids.indexOf(Top)
                    if (Index !== -1) Source.Liquids.splice(Index, 1)
                }
            }
        } else if (!Session.LiquidOnly && Source.Solids.length > 0) {
            const Top = Source.Solids[Source.Solids.length - 1]
            const BetaP = Math.max(0, (Source.PowderBeta ?? 0) * Dir)
            const Excess = Source.TotalSolidVolume - this.#RetainedVolume(Source, BetaP)
            if (Excess > 0.04 && Room > 0.02 && DoseRemaining > 0.005) {
                const Want = Math.min(Dt * Session.Level * 25, Excess, Top.Volume, Room, DoseRemaining)
                R = Top.R
                G = Top.G
                B = Top.B
                IsSolid = true
                const Chem = globalThis.Chemicals[Top.Kind]
                if (Chem) {
                    Amt = this.Chemistry.AddChemical(Dest, Chem, Want)
                } else if (Top.CustomFormula) {
                    this.Chemistry.AddSolidProduct(Dest, Top.CustomFormula, Want / 3.2, Top.R, Top.G, Top.B, Top.Roughness, Top.Metallic, Top.Kind)
                    Amt = Want
                }
                Top.Volume -= Amt
                if (Amt > 0) this.Chemistry.StirVessel(Dest, Dt * 3.5)
                if (Top.Volume <= 0.005) {
                    const Index = Source.Solids.indexOf(Top)
                    if (Index !== -1) Source.Solids.splice(Index, 1)
                }
            }
        }

        if (Amt <= 0.001 && !Session.LiquidOnly && Source.Gases.length > 0 && Theta > 0.9) {
            const Top = Source.Gases[Source.Gases.length - 1]
            const Want = Math.min(Top.Volume, 40 * Dt * Session.Level * Math.min(1, (Theta - 0.9) / 0.5))
            const Added = this.Chemistry.AddGas(Dest, Top.Kind, Want)
            if (Added > 0) {
                Top.Volume -= Added
                Amt = Added
                R = Top.R
                G = Top.G
                B = Top.B
                IsGas = true
                IsSolid = false
                if (Top.Volume <= 0.005) {
                    const Index = Source.Gases.indexOf(Top)
                    if (Index !== -1) Source.Gases.splice(Index, 1)
                }
            }
        }

        if (Session.LiquidOnly && Source.Liquids.length === 0) {
            Session.Level = 0
            Session.AutoPour = false
            Session.TargetAmount = null
            Session.StopReason = "LiquidFinished"
            Source.TargetTilt = 0
        }

        if (Amt <= 0.001) return

        if (!IsGas) {
            const Weight = IsSolid ? 0.35 : 1
            const MovedHeat = Amt * Weight
            const DestHeat = DestVolBefore * (Dest.Solids.length && !Dest.Liquids.length ? 0.35 : 1)
            const Mixed = (Dest.Temperature * DestHeat + Source.Temperature * MovedHeat) / Math.max(0.01, DestHeat + MovedHeat)
            Dest.Temperature = Mixed
            Dest.PrevTemperature = Mixed
        }

        Session.Poured += Amt
        Session.Flow = Amt / Math.max(Dt, 1e-4)

        if (Session.TargetAmount != null && Session.Poured >= Session.DoseTargetEnd - 0.01) {
            Session.Level = 0
            Session.AutoPour = false
            Session.TargetAmount = null
            Session.StopReason = "DoseReached"
            Source.TargetTilt = 0
        }

        const DestLayout = Dest.GetLayerLayout()
        const SurfaceT = DestLayout.SurfaceTopT ?? (DestLayout.HasLiquid ? DestLayout.LiquidTopT : Math.max(0.05, DestLayout.SolidTopT))
        const ToX = Target.IsFunnel ? Target.Position[0] : LipX
        const ToY = Target.IsFunnel
            ? Target.Position[1] + Target.EffectiveHeight * 0.8
            : Dest.Position[1] + Math.max(0.08, SurfaceT) * Dest.EffectiveHeight
        const ToZ = Target.Position[2]
        const Color = [Math.round(R * 255), Math.round(G * 255), Math.round(B * 255)]

        this.PourStreams.push({
            FromX: LipX,
            FromY: LipY,
            FromZ: Source.Position[2],
            ToX,
            ToY,
            ToZ,
            Color,
            IsSolid,
            IsGas
        })
        this.Particles.EmitPourStream([LipX, LipY, Source.Position[2]], [ToX, ToY, ToZ], Color, IsSolid, IsGas, Dt)

        if (!IsGas && Dest.TotalLiquidVolume > 0.05) {
            Dest.SloshVx += Dir * 0.65 * Dt
            if (Math.random() < 11 * Dt) {
                const Norm = Math.max(Dest.EffectiveTopRadius, 0.1)
                const RippleX = Math.max(-0.8, Math.min(0.8, (LipX - Dest.Position[0]) / Norm))
                Dest.AddRipple(RippleX, 0, 0.013, this.Time)
            }
        }
        Dest.Highlight = 0.65
    }

    FunnelDestination(Funnel) {
        if (Funnel.ParentVessel && !Funnel.ParentVessel.IsDestroyed) return Funnel.ParentVessel
        let Best = null
        let BestDist = Infinity
        for (const Other of this.Vessels) {
            if (Other === Funnel || Other.IsFunnel || Other.IsDestroyed || Other.Position[1] >= Funnel.Position[1] - 0.02) continue
            const D = Math.hypot(Other.Position[0] - Funnel.Position[0], Other.Position[2] - Funnel.Position[2])
            if (D < Other.EffectiveTopRadius + 0.18 && D < BestDist) {
                BestDist = D
                Best = Other
            }
        }
        return Best
    }

    #DetachLiquid(Layer, Amt) {
        const Take = Math.min(Amt, Layer.Volume)
        if (Take <= 0) return null
        const Fraction = Take / Math.max(Layer.Volume, 1e-4)
        const Packet = { Kind: Layer.Kind, Volume: Take, Parts: null, Ions: null, Temp: this.AmbientTemperature }
        if (Layer.Parts) {
            Packet.Parts = {}
            for (const Key in Layer.Parts) {
                const Moved = Layer.Parts[Key] * Fraction
                Layer.Parts[Key] -= Moved
                Packet.Parts[Key] = Moved
            }
        }
        if (Layer.Ions) {
            Packet.Ions = {}
            for (const Key in Layer.Ions) {
                const Moved = Layer.Ions[Key] * Fraction
                Layer.Ions[Key] -= Moved
                Packet.Ions[Key] = Moved
            }
        }
        Layer.Volume -= Take
        return Packet
    }

    #AttachLiquid(Dest, Packet) {
        const Chem = globalThis.Chemicals[Packet.Kind]
        if (!Chem) return 0
        const Chemistry = this.Chemistry
        if (!Chemistry.Aqueous.has(Packet.Kind)) return Chemistry.AddChemical(Dest, Chem, Packet.Volume)
        const Added = Chemistry.AddChemical(Dest, globalThis.Chemicals[Chemistry.Water], Packet.Volume)
        if (Added <= 0) return 0
        const DestLayer = Dest.Liquids.find(L => Chemistry.Aqueous.has(L.Kind))
        if (!DestLayer) return Added
        const Ratio = Added / Packet.Volume
        if (Packet.Parts) {
            if (!DestLayer.Parts) DestLayer.Parts = {}
            DestLayer.Parts.Water = Math.max(0, (DestLayer.Parts.Water || 0) - Added)
            for (const Key in Packet.Parts) DestLayer.Parts[Key] = (DestLayer.Parts[Key] || 0) + Packet.Parts[Key] * Ratio
        }
        if (Packet.Ions) {
            if (!DestLayer.Ions) DestLayer.Ions = {}
            for (const Key in Packet.Ions) DestLayer.Ions[Key] = (DestLayer.Ions[Key] || 0) + Packet.Ions[Key] * Ratio
        }
        Chemistry.UpdateAqueousAppearance(DestLayer)
        return Added
    }

    LandValveDrop(Drop) {
        const Dest = Drop.DestId >= 0 ? this.VesselMap.get(Drop.DestId) : null
        if (!Dest || Dest.IsDestroyed || Dest.Sealed || Dest.HasBalloon) return
        const VolBefore = Dest.TotalVolume
        const Added = this.#AttachLiquid(Dest, Drop.Packet)
        if (Added <= 0.0001) return
        const SourceTemp = Drop.Packet.Temp ?? this.AmbientTemperature
        Dest.Temperature = (Dest.Temperature * VolBefore + SourceTemp * Added) / Math.max(0.01, VolBefore + Added)
        Dest.PrevTemperature = Dest.Temperature
        if (Dest.TotalLiquidVolume > 0.05) {
            const Layout = Dest.GetLayerLayout()
            const SurfaceT = Layout.HasLiquid ? Layout.LiquidTopT : 0.05
            const SurfR = Math.max(0.05, Dest.RadiusAt(Math.min(1, SurfaceT)) * Dest.EffectiveScaleX)
            Dest.AddRipple(
                (Drop.X - Dest.Position[0]) / SurfR,
                (Drop.Z - Dest.Position[2]) / SurfR,
                Math.min(0.02, 0.007 + Math.sqrt(Drop.Packet.Volume) * 0.006),
                this.Time
            )
        }
        Dest.Highlight = Math.max(Dest.Highlight, 0.35)
    }

    #FindValveTarget(V, Tip) {
        let Best = null
        let BestTop = -Infinity
        for (const T of this.Vessels) {
            if (T === V || T.IsDestroyed || T.Sealed || T.HasBalloon) continue
            const Dist = Math.hypot(T.Position[0] - Tip[0], T.Position[2] - Tip[2])
            if (Dist >= T.EffectiveTopRadius * 0.92 || T.Position[1] >= Tip[1] - 0.05) continue
            const Top = T.Position[1] + T.EffectiveHeight
            if (Top > BestTop) {
                BestTop = Top
                Best = T
            }
        }
        if (!Best) return null
        const Bypass = Best.IsFunnel && !Best.HasFilter
        const Dest = Bypass ? (this.FunnelDestination(Best) ?? Best) : Best
        const Layout = Dest.GetLayerLayout()
        const SurfaceT = Layout.SurfaceTopT ?? (Layout.HasLiquid ? Layout.LiquidTopT : Math.max(0.03, Layout.SolidTopT))
        return { Dest, LandY: Math.min(Tip[1] - 0.02, Dest.Position[1] + SurfaceT * Dest.EffectiveHeight) }
    }

    #EmitValveDrop(V, Tip, Target, Ml, Radius, Stream) {
        const Particles = this.Particles
        if (!Particles || Particles.PourDrops.length > 560) return
        const Layout = V.GetLayerLayout()
        if (!Layout.HasLiquid) return
        const Layer = Layout.LiquidLayers[0].Liquid
        const Color = [Layer.R, Layer.G, Layer.B]
        const Packet = this.#DetachLiquid(Layer, Ml)
        if (!Packet) return
        Packet.Temp = V.Temperature
        if (Layer.Volume <= 0.005) {
            const Index = V.Liquids.indexOf(Layer)
            if (Index !== -1) V.Liquids.splice(Index, 1)
        }
        V.DispensedMl += Packet.Volume
        if (!Stream) V.DropCount += 1
        const Jx = Stream ? (Math.random() - 0.5) * 0.008 : 0
        const Jz = Stream ? (Math.random() - 0.5) * 0.008 : 0
        const Y = Tip[1] - (Stream ? Math.random() * 0.06 : 0)
        Particles.EmitValveDrop(Tip[0] + Jx, Y, Tip[2] + Jz, Color, Radius, Packet, Target ? Target.Dest.Id : -1, Target ? Target.LandY : 0.02)
    }

    #StepSeparatory(Dt) {
        for (const V of this.Vessels) {
            if (V.IsDestroyed || !V.IsSeparatory) continue
            V.ValveVisual += (V.Valve - V.ValveVisual) * Math.min(1, Dt * 16)
            V.ValveRate = 0
            V.ValveFlow = 0
            V.DropGap = Math.max(0, V.DropGap - Dt)
            const Layout = V.GetLayerLayout()
            if (V.Grabbed || V.Sealed || V.HasBalloon || !Layout.HasLiquid) {
                V.DripAcc = 0
                V.DropQueue = 0
                continue
            }
            const Fill = Math.min(1, V.TotalLiquidVolume / Math.max(1, V.EffectiveCapacity))
            const Head = 0.65 + 0.45 * Fill
            let Drops = 0
            let Stream = 0
            if (V.Valve > 0.02) {
                if (V.Valve <= 0.5) {
                    V.ValveRate = (0.35 + 11 * Math.pow(V.Valve / 0.5, 2)) * Head
                    V.ValveFlow = V.ValveRate * Physics.#DropMl
                    V.DripAcc += V.ValveRate * Dt
                    Drops = Math.floor(V.DripAcc)
                    V.DripAcc -= Drops
                } else {
                    V.ValveFlow = (0.6 + 13 * Math.pow((V.Valve - 0.5) / 0.5, 2)) * Head
                    Stream = V.ValveFlow * Dt
                    V.DripAcc = 0
                }
            } else {
                V.DripAcc = 0
            }
            if (V.DropQueue > 0 && V.DropGap <= 0) {
                Drops += 1
                V.DropQueue -= 1
                V.DropGap = 0.14
            }
            Drops = Math.min(Drops, 3)
            if (Drops === 0 && Stream <= 0.0005) continue
            const Tip = [V.Position[0], V.Position[1] + 0.02 * V.EffectiveScaleY, V.Position[2]]
            const Target = this.#FindValveTarget(V, Tip)
            for (let N = 0; N < Drops; N++) this.#EmitValveDrop(V, Tip, Target, Physics.#DropMl, 0.034, false)
            if (Stream > 0.0005) {
                const Parts = Math.max(1, Math.min(4, Math.round(Stream / 0.08)))
                for (let N = 0; N < Parts; N++) this.#EmitValveDrop(V, Tip, Target, Stream / Parts, 0.024, true)
            }
        }
    }

    #StepFiltration(Dt) {
        for (const V of this.Vessels) {
            if (V.IsDestroyed || !V.IsFunnel || !V.HasFilter) continue
            if (V.Grabbed || V.Sealed || V.HasBalloon || V.Liquids.length === 0) {
                V.FilterAcc = 0
                continue
            }
            const Dest = this.FunnelDestination(V)
            if (!Dest || Dest.IsDestroyed || Dest.Sealed || Dest.HasBalloon || Dest.RemainingCapacity <= 0.05) {
                V.FilterAcc = 0
                continue
            }
            const CakeResist = 1 / (1 + V.TotalSolidVolume * 0.06)
            const BaseRate = V.IsFilter ? 14.0 : 10.5
            const Flow = Math.min(Dest.RemainingCapacity, V.TotalLiquidVolume, BaseRate * CakeResist * Dt)
            if (Flow <= 0.0005) continue
            const Tip = [V.Position[0], V.Position[1] + 0.02 * V.EffectiveScaleY, V.Position[2]]
            const Layout = Dest.GetLayerLayout()
            const SurfaceT = Layout.SurfaceTopT ?? (Layout.HasLiquid ? Layout.LiquidTopT : Math.max(0.03, Layout.SolidTopT))
            const Target = { Dest, LandY: Math.min(Tip[1] - 0.02, Dest.Position[1] + SurfaceT * Dest.EffectiveHeight) }
            const DropMl = 0.25
            V.FilterAcc += Flow
            let Emitted = 0
            while (V.FilterAcc >= DropMl && Emitted < 4 && V.Liquids.length > 0) {
                V.FilterAcc -= DropMl
                this.#EmitValveDrop(V, Tip, Target, Math.min(DropMl, V.TotalLiquidVolume), 0.028, true)
                Emitted++
            }
        }
    }

    #StepEffects(Dt) {
        this.Particles.Step(Dt)
    }

    Step(Dt) {
        const ScaledDt = Math.min(Math.max(Dt * this.TimeScale, 0), 0.05)
        if (ScaledDt <= 0) return
        this.Time += ScaledDt
        this.#StepEquipment(ScaledDt)
        this.#UpdatePourCandidate(ScaledDt)
        this.#StepVessels(ScaledDt)
        this.#StepSolidObjects(ScaledDt)
        this.#StepPourSession(ScaledDt)
        this.#StepSeparatory(ScaledDt)
        this.#StepFiltration(ScaledDt)
        this.#StepEffects(ScaledDt)
        this.Chemistry.Tick(ScaledDt)
    }
}