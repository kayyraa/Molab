globalThis.Physics = class Physics {
    Time = 0
    Vessels = []
    VesselMap = new Map()
    Equipment = []
    EquipmentMap = new Map()
    Connectors = []
    PourStreams = []
    Particles = null
    AmbientTemperature = 22
    AirComposition = "Normal"
    ExplosionsEnabled = true
    TimeScale = 1.0

    constructor() {
        this.Chemistry = new globalThis.Chemistry(this)
        this.Particles = new globalThis.ParticleSystem(this)
    }

    get Bubbles() { return this.Particles.Bubbles }
    get Sparks() { return this.Particles.Sparks }

    AddVessel(Spec, Position = [0, 0, 0]) {
        const Item = Spec instanceof globalThis.Vessel ? Spec : new globalThis.Vessel(Spec)
        Item.Position[0] = Position[0]
        Item.Position[1] = Position[1]
        Item.Position[2] = Position[2]
        Item.TargetPos = [Position[0], Position[1], Position[2]]
        Item.Temperature = this.AmbientTemperature
        Item.PrevTemperature = this.AmbientTemperature
        Item.ParentVessel = null
        Item.ParentSupport = null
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
        VesselA.Sealed = true
        VesselB.Sealed = true
        return Conn
    }

    RemoveVessel(Vessel) {
        const Index = this.Vessels.indexOf(Vessel)
        if (Index !== -1) this.Vessels.splice(Index, 1)
        this.VesselMap.delete(Vessel.Id)
        this.Connectors = this.Connectors.filter(C => C.VesselAId !== Vessel.Id && C.VesselBId !== Vessel.Id)
        for (const Other of this.Vessels) {
            if (Other.ParentVessel === Vessel) Other.ParentVessel = null
        }
        Vessel.Destroy()
    }

    RemoveEquipment(Item) {
        const Index = this.Equipment.indexOf(Item)
        if (Index !== -1) this.Equipment.splice(Index, 1)
        this.EquipmentMap.delete(Item.Id)
        for (const V of this.Vessels) {
            if (V.ParentSupport === Item) V.ParentSupport = null
        }
        Item.Destroy()
    }

    RemoveConnector(Conn) {
        const Index = this.Connectors.indexOf(Conn)
        if (Index !== -1) this.Connectors.splice(Index, 1)
    }

    Clear() {
        this.Particles.Clear()
        this.PourStreams.length = 0
        this.Connectors.length = 0
        for (const Item of [...this.Vessels]) Item.Destroy()
        for (const Item of [...this.Equipment]) Item.Destroy()
        this.Vessels.length = 0
        this.VesselMap.clear()
        this.Equipment.length = 0
        this.EquipmentMap.clear()
        this.Chemistry.ActiveEquation = ""
        this.Chemistry.EquationTimer = 0
        this.Chemistry.ReactionHistory.length = 0
    }

    Pour(Compound, Vessel, VolumeMl = 2.5) {
        let Destination = Vessel
        if (Vessel.IsFunnel) {
            if (Vessel.ParentVessel && !Vessel.ParentVessel.IsDestroyed) {
                Destination = Vessel.ParentVessel
            } else if (Vessel.ParentSupport) {
                const Underneath = this.Vessels.find(Other =>
                    Other !== Vessel && !Other.IsFunnel && !Other.IsDestroyed &&
                    Math.hypot(Other.Position[0] - Vessel.Position[0], Other.Position[2] - Vessel.Position[2]) < Other.EffectiveTopRadius + 0.35 &&
                    Other.Position[1] < Vessel.Position[1]
                )
                if (Underneath) Destination = Underneath
            }
        }
        const Added = this.Chemistry.AddChemical(Destination, Compound, VolumeMl)
        Destination.Highlight = Math.max(Destination.Highlight, 0.7)
        return Added
    }

    EmitBubble(VesselId, X, Y, Z, Color = [0.95, 0.98, 1.0], Scale = 1.0) {
        this.Particles.EmitBubble(VesselId, X, Y, Z, Color, Scale)
    }

    EmitSpark(VesselId, X, Y, Z) {
        this.Particles.EmitSpark(VesselId, X, Y, Z)
    }

    FindEquipmentSnap(Item, X, Z) {
        if (Item.ClassName === "Apparatus") {
            if (Item.Category === "Heater") {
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
                if (Best) return { X: Best.Position[0], Z: Best.Position[2], SupportY: 0, Support: Best, VesselHost: null }
            }
            return { X, Z, SupportY: 0, Support: null, VesselHost: null }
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
            if (BestHost) {
                const SeatY = BestHost.Position[1] + BestHost.EffectiveHeight - 0.22
                return {
                    X: BestHost.Position[0],
                    Z: BestHost.Position[2],
                    SupportY: SeatY,
                    Support: null,
                    VesselHost: BestHost
                }
            }
        }

        let BestSupport = null
        let BestDist = Infinity
        for (const Eq of this.Equipment) {
            if (Eq.EffectiveSupportHeight <= 0) continue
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
            const FinalY = Item.IsFunnel
                ? BestSupport.Position[1] + BestSupport.EffectiveSupportHeight - 0.18
                : BestSupport.Position[1] + BestSupport.EffectiveSupportHeight
            return {
                X: BestSupport.Position[0],
                Z: BestSupport.Position[2],
                SupportY: FinalY,
                Support: BestSupport,
                VesselHost: null
            }
        }

        return { X, Z, SupportY: 0, Support: null, VesselHost: null }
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
                Eq.Position[1] += (0 - Eq.Position[1]) * Smooth
                Eq.Position[2] += (Snap.Z - Eq.Position[2]) * Smooth
            }
            Eq.Position[0] = Math.max(-6.4, Math.min(6.4, Eq.Position[0]))
            Eq.Position[2] = Math.max(-2.6, Math.min(2.6, Eq.Position[2]))
        }
    }

    #StepVessels(Dt) {
        const Smooth = 1 - Math.exp(-18 * Dt)
        for (const V of this.Vessels) {
            V.Highlight = Math.max(0, V.Highlight - Dt * 4)
            V.PrevTemperature = V.Temperature
            V.Heating = false
            V.Cooling = false

            const HasLiquid = V.TotalLiquidVolume > 0.1

            for (const Eq of this.Equipment) {
                if (!Eq.Active) continue
                const Dx = V.Position[0] - Eq.Position[0]
                const Dz = V.Position[2] - Eq.Position[2]
                const Dist = Math.hypot(Dx, Dz)

                if (Eq.Category === "Heater" && Dist < Eq.EffectiveRadius + V.EffectiveBaseRadius * 1.1) {
                    const Dy = V.Position[1] - Eq.Position[1]
                    if (Dy >= -0.05 && Dy <= Eq.EffectiveHeight + 1.8) {
                        V.Heating = true
                        const CapTemp = HasLiquid && !V.Sealed ? Math.min(104, Eq.TargetTemp) : Eq.TargetTemp
                        if (V.Temperature < CapTemp) {
                            V.Temperature += (CapTemp - V.Temperature) * Math.min(1, 0.34 * Eq.HeatRate * Dt)
                        }
                    }
                } else if (Eq.Category === "Cooler" && Dist < Eq.EffectiveRadius + 0.38) {
                    const Dy = Math.abs(V.Position[1] - (Eq.Position[1] + Eq.EffectiveSupportHeight))
                    if (Dy < 0.38) {
                        V.Cooling = true
                        V.Temperature += (Eq.TargetTemp - V.Temperature) * Math.min(1, 0.38 * Eq.HeatRate * Dt)
                    }
                }
            }

            if (!V.Heating && !V.Cooling) {
                V.Temperature += (this.AmbientTemperature - V.Temperature) * Math.min(1, Dt * 0.18)
            }

            if (!V.Sealed && V.Gases.length > 0) {
                for (let I = V.Gases.length - 1; I >= 0; I--) {
                    const G = V.Gases[I]
                    const EscapeRate = G.Density < 1.2 ? 3.4 : 0.8
                    G.Volume -= EscapeRate * Dt
                    if (G.Volume <= 0.05) V.Gases.splice(I, 1)
                }
            }

            if (V.Sealed) {
                const PrevK = Math.max(240, V.PrevTemperature + 273.15)
                const CurrK = Math.max(240, V.Temperature + 273.15)
                V.Pressure = Math.max(1.0, V.Pressure * (CurrK / PrevK))
                if (V.Temperature >= 98 && HasLiquid) {
                    V.Pressure += (V.Temperature - 95) * 0.024 * Dt
                }
                if (this.ExplosionsEnabled && V.Pressure > 3.4) {
                    this.Chemistry.ShatterVessel(V)
                    continue
                }
            } else {
                V.Pressure += (1.0 - V.Pressure) * Math.min(1, Dt * 5)
            }

            if (V.Grabbed) {
                V.ParentVessel = null
                V.ParentSupport = null
                const Snap = this.FindEquipmentSnap(V, V.TargetPos[0], V.TargetPos[2])
                const HoverY = Math.max(0.65, Snap.SupportY + 0.45)
                V.Position[0] += (Snap.X - V.Position[0]) * Smooth
                V.Position[1] += (HoverY - V.Position[1]) * Smooth
                V.Position[2] += (Snap.Z - V.Position[2]) * Smooth
            } else {
                if (V.ParentVessel && !V.ParentVessel.IsDestroyed) {
                    V.Position[0] = V.ParentVessel.Position[0]
                    V.Position[1] = V.ParentVessel.Position[1] + V.ParentVessel.EffectiveHeight - 0.22
                    V.Position[2] = V.ParentVessel.Position[2]
                } else {
                    const Snap = this.FindEquipmentSnap(V, V.Position[0], V.Position[2])
                    V.ParentVessel = Snap.VesselHost
                    V.ParentSupport = Snap.Support
                    V.Position[0] += (Snap.X - V.Position[0]) * Smooth
                    V.Position[1] += (Snap.SupportY - V.Position[1]) * Smooth
                    V.Position[2] += (Snap.Z - V.Position[2]) * Smooth
                }
                V.TargetTilt = 0
            }

            V.Position[0] = Math.max(-6.4, Math.min(6.4, V.Position[0]))
            V.Position[2] = Math.max(-2.6, Math.min(2.6, V.Position[2]))

            V.Tilt += (V.TargetTilt - V.Tilt) * Math.min(1, Dt * 12)
            const SpringK = 32
            const Damp = 5.8
            V.SloshVx += (-SpringK * V.SloshX - Damp * V.SloshVx + V.Tilt * 16) * Dt
            V.SloshVz += (-SpringK * V.SloshZ - Damp * V.SloshVz) * Dt
            V.SloshX = Math.max(-0.45, Math.min(0.45, V.SloshX + V.SloshVx * Dt))
            V.SloshZ = Math.max(-0.45, Math.min(0.45, V.SloshZ + V.SloshVz * Dt))

            if (V.Temperature >= 98 && HasLiquid && Math.random() < 0.48) {
                const FillFrac = Math.min(0.75, V.TotalVolume / Math.max(1, V.EffectiveCapacity))
                const R = Math.max(0.04, V.RadiusAt(FillFrac * 0.5) * 0.65)
                this.EmitBubble(V.Id, (Math.random() - 0.5) * R, 0.08 + Math.random() * FillFrac * V.Height * 0.7, (Math.random() - 0.5) * R, [0.92, 0.97, 1.0])
            }
            if (V.Temperature > 90 && HasLiquid && !V.Sealed && Math.random() < 0.35) {
                this.Particles.EmitVapour(
                    V.Id,
                    (Math.random() - 0.5) * V.EffectiveTopRadius * 0.55,
                    V.EffectiveHeight * 0.92,
                    (Math.random() - 0.5) * V.EffectiveTopRadius * 0.55
                )
            }
        }
    }

    #HandleVesselPouring(Dt) {
        this.PourStreams.length = 0
        for (const Source of this.Vessels) {
            if (Source.Sealed || !Source.Grabbed || (Source.TotalVolume <= 0.05 && Source.TotalGasVolume <= 0.05)) {
                Source.TargetTilt = 0
                continue
            }

            let BestTarget = null
            let BestScore = Infinity
            for (const Target of this.Vessels) {
                if (Target.Id === Source.Id || Target.Sealed || Target.RemainingCapacity <= 0.1) continue
                const Dx = Target.Position[0] - Source.Position[0]
                const Dz = Target.Position[2] - Source.Position[2]
                const HorizDist = Math.hypot(Dx, Dz)
                const Reach = Source.EffectiveTopRadius + Target.EffectiveTopRadius + 1.15
                if (HorizDist < Reach && HorizDist < BestScore) {
                    BestScore = HorizDist
                    BestTarget = Target
                }
            }

            if (!BestTarget) {
                Source.TargetTilt = 0
                continue
            }

            const DirSign = BestTarget.Position[0] >= Source.Position[0] ? 1 : -1
            Source.TargetTilt = DirSign * 0.88
            if (Math.abs(Source.Tilt) < 0.35) continue

            let EffectiveTarget = BestTarget
            if (BestTarget.IsFunnel && BestTarget.ParentVessel && !BestTarget.ParentVessel.IsDestroyed) {
                EffectiveTarget = BestTarget.ParentVessel
            }

            const Rate = Math.min(EffectiveTarget.RemainingCapacity, 58 * Dt)
            if (Rate <= 0.01) continue

            let SampleR = 0.6
            let SampleG = 0.85
            let SampleB = 0.98
            let SampleSolid = false
            let SampleGas = false

            if (Source.Liquids.length > 0) {
                const TopLiq = Source.Liquids[Source.Liquids.length - 1]
                const Amt = Math.min(TopLiq.Volume, Rate)
                TopLiq.Volume -= Amt
                SampleR = TopLiq.R
                SampleG = TopLiq.G
                SampleB = TopLiq.B
                const Chem = globalThis.Chemicals[TopLiq.Kind]
                if (Chem) {
                    this.Chemistry.AddChemical(EffectiveTarget, Chem, Amt)
                }
                if (TopLiq.Volume <= 0.05) Source.Liquids.pop()
            } else if (Source.Solids.length > 0) {
                const TopSolid = Source.Solids[Source.Solids.length - 1]
                const Amt = Math.min(TopSolid.Volume, Rate * 0.8)
                TopSolid.Volume -= Amt
                SampleR = TopSolid.R
                SampleG = TopSolid.G
                SampleB = TopSolid.B
                SampleSolid = true
                SampleGas = false
                const Chem = globalThis.Chemicals[TopSolid.Kind]
                if (Chem) {
                    this.Chemistry.AddChemical(EffectiveTarget, Chem, Amt)
                } else if (TopSolid.CustomFormula) {
                    this.Chemistry.AddSolidProduct(EffectiveTarget, TopSolid.CustomFormula, Amt / 3.2, TopSolid.R, TopSolid.G, TopSolid.B, TopSolid.Roughness, TopSolid.Metallic, TopSolid.Kind)
                }
                this.Chemistry.StirVessel(EffectiveTarget, Dt * 3.5)
                if (TopSolid.Volume <= 0.05) Source.Solids.pop()
            } else if (Source.Gases.length > 0) {
                const TopGas = Source.Gases[Source.Gases.length - 1]
                const Amt = Math.min(TopGas.Volume, 40 * Dt)
                TopGas.Volume -= Amt
                SampleR = TopGas.R; SampleG = TopGas.G; SampleB = TopGas.B
                SampleSolid = false
                SampleGas = true
                this.Chemistry.AddGas(EffectiveTarget, TopGas.Kind, Amt)
                if (TopGas.Volume <= 0.05) Source.Gases.pop()
            }

            EffectiveTarget.Highlight = 0.65
            const LipOffset = Math.sin(Source.Tilt) * Source.EffectiveHeight * 0.48 + Math.cos(Source.Tilt) * Source.EffectiveTopRadius * DirSign
            this.PourStreams.push({
                FromX: Source.Position[0] + LipOffset,
                FromY: Source.Position[1] + Source.EffectiveHeight * Math.cos(Source.Tilt) * 0.88,
                FromZ: Source.Position[2],
                ToX: BestTarget.Position[0],
                ToY: BestTarget.Position[1] + BestTarget.EffectiveHeight * 0.78,
                ToZ: BestTarget.Position[2],
                Color: [
                    Math.round(SampleR * 255),
                    Math.round(SampleG * 255),
                    Math.round(SampleB * 255)
                ],
                IsSolid: SampleSolid,
                IsGas: SampleGas
            })
            const Stream = this.PourStreams[this.PourStreams.length - 1]
            this.Particles.EmitPourStream(
                [Stream.FromX, Stream.FromY, Stream.FromZ],
                [Stream.ToX, Stream.ToY, Stream.ToZ],
                Stream.Color,
                SampleSolid,
                SampleGas,
                Dt
            )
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
        this.#StepVessels(ScaledDt)
        this.#HandleVesselPouring(ScaledDt)
        this.#StepEffects(ScaledDt)
        this.Chemistry.Tick(ScaledDt)
    }
}