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
            this.DissolutionRule,
            this.NitrationRule,
            this.WaterMetalRule,
            this.AmmoniumBaseRule,
            this.NeutralizationRule,
            this.CarbonateAcidRule,
            this.ThiosulfateAcidRule,
            this.PermanganateRedoxRule,
            this.AquaRegiaRule,
            this.GoldReductionRule,
            this.HalogenDisplacementRule,
            this.PrecipitationRule,
            this.MetalAcidRule,
            this.AmphotericBaseRule,
            this.DecompositionRule,
            this.DisplacementRule,
            this.BasicOxideAcidRule,
            this.LimewaterRule,
            this.DehydrationRule,
            this.SulfideRule,
            this.GasAbsorptionRule
        ]

        this.DryRules = [
            this.ThermalDecompositionRule,
            this.CondensationRule,
            this.SublimationRule,
            this.ThermiteRule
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
        const Particles = this.Physics.Particles
        if (!Particles) return
        const Layout = Vessel.GetLayerLayout()
        if (!Layout.HasLiquid) return
        const MinT = Layout.SolidTopT > 0.03 ? Layout.SolidTopT : 0.03
        const MaxT = Math.max(MinT + 0.01, Layout.LiquidTopT)
        const BiasBottom = Vessel.Solids.length > 0
        for (let I = 0; I < Count; I++) {
            Particles.EmitBubbleInLayer(Vessel, MinT, MaxT, Color, 0.9 + Math.random() * 0.4, BiasBottom)
        }
    }

    EmitRodBubbles(Vessel, SolidObj, Count, Color = [0.95, 0.98, 1.0]) {
        const Particles = this.Physics.Particles
        if (!Particles || !Vessel || !SolidObj) return
        const Layout = Vessel.GetLayerLayout()
        if (!Layout.HasLiquid) return
        const Sx = Math.max(0.1, Vessel.EffectiveScaleX)
        const Sy = Math.max(0.1, Vessel.EffectiveScaleY)
        const LiqTopWorld = Vessel.Position[1] + Layout.LiquidTopT * Vessel.EffectiveHeight
        const LiqBotWorld = Vessel.Position[1] + Math.max(0.028, Layout.SolidTopT) * Vessel.EffectiveHeight

        const HalfL = SolidObj.EffectiveLength * 0.5
        const HalfVec = [0, HalfL, 0]
        const WorldHalf = [0, 0, 0]
        globalThis.Quat.RotateVec(SolidObj.Orientation, HalfVec, WorldHalf)

        const EndA = [SolidObj.Position[0] + WorldHalf[0], SolidObj.Position[1] + WorldHalf[1], SolidObj.Position[2] + WorldHalf[2]]
        const EndB = [SolidObj.Position[0] - WorldHalf[0], SolidObj.Position[1] - WorldHalf[1], SolidObj.Position[2] - WorldHalf[2]]

        const LowEnd = EndA[1] <= EndB[1] ? EndA : EndB
        const HighEnd = EndA[1] <= EndB[1] ? EndB : EndA

        const SubMinY = Math.max(LowEnd[1], LiqBotWorld)
        const SubMaxY = Math.min(HighEnd[1], LiqTopWorld - 0.015)
        if (SubMaxY <= SubMinY) return

        const Dy = HighEnd[1] - LowEnd[1]
        for (let I = 0; I < Count; I++) {
            const Wy = SubMinY + Math.random() * (SubMaxY - SubMinY)
            const Frac = Dy > 1e-4 ? (Wy - LowEnd[1]) / Dy : 0.5
            const Wx = LowEnd[0] + (HighEnd[0] - LowEnd[0]) * Frac + (Math.random() - 0.5) * SolidObj.EffectiveRadius * 1.5
            const Wz = LowEnd[2] + (HighEnd[2] - LowEnd[2]) * Frac + (Math.random() - 0.5) * SolidObj.EffectiveRadius * 1.5

            const Lx = (Wx - Vessel.Position[0]) / Sx
            const Ly = (Wy - Vessel.Position[1]) / Sy
            const Lz = (Wz - Vessel.Position[2]) / Sx
            Particles.EmitBubble(Vessel.Id, Lx, Ly, Lz, Color, 0.75 + Math.random() * 0.45)
        }
    }

    Puff(Vessel, Color, Chance = 1) {
        const Particles = this.Physics.Particles
        if (!Particles || Math.random() > Chance) return
        const Rad = Math.max(0.03, Vessel.TopRadius * 0.45)
        Particles.EmitSmoke(
            (Math.random() - 0.5) * Rad,
            Vessel.Height * (Vessel.Sealed || Vessel.HasBalloon ? 0.74 : 0.90),
            (Math.random() - 0.5) * Rad,
            Color,
            1,
            Vessel.Id
        )
    }

    EmitFlames(Vessel, Count, Blue, Tint = null) {
        const Particles = this.Physics.Particles
        if (!Particles) return
        const Rad = Math.max(0.05, Vessel.TopRadius * 0.50)
        for (let I = 0; I < Count; I++) {
            if (Math.random() > 0.85) continue
            Particles.EmitFlame(
                Vessel.Id,
                (Math.random() - 0.5) * Rad * 2,
                Vessel.Height * (0.50 + Math.random() * 0.35),
                (Math.random() - 0.5) * Rad * 2,
                Blue,
                1.0,
                Tint
            )
        }
    }

    ReleaseSuperheatedVessel(Vessel) {
        if (!Vessel || Vessel.IsDestroyed) return
        const P = this.Physics
        for (let I = Vessel.Liquids.length - 1; I >= 0; I--) {
            const L = Vessel.Liquids[I]
            const Chem = globalThis.Chemicals[L.Kind]
            if (!Chem) continue
            const Boil = Chem.Boil ?? 100
            if (Vessel.Temperature <= Boil + 1) continue
            const Superheat = Vessel.Temperature - Boil
            const Frac = Math.min(0.90, 0.22 + Superheat * 0.015)
            const FlashVol = L.Volume * Frac
            if (FlashVol <= 0.02) continue
            L.Volume -= FlashVol
            const VaporColor = (L.Kind === this.Water || this.Aqueous.has(L.Kind) || (Chem.Transparency ?? 0) > 0.72)
                ? [0.93, 0.96, 1.0]
                : [Math.min(1, L.R + 0.14), Math.min(1, L.G + 0.14), Math.min(1, L.B + 0.14)]
            if (P.Particles) {
                P.Particles.EmitFlashVaporCloud(Vessel, FlashVol, VaporColor, Superheat, true)
            }
            Vessel.Temperature = Math.max(Boil, Vessel.Temperature - Frac * 42)
        }
        Vessel.Liquids = Vessel.Liquids.filter(Item => Item.Volume > 0.001)
    }

    Detonate(Vessel, Power, Equation, Color = [1.0, 0.55, 0.12]) {
        const P = this.Physics
        Vessel.Temperature = Math.min(1400, Vessel.Temperature + 180 * Power)
        Vessel.Pressure = Math.min(10, Vessel.Pressure + Power * 2.2)
        Vessel.Highlight = 1
        if (Vessel.HasBalloon) {
            Vessel.HasBalloon = false
            Vessel.BalloonVolume = 0
            Vessel.BalloonInflation = 0
        }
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
            this.ReleaseSuperheatedVessel(Vessel)
        }
        Vessel.IgniteTimer = 0
    }

    FlashVaporizeVessel(Vessel) {
        if (!Vessel || Vessel.IsDestroyed) return
        const P = this.Physics
        const UnderPressure = Vessel.Pressure > 1.2 || Vessel.Sealed || Vessel.HasBalloon
        for (let I = Vessel.Liquids.length - 1; I >= 0; I--) {
            const L = Vessel.Liquids[I]
            const Chem = globalThis.Chemicals[L.Kind]
            if (!Chem) continue
            const Boil = Chem.Boil ?? 100
            const ShouldFlash = Vessel.Temperature >= Boil || (UnderPressure && Vessel.Temperature >= Boil - 5)
            if (ShouldFlash) {
                const Vol = L.Volume
                const Superheat = Math.max(6, Vessel.Temperature - Boil)
                const VaporColor = (L.Kind === this.Water || this.Aqueous.has(L.Kind) || (Chem.Transparency ?? 0) > 0.72)
                    ? [0.93, 0.96, 1.0]
                    : [Math.min(1, L.R + 0.14), Math.min(1, L.G + 0.14), Math.min(1, L.B + 0.14)]
                L.Volume = 0
                if (P.Particles && Vol > 0.02) {
                    P.Particles.EmitFlashVaporCloud(Vessel, Vol, VaporColor, Superheat, false)
                }
            }
        }
        if (P.Particles) {
            for (const G of Vessel.Gases) {
                if (G.Volume > 0.2) {
                    P.Particles.EmitFlashVaporCloud(Vessel, G.Volume * 0.45, [G.R, G.G, G.B], 12, false)
                }
            }
        }
        Vessel.Liquids = Vessel.Liquids.filter(Item => Item.Volume > 0.001)
    }

    ShatterVessel(Vessel) {
        if (!Vessel || Vessel.IsDestroyed) return
        const P = this.Physics
        const HadSuperheated = Vessel.Liquids.some(L => {
            const Boil = globalThis.Chemicals[L.Kind]?.Boil ?? 100
            return Vessel.Temperature >= Boil - 5
        })
        this.FlashVaporizeVessel(Vessel)
        if (P.Particles) {
            P.Particles.EmitGlassShatter(Vessel)
            P.Particles.EmitFluidExplosionSplatter(Vessel, 2.5)
            if (HadSuperheated) {
                P.Particles.EmitBurst(Vessel.Position[0], Vessel.Position[1] + Vessel.EffectiveHeight * 0.45, Vessel.Position[2], 1.2, [0.92, 0.96, 1.0])
            }
        }
        P.RemoveVessel(Vessel)
    }

    Spill(Vessel, Compound, Ml) {
        const Particles = this.Physics.Particles
        if (!Particles || Ml < 0.05) return
        Particles.EmitSpill(Vessel, Compound.Color, Math.min(8, Math.ceil(Ml * 1.5)))
    }

    AddGas(Vessel, GasKind, VolumeMl) {
        if (GasKind < 0 || !Vessel || Vessel.IsDestroyed) return 0
        const Chem = globalThis.Chemicals[GasKind]
        if (!Chem) return 0
        Vessel.GasEvolved = (Vessel.GasEvolved ?? 0) + VolumeMl
        const MaxGas = Vessel.HasBalloon ? Vessel.EffectiveCapacity + 560 : Vessel.EffectiveCapacity
        const Room = Math.max(0, MaxGas - Vessel.TotalGasVolume)
        const Added = Math.min(VolumeMl, Room)
        if (Added <= 0.001) return 0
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
        if (VolumeMl <= 0.005) return
        if (CustomKind < 0) globalThis.LabCloud?.RegisterCustomChemical(Formula, [R, G, B], Roughness, Metallic)
        const Bulk = 3.2
        let EffectiveVol = VolumeMl * Bulk
        const Room = Math.max(0, Vessel.RemainingCapacity)
        if (EffectiveVol > Room) {
            const Overflow = EffectiveVol - Room
            EffectiveVol = Room
            if (this.Physics.Particles && !Vessel.IsDestroyed) {
                this.Physics.Particles.EmitSolidSpill(Vessel, [R, G, B], Overflow)
            }
        }
        if (EffectiveVol <= 0.005) return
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

    AddChemical(Vessel, Compound, VolumeMl, ForceSolid = false) {
        if (!Vessel || Vessel.IsDestroyed) return 0
        const Kind = globalThis.Chemicals.findIndex(Item => Item.Key === Compound.Key || Item.Name === Compound.Name)
        if (Kind < 0) return 0
        if (Compound.State === "Gas") {
            return this.AddGas(Vessel, Kind, VolumeMl)
        }
        const Room = Vessel.RemainingCapacity
        if (Compound.State === "Liquid" && VolumeMl > Room + 0.05 && !Vessel.Sealed && !Vessel.HasBalloon) this.Spill(Vessel, Compound, VolumeMl - Room)
        if (Room <= 0.005) return 0
        const Added = Math.min(VolumeMl, Room)
        const MeltPt = Compound.Melt
        const AsLiquid = !ForceSolid && (Compound.State === "Liquid" || (Compound.State === "Particle" && MeltPt != null && Vessel.Temperature >= MeltPt - 0.5))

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
                if (Compound.IsAquaRegia) {
                    Target.Ions["H+"] = (Target.Ions["H+"] || 0) + Added * 0.64
                    Target.Ions["Cl-"] = (Target.Ions["Cl-"] || 0) + Added * 0.48
                    Target.Ions["NO3-"] = (Target.Ions["NO3-"] || 0) + Added * 0.16
                } else if (Compound.Key !== "Water") {
                    if (Compound.Cation) Target.Ions[Compound.Cation] = (Target.Ions[Compound.Cation] || 0) + Added * 0.16
                    if (Compound.Anion) Target.Ions[Compound.Anion] = (Target.Ions[Compound.Anion] || 0) + Added * 0.16
                    if (Compound.AcidStrength) Target.Ions["H+"] = (Target.Ions["H+"] || 0) + Added * 0.16 * Compound.AcidStrength
                    if (Compound.BaseStrength) Target.Ions["OH-"] = (Target.Ions["OH-"] || 0) + Added * 0.16 * Compound.BaseStrength
                }
                if (Compound.Peroxide) Target.Ions["O2_2-"] = (Target.Ions["O2_2-"] || 0) + Added * 0.18
                if (Compound.Indicator) Target.Ions["Indicator"] = (Target.Ions["Indicator"] || 0) + Added * 0.25
                if (Compound.BtbIndicator) Target.Ions["BtbIndicator"] = (Target.Ions["BtbIndicator"] || 0) + Added * 0.25
                this.UpdateAqueousAppearance(Target)
            }
        } else {
            const Grain = ForceSolid ? 0 : (Compound.GrainSize != null ? Compound.GrainSize : (Compound.Metal ? 2 : Compound.SolubleSalt ? 0 : 1))
            let Target = Vessel.Solids.find(S => S.Kind === Kind && !S.CustomFormula)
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
        const CuNh3Frac = GetFrac("CuNH3", 14)
        const PurpleFrac = GetFrac("MnO4-", 22)
        const Iron3Frac = GetFrac("Fe3+", 14)
        const Iron2Frac = GetFrac("Fe2+", 14)
        const NickelFrac = GetFrac("Ni2+", 14)
        const Chrom3Frac = GetFrac("Cr3+", 14)
        const DichromFrac = GetFrac("Cr2O7_2-", 18)
        const ChromFrac = GetFrac("CrO4_2-", 16)
        const CobaltFrac = GetFrac("Co2+", 14)
        const BloodFrac = GetFrac("FeSCN2+", 20)
        const GoldFrac = GetFrac("Au3+", 16)
        const PtFrac = GetFrac("Pt4+", 14)
        const I2TintFrac = GetFrac("I2Tint", 10)
        const IndicatorAmt = Ions["Indicator"] || 0
        const BtbAmt = Ions["BtbIndicator"] || 0
        const HNet = (Ions["H+"] || 0) - (Ions["OH-"] || 0)
        const PinkFrac = IndicatorAmt > 0.02 && HNet < -0.02 ? Math.min(1, (Math.abs(HNet) / Vol) * 16) : 0

        let R = 0.64, G = 0.88, B = 0.99
        R += (0.12 - R) * CopperFrac; G += (0.58 - G) * CopperFrac; B += (0.96 - B) * CopperFrac
        R += (0.88 - R) * Iron3Frac; G += (0.62 - G) * Iron3Frac; B += (0.14 - B) * Iron3Frac
        R += (0.58 - R) * Iron2Frac; G += (0.82 - G) * Iron2Frac; B += (0.68 - B) * Iron2Frac
        R += (0.16 - R) * NickelFrac; G += (0.78 - G) * NickelFrac; B += (0.44 - B) * NickelFrac
        R += (0.12 - R) * Chrom3Frac; G += (0.56 - G) * Chrom3Frac; B += (0.34 - B) * Chrom3Frac
        R += (0.96 - R) * DichromFrac; G += (0.38 - G) * DichromFrac; B += (0.04 - B) * DichromFrac
        R += (0.98 - R) * ChromFrac; G += (0.86 - G) * ChromFrac; B += (0.10 - B) * ChromFrac
        R += (0.92 - R) * CobaltFrac; G += (0.44 - G) * CobaltFrac; B += (0.60 - B) * CobaltFrac
        R += (0.08 - R) * CuNh3Frac; G += (0.16 - G) * CuNh3Frac; B += (0.82 - B) * CuNh3Frac
        R += (0.66 - R) * BloodFrac; G += (0.04 - G) * BloodFrac; B += (0.04 - B) * BloodFrac
        R += (0.96 - R) * PinkFrac; G += (0.16 - G) * PinkFrac; B += (0.68 - B) * PinkFrac
        R += (0.74 - R) * PurpleFrac; G += (0.10 - G) * PurpleFrac; B += (0.72 - B) * PurpleFrac
        R += (0.98 - R) * GoldFrac; G += (0.78 - G) * GoldFrac; B += (0.08 - B) * GoldFrac
        R += (0.92 - R) * PtFrac; G += (0.42 - G) * PtFrac; B += (0.10 - B) * PtFrac
        R += (0.88 - R) * I2TintFrac; G += (0.58 - G) * I2TintFrac; B += (0.16 - B) * I2TintFrac

        let BtbFrac = 0
        if (BtbAmt > 0.02) {
            BtbFrac = Math.min(1, (BtbAmt / Vol) * 14)
            let Br = 0.16, Bg = 0.72, Bb = 0.36
            if (HNet > 0.02) {
                const AcidT = Math.min(1, (HNet / Vol) * 16)
                Br += (0.96 - Br) * AcidT; Bg += (0.84 - Bg) * AcidT; Bb += (0.10 - Bb) * AcidT
            } else if (HNet < -0.02) {
                const BaseT = Math.min(1, (Math.abs(HNet) / Vol) * 16)
                Br += (0.10 - Br) * BaseT; Bg += (0.46 - Bg) * BaseT; Bb += (0.94 - Bb) * BaseT
            }
            R += (Br - R) * BtbFrac; G += (Bg - G) * BtbFrac; B += (Bb - B) * BtbFrac
        }

        Layer.R = R
        Layer.G = G
        Layer.B = B
        Layer.Transparency = 0.88 - Math.max(CopperFrac * 0.20, PurpleFrac * 0.44, Iron3Frac * 0.32, PinkFrac * 0.30, BloodFrac * 0.50, CuNh3Frac * 0.42, DichromFrac * 0.35, BtbFrac * 0.25, GoldFrac * 0.28, PtFrac * 0.30)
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

    SaltFor(Cation, Anion) {
        this.SaltCache ??= new Map()
        const Key = Cation + "|" + Anion
        if (this.SaltCache.has(Key)) return this.SaltCache.get(Key)
        const Found = globalThis.Chemicals.find(C => C.State === "Particle" && C.SolubleSalt && C.Cation === Cation && C.Anion === Anion) ?? null
        this.SaltCache.set(Key, Found)
        return Found
    }

    SolubilityFactor(Chem, Temp) {
        const Coeffs = {
            Salt: 0.001, Kno3Solid: 0.0257, Cacl2Solid: 0.011, NaohSolid: 0.01, KohSolid: 0.008,
            CalciumHydroxideSolid: -0.009, Kclo3: 0.03, PermanganateSolid: 0.025, Agno3Solid: 0.012,
            Nh4clSolid: 0.012, Bicarb: 0.02, PotassiumDichromate: 0.04, Sucrose: 0.008,
            Chalcanthite: 0.018, KiSolid: 0.004, AmmoniumNitrate: 0.015
        }
        const C = Chem.SolTempCoeff ?? Coeffs[Chem.Key] ?? 0.012
        const T = Math.max(0, Math.min(110, Temp ?? 22))
        return Math.max(0.2, Math.min(12, Math.exp(C * (T - 20))))
    }

    SaturationLimit(Chem, Aq, Temp = 20) {
        return Math.max(0, Aq.Volume) * ((Chem.Solubility ?? 0) / 100) * this.SolubilityFactor(Chem, Temp) / Math.max(0.1, Chem.Density ?? 1)
    }

    StepCrystallization(V, Dt) {
        const Aq = V.Liquids.find(L => this.Aqueous.has(L.Kind))
        if (!Aq || !Aq.Ions) return
        const Dry = Aq.Volume < 0.15
        const Layout = V.GetLayerLayout()
        for (const Cat in Aq.Ions) {
            if ((Aq.Ions[Cat] || 0) < 0.01) continue
            for (const An in Aq.Ions) {
                if (Cat === An || (Aq.Ions[An] || 0) < 0.01) continue
                const Salt = this.SaltFor(Cat, An)
                if (!Salt) continue
                const Dissolved = Math.min(Aq.Ions[Cat], Aq.Ions[An]) / 0.16
                const Excess = Dissolved - this.SaturationLimit(Salt, Aq, V.Temperature)
                if (Excess <= 0.01) continue
                const Want = Dry ? Dissolved : Math.min(Excess, 6.0 * Dt)
                const Added = this.AddChemical(V, Salt, Want)
                if (Added <= 0) continue
                Aq.Ions[Cat] = Math.max(0, Aq.Ions[Cat] - Added * 0.16)
                Aq.Ions[An] = Math.max(0, Aq.Ions[An] - Added * 0.16)
                if (this.Physics.Particles && Layout.HasLiquid && Math.random() < 0.55) {
                    this.Physics.Particles.EmitCrystalInLayer(V, Layout.SolidTopT, Layout.LiquidTopT, Salt.Color, 0.75, false)
                }
                this.SetEquation(`${Cat} + ${An} = ${Salt.Formula.map(P => P.replace("-", "")).join("")}↓  (Crystallization)`)
            }
        }
    }

    DissolutionRule(V, Aq, EffDt, Dt) {
        if (!Aq || Aq.Volume < 0.08 || !V.Solids.length) return false
        if (!Aq.Ions) Aq.Ions = {}
        let Reacted = false
        for (let I = V.Solids.length - 1; I >= 0; I--) {
            const S = V.Solids[I]
            const Chem = globalThis.Chemicals[S.Kind]
            if (!Chem) continue
            const IsSoap = Chem.Key === "Soap"
            const CanDissolve = Chem.SolubleSalt || Chem.Indicator || Chem.BtbIndicator || Chem.WaterSlake || Chem.Hydratable || IsSoap
            if (!CanDissolve) continue

            const Sol = Chem.WaterSlake ? 4.0 : (Chem.Solubility ?? 0.5)
            const Speed = Math.min(16, Math.max(1.2, Sol * 0.24)) * EffDt
            let Amt = Math.min(S.Volume, Aq.Volume * 0.25, Speed)
            if (Chem.Cation && Chem.Anion && !Chem.WaterSlake && Chem.Solubility != null) {
                const DissolvedNow = Math.min(Aq.Ions[Chem.Cation] || 0, Aq.Ions[Chem.Anion] || 0) / 0.16
                Amt = Math.min(Amt, this.SaturationLimit(Chem, Aq, V.Temperature) - DissolvedNow)
            }
            if (Amt <= 0.008) continue

            S.Volume -= Amt
            if (Chem.Cation) Aq.Ions[Chem.Cation] = (Aq.Ions[Chem.Cation] || 0) + Amt * 0.16
            if (Chem.Anion) Aq.Ions[Chem.Anion] = (Aq.Ions[Chem.Anion] || 0) + Amt * 0.16
            if (Chem.BaseStrength) Aq.Ions["OH-"] = (Aq.Ions["OH-"] || 0) + Amt * 0.16 * Chem.BaseStrength
            if (Chem.AcidStrength) Aq.Ions["H+"] = (Aq.Ions["H+"] || 0) + Amt * 0.16 * Chem.AcidStrength
            if (Chem.Indicator) Aq.Ions["Indicator"] = (Aq.Ions["Indicator"] || 0) + Amt * 0.35
            if (Chem.BtbIndicator) Aq.Ions["BtbIndicator"] = (Aq.Ions["BtbIndicator"] || 0) + Amt * 0.35
            if (IsSoap) Aq.Ions["Surfactant"] = (Aq.Ions["Surfactant"] || 0) + Amt * 0.35

            if (Chem.WaterSlake) {
                Aq.Ions["Ca2+"] = (Aq.Ions["Ca2+"] || 0) + Amt * 0.16
                Aq.Ions["OH-"] = (Aq.Ions["OH-"] || 0) + Amt * 0.32
                V.Temperature = Math.min(125, V.Temperature + 24 * Dt)
                this.SetEquation("CaO + H₂O = Ca(OH)₂  (Exothermic Slaking)")
            } else if (Chem.Hydratable) {
                V.Temperature = Math.min(115, V.Temperature + 14 * Dt)
                this.SetEquation("CuSO₄ + 5H₂O = CuSO₄·5H₂O  (Hydration)")
            } else if (Chem.HeatDissolve) {
                V.Temperature = Math.min(115, V.Temperature + Chem.HeatDissolve * 0.8 * Dt)
            } else if (Chem.EndothermicDissolve) {
                V.Temperature = Math.max(-10, V.Temperature - Chem.EndothermicDissolve * 0.8 * Dt)
            }

            Reacted = true
            if (S.Volume <= 0.005) V.Solids.splice(I, 1)
        }
        return Reacted
    }

    NitrationRule(V, Aq, EffDt, Dt) {
        const Gly = V.Liquids.find(L => L.Kind === this.Glycerol)
        if (!Gly || Gly.Volume < 0.04) return false
        const H = Aq.Ions?.["H+"] || 0
        const No3 = Aq.Ions?.["NO3-"] || 0
        const So4 = Aq.Ions?.["SO4_2-"] || 0
        if (H < 0.22 || No3 < 0.12 || So4 < 0.08) return false
        const Amt = Math.min(Gly.Volume, No3 * 0.4, H * 0.3, 2.2 * EffDt)
        if (Amt <= 0.005) return false
        Gly.Volume -= Amt
        Aq.Ions["NO3-"] -= Amt * 0.48
        Aq.Ions["H+"] -= Amt * 0.48
        this.AddChemical(V, globalThis.Chemicals[this.Water], Amt * 0.45)
        if (this.Nitroglycerin != null) {
            this.AddChemical(V, globalThis.Chemicals[this.Nitroglycerin], Amt * 1.1)
        }
        V.Temperature = Math.min(220, V.Temperature + 28 * Dt)
        this.SetEquation("C₃H₅(OH)₃ + 3HNO₃ =(H₂SO₄)= C₃H₅(ONO₂)₃ + 3H₂O")
        if (Gly.Volume <= 0.001) V.Liquids.splice(V.Liquids.indexOf(Gly), 1)
        return true
    }

    IsInsoluble(Cation, Anion) {
        const Cat = this.GetIonElement(Cation)
        const An = this.GetIonElement(Anion)
        if (!Cat || !An) return false
        const Alkali = ["Na", "K", "NH4", "Li", "H"]
        if (Alkali.includes(Cat)) return false
        if (["NO3", "ClO3", "CH3COO", "MnO4", "SCN", "S2O3"].includes(An)) return false
        if (An === "FeCN6") {
            return ["Fe", "Cu", "Zn", "Ag"].includes(Cat)
        }
        if (An === "CrO4") {
            return ["Pb", "Ag", "Ba", "Sr"].includes(Cat)
        }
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
        if (Cat === "Ag" && An === "CrO4") return [0.76, 0.16, 0.08]
        if (Cat === "Pb" && An === "I") return [0.98, 0.82, 0.08]
        if (Cat === "Pb" && An === "CrO4") return [0.98, 0.82, 0.06]
        if (Cat === "Ba" && An === "CrO4") return [0.94, 0.86, 0.24]
        if (Cat === "Pb" && An === "SO4") return [0.97, 0.97, 0.97]
        if (Cat === "Ba" && An === "SO4") return [0.98, 0.98, 0.99]
        if (Cat === "Sr" && An === "SO4") return [0.97, 0.97, 0.98]
        if (Cat === "Ba" && An === "CO3") return [0.95, 0.95, 0.94]
        if (Cat === "Cu" && An === "OH") return [0.18, 0.70, 0.96]
        if (Cat === "Cu" && An === "CO3") return [0.26, 0.72, 0.54]
        if (Cat === "Cu" && An === "FeCN6") return [0.42, 0.16, 0.10]
        if (Cat === "Fe" && An === "FeCN6") return [0.05, 0.14, 0.46]
        if (Cat === "Fe" && An === "OH") return [0.58, 0.22, 0.10]
        if (Cat === "Ni" && An === "OH") return [0.38, 0.82, 0.48]
        if (Cat === "Ca" && An === "CO3") return [0.94, 0.95, 0.93]
        if (An === "S") return [0.08, 0.08, 0.09]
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
                this.SetEquation(`2${Chem.Element} + 2H₂O = 2${Chem.Element}OH + H₂↑`)
                Reacted = true
                if (S.Volume <= 0.05) V.Solids.splice(V.Solids.indexOf(S), 1)
            }
        }
        return Reacted
    }

    AmmoniumBaseRule(V, Aq, EffDt, Dt) {
        const Nh4 = Aq.Ions["NH4+"] || 0
        const Oh = Aq.Ions["OH-"] || 0
        if (Nh4 > 0.06 && Oh > 0.06) {
            const Amt = Math.min(Nh4, Oh, 6.0 * EffDt)
            if (Amt > 0.01) {
                Aq.Ions["NH4+"] -= Amt
                Aq.Ions["OH-"] -= Amt
                this.AddGas(V, this.Nh3, Amt * 2.2)
                this.AddChemical(V, globalThis.Chemicals[this.Water], Amt * 0.15)
                this.Fizz(V, 1)
                this.SetEquation("NH₄⁺ + OH⁻ = NH₃↑ + H₂O")
                return true
            }
        }
        return false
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

    ThiosulfateAcidRule(V, Aq, EffDt, Dt) {
        const H = Aq.Ions["H+"] || 0
        const Thio = Aq.Ions["S2O3_2-"] || 0
        if (H > 0.05 && Thio > 0.05) {
            const Amt = Math.min(H * 0.5, Thio, 4.5 * EffDt)
            if (Amt > 0.01) {
                Aq.Ions["H+"] -= Amt * 2
                Aq.Ions["S2O3_2-"] -= Amt
                this.AddSolidProduct(V, ["S"], Amt * 1.4, 0.92, 0.86, 0.22, 0.82, 0, this.Sulfur)
                this.AddGas(V, this.So2, Amt * 1.4)
                this.Fizz(V, 2)
                this.SetEquation("S₂O₃²⁻ + 2H⁺ = S↓ + SO₂↑ + H₂O")
                return true
            }
        }
        return false
    }

    PermanganateRedoxRule(V, Aq, EffDt, Dt) {
        const Mno4 = Aq.Ions["MnO4-"] || 0
        if (Mno4 < 0.04) return false
        const Peroxide = Aq.Ions["O2_2-"] || 0
        const H = Aq.Ions["H+"] || 0
        const Cl = Aq.Ions["Cl-"] || 0
        if (Peroxide > 0.04 && H > 0.04) {
            const Amt = Math.min(Mno4, Peroxide * 0.4, H * 0.3, 6.0 * EffDt)
            if (Amt > 0.005) {
                Aq.Ions["MnO4-"] -= Amt
                Aq.Ions["O2_2-"] -= Amt * 2.5
                Aq.Ions["H+"] -= Amt * 3
                this.AddGas(V, this.O2, Amt * 3.5)
                this.Fizz(V, 4)
                this.SetEquation("2MnO₄⁻ + 5H₂O₂ + 6H⁺ = 2Mn²⁺ + 5O₂↑ + 8H₂O")
                return true
            }
        }
        if (H > 0.25 && Cl > 0.25) {
            const Amt = Math.min(Mno4, Cl * 0.2, H * 0.15, 3.5 * EffDt)
            if (Amt > 0.005) {
                Aq.Ions["MnO4-"] -= Amt
                Aq.Ions["Cl-"] -= Amt * 4
                Aq.Ions["H+"] -= Amt * 5
                this.AddGas(V, this.Cl2, Amt * 2.8)
                this.Fizz(V, 3, [0.74, 0.88, 0.36])
                this.SetEquation("2KMnO₄ + 16HCl = 2KCl + 2MnCl₂ + 5Cl₂↑ + 8H₂O")
                return true
            }
        }
        return false
    }

    AquaRegiaRule(V, Aq, EffDt, Dt) {
        const H = Aq.Ions["H+"] || 0
        const No3 = Aq.Ions["NO3-"] || 0
        const Cl = Aq.Ions["Cl-"] || 0
        if (H < 0.18 || No3 < 0.04 || Cl < 0.12) return false
        let Reacted = false
        for (let I = V.Solids.length - 1; I >= 0; I--) {
            const S = V.Solids[I]
            if (S.Kind !== this.GoldMetal && S.Kind !== this.PlatinumMetal) continue
            const Amt = Math.min(S.Volume, H * 0.25, No3 * 0.8, Cl * 0.25, 3.2 * EffDt)
            if (Amt <= 0.005) continue
            S.Volume -= Amt
            Aq.Ions["H+"] -= Amt * 0.7
            Aq.Ions["NO3-"] -= Amt * 0.25
            Aq.Ions["Cl-"] -= Amt * 0.85
            if (S.Kind === this.GoldMetal) {
                Aq.Ions["Au3+"] = (Aq.Ions["Au3+"] || 0) + Amt * 0.55
                this.AddGas(V, this.NitricOxide, Amt * 1.4)
                this.Fizz(V, 2, [0.96, 0.78, 0.18])
                this.SetEquation("Au + HNO₃ + 4HCl = HAuCl₄ + NO↑ + 2H₂O  (Gold Dissolution)")
            } else {
                Aq.Ions["Pt4+"] = (Aq.Ions["Pt4+"] || 0) + Amt * 0.50
                this.AddGas(V, this.NitricOxide, Amt * 1.3)
                this.Fizz(V, 2, [0.92, 0.48, 0.16])
                this.SetEquation("3Pt + 4HNO₃ + 18HCl = 3H₂PtCl₆ + 4NO↑ + 8H₂O")
            }
            V.Temperature = Math.min(115, V.Temperature + 6 * Dt)
            Reacted = true
            if (S.Volume <= 0.02) V.Solids.splice(I, 1)
        }
        return Reacted
    }

    GoldReductionRule(V, Aq, EffDt, Dt) {
        const Au = Aq.Ions["Au3+"] || 0
        if (Au < 0.03) return false
        const Fe2 = Aq.Ions["Fe2+"] || 0
        if (Fe2 > 0.04) {
            const Amt = Math.min(Au, Fe2 * 0.33, 2.8 * EffDt)
            if (Amt > 0.005) {
                Aq.Ions["Au3+"] -= Amt
                Aq.Ions["Fe2+"] -= Amt * 3
                Aq.Ions["Fe3+"] = (Aq.Ions["Fe3+"] || 0) + Amt * 3
                this.AddSolidProduct(V, ["Au"], Amt * 0.9, 0.96, 0.78, 0.22, 0.22, 1.0, this.GoldMetal)
                this.SetEquation("AuCl₄⁻ + 3Fe²⁺ = Au↓ + 3Fe³⁺ + 4Cl⁻  (Gold Recovery)")
                return true
            }
        }
        return false
    }

    HalogenDisplacementRule(V, Aq, EffDt, Dt) {
        const Cl2Gas = this.GasOf(V, this.Cl2)
        const BromineLiq = V.Liquids.find(L => L.Kind === this.Bromine)
        const Iodide = Aq.Ions["I-"] || 0
        const Bromide = Aq.Ions["Br-"] || 0
        let Reacted = false
        if (Cl2Gas && Cl2Gas.Volume > 0.05 && Iodide > 0.04) {
            const Amt = Math.min(Cl2Gas.Volume * 0.25, Iodide * 0.5, 3.5 * EffDt)
            if (Amt > 0.005) {
                Cl2Gas.Volume -= Amt * 2
                Aq.Ions["I-"] -= Amt * 2
                Aq.Ions["Cl-"] = (Aq.Ions["Cl-"] || 0) + Amt * 2
                this.AddSolidProduct(V, ["I", "2"], Amt * 1.4, 0.22, 0.12, 0.30, 0.4, 0.2, this.Iodine)
                this.SetEquation("Cl₂ + 2KI = 2KCl + I₂↓")
                Reacted = true
            }
        }
        if (Cl2Gas && Cl2Gas.Volume > 0.05 && Bromide > 0.04) {
            const Amt = Math.min(Cl2Gas.Volume * 0.25, Bromide * 0.5, 3.5 * EffDt)
            if (Amt > 0.005) {
                Cl2Gas.Volume -= Amt * 2
                Aq.Ions["Br-"] -= Amt * 2
                Aq.Ions["Cl-"] = (Aq.Ions["Cl-"] || 0) + Amt * 2
                this.AddChemical(V, globalThis.Chemicals[this.Bromine], Amt * 1.2)
                this.SetEquation("Cl₂ + 2Br⁻ = 2Cl⁻ + Br₂")
                Reacted = true
            }
        }
        if (BromineLiq && BromineLiq.Volume > 0.05 && Iodide > 0.04) {
            const Amt = Math.min(BromineLiq.Volume, Iodide * 0.5, 3.5 * EffDt)
            if (Amt > 0.005) {
                BromineLiq.Volume -= Amt
                Aq.Ions["I-"] -= Amt * 2
                Aq.Ions["Br-"] = (Aq.Ions["Br-"] || 0) + Amt * 2
                this.AddSolidProduct(V, ["I", "2"], Amt * 1.4, 0.22, 0.12, 0.30, 0.4, 0.2, this.Iodine)
                this.SetEquation("Br₂ + 2KI = 2KBr + I₂↓")
                Reacted = true
            }
        }
        return Reacted
    }

    PrecipitationRule(V, Aq, EffDt) {
        if (!Aq.Ions) return false
        const CationList = ["Na+", "K+", "NH4+", "H+", "Ca2+", "Cu2+", "Fe3+", "Fe2+", "Ni2+", "Ag+", "Pb2+", "Ba2+", "Sr2+", "Li+", "Mg2+", "Zn2+", "Al3+"]
        const AnionList = ["Cl-", "Br-", "I-", "F-", "OH-", "NO3-", "SO4_2-", "CO3_2-", "HCO3-", "PO4_3-", "S_2-", "O_2-", "CH3COO-", "MnO4-", "ClO3-", "CrO4_2-", "FeCN6_4-"]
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
                        this.AddSolidProduct(V, Formula, Amt * 2.4, Color[0], Color[1], Color[2], 0.72, 0, -100)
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
                if (S.Volume <= 0.05) V.Solids.splice(V.Solids.indexOf(S), 1)
            }
        }
        return Reacted
    }

    AmphotericBaseRule(V, Aq, EffDt, Dt) {
        const Oh = Aq.Ions["OH-"] || 0
        if (Oh < 0.15) return false
        const Metals = V.Solids.filter(S => globalThis.Chemicals[S.Kind]?.Amphoteric || globalThis.Chemicals[S.Kind]?.Key === "Zinc")
        if (!Metals.length) return false
        let Reacted = false
        for (const S of Metals) {
            const Chem = globalThis.Chemicals[S.Kind]
            const Amt = Math.min(S.Volume, Oh * 0.4, 4.2 * EffDt)
            if (Amt > 0.01) {
                S.Volume -= Amt
                Aq.Ions["OH-"] -= Amt * 0.8
                this.AddGas(V, this.H2, Amt * 1.8)
                V.Temperature = Math.min(115, V.Temperature + 6 * Dt)
                this.Fizz(V, 2)
                this.SetEquation(`2${Chem.Element} + 2OH⁻ + 6H₂O = 2[${Chem.Element}(OH)₄]⁻ + 3H₂↑`)
                Reacted = true
                if (S.Volume <= 0.05) V.Solids.splice(V.Solids.indexOf(S), 1)
            }
        }
        return Reacted
    }

    DecompositionRule(V, Aq, EffDt, Dt) {
        const Peroxide = Aq.Ions["O2_2-"] || 0
        if (Peroxide <= 0.06) return false
        const HasMnO2 = V.Solids.some(S => S.Kind === this.Mno2Solid)
        const HasYeast = V.Solids.some(S => S.Kind === this.Yeast)
        const HasIodide = (Aq.Ions["I-"] || 0) > 0.02
        const HasPermanganate = (Aq.Ions["MnO4-"] || 0) > 0.02
        const HasIron3 = (Aq.Ions["Fe3+"] || 0) > 0.05
        const HasCatalystObj = this.Physics.SolidObjects.some(Obj =>
            !Obj.IsDestroyed && Obj.SubmergedVesselId === V.Id &&
            (globalThis.Chemicals[Obj.Kind]?.Catalyst || globalThis.Chemicals[Obj.Kind]?.Key === "Mno2Solid")
        )
        if (V.Temperature <= 65 && !HasMnO2 && !HasYeast && !HasIodide && !HasPermanganate && !HasIron3 && !HasCatalystObj) return false

        const CatFactor = HasIodide ? 2.15 : HasMnO2 ? 1.85 : HasYeast ? 1.65 : HasPermanganate ? 1.6 : HasCatalystObj ? 1.15 : HasIron3 ? 0.85 : 0.45
        const Decomp = Math.min(Peroxide, 14 * CatFactor * EffDt)
        Aq.Ions["O2_2-"] -= Decomp
        if (HasIodide) Aq.Ions["I2Tint"] = Math.min(0.45, (Aq.Ions["I2Tint"] || 0) + Decomp * 0.025)
        this.AddChemical(V, globalThis.Chemicals[this.Water], Decomp * 0.58)
        this.AddGas(V, this.O2, Decomp * 4.8)
        V.Temperature = Math.min(108, V.Temperature + (CatFactor > 1 ? 26 : 8) * Dt)
        this.Fizz(V, CatFactor > 1 ? 5 : 2)
        if (HasYeast) this.SetEquation("2H₂O₂ =(Catalase)= 2H₂O + O₂↑  (Elephant's Toothpaste)")
        else if (HasIodide) this.SetEquation("2H₂O₂ =(I⁻)= 2H₂O + O₂↑  (Elephant's Toothpaste)")
        else if (HasMnO2) this.SetEquation("2H₂O₂ =(MnO₂)= 2H₂O + O₂↑")
        else if (HasPermanganate) this.SetEquation("2H₂O₂ =(MnO₄⁻)= 2H₂O + O₂↑")
        else this.SetEquation("2H₂O₂ = 2H₂O + O₂↑")
        return true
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
                    if (S.Volume <= 0.02) V.Solids.splice(I, 1)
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
                    if (S.Volume <= 0.02) V.Solids.splice(I, 1)
                }
            } else if (Chem.Key === "Calcite" && V.Temperature >= 825) {
                const Amt = Math.min(S.Volume, 3.0 * Dt)
                if (Amt > 0.01) {
                    S.Volume -= Amt
                    this.AddSolidProduct(V, ["Ca", "O"], Amt * 0.58, 0.95, 0.95, 0.92, 0.85, 0, this.CalciumOxide)
                    this.AddGas(V, this.Co2, Amt * 1.4)
                    this.SetEquation("CaCO₃ = CaO + CO₂↑")
                    Reacted = true
                    if (S.Volume <= 0.02) V.Solids.splice(I, 1)
                }
            } else if (Chem.Key === "AmmoniumDichromate" && V.Temperature >= 175) {
                const Amt = Math.min(S.Volume, 4.5 * Dt)
                if (Amt > 0.01) {
                    S.Volume -= Amt
                    this.AddSolidProduct(V, ["Cr-2", "O-3"], Amt * 1.4, 0.16, 0.42, 0.22, 0.88, 0.04, this.Cr2o3Solid)
                    this.AddGas(V, this.Nitrogen, Amt * 1.4)
                    this.AddGas(V, this.Steam, Amt * 1.8)
                    V.Temperature = Math.min(720, V.Temperature + 95 * Dt)
                    if (this.Physics.Particles && Math.random() < 0.8) {
                        this.Physics.EmitSpark(V.Id, (Math.random() - 0.5) * 0.14, 0.12, (Math.random() - 0.5) * 0.14)
                    }
                    this.EmitFlames(V, 3, false, [1.0, 0.45, 0.12])
                    this.SetEquation("(NH₄)₂Cr₂O₇ = Cr₂O₃ + N₂↑ + 4H₂O↑  (Volcano)")
                    Reacted = true
                    if (S.Volume <= 0.02) V.Solids.splice(I, 1)
                }
            }
        }
        return Reacted
    }

    FindCondensationTarget(GasChem) {
        if (!GasChem) return null
        if (GasChem.CondensesTo) {
            return globalThis.Chemicals.find(C => C.Key === GasChem.CondensesTo) ?? null
        }
        return globalThis.Chemicals.find(C => C.State === "Liquid" && C.VaporKey === GasChem.Key) ?? null
    }

    CondensationRule(V, Aq, EffDt, Dt) {
        if (!V.Gases.length) return false
        let CondensedAny = false
        const Rgas = 8.31446
        const TempK = Math.max(150, V.Temperature + 273.15)
        const Headspace = Math.max(1, V.EffectiveCapacity - V.TotalVolume)

        for (let I = V.Gases.length - 1; I >= 0; I--) {
            const Gas = V.Gases[I]
            if (Gas.Volume <= 0.002) continue
            const GasChem = globalThis.Chemicals[Gas.Kind]
            if (!GasChem) continue
            const TargetChem = this.FindCondensationTarget(GasChem)
            if (!TargetChem) continue

            const EffectiveBoil = this.EffectiveBoilingPoint(TargetChem, V.Pressure)
            if (V.Temperature >= EffectiveBoil - 0.5) continue

            const Hvap = Math.max(10, TargetChem.Hvap ?? 40.66)
            const BoilK = Math.max(50, (TargetChem.Boil ?? 100) + 273.15)
            const RelVp = Math.min(1.0, Math.max(0.0, Math.exp((Hvap * 1000 / Rgas) * (1.0 / BoilK - 1.0 / TempK))))
            const EqGasCap = TargetChem.Key === "Bromine"
                ? Headspace * Math.min(0.95, RelVp * 1.8)
                : TargetChem.Key === "Water"
                    ? Headspace * Math.min(0.18, RelVp * 0.35)
                    : Headspace * Math.min(0.85, RelVp)

            const ExcessGas = Gas.Volume - EqGasCap
            if (ExcessGas <= 0.01) continue

            const DeltaT = Math.max(1, EffectiveBoil - V.Temperature)
            const Rate = Math.min(ExcessGas, Math.max(0.4, DeltaT * 0.28) * EffDt)
            if (Rate <= 0.002) continue

            let Added = 0
            if (TargetChem.State === "Particle" && V.Temperature < (TargetChem.Melt ?? 999)) {
                this.AddSolidProduct(V, TargetChem.Formula, Rate * 0.35, TargetChem.Color[0], TargetChem.Color[1], TargetChem.Color[2], TargetChem.Roughness ?? 0.5, TargetChem.Metallic ?? 0, this[TargetChem.Key] ?? -60)
                Added = Rate
            } else {
                Added = this.AddChemical(V, TargetChem, Rate)
            }
            if (Added <= 0.001) continue

            Gas.Volume -= Added
            V.Condensation = Math.min(1, (V.Condensation ?? 0) + Added * 0.06)
            if (V.Sealed && !V.HasBalloon) {
                V.Pressure = Math.max(0.3, 1.0 + (V.TotalGasVolume / Math.max(1, V.EffectiveCapacity)) * TempK / 295.15)
            }
            CondensedAny = true
            if (Gas.Volume <= 0.005) V.Gases.splice(I, 1)
        }
        return CondensedAny
    }

    SublimationRule(V, Aq, EffDt, Dt) {
        const IodineSolid = V.Solids.find(S => S.Kind === this.Iodine)
        if (IodineSolid && V.Temperature >= 65) {
            const Rate = Math.min(IodineSolid.Volume, 2.8 * EffDt)
            if (Rate > 0.01) {
                IodineSolid.Volume -= Rate
                this.AddGas(V, this.I2Gas ?? this.Iodine, Rate * 1.1)
                if (IodineSolid.Volume <= 0.02) V.Solids.splice(V.Solids.indexOf(IodineSolid), 1)
                return true
            }
        }
        return false
    }

    DisplacementRule(V, Aq, EffDt, Dt) {
        const Metals = V.Solids.filter(S => globalThis.Chemicals[S.Kind]?.Metal)
        if (!Metals.length || !Aq.Ions) return false
        let Reacted = false
        for (const S of Metals) {
            const Chem = globalThis.Chemicals[S.Kind]
            const Act1 = Chem.Activity ?? -5
            for (const IonName in Aq.Ions) {
                if (Aq.Ions[IonName] < 0.05) continue
                const IonEl = this.GetIonElement(IonName)
                const IonChem = globalThis.Chemicals.find(C => C.Element === IonEl && C.Metal)
                if (!IonChem) continue
                const Act2 = IonChem.Activity ?? -5
                if (Act1 > Act2 && Act2 >= -3) {
                    const Amt = Math.min(S.Volume, Aq.Ions[IonName] * 0.5, 4.2 * EffDt)
                    if (Amt > 0.01) {
                        S.Volume -= Amt
                        Aq.Ions[IonName] -= Amt * 0.5
                        const NewIon = Chem.Element + (Act1 > 2 ? "2+" : "+")
                        Aq.Ions[NewIon] = (Aq.Ions[NewIon] || 0) + Amt * 0.5
                        this.AddSolidProduct(V, [IonEl], Amt * 0.9, IonChem.Color[0], IonChem.Color[1], IonChem.Color[2], 0.3, 1.0, IonChem.Key ? this[IonChem.Key] : -50)
                        this.SetEquation(`${Chem.Element} + ${IonName} = ${NewIon} + ${IonEl}↓`)
                        Reacted = true
                        if (S.Volume <= 0.05) {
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
                if (S.Volume <= 0.05) V.Solids.splice(V.Solids.indexOf(S), 1)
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
            if (Sugar.Volume <= 0.05) V.Solids.splice(V.Solids.indexOf(Sugar), 1)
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
            this.AddSolidProduct(V, ["Al-2", "O-3"], Amt * 0.95, 0.95, 0.95, 0.94, 0.8, 0, -30)
            if (this.Physics.Particles) {
                this.Physics.Particles.EmitFlash(V.Position[0], V.Position[1] + 0.25, V.Position[2], [1.0, 0.72, 0.28], 10.0, 12.0)
            }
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

    GasAbsorptionRule(V, Aq, EffDt, Dt) {
        if (!Aq || Aq.Volume < 0.5) return false
        if (!Aq.Ions) Aq.Ions = {}
        let Reacted = false
        const Nh3 = this.GasOf(V, this.Nh3)
        if (Nh3 && Nh3.Volume > 0.1) {
            const Amt = Math.min(Nh3.Volume, 3.0 * EffDt)
            Nh3.Volume -= Amt
            Aq.Ions["NH4+"] = (Aq.Ions["NH4+"] || 0) + Amt * 0.12
            Aq.Ions["OH-"] = (Aq.Ions["OH-"] || 0) + Amt * 0.12
            Reacted = true
        }
        const HclGas = this.GasOf(V, this.HclGas)
        if (HclGas && HclGas.Volume > 0.1) {
            const Amt = Math.min(HclGas.Volume, 4.5 * EffDt)
            HclGas.Volume -= Amt
            Aq.Ions["H+"] = (Aq.Ions["H+"] || 0) + Amt * 0.16
            Aq.Ions["Cl-"] = (Aq.Ions["Cl-"] || 0) + Amt * 0.16
            Reacted = true
        }
        return Reacted
    }

    StepDryGasReactions(V, EffDt, Dt) {
        const Cl2 = this.GasOf(V, this.Cl2)
        if (Cl2 && Cl2.Volume > 0.2) {
            for (let I = V.Solids.length - 1; I >= 0; I--) {
                const S = V.Solids[I]
                const Chem = globalThis.Chemicals[S.Kind]
                if (!Chem || !Chem.Metal) continue
                if (Chem.WaterMetal || V.Temperature > 140 || V.IgniteTimer > 0) {
                    const Amt = Math.min(S.Volume, Cl2.Volume * 0.3, 4.5 * EffDt)
                    if (Amt > 0.01) {
                        S.Volume -= Amt
                        Cl2.Volume -= Amt * 1.5
                        V.Temperature = Math.min(600, V.Temperature + 95 * Dt)
                        this.AddSolidProduct(V, [Chem.Element, "Cl"], Amt * 1.3, 0.96, 0.96, 0.97, 0.4, 0, this.Salt)
                        this.EmitFlames(V, 4, false, Chem.FlameTint || [1.0, 0.82, 0.2])
                        this.SetEquation(`2${Chem.Element} + Cl₂ = 2${Chem.Element}Cl`)
                        if (S.Volume <= 0.02) V.Solids.splice(I, 1)
                    }
                }
            }
        }
    }

    EffectiveBoilingPoint(Chem, Pressure) {
        const BaseBoil = Chem.Boil ?? 100
        const Hvap = Math.max(10, Chem.Hvap ?? 40.66)
        const BoilK = Math.max(50, BaseBoil + 273.15)
        const Rgas = 8.31446
        const InvK = Math.max(0.0004, (1.0 / BoilK) - (Rgas / (Hvap * 1000)) * Math.log(Math.max(0.1, Pressure)))
        return (1.0 / InvK) - 273.15
    }

    StepPhaseChanges(V, EffDt, Dt) {
        for (let Si = V.Solids.length - 1; Si >= 0; Si--) {
            const S = V.Solids[Si]
            if (S.Kind < 0) continue
            const Chem = globalThis.Chemicals[S.Kind]
            if (!Chem) continue
            const Melt = Chem.Melt
            if (Melt == null || V.Temperature <= Melt) continue
            const Excess = Math.max(0, V.Temperature - Melt)
            const Rate = Math.min(S.Volume, (1.4 + Excess * 0.25) * EffDt)
            if (Rate <= 0.0001) continue
            const FracMelted = Rate / Math.max(S.Volume, 0.0001)
            S.Volume -= Rate
            V.Temperature = Math.max(Melt + 0.05, V.Temperature - Rate * 0.15)
            const IsAq = this.Aqueous.has(S.Kind)
            let Target = V.Liquids.find(L => IsAq ? this.Aqueous.has(L.Kind) : L.Kind === S.Kind)
            if (!Target) {
                Target = {
                    Kind: S.Kind,
                    Volume: 0,
                    Density: Chem.Density ?? 1.5,
                    R: Chem.Color[0],
                    G: Chem.Color[1],
                    B: Chem.Color[2],
                    Roughness: Chem.Roughness ?? 0.04,
                    Metallic: Chem.Metallic ?? 0,
                    Transparency: Chem.Transparency ?? 0.85,
                    Ions: {}
                }
                V.Liquids.push(Target)
            }
            Target.Volume += Rate
            if (S.FrozenIons && IsAq) {
                Target.Ions ??= {}
                for (const Key in S.FrozenIons) {
                    const Moved = S.FrozenIons[Key] * FracMelted
                    S.FrozenIons[Key] -= Moved
                    Target.Ions[Key] = (Target.Ions[Key] || 0) + Moved
                }
                this.UpdateAqueousAppearance(Target)
            } else if (IsAq) {
                this.UpdateAqueousAppearance(Target)
            }
            if (S.Volume <= 0.001) V.Solids.splice(Si, 1)
        }

        const PreFreezeLayout = V.GetLayerLayout()

        for (let Li = V.Liquids.length - 1; Li >= 0; Li--) {
            const L = V.Liquids[Li]
            const Chem = globalThis.Chemicals[L.Kind]
            if (!Chem) continue
            const Melt = Chem.Melt
            if (Melt == null || V.Temperature >= Melt) continue
            const Excess = Math.max(0, Melt - V.Temperature)
            const Rate = Math.min(L.Volume, (1.4 + Excess * 0.28) * EffDt)
            if (Rate <= 0.0001) continue
            const FracFrozen = Rate / Math.max(L.Volume, 0.0001)
            L.Volume -= Rate
            V.Temperature = Math.min(Melt - 0.05, V.Temperature + Rate * 0.15)

            const IsMetal = (L.Metallic ?? Chem.Metallic ?? 0) > 0.5
            const LiqTrans = L.Transparency ?? Chem.Transparency ?? 0
            const IsClear = LiqTrans > 0.45
            const FrozenTrans = IsMetal ? 0 : Math.min(0.86, LiqTrans * 0.78)
            const Cr = IsMetal ? L.R : IsClear ? (L.R * 0.52 + 0.48 * 0.94) : (L.R * 0.80 + 0.20 * 0.95)
            const Cg = IsMetal ? L.G : IsClear ? (L.G * 0.52 + 0.48 * 0.97) : (L.G * 0.80 + 0.20 * 0.95)
            const Cb = IsMetal ? L.B : IsClear ? (L.B * 0.52 + 0.48 * 1.00) : (L.B * 0.80 + 0.20 * 0.96)
            const Rough = IsMetal ? 0.24 : IsClear ? 0.18 : 0.26
            const Grain = IsMetal ? 1.5 : 2.2

            let Target = V.Solids.find(S => S.Kind === L.Kind && !S.CustomFormula)
            if (Target) {
                const Total = Target.Volume + Rate
                const W = Rate / Math.max(0.001, Total)
                Target.R = Target.R * (1 - W) + Cr * W
                Target.G = Target.G * (1 - W) + Cg * W
                Target.B = Target.B * (1 - W) + Cb * W
                Target.Roughness = Target.Roughness * (1 - W) + Rough * W
                Target.Transparency = (Target.Transparency ?? 0) * (1 - W) + FrozenTrans * W
                Target.GrainSize = Math.max(Target.GrainSize ?? 0, Grain)
                Target.Volume = Total
                Target.Frozen = true
            } else {
                Target = {
                    Kind: L.Kind,
                    Volume: Rate,
                    Density: Chem.Key === "Water" ? 0.92 : (Chem.Density ?? 2.0),
                    R: Cr,
                    G: Cg,
                    B: Cb,
                    Roughness: Rough,
                    Metallic: L.Metallic ?? Chem.Metallic ?? 0,
                    Transparency: FrozenTrans,
                    Emissive: 0,
                    Hydration: 0,
                    Progress: 0,
                    Mixed: false,
                    GrainSize: Grain,
                    Frozen: true
                }
                V.Solids.push(Target)
            }

            if (L.Ions) {
                Target.FrozenIons ??= {}
                for (const Key in L.Ions) {
                    const Moved = L.Ions[Key] * FracFrozen
                    L.Ions[Key] -= Moved
                    Target.FrozenIons[Key] = (Target.FrozenIons[Key] || 0) + Moved
                }
            }

            if (L.Volume > 0.05 && this.Physics.Particles && PreFreezeLayout.HasLiquid) {
                const Chance = Math.min(0.85, 0.25 + Rate * 1.4)
                if (Math.random() < Chance) {
                    const LiqInfo = PreFreezeLayout.LiquidLayers.find(Item => Item.Liquid === L)
                    const MinT = LiqInfo ? LiqInfo.BottomT : PreFreezeLayout.SolidTopT
                    const MaxT = LiqInfo ? LiqInfo.TopT : PreFreezeLayout.LiquidTopT
                    this.Physics.Particles.EmitCrystalInLayer(V, MinT, MaxT, [Cr, Cg, Cb], 0.85, Chem.Key === "Water")
                }
            }

            if (L.Volume <= 0.001) V.Liquids.splice(Li, 1)
        }

        const Layout = V.GetLayerLayout()
        if (!Layout.HasLiquid) return
        const Particles = this.Physics.Particles
        const Rgas = 8.31446
        const TempK = Math.max(180, V.Temperature + 273.15)

        const TopLiqInfo = Layout.LiquidLayers[Layout.LiquidLayers.length - 1]
        if (TopLiqInfo) {
            const TopL = TopLiqInfo.Liquid
            const TopChem = globalThis.Chemicals[TopL.Kind]
            if (TopChem) {
                const EffectiveBoil = this.EffectiveBoilingPoint(TopChem, V.Pressure)
                const Melt = TopChem.Melt ?? -273
                if (V.Temperature < EffectiveBoil && V.Temperature > Melt) {
                    const Hvap = Math.max(10, TopChem.Hvap ?? 40.66)
                    const BoilK = Math.max(50, (TopChem.Boil ?? 100) + 273.15)
                    const RelVp = Math.min(1.0, Math.max(0.0, Math.exp((Hvap * 1000 / Rgas) * (1.0 / BoilK - 1.0 / TempK))))
                    const SurfR = Math.max(0.02, V.RadiusAt(TopLiqInfo.TopT) * V.EffectiveScaleX)
                    const SurfArea = Math.PI * SurfR * SurfR
                    const IsWaterLike = TopL.Kind === this.Water || this.Aqueous.has(TopL.Kind)
                    const VaporKind = IsWaterLike ? this.Steam : (TopChem.VaporKey ? this[TopChem.VaporKey] : -1)
                    const IsBromine = TopChem.Key === "Bromine"

                    let AllowEvap = true
                    if (VaporKind >= 0) {
                        const ExistingGas = this.GasOf(V, VaporKind)
                        const Headspace = Math.max(1, V.EffectiveCapacity - V.TotalVolume)
                        const SatMult = IsBromine ? 1.8 : 1.15
                        const SatVol = Headspace * Math.min(0.95, RelVp * SatMult)
                        if ((ExistingGas?.Volume ?? 0) >= SatVol) AllowEvap = false
                    }

                    const EvapScale = IsBromine ? 3.8 : 1.25
                    if (AllowEvap && RelVp > 0.015) {
                        const EvapRate = Math.min(TopL.Volume * (IsBromine ? 0.25 : 1.0), SurfArea * (RelVp - 0.012) * EvapScale * EffDt * (IsWaterLike ? 1 - this.Physics.Humidity * 0.008 : 1))
                        if (EvapRate > 0.0005) {
                            let Removed = EvapRate
                            if (VaporKind != null && VaporKind >= 0) {
                                const AddedGas = this.AddGas(V, VaporKind, IsBromine ? EvapRate * 3.5 : EvapRate)
                                Removed = IsBromine ? AddedGas / 3.5 : AddedGas
                                if (V.Sealed && !V.HasBalloon) {
                                    V.Pressure = Math.min(8.0, V.Pressure + AddedGas * 0.04)
                                }
                            }
                            TopL.Volume -= Removed
                            V.Temperature = Math.max(-20, V.Temperature - Removed * 0.35)
                        }
                    }
                    if (Particles && RelVp > 0.045) {
                        const MistChance = IsBromine
                            ? Math.min(0.88, RelVp * SurfArea * 2.6)
                            : Math.min(0.65, (RelVp - 0.045) * SurfArea * 1.45)
                        if (Math.random() < MistChance) {
                            const VaporColor = IsBromine ? [0.76, 0.18, 0.06]
                                : TopChem.Key === "NitricAcid" ? [0.82, 0.32, 0.10]
                                : [0.92, 0.95, 0.99]
                            const VaporDensity = TopChem.Density ?? 1.2
                            Particles.EmitSurfaceVapour(V, TopLiqInfo.TopT, VaporColor, 0.72 + Math.min(0.45, RelVp * 0.5), VaporDensity)
                        }
                    }
                }
            }
        }

        for (const LiqInfo of Layout.LiquidLayers) {
            const L = LiqInfo.Liquid
            const Chem = globalThis.Chemicals[L.Kind]
            if (!Chem) continue
            const EffectiveBoil = this.EffectiveBoilingPoint(Chem, V.Pressure)
            if (V.Temperature <= EffectiveBoil + 0.2) continue

            const Excess = Math.max(0, V.Temperature - EffectiveBoil)
            let RateMultiplier = (V.Sealed && !V.HasBalloon) ? 0.22 : 1.55
            if (V.Sealed && !V.HasBalloon && V.Pressure > 2.0) RateMultiplier *= Math.max(0.08, 1.0 - (V.Pressure - 2.0) * 0.35)
            const Rate = Math.min(L.Volume, (0.75 + Excess * 0.14) * EffDt * RateMultiplier)
            if (Rate < 0.005) continue

            const IsWaterLike = L.Kind === this.Water || this.Aqueous.has(L.Kind)
            let Added = 0
            if (IsWaterLike) {
                Added = this.AddGas(V, this.Steam, Rate)
            } else if (Chem.VaporKey) {
                const VaporKind = this[Chem.VaporKey]
                if (VaporKind != null) Added = this.AddGas(V, VaporKind, Rate)
            } else {
                Added = Rate
            }
            if (Added < 0.001) continue

            L.Volume -= Added
            V.Temperature = Math.max(EffectiveBoil - 2.5, V.Temperature - Added * 0.85)
            if (V.Sealed && !V.HasBalloon) {
                V.Pressure = Math.min(8.0, V.Pressure + Added * 0.09)
            }

            if (Particles) {
                const VolScale = Math.min(1.0, 0.35 + L.Volume / 32)
                const Vigour = Math.min(3.5, (0.55 + Excess * 0.16) * VolScale)
                const Count = Math.floor(Vigour) + (Math.random() < (Vigour - Math.floor(Vigour)) ? 1 : 0)
                const BubbleCol = [
                    0.78 + Chem.Color[0] * 0.22,
                    0.82 + Chem.Color[1] * 0.18,
                    0.86 + Chem.Color[2] * 0.14
                ]
                for (let B = 0; B < Count; B++) {
                    const BiasBottom = V.Heating && B % 2 === 0
                    Particles.EmitBubbleInLayer(V, LiqInfo.BottomT, LiqInfo.TopT, BubbleCol, 0.78 + Math.random() * 0.52, BiasBottom)
                }
                if (Math.random() < Math.min(0.55, 0.18 + Excess * 0.04)) {
                    const VaporColor = Chem.Key === "Bromine" ? [0.76, 0.18, 0.06]
                        : Chem.Key === "NitricAcid" ? [0.82, 0.32, 0.10]
                        : [0.92, 0.95, 0.99]
                    const VaporDensity = Chem.Density ?? 1.2
                    Particles.EmitSurfaceVapour(V, Layout.LiquidTopT, VaporColor, 0.95, VaporDensity)
                }
            }

            if (L.Volume <= 0.001) {
                const Idx = V.Liquids.indexOf(L)
                if (Idx !== -1) V.Liquids.splice(Idx, 1)
            }
        }
    }

    StepCombustion(V, EffDt, Dt) {
        let Burning = false
        const Ignited = V.IgniteTimer > 0 || V.Burning
        const Spark = Ignited || V.Temperature > 220 || (V.Heating && V.Temperature >= 70)

        for (const S of V.Solids) {
            if (S.Kind === this.Charcoal) S.Emissive = (Ignited || V.Temperature > 340) ? 1 : 0
        }

        for (const List of [V.Liquids, V.Solids]) {
            for (let I = List.length - 1; I >= 0; I--) {
                const Item = List[I]
                const Chem = globalThis.Chemicals[Item.Kind]
                const Exp = Chem?.Explosive
                if (!Exp || Item.Volume <= 0.01) continue
                const ThermalGo = V.Temperature >= (Exp.AutoTemp ?? 150)
                const FlameGo = (V.IgniteTimer > 0 || V.Burning) && Exp.IgniteDetonate !== false
                const ShockGo = (V.ShockLevel ?? 0) >= (Exp.ShockThreshold ?? 3.6)
                if (!ThermalGo && !FlameGo && !ShockGo) continue

                const Vol = Item.Volume
                const Power = Math.min(3.8, (Exp.Power ?? 2.0) * (0.55 + Math.min(2.0, Vol / 24)))
                Item.Volume = 0
                List.splice(I, 1)
                for (const Pr of Exp.Products ?? []) {
                    const GasKind = this[Pr.Key]
                    if (typeof GasKind === "number") this.AddGas(V, GasKind, Vol * Pr.Ratio)
                }
                V.ShockLevel = 0
                this.Detonate(V, Power, Exp.Eq, Exp.Color ?? [1.0, 0.55, 0.14])
                if (V.IsDestroyed) return
            }
        }

        const O2Gas = V.Gases.find(G => G.Kind === this.O2)
        const OpenAirO2 = (!V.Sealed && !V.HasBalloon) ? Math.max(0, this.Physics.AirMix.O2) : 0
        const InternalO2 = O2Gas ? O2Gas.Volume : 0
        const HasO2 = OpenAirO2 > 6 || InternalO2 > 0.25
        const O2Scale = OpenAirO2 > 6
            ? Math.min(2.2, Math.max(0.25, OpenAirO2 / 21))
            : (InternalO2 > 0.25 ? Math.min(2.0, 0.5 + InternalO2 / 25) : 0)

        const MgSolid = V.Solids.find(S => S.Kind === this.Magnesium)
        if (MgSolid && Spark && HasO2) {
            const Rate = Math.min(MgSolid.Volume, 4.2 * O2Scale * Dt)
            MgSolid.Volume -= Rate
            if (OpenAirO2 <= 6 && O2Gas) O2Gas.Volume = Math.max(0, O2Gas.Volume - Rate * 1.4)
            V.Temperature = Math.min(1450, V.Temperature + 220 * O2Scale * Dt)
            this.AddSolidProduct(V, ["Mg", "O"], Rate * 1.5, 0.96, 0.96, 0.95, 0.85, 0, this.MgoSolid)
            this.Puff(V, [0.92, 0.94, 0.96], 0.8)
            const Layout = V.GetLayerLayout()
            const FlashY = V.Position[1] + Math.max(0.08, Layout.SolidTopT * V.EffectiveHeight)
            if (this.Physics.Particles) {
                this.Physics.Particles.EmitFlash(V.Position[0], FlashY, V.Position[2], [1.0, 0.99, 0.96], 13.0, 14.0)
                if (Math.random() < 0.7) {
                    this.Physics.EmitSpark(V.Id, (Math.random() - 0.5) * 0.14, Math.max(0.05, Layout.SolidTopT * V.Height), (Math.random() - 0.5) * 0.14)
                }
            }
            this.EmitFlames(V, 4, false, [1.0, 1.0, 1.0])
            Burning = true
            this.SetEquation("2Mg + O₂ = 2MgO  (Bright Flash)")
            if (MgSolid.Volume <= 0.005) V.Solids.splice(V.Solids.indexOf(MgSolid), 1)
        }

        if (HasO2) {
            for (const L of V.Liquids) {
                const Fl = this.Flammables.get(L.Kind)
                if (!Fl || L.Volume <= 0.02) continue
                const CanIgnite = Ignited || V.Temperature >= (Fl.AutoTemp ?? 220) || (V.Heating && V.Temperature >= Math.min(120, Math.max(40, Fl.FlashPt ?? 70)))
                if (!CanIgnite) continue
                const Rate = Math.min(L.Volume, Fl.Rate * O2Scale * Dt)
                L.Volume -= Rate
                if (OpenAirO2 <= 6 && O2Gas) O2Gas.Volume = Math.max(0, O2Gas.Volume - Rate * 2.4)
                if (V.Temperature < 280) V.Temperature = Math.min(280, V.Temperature + Fl.Heat * O2Scale * Dt)
                if (Fl.Products) {
                    for (const Pr of Fl.Products) {
                        const GasKind = this[Pr.Key]
                        if (typeof GasKind === "number") this.AddGas(V, GasKind, Rate * Math.min(2.5, Pr.Ratio * 0.45))
                    }
                } else {
                    this.AddGas(V, this.Co2, Rate * 1.1)
                }
                this.EmitFlames(V, 3, !!Fl.Blue, Fl.FlameTint || null)
                if (Fl.Soot) this.Puff(V, [0.10, 0.10, 0.11], 0.42)
                Burning = true
                this.SetEquation(Fl.Eq)
            }

            for (let I = V.Solids.length - 1; I >= 0; I--) {
                const S = V.Solids[I]
                if (S.Kind === this.Magnesium) continue
                const Chem = globalThis.Chemicals[S.Kind]
                if (!Chem || !Chem.Combustible || S.Volume <= 0.02) continue
                const CanBurn = Ignited || V.Temperature >= 240
                if (!CanBurn) continue
                const Rate = Math.min(S.Volume, 2.2 * O2Scale * Dt)
                S.Volume -= Rate
                if (OpenAirO2 <= 6 && O2Gas) O2Gas.Volume = Math.max(0, O2Gas.Volume - Rate * 1.8)
                V.Temperature = Math.min(540, V.Temperature + 45 * O2Scale * Dt)
                if (Chem.Key === "Sulfur") {
                    this.AddGas(V, this.So2, Rate * 1.5)
                    this.EmitFlames(V, 3, true, Chem.FlameTint)
                    this.Puff(V, [0.90, 0.92, 0.95], 0.4)
                    this.SetEquation("S + O₂ = SO₂↑")
                } else if (Chem.Key === "RedPhosphorus") {
                    this.EmitFlames(V, 4, false, Chem.FlameTint)
                    this.Puff(V, [0.96, 0.97, 0.99], 0.7)
                    this.SetEquation("4P + 5O₂ = P₄O₁₀")
                } else if (Chem.Key === "Charcoal") {
                    S.Emissive = 1
                    this.AddGas(V, this.Co2, Rate * 1.4)
                    this.EmitFlames(V, 2, false, [1.0, 0.48, 0.12])
                    this.SetEquation("C + O₂ = CO₂↑")
                } else {
                    this.AddGas(V, this.Co2, Rate * 1.3)
                    this.EmitFlames(V, 3, false)
                    this.Puff(V, [0.14, 0.14, 0.15], 0.35)
                    const FormulaTxt = Chem.Formula.map(P => P.replace("-", "")).join("")
                    this.SetEquation(`${FormulaTxt} + O₂ = CO₂↑ + H₂O↑`)
                }
                Burning = true
                if (S.Volume <= 0.005) V.Solids.splice(I, 1)
            }
        }

        const H2Gas = V.Gases.find(G => G.Kind === this.H2)
        if (H2Gas && O2Gas && Spark && H2Gas.Volume > 2 && O2Gas.Volume > 1) {
            const Mix = Math.min(H2Gas.Volume, O2Gas.Volume * 2)
            const Power = Math.min(3.5, 0.40 + Mix / 36)
            H2Gas.Volume = 0
            O2Gas.Volume = Math.max(0, O2Gas.Volume - Mix * 0.5)
            this.AddChemical(V, globalThis.Chemicals[this.Water], Mix * 0.25)
            this.Detonate(V, Power, "2H₂ + O₂ = 2H₂O  (Explosion)")
        } else {
            for (let I = V.Gases.length - 1; I >= 0; I--) {
                const G = V.Gases[I]
                const Chem = globalThis.Chemicals[G.Kind]
                if (!Chem?.FuelGas || G.Volume <= 0.05) continue
                if (O2Gas && Spark && G.Volume > 2 && O2Gas.Volume > 1) {
                    const Mix = Math.min(G.Volume, O2Gas.Volume)
                    const Power = Math.min(3.2, 0.42 + Mix / 40)
                    G.Volume = 0
                    O2Gas.Volume = Math.max(0, O2Gas.Volume - Mix * 0.6)
                    const FormulaTxt = Chem.Formula.map(P => P.replace("-", "")).join("")
                    this.Detonate(V, Power, `${FormulaTxt} + O₂ = CO₂ + H₂O  (Explosion)`)
                    break
                }
                if (Spark && V.HasBalloon && G.Kind === this.H2) {
                    const Power = Math.min(2.2, 0.4 + G.Volume / 80)
                    G.Volume = 0
                    this.Detonate(V, Power, "2H₂ + O₂ = 2H₂O  (Balloon Ignition)")
                    break
                }
                if (Spark && !V.Sealed && OpenAirO2 > 6) {
                    const Amt = Math.min(G.Volume, 18 * O2Scale * Dt)
                    G.Volume -= Amt
                    if (V.Temperature < 420) V.Temperature = Math.min(420, V.Temperature + 45 * Dt)
                    if (G.Kind === this.H2) {
                        this.AddChemical(V, globalThis.Chemicals[this.Water], Amt * 0.08)
                        this.SetEquation("2H₂ + O₂ = 2H₂O  (Hydrogen Burning)")
                    } else {
                        this.AddGas(V, this.Co2, Amt * 0.4)
                        const FormulaTxt = Chem.Formula.map(P => P.replace("-", "")).join("")
                        this.SetEquation(`${FormulaTxt} + O₂ = CO₂ + H₂O  (Gas Burning)`)
                    }
                    this.EmitFlames(V, 4, G.Kind !== this.Acetylene && G.Kind !== this.H2)
                    Burning = true
                    if (G.Volume <= 0.005) V.Gases.splice(I, 1)
                }
            }
        }

        V.Burning = Burning
    }

    EatSolidObject(Obj, Loss) {
        const Span = Math.max(0.1, Math.min(1, Obj.SubmergedFrac || 0.4))
        Obj.TaperSpan = Span
        if (Obj.TaperTip > 0.08) {
            Obj.TaperTip = Math.max(0.08, Obj.TaperTip - (Loss / Span) * 0.6)
            return
        }
        const Cut = Math.min(Loss, Obj.RemainingFrac)
        const CutLength = Cut * Obj.Length
        Obj.RemainingFrac -= Cut
        const Axis = [0, 0, 0]
        globalThis.Quat.RotateVec(Obj.Orientation, [0, 1, 0], Axis)
        const Sign = Obj.TaperEnd < 0 ? 1 : -1
        if (!Obj.Grabbed) {
            for (let I = 0; I < 3; I++) {
                const Shift = Axis[I] * Sign * CutLength * 0.5
                Obj.Position[I] += Shift
                if (Obj.TargetPos) Obj.TargetPos[I] += Shift
            }
        }
        Obj.UpdateInertia()
    }

    BurnSolidFromEnd(Obj, Loss) {
        const Cut = Math.min(Loss, Obj.RemainingFrac)
        if (Cut <= 0) return
        const BurnEnd = Obj.BurnEnd >= 0 ? 1 : -1
        const CutLength = Cut * Obj.Length
        Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - Cut)
        if (Obj.IsElongated && !Obj.Grabbed) {
            const Axis = [0, 0, 0]
            globalThis.Quat.RotateVec(Obj.Orientation, [0, 1, 0], Axis)
            for (let K = 0; K < 3; K++) {
                const Shift = -Axis[K] * BurnEnd * CutLength * 0.5
                Obj.Position[K] += Shift
                if (Obj.TargetPos) Obj.TargetPos[K] += Shift
            }
        }
        Obj.UpdateInertia()
    }

    CrushSolidObject(Obj) {
        if (!Obj || Obj.IsDestroyed) return null
        const P = this.Physics
        const Chem = globalThis.Chemicals[Obj.Kind]
        if (!Chem) return null
        if (Chem.Explosive) {
            if (P.Particles) {
                P.Particles.EmitBurst(Obj.Position[0], Obj.Position[1] + 0.1, Obj.Position[2], Chem.Explosive.Power ?? 2.0, Chem.Explosive.Color ?? [1.0, 0.52, 0.14])
            }
            this.SetEquation(Chem.Explosive.Eq)
            P.RemoveSolidObject(Obj)
            return null
        }
        const Vol = Math.max(0.5, Obj.VolumeMl)
        let TargetVessel = null
        if (Obj.SubmergedVesselId !== -1) TargetVessel = P.VesselMap.get(Obj.SubmergedVesselId)
        if (!TargetVessel && Obj.ContainingVesselId !== -1) TargetVessel = P.VesselMap.get(Obj.ContainingVesselId)
        if (!TargetVessel || TargetVessel.IsDestroyed || TargetVessel.Sealed || TargetVessel.HasBalloon) {
            let Best = null
            let BestDist = 0.85
            for (const V of P.Vessels) {
                if (V.IsDestroyed || V.Sealed || V.HasBalloon) continue
                const D = Math.hypot(V.Position[0] - Obj.Position[0], V.Position[2] - Obj.Position[2])
                if (D < BestDist) {
                    BestDist = D
                    Best = V
                }
            }
            TargetVessel = Best
        }
        if (!TargetVessel) {
            TargetVessel = P.AddVessel("WatchGlass", [Obj.Position[0], 0, Obj.Position[2]])
        }
        this.AddChemical(TargetVessel, Chem, Vol, true)
        if (P.Particles) {
            P.Particles.EmitSmoke(
                TargetVessel.Position[0],
                TargetVessel.Position[1] + TargetVessel.EffectiveHeight * 0.5,
                TargetVessel.Position[2],
                Chem.Color,
                0.7,
                -1
            )
        }
        TargetVessel.Highlight = 0.9
        P.RemoveSolidObject(Obj)
        return TargetVessel
    }

    StepSolidObjects(Dt) {
        const P = this.Physics
        if (!P.SolidObjects || !P.SolidObjects.length) return
        for (let I = P.SolidObjects.length - 1; I >= 0; I--) {
            const Obj = P.SolidObjects[I]
            const Chem = globalThis.Chemicals[Obj.Kind]
            if (!Chem) continue

            if (Chem.Explosive && (Obj.IgniteTimer > 0 || Obj.Temperature >= (Chem.Explosive.AutoTemp ?? 150))) {
                if (P.Particles) {
                    P.Particles.EmitBurst(Obj.Position[0], Obj.Position[1] + 0.1, Obj.Position[2], Chem.Explosive.Power ?? 2.0, Chem.Explosive.Color ?? [1.0, 0.52, 0.14])
                }
                this.SetEquation(Chem.Explosive.Eq)
                P.RemoveSolidObject(Obj)
                continue
            }

            const FracBefore = Obj.RemainingFrac
            const TipBefore = Obj.TaperTip
            const Spark = Obj.IgniteTimer > 0 || Obj.Burning || Obj.Temperature > 460
            const HasAirO2 = P.AirMix.O2 > 6

            const BurnEnd = Obj.BurnEnd >= 0 ? 1 : -1
            let TipX = Obj.Position[0]
            let TipY = Obj.Position[1] + 0.05
            let TipZ = Obj.Position[2]
            if (Obj.IsElongated) {
                const Axis = [0, 0, 0]
                globalThis.Quat.RotateVec(Obj.Orientation, [0, 1, 0], Axis)
                const HalfLen = Obj.EffectiveLength * 0.5
                TipX = Obj.Position[0] + Axis[0] * BurnEnd * HalfLen
                TipY = Obj.Position[1] + Axis[1] * BurnEnd * HalfLen
                TipZ = Obj.Position[2] + Axis[2] * BurnEnd * HalfLen
            }

            if (Chem.Key === "Magnesium" && Spark && HasAirO2) {
                if (!Obj.BurnEnd) Obj.BurnEnd = 1
                Obj.Burning = true
                Obj.Temperature = Math.min(1400, Obj.Temperature + 240 * Dt)
                this.BurnSolidFromEnd(Obj, 0.085 * Dt)
                Obj.CoatColor = [0.96, 0.96, 0.95]
                if (Obj.IsElongated) {
                    if (Obj.BurnEnd > 0) {
                        Obj.CoatMinY = 0.34
                        Obj.CoatMaxY = 0.50
                    } else {
                        Obj.CoatMinY = -0.50
                        Obj.CoatMaxY = -0.34
                    }
                } else {
                    Obj.CoatMinY = -0.5
                    Obj.CoatMaxY = 0.5
                }
                if (P.Particles) {
                    P.Particles.EmitFlash(TipX, TipY + 0.03, TipZ, [1.0, 0.99, 0.96], 13.0, 14.0)
                    if (Math.random() < 0.7) {
                        P.Particles.EmitSmoke(TipX, TipY + 0.06, TipZ, [0.95, 0.96, 0.97], 0.8, -1)
                    }
                }
                this.SetEquation("2Mg + O₂ = 2MgO  (Bright Flash)")
            } else if (Chem.Combustible && HasAirO2 && (Obj.IgniteTimer > 0 || Obj.Burning || Obj.Temperature > 240)) {
                if (!Obj.BurnEnd) Obj.BurnEnd = 1
                Obj.Burning = true
                Obj.Temperature = Math.min(540, Obj.Temperature + 60 * Dt)
                this.BurnSolidFromEnd(Obj, 0.12 * Dt)
                if (P.Particles && Math.random() < 0.75) {
                    P.Particles.EmitFlame(-1, TipX, TipY + 0.02, TipZ, Chem.Key === "Sulfur", 0.7, Chem.FlameTint)
                    const SmokeCol = Chem.Key === "Sulfur" ? [0.90, 0.92, 0.95]
                        : Chem.Key === "RedPhosphorus" ? [0.96, 0.97, 0.99]
                        : [0.16, 0.16, 0.17]
                    P.Particles.EmitSmoke(TipX, TipY + 0.08, TipZ, SmokeCol, 0.8, -1)
                }
                if (Chem.Key === "Sulfur") this.SetEquation("S + O₂ = SO₂↑")
                else if (Chem.Key === "RedPhosphorus") this.SetEquation("4P + 5O₂ = P₄O₁₀")
                else if (Chem.Key === "Charcoal") this.SetEquation("C + O₂ = CO₂↑")
                else this.SetEquation(`${Chem.Formula.map(Part => Part.replace("-", "")).join("")} + O₂ = CO₂↑ + H₂O↑`)
            } else {
                Obj.Burning = false
                if (Obj.Temperature < 120) Obj.BurnEnd = 0
            }

            const HostId = Obj.SubmergedVesselId !== -1 ? Obj.SubmergedVesselId : Obj.ContainingVesselId
            const HostV = HostId !== -1 ? P.VesselMap.get(HostId) : null

            if (Chem.Melt != null && !(Obj.Burning && Chem.Combustible)) {
                const EffMeltTemp = HostV && !HostV.IsDestroyed ? Math.max(Obj.Temperature, HostV.Temperature) : Obj.Temperature
                if (EffMeltTemp >= Chem.Melt + 0.5) {
                    const Excess = Math.max(1, EffMeltTemp - Chem.Melt)
                    const Vol = Math.max(0.1, Obj.VolumeMl)
                    const MeltAmt = Math.min(Vol, (1.1 + Excess * 0.06) * Dt)
                    if (HostV && !HostV.IsDestroyed) {
                        HostV.Temperature = Math.max(HostV.Temperature, Chem.Melt + 1.8)
                        Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - MeltAmt / Vol)
                        this.AddChemical(HostV, Chem, MeltAmt)
                    } else {
                        let UnderV = null
                        for (const Cand of P.Vessels) {
                            if (Cand.IsDestroyed || Cand.Sealed || Cand.HasBalloon) continue
                            const D = Math.hypot(Cand.Position[0] - Obj.Position[0], Cand.Position[2] - Obj.Position[2])
                            if (D < Cand.EffectiveTopRadius * 0.9 && Cand.Position[1] < Obj.Position[1]) {
                                UnderV = Cand
                                break
                            }
                        }
                        Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - MeltAmt / Vol)
                        if (UnderV) {
                            UnderV.Temperature = Math.max(UnderV.Temperature, Chem.Melt + 1.8)
                            this.AddChemical(UnderV, Chem, MeltAmt)
                            if (P.Particles && Math.random() < 0.45) {
                                P.Particles.EmitPourDrop(Obj.Position[0], Obj.Position[1] - 0.04, Obj.Position[2], 0, -0.5, 0, Chem.Color, false)
                            }
                        } else if (P.Particles && Math.random() < 0.45) {
                            P.Particles.EmitPourDrop(Obj.Position[0], Obj.Position[1] - 0.04, Obj.Position[2], (Math.random() - 0.5) * 0.2, -0.5, (Math.random() - 0.5) * 0.2, Chem.Color, false)
                        }
                    }
                }
            }

            if (Obj.SubmergedVesselId !== -1 && Obj.SubmergedFrac > 0.01) {
                const V = P.VesselMap.get(Obj.SubmergedVesselId)
                if (V && !V.IsDestroyed) {
                    const Aq = V.Liquids.find(L => this.Aqueous.has(L.Kind))
                    const Vol = Math.max(0.1, Obj.VolumeMl)
                    const SubScale = Math.min(1.5, 0.35 + Obj.SubmergedFrac * 1.4)
                    const TempBoost = 1 + Math.max(0, (V.Temperature - 22) * 0.015)
                    const EffDt = Dt * TempBoost * SubScale

                    const HalfL = Obj.EffectiveLength * 0.5
                    const WorldHalf = [0, 0, 0]
                    globalThis.Quat.RotateVec(Obj.Orientation, [0, HalfL, 0], WorldHalf)
                    const LowEndLocal = WorldHalf[1] < 0 ? 1.0 : -1.0
                    Obj.TaperEnd = LowEndLocal

                    if (Aq && Aq.Volume > 0.1) {
                        if (!Aq.Ions) Aq.Ions = {}
                        const H = Aq.Ions["H+"] || 0
                        const Oh = Aq.Ions["OH-"] || 0

                        if (Chem.WaterMetal) {
                            const Amt = Math.min(Vol * 0.5, Aq.Volume * 0.3, (Chem.Key === "Potassium" ? 6.5 : 4.2) * EffDt)
                            if (Amt > 0.005) {
                                Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - Amt / Vol)
                                Aq.Volume = Math.max(0.05, Aq.Volume - Amt * 0.25)
                                Aq.Ions[Chem.Element + "+"] = (Aq.Ions[Chem.Element + "+"] || 0) + Amt * 0.16
                                Aq.Ions["OH-"] = (Aq.Ions["OH-"] || 0) + Amt * 0.16
                                this.AddGas(V, this.H2, Amt * 1.6)
                                V.Temperature = Math.min(180, V.Temperature + 38 * Dt)
                                this.EmitRodBubbles(V, Obj, 3, Chem.FlameTint || [1, 0.9, 0.4])
                                this.EmitFlames(V, 3, false, Chem.FlameTint)
                                this.SetEquation(`2${Chem.Element} + 2H₂O = 2${Chem.Element}OH + H₂↑`)
                            }
                        } else if (Chem.Carbide) {
                            const Amt = Math.min(Vol * 0.4, Aq.Volume * 0.25, 3.2 * EffDt)
                            if (Amt > 0.005) {
                                Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - Amt / Vol)
                                Aq.Volume = Math.max(0.05, Aq.Volume - Amt * 0.2)
                                Aq.Ions["Ca2+"] = (Aq.Ions["Ca2+"] || 0) + Amt * 0.12
                                Aq.Ions["OH-"] = (Aq.Ions["OH-"] || 0) + Amt * 0.24
                                this.AddGas(V, this.Acetylene, Amt * 2.4)
                                this.EmitRodBubbles(V, Obj, 3)
                                this.SetEquation("CaC₂ + 2H₂O = Ca(OH)₂ + C₂H₂↑")
                            }
                        } else if (Chem.Metal && Chem.Activity > 0 && H > 0.04) {
                            const Amt = Math.min(Vol * 0.35, H * 0.5, 3.6 * EffDt)
                            if (Amt > 0.004) {
                                Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - Amt / Vol)
                                Obj.TaperTip = Math.max(0.25, Obj.TaperTip - (Amt / Vol) * 0.85)
                                Aq.Ions["H+"] -= Amt * 1.2
                                const IonName = Chem.Element + (Chem.Activity > 2 ? "2+" : "+")
                                Aq.Ions[IonName] = (Aq.Ions[IonName] || 0) + Amt * 0.5
                                this.AddGas(V, this.H2, Amt * 1.65)
                                V.Temperature = Math.min(115, V.Temperature + 6 * Dt)
                                this.EmitRodBubbles(V, Obj, 2)
                                this.SetEquation(`${Chem.Element} + 2H⁺ = ${IonName} + H₂↑`)
                            }
                        } else if ((Chem.Amphoteric || Chem.Key === "Zinc") && Oh > 0.15) {
                            const Amt = Math.min(Vol * 0.35, Oh * 0.4, 3.2 * EffDt)
                            if (Amt > 0.004) {
                                Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - Amt / Vol)
                                Obj.TaperTip = Math.max(0.25, Obj.TaperTip - (Amt / Vol) * 0.8)
                                Aq.Ions["OH-"] -= Amt * 0.8
                                this.AddGas(V, this.H2, Amt * 1.7)
                                this.EmitRodBubbles(V, Obj, 2)
                                this.SetEquation(`2${Chem.Element} + 2OH⁻ + 6H₂O = 2[${Chem.Element}(OH)₄]⁻ + 3H₂↑`)
                            }
                        } else if (Chem.Key === "CopperMetal" && H > 0.08 && (Aq.Ions["NO3-"] || 0) > 0.05) {
                            const Amt = Math.min(Vol * 0.3, H * 0.35, 2.2 * EffDt)
                            if (Amt > 0.004) {
                                Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - Amt / Vol)
                                Obj.TaperTip = Math.max(0.25, Obj.TaperTip - (Amt / Vol) * 0.7)
                                Aq.Ions["H+"] -= Amt * 1.6
                                Aq.Ions["NO3-"] -= Amt * 0.8
                                Aq.Ions["Cu2+"] = (Aq.Ions["Cu2+"] || 0) + Amt * 0.5
                                this.AddGas(V, this.No2, Amt * 1.8)
                                this.EmitRodBubbles(V, Obj, 2, [0.82, 0.32, 0.10])
                                this.SetEquation("Cu + 4HNO₃ = Cu(NO₃)₂ + 2NO₂↑ + 2H₂O")
                            }
                        } else if (Chem.Key === "GoldMetal" && H > 0.18 && (Aq.Ions["NO3-"] || 0) > 0.04 && (Aq.Ions["Cl-"] || 0) > 0.12) {
                            const Amt = Math.min(Vol * 0.35, H * 0.3, Aq.Ions["NO3-"] * 0.8, Aq.Ions["Cl-"] * 0.3, 2.2 * EffDt)
                            if (Amt > 0.004) {
                                Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - Amt / Vol)
                                Obj.TaperTip = Math.max(0.25, Obj.TaperTip - (Amt / Vol) * 0.8)
                                Aq.Ions["H+"] -= Amt * 0.9
                                Aq.Ions["NO3-"] -= Amt * 0.35
                                Aq.Ions["Cl-"] -= Amt * 1.1
                                Aq.Ions["Au3+"] = (Aq.Ions["Au3+"] || 0) + Amt * 0.65
                                this.AddGas(V, this.NitricOxide, Amt * 1.2)
                                V.Temperature = Math.min(115, V.Temperature + 5 * Dt)
                                this.EmitRodBubbles(V, Obj, 2, [0.98, 0.78, 0.14])
                                this.SetEquation("Au + HNO₃ + 4HCl = HAuCl₄ + NO↑ + 2H₂O  (Gold Dissolution)")
                            }
                        } else if (Chem.Key === "PlatinumMetal" && H > 0.18 && (Aq.Ions["NO3-"] || 0) > 0.04 && (Aq.Ions["Cl-"] || 0) > 0.12) {
                            const Amt = Math.min(Vol * 0.3, H * 0.3, Aq.Ions["NO3-"] * 0.8, Aq.Ions["Cl-"] * 0.3, 1.8 * EffDt)
                            if (Amt > 0.004) {
                                Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - Amt / Vol)
                                Obj.TaperTip = Math.max(0.25, Obj.TaperTip - (Amt / Vol) * 0.8)
                                Aq.Ions["H+"] -= Amt * 0.9
                                Aq.Ions["NO3-"] -= Amt * 0.35
                                Aq.Ions["Cl-"] -= Amt * 1.1
                                Aq.Ions["Pt4+"] = (Aq.Ions["Pt4+"] || 0) + Amt * 0.55
                                this.AddGas(V, this.NitricOxide, Amt * 1.1)
                                V.Temperature = Math.min(115, V.Temperature + 4 * Dt)
                                this.EmitRodBubbles(V, Obj, 2, [0.92, 0.44, 0.14])
                                this.SetEquation("3Pt + 4HNO₃ + 18HCl = 3H₂PtCl₆ + 4NO↑ + 8H₂O")
                            }
                        } else if (Chem.BasicSolid && H > 0.04) {
                            const Amt = Math.min(Vol * 0.35, H * 0.5, 3.2 * EffDt)
                            if (Amt > 0.004) {
                                Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - Amt / Vol)
                                Obj.TaperTip = Math.max(0.25, Obj.TaperTip - (Amt / Vol) * 0.85)
                                Aq.Ions["H+"] -= Amt * 1.2
                                const IonName = Chem.Cation || (Chem.Element + "2+")
                                Aq.Ions[IonName] = (Aq.Ions[IonName] || 0) + Amt * 0.5
                                if (Chem.Anion === "CO3_2-" || Chem.Anion === "HCO3-") {
                                    this.AddGas(V, this.Co2, Amt * 2.1)
                                    this.EmitRodBubbles(V, Obj, 3)
                                    this.SetEquation(`${Chem.Formula.join("")} + 2H⁺ = ${IonName} + H₂O + CO₂↑`)
                                } else {
                                    this.SetEquation(`${Chem.Formula.join("")} + 2H⁺ = ${IonName} + H₂O`)
                                }
                            }
                        }

                        if (Chem.Metal && Chem.Activity > 0) {
                            for (const IonName in Aq.Ions) {
                                if (Aq.Ions[IonName] < 0.04) continue
                                const IonEl = this.GetIonElement(IonName)
                                const IonChem = globalThis.Chemicals.find(C => C.Element === IonEl && C.Metal)
                                if (!IonChem) continue
                                if (Chem.Activity > IonChem.Activity && IonChem.Activity >= -3) {
                                    const Amt = Math.min(Vol * 0.25, Aq.Ions[IonName] * 0.4, 2.8 * EffDt)
                                    if (Amt > 0.004) {
                                        Obj.RemainingFrac = Math.max(0, Obj.RemainingFrac - (Amt / Vol) * 0.45)
                                        Aq.Ions[IonName] -= Amt * 0.5
                                        const NewIon = Chem.Element + (Chem.Activity > 2 ? "2+" : "+")
                                        Aq.Ions[NewIon] = (Aq.Ions[NewIon] || 0) + Amt * 0.5
                                        if (Obj.TaperEnd < 0) {
                                            Obj.CoatMinY = -0.5
                                            Obj.CoatMaxY = Math.min(0.5, -0.5 + Obj.SubmergedFrac)
                                        } else {
                                            Obj.CoatMaxY = 0.5
                                            Obj.CoatMinY = Math.max(-0.5, 0.5 - Obj.SubmergedFrac)
                                        }
                                        Obj.CoatColor = [...IonChem.Color]
                                        this.SetEquation(`${Chem.Element} + ${IonName} = ${NewIon} + ${IonEl}↓`)
                                    }
                                }
                            }
                        }
                        this.UpdateAqueousAppearance(Aq)
                    }
                }
            }

            if (Obj.SubmergedVesselId !== -1 && !Obj.Burning && Obj.RemainingFrac < FracBefore && Obj.IsElongated) {
                const Loss = FracBefore - Obj.RemainingFrac
                Obj.RemainingFrac = FracBefore
                Obj.TaperTip = TipBefore
                this.EatSolidObject(Obj, Loss)
            }

            if (Obj.RemainingFrac <= 0.015) {
                P.RemoveSolidObject(Obj)
            }
        }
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
                    if (TopGas.Volume <= 0.005) High.Gases.pop()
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

    SurfactantAmount(V) {
        let Sum = 0
        for (const S of V.Solids) {
            const Chem = globalThis.Chemicals[S.Kind]
            if (Chem && (Chem.Surfactant || Chem.Key === "Soap")) Sum += S.Volume
        }
        for (const L of V.Liquids) {
            const Chem = globalThis.Chemicals[L.Kind]
            if (Chem && Chem.Surfactant) Sum += L.Volume
            if (L.Ions && L.Ions["Surfactant"]) Sum += L.Ions["Surfactant"] * 6
        }
        return Sum
    }

    StepFoam(V, Dt) {
        const Evolved = V.GasEvolved ?? 0
        V.GasEvolved = 0
        let Foam = V.Foam ?? 0
        if (V.TotalLiquidVolume < 1.5) {
            V.Foam = Math.max(0, Foam - 25 * Dt)
            V.FoamColumn = Math.max(0, (V.FoamColumn ?? 0) - 25 * Dt)
            return
        }
        const Surf = Math.min(1.6, this.SurfactantAmount(V) / 1.2)
        if (Surf > 0.02) {
            Foam += Evolved * 12.5 * Surf
        }
        Foam = Math.min(V.EffectiveCapacity * 2.8, Foam)
        const DecayRate = (V.Sealed || V.HasBalloon) ? 18 : (1.1 + Foam * 0.16)
        Foam = Math.max(0, Foam - DecayRate * Dt)

        const Room = Math.max(4, V.EffectiveCapacity - V.TotalVolume)
        if (V.Sealed && Foam > Room) {
            V.Pressure = Math.min(6.0, V.Pressure + (Foam - Room) * 0.008 * Dt)
            V.Foam = Foam
            V.FoamColumn = Room
            return
        }
        if (V.HasBalloon && Foam > Room) {
            V.Foam = Foam
            V.FoamColumn = Room
            return
        }

        const TargetColumn = Math.min(Room, Foam)
        V.FoamColumn = (V.FoamColumn ?? 0) + (TargetColumn - (V.FoamColumn ?? 0)) * Math.min(1, Dt * 6)

        if (Foam > Room + 2) {
            const Overflow = Foam - Room
            const ExtrudeRate = Math.min(Overflow, (6 + Overflow * 0.85) * Dt)
            Foam -= ExtrudeRate
            V.FoamOverflowAcc = (V.FoamOverflowAcc ?? 0) + ExtrudeRate
            const PerLobe = Math.max(1.2, V.EffectiveCapacity * 0.012)
            let Count = 0
            while (V.FoamOverflowAcc >= PerLobe && Count < 6) {
                V.FoamOverflowAcc -= PerLobe
                Count++
            }
            if (Count > 0 && this.Physics.Particles) {
                let R = 0, G = 0, B = 0, Total = 0
                for (const L of V.Liquids) {
                    R += L.R * L.Volume
                    G += L.G * L.Volume
                    B += L.B * L.Volume
                    Total += L.Volume
                }
                const Color = Total > 0 ? [R / Total, G / Total, B / Total] : [0.96, 0.98, 1.0]
                this.Physics.Particles.EmitFoam(V, Count, Color, Math.min(1.5, Overflow / 45))
            }
            if (V.Temperature > 44 && this.Physics.Particles && Math.random() < Math.min(0.45, Overflow * 0.01)) {
                this.Physics.Particles.EmitSmoke(
                    V.Position[0] + (Math.random() - 0.5) * V.EffectiveTopRadius,
                    V.Position[1] + V.EffectiveHeight + 0.08,
                    V.Position[2] + (Math.random() - 0.5) * V.EffectiveTopRadius,
                    [0.94, 0.97, 1.0],
                    0.5,
                    -1
                )
            }
        }
        V.Foam = Foam
    }

    Tick(Dt) {
        if (this.EquationTimer > 0) {
            this.EquationTimer = Math.max(0, this.EquationTimer - Dt)
            if (this.EquationTimer === 0) this.ActiveEquation = ""
        }
        const P = this.Physics
        for (const V of P.Vessels) {
            if (V.IsDestroyed) continue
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
            for (const DryRule of this.DryRules) {
                DryRule.call(this, V, Aq, EffDt, Dt)
            }
            this.StepDryGasReactions(V, EffDt, Dt)
            this.StepPhaseChanges(V, EffDt, Dt)
            this.StepCrystallization(V, Dt)
            this.StepCombustion(V, EffDt, Dt)
            if (V.IsDestroyed) continue
            this.StepFoam(V, Dt)
            V.ShockLevel = Math.max(0, (V.ShockLevel ?? 0) - Dt * 8)
            V.Liquids = V.Liquids.filter(L => L.Volume > 0.001)
            V.Solids = V.Solids.filter(S => S.Volume > 0.001)
            V.Gases = V.Gases.filter(G => G.Volume > 0.001)
        }
        this.StepSolidObjects(Dt)
        this.StepGasTubeTransfer(Dt)
    }

    FormatIon(Ion) {
        const Sub = Str => Str.replace(/\d/g, D => "₀₁₂₃₄₅₆₇₈₉"[D])
        const Sup = Str => Str.replace(/\d/g, D => "⁰¹²³⁴⁵⁶⁷⁸⁹"[D]).replace("+", "⁺").replace("-", "⁻")
        if (Ion === "NH4+") return "NH₄⁺"
        if (Ion.includes("_")) {
            const [Base, Charge] = Ion.split("_")
            return Sub(Base) + Sup(Charge)
        }
        const Cat = Ion.match(/^([A-Z][a-z]?)(\d)\+$/)
        if (Cat) return Cat[1] + Sup(Cat[2] + "+")
        const Sign = Ion.match(/^(.*?)([+-])$/)
        if (Sign) return Sub(Sign[1]) + Sup(Sign[2])
        return Sub(Ion)
    }

    GetDissolvedSummary(V) {
        const Aq = V.Liquids.find(L => this.Aqueous.has(L.Kind))
        if (!Aq || !Aq.Ions || Aq.Volume < 0.05) return null
        const Left = { ...Aq.Ions }
        const Names = []
        for (const K in Left) Names.push(K)
        const Cats = Names.filter(K => K.endsWith("+") && Left[K] > 0.01)
        const Ans = Names.filter(K => K.endsWith("-") && Left[K] > 0.01)
        const Pairs = []
        for (const Cat of Cats) {
            for (const An of Ans) {
                const Salt = this.SaltFor(Cat, An)
                if (!Salt) continue
                Pairs.push({ Salt, Cat, An, Amt: Math.min(Left[Cat], Left[An]) / 0.16 })
            }
        }
        Pairs.sort((A, B) => B.Amt - A.Amt)
        const Compounds = []
        for (const P of Pairs) {
            const Amt = Math.min(Left[P.Cat], Left[P.An]) / 0.16
            if (Amt < 0.02) continue
            Left[P.Cat] -= Amt * 0.16
            Left[P.An] -= Amt * 0.16
            const Limit = this.SaturationLimit(P.Salt, Aq, V.Temperature)
            Compounds.push({
                Name: P.Salt.Name,
                Grams: Amt * (P.Salt.Density ?? 1),
                Percent: Limit > 0 ? Math.min(100, (Amt / Limit) * 100) : 100,
                Ions: [this.FormatIon(P.Cat), this.FormatIon(P.An)]
            })
        }
        const Free = Names
            .filter(K => (K.endsWith("+") || K.endsWith("-")) && Left[K] > 0.01)
            .map(K => this.FormatIon(K))
        const Settled = V.Solids
            .map(S => ({ S, Chem: globalThis.Chemicals[S.Kind] }))
            .filter(E => E.Chem && E.Chem.SolubleSalt)
            .map(E => ({ Name: E.Chem.Name, Grams: E.S.Volume * (E.Chem.Density ?? 1) }))
        return { Volume: Aq.Volume, Compounds, Free, Settled }
    }

    SummarizeVessel(Vessel) {
        const Summary = []
        const CleanFormula = Parts => (Parts ?? []).filter(P => !/^\(?(aq|l|g|s)\)?$/i.test(P))
        const Plasma = Vessel.Temperature >= 2500
        for (const L of Vessel.Liquids) {
            const Chem = globalThis.Chemicals[L.Kind]
            if (!Chem) continue
            Summary.push({
                Formula: CleanFormula(Chem.Formula),
                StateTag: Plasma ? "p" : "l",
                Color: [Math.round(L.R * 255), Math.round(L.G * 255), Math.round(L.B * 255)],
                Amount: L.Volume
            })
        }
        for (const S of Vessel.Solids) {
            const Formula = S.CustomFormula ?? globalThis.Chemicals[S.Kind]?.Formula
            if (!Formula) continue
            Summary.push({
                Formula: CleanFormula(Formula),
                StateTag: Plasma ? "p" : "s",
                Color: [Math.round(S.R * 255), Math.round(S.G * 255), Math.round(S.B * 255)],
                Amount: S.Volume
            })
        }
        for (const G of Vessel.Gases) {
            const Chem = globalThis.Chemicals[G.Kind]
            if (!Chem) continue
            Summary.push({
                Formula: CleanFormula(Chem.Formula),
                StateTag: Plasma ? "p" : "g",
                Color: [Math.round(G.R * 255), Math.round(G.G * 255), Math.round(G.B * 255)],
                Amount: G.Volume
            })
        }
        return Summary
    }
}