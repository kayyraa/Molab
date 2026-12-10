globalThis.Chemistry = class Chemistry {
    constructor(Physics) {
        this.Physics = Physics
        this.Aqueous = new Set()
        this.ActiveMetals = new Set()
        this.WaterMetals = new Map()
        this.Flammables = new Map()
        this.ActiveEquation = ""
        this.EquationTimer = 0
        this.ReactionHistory = []

        globalThis.Chemicals.forEach((Item, Index) => {
            if (Item.Key) this[Item.Key] = Index
            if (Item.Aqueous) this.Aqueous.add(Index)
            if (Item.ActiveMetal) this.ActiveMetals.add(Index)
            if (Item.WaterMetal) this.WaterMetals.set(Index, Item.WaterMetal)
            if (Item.Flammable) this.Flammables.set(Index, Item.Flammable)
        })

        this.Rules = [
            this.WaterMetalRule,
            this.NeutralizationRule,
            this.CarbonateAcidRule,
            this.PrecipitationRule,
            this.MetalAcidRule,
            this.DecompositionRule,
            this.ThermalDecompositionRule,
            this.CondensationRule,
            this.SublimationRule,
            this.DisplacementRule,
            this.BasicOxideAcidRule,
            this.LimewaterRule,
            this.DehydrationRule,
            this.ThermiteRule,
            this.SulfideRule
        ]
    }

    SetEquation(Text) {
        if (!Text) return
        this.ActiveEquation = Text
        this.EquationTimer = 5.0
        this.RecordReaction(Text)
    }

    RecordReaction(Equation) {
        if (!Equation) return
        const Clean = Equation.trim()
        if (!this.ReactionHistory.includes(Clean)) {
            this.ReactionHistory.unshift(Clean)
            if (this.ReactionHistory.length > 24) this.ReactionHistory.pop()
        }
    }

    GasOf(Vessel, Kind) {
        return Vessel.Gases.find(G => G.Kind === Kind)
    }

    FindFuel(Vessel, Kind) {
        return Vessel.Solids.find(S => S.Kind === Kind) ?? Vessel.Liquids.find(L => L.Kind === Kind)
    }

    Fizz(Vessel, Count, Color = [0.95, 0.98, 1.0]) {
        const Rad = Math.max(0.05, Vessel.EffectiveBaseRadius * 0.52)
        for (let I = 0; I < Count; I++) {
            this.Physics.EmitBubble(Vessel.Id, (Math.random() - 0.5) * Rad, 0.08 + Math.random() * 0.25, (Math.random() - 0.5) * Rad, Color)
        }
    }

    Puff(Vessel, Color, Chance = 1) {
        const Particles = this.Physics.Particles
        if (!Particles || Math.random() > Chance) return
        Particles.EmitSmoke(
            Vessel.Position[0] + (Math.random() - 0.5) * 0.12,
            Vessel.Position[1] + Vessel.EffectiveHeight * 0.96,
            Vessel.Position[2] + (Math.random() - 0.5) * 0.12,
            Color,
            1
        )
    }

    EmitFlames(Vessel, Count, Blue, Tint = null) {
        const Particles = this.Physics.Particles
        if (!Particles) return
        const Rad = Math.max(0.05, Vessel.EffectiveTopRadius * 0.50)
        for (let I = 0; I < Count; I++) {
            if (Math.random() > 0.85) continue
            Particles.EmitFlame(
                Vessel.Id,
                (Math.random() - 0.5) * Rad * 2,
                Vessel.EffectiveHeight * (0.50 + Math.random() * 0.35),
                (Math.random() - 0.5) * Rad * 2,
                Blue,
                1.0,
                Tint
            )
        }
    }

    Detonate(Vessel, Power, Equation, Color = [1.0, 0.55, 0.12]) {
        const P = this.Physics
        Vessel.Temperature = Math.min(1400, Vessel.Temperature + 180 * Power)
        Vessel.Pressure = Math.min(10, Vessel.Pressure + Power * 2.2)
        Vessel.Highlight = 1
        if (P.Particles) {
            P.Particles.EmitBurst(Vessel.Position[0], Vessel.Position[1] + Vessel.EffectiveHeight * 0.55, Vessel.Position[2], Power, Color)
        }
        for (let K = 0; K < 12; K++) {
            P.EmitSpark(Vessel.Id, (Math.random() - 0.5) * 0.30, 0.2 + Math.random() * 0.55, (Math.random() - 0.5) * 0.30)
        }
        this.EmitFlames(Vessel, 16, false)
        this.SetEquation(Equation)

        if (P.ExplosionsEnabled && Vessel.Pressure > 3.4) {
            this.ShatterVessel(Vessel)
        } else if (Vessel.Sealed && Vessel.Pressure > 2.6) {
            Vessel.Sealed = false
            Vessel.Pressure = 1.0
            if (P.Particles) P.Particles.EmitBurst(Vessel.Position[0], Vessel.Position[1] + Vessel.EffectiveHeight, Vessel.Position[2], Power * 1.1, [0.9, 0.9, 1.0])
            this.SetEquation("Vessel stopper popped open!")
        }
        Vessel.IgniteTimer = 0
    }

    ShatterVessel(Vessel) {
        if (!Vessel || Vessel.IsDestroyed) return
        const P = this.Physics
        if (P.Particles) {
            P.Particles.EmitBurst(Vessel.Position[0], Vessel.Position[1] + Vessel.EffectiveHeight * 0.45, Vessel.Position[2], 2.4, [0.85, 0.92, 1.0])
        }
        this.SetEquation(`${Vessel.Name} shattered from extreme pressure!`)
        P.RemoveVessel(Vessel)
    }

    AddGas(Vessel, GasKind, VolumeMl) {
        if (GasKind < 0 || !Vessel || Vessel.IsDestroyed) return 0
        const Chem = globalThis.Chemicals[GasKind]
        if (!Chem) return 0
        const MaxGas = Vessel.EffectiveCapacity
        const Room = Math.max(0, MaxGas - Vessel.TotalGasVolume)
        const Added = Math.min(VolumeMl, Room)
        if (Added <= 0.005) return 0
        let Layer = Vessel.Gases.find(G => G.Kind === GasKind)
        if (!Layer) {
            Layer = {
                Kind: GasKind,
                Volume: 0,
                Density: Chem.Density ?? 1.2,
                R: Chem.Color[0],
                G: Chem.Color[1],
                B: Chem.Color[2],
                Transparency: Chem.Transparency ?? 0.8
            }
            Vessel.Gases.push(Layer)
        }
        Layer.Volume += Added
        return Added
    }

    AddSolidProduct(Vessel, Formula, VolumeMl, R, G, B, Roughness = 0.72, Metallic = 0, CustomKind = -10) {
        if (VolumeMl <= 0.01) return
        const Bulk = 3.2
        const EffectiveVol = VolumeMl * Bulk
        let Target = Vessel.Solids.find(S => S.Kind === CustomKind && S.CustomFormula?.join("") === Formula.join(""))
        if (!Target) {
            Target = {
                Kind: CustomKind,
                CustomFormula: Formula,
                Volume: 0,
                Density: 1.2,
                R, G, B,
                Roughness,
                Metallic,
                Transparency: 0,
                Emissive: 0,
                Hydration: 0,
                Progress: 1,
                Mixed: false,
                GrainSize: 0
            }
            Vessel.Solids.push(Target)
        }
        Target.Volume += EffectiveVol
        Target.GrainSize = Math.min(Target.GrainSize ?? 0, 0)
    }

    AddChemical(Vessel, Compound, VolumeMl) {
        if (!Vessel || Vessel.IsDestroyed) return 0
        const Kind = globalThis.Chemicals.findIndex(Item => Item.Key === Compound.Key || Item.Name === Compound.Name)
        if (Kind < 0) return 0
        if (Compound.State === "Gas") {
            return this.AddGas(Vessel, Kind, VolumeMl)
        }
        const Room = Vessel.RemainingCapacity
        if (Room <= 0.02) return 0
        const Added = Math.min(VolumeMl, Room)
        const MeltPt = Compound.Melt
        const AsLiquid = Compound.State === "Liquid" || (Compound.State === "Particle" && MeltPt != null && Vessel.Temperature >= MeltPt - 0.5)

        if (AsLiquid) {
            const IsAq = this.Aqueous.has(Kind)
            let Target = Vessel.Liquids.find(L => IsAq ? this.Aqueous.has(L.Kind) : L.Kind === Kind)
            if (!Target) {
                Target = {
                    Kind,
                    Volume: 0,
                    Density: Compound.Density ?? 1.0,
                    R: Compound.Color[0],
                    G: Compound.Color[1],
                    B: Compound.Color[2],
                    Transparency: Compound.Transparency ?? 0.85,
                    Metallic: Compound.Metallic ?? 0,
                    Ions: {}
                }
                Vessel.Liquids.push(Target)
            }
            Target.Volume += Added
            if (IsAq) {
                if (!Target.Ions) Target.Ions = {}
                if (Compound.Key !== "Water") {
                    if (Compound.Cation) Target.Ions[Compound.Cation] = (Target.Ions[Compound.Cation] || 0) + Added * 0.16
                    if (Compound.Anion) Target.Ions[Compound.Anion] = (Target.Ions[Compound.Anion] || 0) + Added * 0.16
                    if (Compound.AcidStrength) Target.Ions["H+"] = (Target.Ions["H+"] || 0) + Added * 0.16 * Compound.AcidStrength
                    if (Compound.BaseStrength) Target.Ions["OH-"] = (Target.Ions["OH-"] || 0) + Added * 0.16 * Compound.BaseStrength
                }
                if (Compound.Peroxide) Target.Ions["O2_2-"] = (Target.Ions["O2_2-"] || 0) + Added * 0.18
                if (Compound.Indicator) Target.Ions["Indicator"] = (Target.Ions["Indicator"] || 0) + Added * 0.25
                this.UpdateAqueousAppearance(Target)
            }
        } else {
            const Grain = Compound.GrainSize != null ? Compound.GrainSize : (Compound.Metal ? 2 : Compound.SolubleSalt ? 0 : 1)
            let Target = Vessel.Solids.find(S => S.Kind === Kind)
            if (Target) {
                const Total = Target.Volume + Added
                const W = Added / Math.max(0.01, Total)
                Target.R = Target.R * (1 - W) + Compound.Color[0] * W
                Target.G = Target.G * (1 - W) + Compound.Color[1] * W
                Target.B = Target.B * (1 - W) + Compound.Color[2] * W
                Target.Roughness = Target.Roughness * (1 - W) + (Compound.Roughness ?? 0.6) * W
                Target.Metallic = Target.Metallic * (1 - W) + (Compound.Metallic ?? 0) * W
                Target.Volume = Total
                Target.Mixed = true
                Target.GrainSize = Math.min(Target.GrainSize ?? Grain, Grain)
            } else {
                Vessel.Solids.push({
                    Kind,
                    Volume: Added,
                    Density: Compound.Density ?? 2.5,
                    R: Compound.Color[0],
                    G: Compound.Color[1],
                    B: Compound.Color[2],
                    Roughness: Compound.Roughness ?? 0.6,
                    Metallic: Compound.Metallic ?? 0,
                    Transparency: Compound.Transparency ?? 0,
                    Emissive: 0,
                    Hydration: 0,
                    Progress: 0,
                    Mixed: false,
                    GrainSize: Grain
                })
            }
        }
        return Added
    }

    UpdateAqueousAppearance(Layer) {
        const Vol = Math.max(Layer.Volume, 1)
        const Ions = Layer.Ions || {}
        const GetFrac = (Ion, Factor) => Math.min(1, ((Ions[Ion] || 0) / Vol) * Factor)

        const CopperFrac = GetFrac("Cu2+", 14)
        const PurpleFrac = GetFrac("MnO4-", 22)
        const Iron3Frac = GetFrac("Fe3+", 14)
        const Iron2Frac = GetFrac("Fe2+", 14)
        const IndicatorAmt = Ions["Indicator"] || 0
        const HNet = (Ions["H+"] || 0) - (Ions["OH-"] || 0)
        const PinkFrac = IndicatorAmt > 0.02 && HNet < -0.02 ? Math.min(1, (Math.abs(HNet) / Vol) * 16) : 0

        let R = 0.64, G = 0.88, B = 0.99
        R += (0.12 - R) * CopperFrac; G += (0.58 - G) * CopperFrac; B += (0.96 - B) * CopperFrac
        R += (0.88 - R) * Iron3Frac; G += (0.62 - G) * Iron3Frac; B += (0.14 - B) * Iron3Frac
        R += (0.58 - R) * Iron2Frac; G += (0.82 - G) * Iron2Frac; B += (0.68 - B) * Iron2Frac
        R += (0.96 - R) * PinkFrac; G += (0.16 - G) * PinkFrac; B += (0.68 - B) * PinkFrac
        R += (0.74 - R) * PurpleFrac; G += (0.10 - G) * PurpleFrac; B += (0.72 - B) * PurpleFrac

        Layer.R = R
        Layer.G = G
        Layer.B = B
        Layer.Transparency = 0.88 - Math.max(CopperFrac * 0.20, PurpleFrac * 0.44, Iron3Frac * 0.32, PinkFrac * 0.30)
        let IonSum = 0
        for (const Key in Ions) IonSum += Ions[Key]
        Layer.Density = 1.0 + Math.min(0.65, (IonSum / Vol) * 0.85)
    }

    StirVessel(Vessel, Dt) {
        if (!Vessel || Vessel.Solids.length <= 1) return
        const Rate = Math.min(1, Dt * 8.5)
        let TotalVol = 0
        let AvgR = 0, AvgG = 0, AvgB = 0, AvgRough = 0, AvgMetal = 0, AvgGrain = 0
        for (const S of Vessel.Solids) {
            TotalVol += S.Volume
            AvgR += S.R * S.Volume
            AvgG += S.G * S.Volume
            AvgB += S.B * S.Volume
            AvgRough += S.Roughness * S.Volume
            AvgMetal += S.Metallic * S.Volume
            AvgGrain += (S.GrainSize ?? 0) * S.Volume
        }
        if (TotalVol <= 0) return
        AvgR /= TotalVol; AvgG /= TotalVol; AvgB /= TotalVol; AvgRough /= TotalVol; AvgMetal /= TotalVol; AvgGrain /= TotalVol
        for (const S of Vessel.Solids) {
            S.R += (AvgR - S.R) * Rate
            S.G += (AvgG - S.G) * Rate
            S.B += (AvgB - S.B) * Rate
            S.Roughness += (AvgRough - S.Roughness) * Rate
            S.Metallic += (AvgMetal - S.Metallic) * Rate
            S.GrainSize = (S.GrainSize ?? 0) + (AvgGrain - (S.GrainSize ?? 0)) * Rate
            S.Mixed = true
        }
        Vessel.Mixed = true
    }

    IsInsoluble(Cation, Anion) {
        const Cat = this.GetIonElement(Cation)
        const An = this.GetIonElement(Anion)
        if (!Cat || !An) return false
        const Alkali = ["Na", "K", "NH4", "Li", "H"]
        if (Alkali.includes(Cat)) return false
        if (["NO3", "ClO3", "CH3COO", "MnO4"].includes(An)) return false
        if (["Cl", "Br", "I"].includes(An)) {
            return ["Ag", "Pb", "Hg"].includes(Cat)
        }
        if (An === "SO4") {
            return ["Ba", "Pb", "Ca", "Sr"].includes(Cat)
        }
        if (An === "F") {
            return ["Mg", "Ca", "Sr", "Ba", "Pb"].includes(Cat)
        }
        if (["CO3", "PO4", "S", "OH", "O"].includes(An)) {
            if (["Ca", "Ba", "Sr"].includes(Cat) && An === "OH") return false
            return !Alkali.includes(Cat)
        }
        return false
    }

    GetIonElement(Ion) {
        if (!Ion) return ""
        return Ion.replace(/[\d+\-_]/g, "").replace(/_.*$/, "")
    }

    GetPrecipitateColor(Cat, An) {
        if (Cat === "Ag" && An === "Cl") return [0.96, 0.97, 0.99]
        if (Cat === "Ag" && An === "I") return [0.98, 0.88, 0.40]
        if (Cat === "Pb" && An === "I") return [0.98, 0.82, 0.08]
        if (Cat === "Pb" && An === "SO4") return [0.97, 0.97, 0.97]
        if (Cat === "Ba" && An === "SO4") return [0.98, 0.98, 0.99]
        if (Cat === "Ba" && An === "CO3") return [0.95, 0.95, 0.94]
        if (Cat === "Cu" && An === "OH") return [0.18, 0.70, 0.96]
        if (Cat === "Cu" && An === "CO3") return [0.26, 0.72, 0.54]
        if (Cat === "Fe" && An === "OH") return [0.58, 0.22, 0.10]
        if (Cat === "Ca" && An === "CO3") return [0.94, 0.95, 0.93]
        return [0.86, 0.86, 0.86]
    }

    WaterMetalRule(V, Aq, EffDt, Dt) {
        const WaterMetals = V.Solids.filter(S => globalThis.Chemicals[S.Kind]?.WaterMetal)
        if (!WaterMetals.length || !Aq || Aq.Volume < 0.05) return false
        let Reacted = false
        for (const S of WaterMetals) {
            const Chem = globalThis.Chemicals[S.Kind]
            const Amt = Math.min(S.Volume, Aq.Volume * 0.4, (Chem.Key === "Potassium" ? 8.5 : Chem.Key === "Sodium" ? 6.5 : 4.0) * EffDt)
            if (Amt > 0.008) {
                S.Volume -= Amt
                Aq.Volume = Math.max(0.01, Aq.Volume - Amt * 0.3)
                if (!Aq.Ions) Aq.Ions = {}
                const CatIon = Chem.Element + "+"
                Aq.Ions[CatIon] = (Aq.Ions[CatIon] || 0) + Amt * 0.16
                Aq.Ions["OH-"] = (Aq.Ions["OH-"] || 0) + Amt * 0.16
                this.AddGas(V, this.H2, Amt * 1.6)
                V.Temperature = Math.min(180, V.Temperature + (Chem.Key === "Potassium" ? 65 : 42) * Dt)
                this.Fizz(V, 3, Chem.FlameTint || [1, 0.9, 0.4])
                this.EmitFlames(V, 4, false, Chem.FlameTint)
                this.SetEquation(`2${Chem.Element} + 2H₂O = 2${Chem.Element}OH + H₂↑`)
                Reacted = true
                if (S.Volume <= 0.12) V.Solids.splice(V.Solids.indexOf(S), 1)
            }
        }
        return Reacted
    }

    NeutralizationRule(V, Aq, EffDt, Dt) {
        if ((Aq.Ions["H+"] || 0) > 0.05 && (Aq.Ions["OH-"] || 0) > 0.05) {
            const Amt = Math.min(Aq.Ions["H+"], Aq.Ions["OH-"], 16 * EffDt)
            Aq.Ions["H+"] -= Amt
            Aq.Ions["OH-"] -= Amt
            Aq.Ions["Na+"] = (Aq.Ions["Na+"] || 0) + Amt * 0.1
            this.AddChemical(V, globalThis.Chemicals[this.Water], Amt * 0.22)
            V.Temperature = Math.min(115, V.Temperature + 7 * Dt)
            this.SetEquation("H⁺ + OH⁻ = H₂O  (Neutralization)")
            return true
        }
        return false
    }

    CarbonateAcidRule(V, Aq, EffDt, Dt) {
        const H = Aq.Ions["H+"] || 0
        const CO3 = Aq.Ions["CO3_2-"] || 0
        const HCO3 = Aq.Ions["HCO3-"] || 0
        if (H > 0.05 && (CO3 > 0.05 || HCO3 > 0.05)) {
            const Amt = Math.min(H, CO3 + HCO3, 10 * EffDt)
            Aq.Ions["H+"] -= Amt
            Aq.Ions["CO3_2-"] = Math.max(0, (Aq.Ions["CO3_2-"] || 0) - Amt)
            Aq.Ions["HCO3-"] = Math.max(0, (Aq.Ions["HCO3-"] || 0) - Amt)
            this.AddGas(V, this.Co2, Amt * 2.4)
            this.Fizz(V, 3)
            this.SetEquation("CO₃²⁻ + 2H⁺ = H₂O + CO₂↑")
            return true
        }
        return false
    }

    PrecipitationRule(V, Aq, EffDt) {
        if (!Aq.Ions) return false
        const CationList = ["Na+", "K+", "NH4+", "H+", "Ca2+", "Cu2+", "Fe3+", "Fe2+", "Ag+", "Pb2+", "Ba2+", "Li+", "Mg2+", "Zn2+", "Al3+"]
        const AnionList = ["Cl-", "Br-", "I-", "F-", "OH-", "NO3-", "SO4_2-", "CO3_2-", "HCO3-", "PO4_3-", "S_2-", "O_2-", "CH3COO-", "MnO4-", "ClO3-"]
        const PresentCations = CationList.filter(C => (Aq.Ions[C] || 0) > 0.01)
        const PresentAnions = AnionList.filter(A => (Aq.Ions[A] || 0) > 0.01)
        let Reacted = false

        for (const C of PresentCations) {
            for (const A of PresentAnions) {
                if (this.IsInsoluble(C, A)) {
                    const Amt = Math.min(Aq.Ions[C], Aq.Ions[A], 5.5 * EffDt)
                    if (Amt > 0.01) {
                        Aq.Ions[C] -= Amt
                        Aq.Ions[A] -= Amt
                        const CatEl = this.GetIonElement(C)
                        const AnEl = this.GetIonElement(A)
                        const Formula = [CatEl, AnEl]
                        const Color = this.GetPrecipitateColor(CatEl, AnEl)
                        this.AddSolidProduct(V, Formula, Amt * 2.4, Color[0], Color[1], Color[2], 0.72, 0, -100 - Math.random() * 100)
                        this.SetEquation(`${C} + ${A} = ${CatEl}${AnEl}↓`)
                        Reacted = true
                    }
                }
            }
        }
        return Reacted
    }

    MetalAcidRule(V, Aq, EffDt, Dt) {
        const Metals = V.Solids.filter(S => globalThis.Chemicals[S.Kind]?.Metal && globalThis.Chemicals[S.Kind]?.Activity > 0)
        if (!Metals.length || !Aq.Ions || (Aq.Ions["H+"] || 0) < 0.05) return false
        let Reacted = false
        for (const S of Metals) {
            const Chem = globalThis.Chemicals[S.Kind]
            if (Chem.Activity <= 0) continue
            const Amt = Math.min(S.Volume, (Aq.Ions["H+"] || 0) * 0.5, 5.5 * EffDt)
            if (Amt > 0.01) {
                S.Volume -= Amt
                Aq.Ions["H+"] -= Amt * 1.2
                const IonName = Chem.Element + (Chem.Activity > 2 ? "2+" : "+")
                Aq.Ions[IonName] = (Aq.Ions[IonName] || 0) + Amt * 0.5
                this.AddGas(V, this.H2, Amt * 1.6)
                V.Temperature = Math.min(115, V.Temperature + 8 * Dt)
                this.Fizz(V, 2)
                this.SetEquation(`${Chem.Element} + 2H⁺ = ${IonName} + H₂↑`)
                Reacted = true
                if (S.Volume <= 0.14) V.Solids.splice(V.Solids.indexOf(S), 1)
            }
        }
        return Reacted
    }

    DecompositionRule(V, Aq, EffDt, Dt) {
        const Peroxide = Aq.Ions["O2_2-"] || 0
        if (Peroxide > 0.15 && (V.Temperature > 65 || V.Solids.some(S => S.Kind === this.Mno2Solid))) {
            const HasCat = V.Solids.some(S => S.Kind === this.Mno2Solid)
            const Decomp = Math.min(Peroxide, (HasCat ? 18 : 6) * EffDt)
            Aq.Ions["O2_2-"] -= Decomp
            V.Temperature = Math.min(110, V.Temperature + (HasCat ? 14 : 6) * Dt)
            this.AddGas(V, this.O2, Decomp * 1.45)
            this.Fizz(V, HasCat ? 4 : 2)
            this.SetEquation("2H₂O₂ =(MnO₂)= 2H₂O + O₂↑")
            return true
        }
        return false
    }

    ThermalDecompositionRule(V, Aq, EffDt, Dt) {
        let Reacted = false
        for (let I = V.Solids.length - 1; I >= 0; I--) {
            const S = V.Solids[I]
            const Chem = globalThis.Chemicals[S.Kind]
            if (!Chem) continue

            if (Chem.ThermalO2 != null && V.Temperature >= Chem.ThermalO2) {
                const Amt = Math.min(S.Volume, 3.8 * Dt)
                if (Amt > 0.01) {
                    S.Volume -= Amt
                    this.AddGas(V, this.O2, Amt * 1.8)
                    this.Fizz(V, 2)
                    this.SetEquation(Chem.Key === "Kclo3" ? "2KClO₃ = 2KCl + 3O₂↑" : "2KMnO₄ = K₂MnO₄ + MnO₂ + O₂↑")
                    Reacted = true
                    if (S.Volume <= 0.12) V.Solids.splice(I, 1)
                }
            } else if (Chem.Key === "Bicarb" && V.Temperature >= 90) {
                const Amt = Math.min(S.Volume, 4.2 * Dt)
                if (Amt > 0.01) {
                    S.Volume -= Amt
                    this.AddSolidProduct(V, ["Na", "C", "O"], Amt * 0.65, 0.96, 0.96, 0.95, 0.65, 0, this.Na2co3Solid)
                    this.AddGas(V, this.Co2, Amt * 1.2)
                    this.AddGas(V, this.Steam, Amt * 0.6)
                    this.Fizz(V, 2)
                    this.SetEquation("2NaHCO₃ = Na₂CO₃ + H₂O + CO₂↑")
                    Reacted = true
                    if (S.Volume <= 0.12) V.Solids.splice(I, 1)
                }
            } else if (Chem.Key === "Calcite" && V.Temperature >= 825) {
                const Amt = Math.min(S.Volume, 3.0 * Dt)
                if (Amt > 0.01) {
                    S.Volume -= Amt
                    this.AddSolidProduct(V, ["Ca", "O"], Amt * 0.58, 0.95, 0.95, 0.92, 0.85, 0, this.CalciumOxide)
                    this.AddGas(V, this.Co2, Amt * 1.4)
                    this.SetEquation("CaCO₃ = CaO + CO₂↑")
                    Reacted = true
                    if (S.Volume <= 0.12) V.Solids.splice(I, 1)
                }
            }
        }
        return Reacted
    }

    CondensationRule(V, Aq, EffDt, Dt) {
        const SteamGas = V.Gases.find(G => G.Kind === this.Steam)
        if (!SteamGas || SteamGas.Volume < 0.05) return false
        const Boil = 100
        const PressureBoost = (V.Pressure - 1.0) * 28.0
        const EffectiveBoil = Boil + PressureBoost
        if (V.Temperature < EffectiveBoil - 2.0) {
            const CondenseRate = Math.min(SteamGas.Volume, (EffectiveBoil - V.Temperature) * 0.16 * EffDt)
            if (CondenseRate > 0.01) {
                SteamGas.Volume -= CondenseRate
                this.AddChemical(V, globalThis.Chemicals[this.Water], CondenseRate)
                V.Temperature = Math.min(EffectiveBoil, V.Temperature + CondenseRate * 0.82)
                if (V.Sealed) V.Pressure = Math.max(1.0, V.Pressure - CondenseRate * 0.08)
                this.SetEquation("H₂O (g) → H₂O (l)  (Condensation)")
                return true
            }
        }
        return false
    }

    SublimationRule(V, Aq, EffDt, Dt) {
        const IodineSolid = V.Solids.find(S => S.Kind === this.Iodine)
        if (IodineSolid && V.Temperature >= 65) {
            const Rate = Math.min(IodineSolid.Volume, 2.8 * EffDt)
            if (Rate > 0.01) {
                IodineSolid.Volume -= Rate
                this.AddGas(V, this.I2Gas ?? this.Iodine, Rate * 1.1)
                this.SetEquation("I₂ (s) → I₂ (g)  (Sublimation)")
                if (IodineSolid.Volume <= 0.1) V.Solids.splice(V.Solids.indexOf(IodineSolid), 1)
                return true
            }
        }
        return false
    }

    DisplacementRule(V, Aq, EffDt, Dt) {
        const Metals = V.Solids.filter(S => globalThis.Chemicals[S.Kind]?.Metal && globalThis.Chemicals[S.Kind]?.Activity > 0)
        if (!Metals.length || !Aq.Ions) return false
        let Reacted = false
        for (const S of Metals) {
            const Chem = globalThis.Chemicals[S.Kind]
            const Act1 = Chem.Activity
            for (const IonName in Aq.Ions) {
                if (Aq.Ions[IonName] < 0.05) continue
                const IonEl = this.GetIonElement(IonName)
                const IonChem = globalThis.Chemicals.find(C => C.Element === IonEl && C.Metal)
                if (!IonChem) continue
                const Act2 = IonChem.Activity
                if (Act1 > Act2 && Act2 >= 0) {
                    const Amt = Math.min(S.Volume, Aq.Ions[IonName] * 0.5, 4.2 * EffDt)
                    if (Amt > 0.01) {
                        S.Volume -= Amt
                        Aq.Ions[IonName] -= Amt * 0.5
                        const NewIon = Chem.Element + (Chem.Activity > 2 ? "2+" : "+")
                        Aq.Ions[NewIon] = (Aq.Ions[NewIon] || 0) + Amt * 0.5
                        this.AddSolidProduct(V, [IonEl], Amt * 0.9, IonChem.Color[0], IonChem.Color[1], IonChem.Color[2], 0.3, 1.0, IonChem.Key ? this[IonChem.Key] : -50)
                        this.SetEquation(`${Chem.Element} + ${IonName} = ${NewIon} + ${IonEl}↓`)
                        Reacted = true
                        if (S.Volume <= 0.14) {
                            V.Solids.splice(V.Solids.indexOf(S), 1)
                            break
                        }
                    }
                }
            }
        }
        return Reacted
    }

    BasicOxideAcidRule(V, Aq, EffDt, Dt) {
        if ((Aq.Ions["H+"] || 0) < 0.05) return false
        const Oxides = V.Solids.filter(S => globalThis.Chemicals[S.Kind]?.BasicSolid)
        if (!Oxides.length) return false
        let Reacted = false
        for (const S of Oxides) {
            const Chem = globalThis.Chemicals[S.Kind]
            const Amt = Math.min(S.Volume, (Aq.Ions["H+"] || 0) * 0.5, 4.4 * EffDt)
            if (Amt > 0.01) {
                S.Volume -= Amt
                Aq.Ions["H+"] -= Amt * 1.2
                const IonName = Chem.Cation || (Chem.Element + "2+")
                Aq.Ions[IonName] = (Aq.Ions[IonName] || 0) + Amt * 0.5
                this.AddChemical(V, globalThis.Chemicals[this.Water], Amt * 0.3)
                this.SetEquation(`${Chem.Formula.join("")} + 2H⁺ = ${IonName} + H₂O`)
                Reacted = true
                if (S.Volume <= 0.14) V.Solids.splice(V.Solids.indexOf(S), 1)
            }
        }
        return Reacted
    }

    LimewaterRule(V, Aq, EffDt, Dt) {
        const Co2 = this.GasOf(V, this.Co2)
        if (!Co2 || Co2.Volume < 0.05 || !Aq.Ions) return false
        const Ca = Aq.Ions["Ca2+"] || 0
        const Oh = Aq.Ions["OH-"] || 0
        if (Ca > 0.05 && Oh > 0.05) {
            const Amt = Math.min(Ca, Oh * 0.5, Co2.Volume * 0.4, 3.5 * EffDt)
            if (Amt > 0.01) {
                Aq.Ions["Ca2+"] -= Amt
                Aq.Ions["OH-"] -= Amt * 2
                Co2.Volume -= Amt
                this.AddSolidProduct(V, ["Ca", "C", "O"], Amt * 2.2, 0.94, 0.95, 0.93, 0.72, 0, this.Calcite)
                this.SetEquation("Ca(OH)₂ + CO₂ = CaCO₃↓ + H₂O")
                return true
            }
        }
        return false
    }

    DehydrationRule(V, Aq, EffDt, Dt) {
        const Sugar = V.Solids.find(S => S.Kind === this.Sucrose)
        if (!Sugar) return false
        const Dehydrating = (Aq.Ions["H+"] || 0) > 0.4 && ((Aq.Ions["SO4_2-"] || 0) > 0.2 || (Aq.Ions["NO3-"] || 0) > 0.2)
        if (!Dehydrating) return false
        const Amt = Math.min(Sugar.Volume, 5.0 * EffDt)
        if (Amt > 0.01) {
            Sugar.Volume -= Amt
            this.AddSolidProduct(V, ["C"], Amt * 3.4, 0.04, 0.04, 0.045, 0.92, 0, this.Charcoal)
            V.Temperature = Math.min(170, V.Temperature + 28 * Dt)
            this.AddGas(V, this.So2, Amt * 1.5)
            this.AddGas(V, this.Co2, Amt * 1.0)
            this.Fizz(V, 3, [0.25, 0.25, 0.26])
            this.Puff(V, [0.85, 0.86, 0.88], 0.7)
            this.SetEquation("C₁₂H₂₂O₁₁ =(H₂SO₄)= 12C + 11H₂O")
            if (Sugar.Volume <= 0.14) V.Solids.splice(V.Solids.indexOf(Sugar), 1)
            return true
        }
        return false
    }

    ThermiteRule(V, Aq, EffDt, Dt) {
        if (V.Temperature < 520) return false
        const Oxide = V.Solids.find(S => globalThis.Chemicals[S.Kind]?.ThermiteOxide)
        const Metal = V.Solids.find(S => globalThis.Chemicals[S.Kind]?.Metal && globalThis.Chemicals[S.Kind]?.Activity >= 6)
        if (!Oxide || !Metal) return false
        const Amt = Math.min(Oxide.Volume, Metal.Volume * 0.6, 4.5 * Dt)
        if (Amt > 0.01) {
            Oxide.Volume -= Amt
            Metal.Volume -= Amt
            V.Temperature = Math.min(1450, V.Temperature + 450 * Dt)
            this.AddSolidProduct(V, ["Fe"], Amt * 0.85, 0.92, 0.58, 0.25, 0.4, 1.0, this.Iron)
            this.AddSolidProduct(V, ["Al", "O"], Amt * 0.95, 0.95, 0.95, 0.94, 0.8, 0, -30)
            this.EmitFlames(V, 8, false)
            V.Highlight = 1
            this.SetEquation("Fe₂O₃ + 2Al = 2Fe + Al₂O₃  (Thermite)")
            return true
        }
        return false
    }

    SulfideRule(V, Aq, EffDt, Dt) {
        const H2s = this.GasOf(V, this.H2s)
        if (!H2s || H2s.Volume < 0.05 || !Aq.Ions) return false
        const Sulfides = [
            { Ion: "Cu2+", Formula: ["Cu", "S"], Color: [0.05, 0.06, 0.07], Kind: -25 },
            { Ion: "Pb2+", Formula: ["Pb", "S"], Color: [0.10, 0.09, 0.09], Kind: -26 },
            { Ion: "Ag+", Formula: ["Ag", "S"], Color: [0.12, 0.11, 0.10], Kind: -27 }
        ]
        let Reacted = false
        for (const Sulfide of Sulfides) {
            if ((Aq.Ions[Sulfide.Ion] || 0) < 0.05) continue
            const Amt = Math.min(Aq.Ions[Sulfide.Ion], H2s.Volume * 0.08, 2.4 * EffDt)
            if (Amt > 0.001) {
                Aq.Ions[Sulfide.Ion] -= Amt
                H2s.Volume -= Amt * 4
                this.AddSolidProduct(V, Sulfide.Formula, Amt * 2.2, Sulfide.Color[0], Sulfide.Color[1], Sulfide.Color[2], 0.72, 0.1, Sulfide.Kind)
                this.SetEquation(`${Sulfide.Ion} + H₂S = ${Sulfide.Formula.join("")}↓ + 2H⁺`)
                Reacted = true
            }
        }
        return Reacted
    }

    StepPhaseChanges(V, EffDt, Dt) {
        for (let Si = V.Solids.length - 1; Si >= 0; Si--) {
            const S = V.Solids[Si]
            const Chem = globalThis.Chemicals[S.Kind]
            if (!Chem) continue
            const Melt = Chem.Melt ?? 9999
            if (V.Temperature <= Melt + 0.5) continue
            const Excess = Math.max(0, V.Temperature - Melt)
            const Rate = Math.min(S.Volume, (1.2 + Excess * 0.08) * EffDt)
            if (Rate < 0.01) continue
            const Room = V.RemainingCapacity
            const Add = Math.min(Rate, Math.max(0, Room))
            if (Add < 0.01) continue
            S.Volume -= Add
            V.Temperature = Math.max(Melt - 2, V.Temperature - Add * 0.35)
            const Top = V.Liquids[V.Liquids.length - 1]
            if (Top && Top.Kind === S.Kind) {
                Top.Volume += Add
            } else {
                V.Liquids.push({
                    Kind: S.Kind, Volume: Add,
                    Density: Chem.Density ?? 1.5,
                    R: Chem.Color[0], G: Chem.Color[1], B: Chem.Color[2],
                    Roughness: 0.08, Metallic: Chem.Metallic ?? 0,
                    Transparency: Math.min(0.55, Chem.Transparency ?? 0.25),
                    Ions: {}
                })
            }
            if (S.Volume <= 0.08) V.Solids.splice(Si, 1)
        }

        for (let Li = V.Liquids.length - 1; Li >= 0; Li--) {
            const L = V.Liquids[Li]
            const Chem = globalThis.Chemicals[L.Kind]
            if (!Chem) continue
            const Melt = Chem.Melt
            if (Melt == null || Melt <= -50) continue
            if (V.Temperature >= Melt - 1.5) continue
            if (Chem.State === "Liquid" && Melt <= 0) continue
            const Excess = Math.max(0, Melt - V.Temperature)
            const Rate = Math.min(L.Volume, (0.95 + Excess * 0.06) * EffDt)
            if (Rate < 0.01) continue
            L.Volume -= Rate
            V.Temperature = Math.min(Melt + 2, V.Temperature + Rate * 0.25)
            const Top = V.Solids[V.Solids.length - 1]
            if (Top && Top.Kind === L.Kind && !Top.Mixed) {
                Top.Volume += Rate
            } else {
                V.Solids.push({
                    Kind: L.Kind, Volume: Rate,
                    Density: Chem.Density ?? 2.0,
                    R: Chem.Color[0], G: Chem.Color[1], B: Chem.Color[2],
                    Roughness: Chem.Roughness ?? 0.65, Metallic: Chem.Metallic ?? 0,
                    Transparency: Chem.Transparency ?? 0, Emissive: 0,
                    Hydration: 0, Progress: 0, Mixed: false
                })
            }
            if (L.Volume <= 0.08) V.Liquids.splice(Li, 1)
        }

        for (const L of [...V.Liquids]) {
            const Chem = globalThis.Chemicals[L.Kind]
            if (!Chem) continue
            const Boil = Chem.Boil ?? 100
            const PressureBoost = (V.Pressure - 1.0) * 28.0
            const EffectiveBoil = Boil + PressureBoost
            if (V.Temperature <= EffectiveBoil + 1.5) continue
            const Excess = Math.max(0, V.Temperature - EffectiveBoil)
            let RateMultiplier = V.Sealed ? 0.18 : 1.45
            if (V.Sealed && V.Pressure > 2.0) RateMultiplier *= Math.max(0.08, 1.0 - (V.Pressure - 2.0) * 0.35)
            const Rate = Math.min(L.Volume, (0.85 + Excess * 0.12) * EffDt * RateMultiplier)
            if (Rate < 0.008) continue

            const IsWaterLike = L.Kind === this.Water || this.Aqueous.has(L.Kind)
            let Added = 0
            if (IsWaterLike) {
                Added = this.AddGas(V, this.Steam, Rate)
            } else if (Chem.VaporKey) {
                const VaporKind = this[Chem.VaporKey]
                if (VaporKind != null) Added = this.AddGas(V, VaporKind, Rate)
            }
            if (Added < 0.001) continue
            L.Volume -= Added
            V.Temperature = Math.max(EffectiveBoil - 4, V.Temperature - Added * 0.85)
            if (V.Sealed) {
                V.Pressure = Math.min(8.0, V.Pressure + Added * 0.09)
            }
            if (Math.random() < 0.55) {
                const Rad = Math.max(0.04, V.EffectiveBaseRadius * 0.48)
                this.Physics.EmitBubble(V.Id, (Math.random() - 0.5) * Rad, 0.1 + Math.random() * 0.3, (Math.random() - 0.5) * Rad, [Chem.Color[0], Chem.Color[1], Chem.Color[2]])
            }
            if (L.Volume <= 0.08) {
                const Idx = V.Liquids.indexOf(L)
                if (Idx !== -1) V.Liquids.splice(Idx, 1)
            }
            this.SetEquation((Chem.Formula ? Chem.Formula.join("") : Chem.Name) + " (l) → (g)")
        }
    }

    StepCombustion(V, EffDt, Dt) {
        let Burning = false
        const Spark = V.IgniteTimer > 0 || V.Burning || V.Temperature > 220 || (V.Heating && V.Temperature >= 70)
        for (const S of V.Solids) {
            if (S.Kind === this.Charcoal) S.Emissive = V.Temperature > 340 ? 1 : 0
        }

        const MgSolid = V.Solids.find(S => S.Kind === this.Magnesium)
        if (MgSolid && Spark) {
            const Rate = Math.min(MgSolid.Volume, 4.2 * Dt)
            MgSolid.Volume -= Rate
            V.Temperature = Math.min(1450, V.Temperature + 220 * Dt)
            this.AddSolidProduct(V, ["Mg", "O"], Rate * 1.5, 0.96, 0.96, 0.95, 0.85, 0, this.MgoSolid)
            this.Puff(V, [0.92, 0.94, 0.96], 0.8)
            if (this.Physics.Particles) {
                this.Physics.Particles.EmitFlash(V.Position[0], V.Position[1] + V.EffectiveHeight * 0.6, V.Position[2])
            }
            this.EmitFlames(V, 8, false, [1.0, 1.0, 1.0])
            Burning = true
            this.SetEquation("2Mg + O₂ = 2MgO  (Bright Flash)")
            if (MgSolid.Volume <= 0.12) V.Solids.splice(V.Solids.indexOf(MgSolid), 1)
        }

        const FlammableLiquids = !V.Sealed && Spark
        if (FlammableLiquids) {
            for (const L of V.Liquids) {
                const Fl = this.Flammables.get(L.Kind)
                if (!Fl || L.Volume <= 0.1) continue
                const Rate = Math.min(L.Volume, Fl.Rate * Dt)
                L.Volume -= Rate
                if (V.Temperature < 170) V.Temperature = Math.min(170, V.Temperature + Fl.Heat * Dt)
                this.AddGas(V, this.Co2, Rate * 1.1)
                this.EmitFlames(V, 3, Fl.Blue)
                if (Fl.Soot) this.Puff(V, [0.12, 0.12, 0.13], 0.3)
                Burning = true
                this.SetEquation(Fl.Eq)
            }
        }

        const H2Gas = V.Gases.find(G => G.Kind === this.H2)
        const O2Gas = V.Gases.find(G => G.Kind === this.O2)
        if (H2Gas && O2Gas && Spark && H2Gas.Volume > 2 && O2Gas.Volume > 1) {
            const Mix = Math.min(H2Gas.Volume, O2Gas.Volume * 2)
            const Power = Math.min(3.5, 0.40 + Mix / 36)
            H2Gas.Volume = 0
            O2Gas.Volume = Math.max(0, O2Gas.Volume - Mix * 0.5)
            this.AddChemical(V, globalThis.Chemicals[this.Water], Mix * 0.25)
            this.Detonate(V, Power, "2H₂ + O₂ = 2H₂O  (Explosion)")
        } else if (H2Gas && Spark && !V.Sealed && H2Gas.Volume > 0.05) {
            const Amt = Math.min(H2Gas.Volume, 18 * Dt)
            H2Gas.Volume -= Amt
            if (V.Temperature < 420) V.Temperature = Math.min(420, V.Temperature + 45 * Dt)
            this.AddChemical(V, globalThis.Chemicals[this.Water], Amt * 0.08)
            this.EmitFlames(V, 4, false)
            Burning = true
            this.SetEquation("2H₂ + O₂ = 2H₂O  (Hydrogen Burning)")
        }

        V.Burning = Burning
    }

    StepGasTubeTransfer(Dt) {
        const P = this.Physics
        if (!P.Connectors || !P.Connectors.length) return
        for (const Conn of P.Connectors) {
            const Va = P.VesselMap.get(Conn.VesselAId)
            const Vb = P.VesselMap.get(Conn.VesselBId)
            if (!Va || !Vb || Va.IsDestroyed || Vb.IsDestroyed) continue

            const Pa = Va.Pressure
            const Pb = Vb.Pressure
            const DiffP = Pa - Pb
            const High = DiffP > 0 ? Va : Vb
            const Low = DiffP > 0 ? Vb : Va
            const Mag = Math.abs(DiffP)

            if (Mag > 0.04 && High.Gases.length > 0) {
                const TransRate = Math.min(Mag * 8.5 * Dt, 24 * Dt)
                const TopGas = High.Gases[High.Gases.length - 1]
                const Amt = Math.min(TopGas.Volume, TransRate)
                if (Amt > 0.005) {
                    TopGas.Volume -= Amt
                    this.AddGas(Low, TopGas.Kind, Amt)
                    High.Pressure -= Mag * 0.12 * Dt
                    Low.Pressure += Mag * 0.12 * Dt
                    if (TopGas.Volume <= 0.05) High.Gases.pop()
                }
            } else if (High.Gases.length > 0) {
                for (const G of High.Gases) {
                    if (G.Volume < 0.1) continue
                    const LowG = Low.Gases.find(Og => Og.Kind === G.Kind)
                    const LowVol = LowG?.Volume ?? 0
                    if (G.Volume > LowVol + 0.2) {
                        const DiffRate = Math.min((G.Volume - LowVol) * 0.35 * Dt, 4.0 * Dt)
                        G.Volume -= DiffRate
                        this.AddGas(Low, G.Kind, DiffRate)
                    }
                }
            }
        }
    }

    Tick(Dt) {
        if (this.EquationTimer > 0) {
            this.EquationTimer = Math.max(0, this.EquationTimer - Dt)
            if (this.EquationTimer === 0) this.ActiveEquation = ""
        }
        const P = this.Physics
        for (const V of P.Vessels) {
            if (V.IgniteTimer > 0) V.IgniteTimer = Math.max(0, V.IgniteTimer - Dt)
            if (V.Stirring) this.StirVessel(V, Dt)
            const TempBoost = 1 + Math.max(0, (V.Temperature - 22) * 0.015)
            const StirBoost = V.Stirring ? 4.8 : 1.0
            const EffDt = Dt * TempBoost * StirBoost
            const Aq = V.Liquids.find(L => this.Aqueous.has(L.Kind))
            if (Aq && Aq.Volume > 0.05) {
                for (const Rule of this.Rules) {
                    Rule.call(this, V, Aq, EffDt, Dt)
                }
                this.UpdateAqueousAppearance(Aq)
            }
            this.StepPhaseChanges(V, EffDt, Dt)
            this.StepCombustion(V, EffDt, Dt)
            V.Liquids = V.Liquids.filter(L => L.Volume > 0.05)
            V.Solids = V.Solids.filter(S => S.Volume > 0.05)
            V.Gases = V.Gases.filter(G => G.Volume > 0.05)
        }
        this.StepGasTubeTransfer(Dt)
    }

    SummarizeVessel(Vessel) {
        const Summary = []
        for (const L of Vessel.Liquids) {
            const Chem = globalThis.Chemicals[L.Kind]
            if (!Chem) continue
            Summary.push({
                Formula: Chem.Formula,
                Color: [Math.round(L.R * 255), Math.round(L.G * 255), Math.round(L.B * 255)],
                Amount: L.Volume
            })
        }
        for (const S of Vessel.Solids) {
            const Formula = S.CustomFormula ?? globalThis.Chemicals[S.Kind]?.Formula
            if (!Formula) continue
            Summary.push({
                Formula,
                Color: [Math.round(S.R * 255), Math.round(S.G * 255), Math.round(S.B * 255)],
                Amount: S.Volume
            })
        }
        for (const G of Vessel.Gases) {
            const Chem = globalThis.Chemicals[G.Kind]
            if (!Chem) continue
            Summary.push({
                Formula: Chem.Formula,
                Color: [Math.round(G.R * 255), Math.round(G.G * 255), Math.round(G.B * 255)],
                Amount: G.Volume
            })
        }
        return Summary
    }
}