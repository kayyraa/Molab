const ChemistryClass = globalThis.Chemistry
const IonUnit = 0.16

globalThis.Recipes = []
for (const List of globalThis.LabAi.ReactionCache.values()) globalThis.LabAi.RegisterAiRecipes(List)

ChemistryClass.prototype.RecipeAirAvailable = function (Vessel) {
    return !Vessel.Sealed && !Vessel.HasBalloon && this.Physics.AirMix.O2 > 2
}

ChemistryClass.prototype.FindAqueous = function (Vessel) {
    return Vessel.Liquids.find(L => this.Aqueous.has(L.Kind))
}

ChemistryClass.prototype.GetAmount = function (Vessel, Spec) {
    if (Spec.Air && this.RecipeAirAvailable(Vessel)) return Infinity
    let Total = 0
    if (Spec.Key !== undefined) {
        const Kind = this[Spec.Key]
        if (typeof Kind === "number") {
            for (const S of Vessel.Solids) if (S.Kind === Kind) Total += S.Volume
            for (const L of Vessel.Liquids) if (L.Kind === Kind) Total += L.Volume
            for (const G of Vessel.Gases) if (G.Kind === Kind) Total += G.Volume
        }
    }
    const IonList = Spec.Ions ?? (Spec.Ion ? [Spec.Ion] : [])
    if (IonList.length) {
        const Aq = this.FindAqueous(Vessel)
        if (Aq && Aq.Ions) {
            let IonTotal = 0
            for (const Ion of IonList) IonTotal = Math.max(IonTotal, Aq.Ions[Ion] || 0)
            Total += IonTotal / IonUnit
        }
    }
    return Total
}

ChemistryClass.prototype.Consume = function (Vessel, Spec, Amount) {
    if (Spec.Air && this.RecipeAirAvailable(Vessel)) return
    let Left = Amount
    if (Spec.Key !== undefined) {
        const Kind = this[Spec.Key]
        if (typeof Kind === "number") {
            for (const List of [Vessel.Solids, Vessel.Liquids, Vessel.Gases]) {
                for (const Item of List) {
                    if (Item.Kind !== Kind || Left <= 0) continue
                    const Take = Math.min(Item.Volume, Left)
                    Item.Volume -= Take
                    Left -= Take
                }
            }
        }
    }
    if (Left > 0.0001 && Spec.Ion) {
        const Aq = this.FindAqueous(Vessel)
        if (Aq && Aq.Ions) {
            const Take = Math.min(Aq.Ions[Spec.Ion] || 0, Left * IonUnit)
            Aq.Ions[Spec.Ion] = (Aq.Ions[Spec.Ion] || 0) - Take
        }
    }
}

ChemistryClass.prototype.Produce = function (Vessel, Spec, Amount) {
    if (Amount <= 0.001) return
    if (Spec.Precipitate) {
        const Formula = [Spec.Precipitate.Formula || "Product"]
        const Col = Spec.Precipitate.Color || [0.92, 0.92, 0.92]
        this.AddSolidProduct(Vessel, Formula, Amount * 1.5, Col[0], Col[1], Col[2], 0.72, 0, -85)
        return
    }
    if (Spec.Ion) {
        const Aq = this.FindAqueous(Vessel)
        if (Aq) {
            if (!Aq.Ions) Aq.Ions = {}
            Aq.Ions[Spec.Ion] = (Aq.Ions[Spec.Ion] || 0) + Amount * IonUnit
        }
        return
    }
    const Kind = this[Spec.Key]
    const Compound = typeof Kind === "number" ? globalThis.Chemicals[Kind] : null
    if (!Compound) return
    this.AddChemical(Vessel, Compound, Amount)
}

ChemistryClass.prototype.StepRecipes = function (Dt) {
    for (const V of this.Physics.Vessels) {
        if (V.IsDestroyed) continue
        if (!V.Solids.length && !V.Liquids.length && !V.Gases.length) continue
        const TempBoost = 1 + Math.max(0, (V.Temperature - 22) * 0.015)
        const StirBoost = V.Stirring ? 3.0 : 1.0
        const OxygenBoost = Math.min(2.2, Math.max(0.15, this.Physics.AirMix.O2 / 21))
        const EffDt = Dt * TempBoost * StirBoost
        const Spark = V.IgniteTimer > 0 || V.Burning || V.Temperature > 220 || (V.Heating && V.Temperature >= 70)

        for (const R of globalThis.Recipes) {
            if (V.IsDestroyed) break
            if (R.MinTemp !== undefined && V.Temperature < R.MinTemp) continue
            if (R.MaxTemp !== undefined && V.Temperature > R.MaxTemp) continue
            if (R.Wet && V.TotalLiquidVolume < 3) continue
            if (R.Ignite && !Spark) continue

            let Ready = true
            if (R.Catalysts) {
                for (const C of R.Catalysts) {
                    if (this.GetAmount(V, C) < (C.Min ?? 0.1)) {
                        Ready = false
                        break
                    }
                }
            }
            if (!Ready) continue

            let Extent = R.Rate * EffDt * (R.Ignite ? OxygenBoost : 1)
            for (const Re of R.Reactants) {
                Extent = Math.min(Extent, this.GetAmount(V, Re) / Re.Amt)
                if (Extent <= 0.012) break
            }
            if (!(Extent > 0.012)) continue

            for (const Re of R.Reactants) this.Consume(V, Re, Re.Amt * Extent)
            for (const Pr of R.Products) this.Produce(V, Pr, Pr.Ratio * Extent)

            if (R.Heat) {
                V.Temperature = Math.max(-20, Math.min(R.HeatCap ?? 300, V.Temperature + R.Heat * Extent))
            }
            if (R.Fizz && V.TotalLiquidVolume > 0.2) this.Fizz(V, R.Fizz)
            if (R.Flame) this.EmitFlames(V, R.Flame, !!R.Blue)
            if (R.Smoke) this.Puff(V, R.Smoke, 0.5)
            if (R.Ignite) V.IgniteTimer = Math.max(V.IgniteTimer, 0.4)

            if (R.Power) {
                this.Detonate(V, Math.min(3, R.Power * (0.5 + Extent * 0.1)), R.Equation)
            } else {
                this.SetEquation(R.Equation)
            }
            if (R.Exclusive) break
        }

        V.Liquids = V.Liquids.filter(L => L.Volume > 0.05)
        V.Solids = V.Solids.filter(S => S.Volume > 0.05)
        V.Gases = V.Gases.filter(G => G.Volume > 0.05)
    }
}

const BaseTick = ChemistryClass.prototype.Tick

ChemistryClass.prototype.Tick = function (Dt) {
    BaseTick.call(this, Dt)
    this.StepRecipes(Dt)
}