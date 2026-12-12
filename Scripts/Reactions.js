const ChemistryClass = globalThis.Chemistry
const IonUnit = 0.16

globalThis.Recipes = [
    {
        Name: "Oxyacetylene",
        Equation: "2C₂H₂ + 5O₂ = 4CO₂ + 2H₂O  (Detonation)",
        Note: "Needs pure oxygen gas and a spark",
        Reactants: [{ Key: "Acetylene", Amt: 1 }, { Key: "O2", Amt: 1.5 }],
        Products: [{ Key: "Co2", Ratio: 1.6 }, { Key: "Steam", Ratio: 0.8 }],
        Rate: 400,
        Heat: 4,
        HeatCap: 1200,
        Ignite: true,
        Power: 1.1,
        Exclusive: true
    },
    {
        Name: "Methane Combustion",
        Equation: "CH₄ + 2O₂ = CO₂ + 2H₂O  (Combustion)",
        Note: "Burns in open air when lit",
        Reactants: [{ Key: "Methane", Amt: 1 }, { Key: "O2", Amt: 2, Air: true }],
        Products: [{ Key: "Co2", Ratio: 1 }, { Key: "Steam", Ratio: 2 }],
        Rate: 14,
        Heat: 5,
        HeatCap: 600,
        Ignite: true,
        Flame: 3,
        Blue: true
    },
    {
        Name: "Ethylene Combustion",
        Equation: "C₂H₄ + 3O₂ = 2CO₂ + 2H₂O  (Combustion)",
        Note: "Burns with a bright flame when lit",
        Reactants: [{ Key: "Ethylene", Amt: 1 }, { Key: "O2", Amt: 3, Air: true }],
        Products: [{ Key: "Co2", Ratio: 2 }, { Key: "Steam", Ratio: 2 }],
        Rate: 12,
        Heat: 6,
        HeatCap: 650,
        Ignite: true,
        Flame: 3
    },
    {
        Name: "Acetylene Combustion",
        Equation: "2C₂H₂ + 5O₂ = 4CO₂ + 2H₂O  (Sooty Combustion)",
        Note: "Burns with a sooty flame in open air",
        Reactants: [{ Key: "Acetylene", Amt: 1 }, { Key: "O2", Amt: 2.5, Air: true }],
        Products: [{ Key: "Co2", Ratio: 2 }, { Key: "Steam", Ratio: 1 }],
        Rate: 12,
        Heat: 8,
        HeatCap: 800,
        Ignite: true,
        Flame: 4,
        Smoke: [0.12, 0.12, 0.13]
    },
    {
        Name: "Carbide Lamp",
        Equation: "CaC₂ + 2H₂O = Ca(OH)₂ + C₂H₂↑",
        Note: "Calcium carbide reacts with water releasing acetylene gas",
        Reactants: [{ Key: "CalciumCarbide", Amt: 1 }, { Key: "Water", Amt: 0.6 }],
        Products: [{ Key: "Acetylene", Ratio: 2.8 }, { Ion: "Ca2+", Ratio: 0.5 }, { Ion: "OH-", Ratio: 1.0 }],
        Wet: true,
        Rate: 4.5,
        Heat: 5,
        Fizz: 3
    },
    {
        Name: "Ammonium Dichromate Volcano",
        Equation: "(NH₄)₂Cr₂O₇ = Cr₂O₃ + N₂↑ + 4H₂O↑  (Volcano)",
        Note: "Needs 175°C or spark; erupts into green Cr₂O₃",
        Reactants: [{ Key: "AmmoniumDichromate", Amt: 1 }],
        Products: [{ Key: "Cr2o3Solid", Ratio: 2.6 }, { Key: "Nitrogen", Ratio: 1.4 }, { Key: "Steam", Ratio: 1.8 }],
        MinTemp: 175,
        Rate: 4.5,
        Heat: 45,
        HeatCap: 920,
        Flame: 4,
        Smoke: [0.85, 0.88, 0.86]
    },
    {
        Name: "Dichromate Breathalyzer",
        Equation: "Cr₂O₇²⁻ + 3C₂H₅OH + 8H⁺ = 2Cr³⁺ + 3CH₃CHO + 7H₂O  (Oxidation)",
        Note: "Orange dichromate turns emerald green in acid + ethanol",
        Reactants: [{ Key: "Ethanol", Amt: 1 }, { Ion: "Cr2O7_2-", Amt: 0.4 }, { Ion: "H+", Amt: 0.6 }],
        Products: [{ Ion: "Cr3+", Ratio: 0.8 }, { Key: "AceticAcid", Ratio: 0.8 }, { Key: "Water", Ratio: 0.4 }],
        Rate: 1.8,
        Heat: 4
    },
    {
        Name: "Iron Thiocyanate Complex",
        Equation: "Fe³⁺ + SCN⁻ = [Fe(SCN)]²⁺  (Blood Red)",
        Note: "Intense blood-red complex forms immediately",
        Reactants: [{ Ion: "Fe3+", Amt: 0.5 }, { Ion: "SCN-", Amt: 0.5 }],
        Products: [{ Ion: "FeSCN2+", Ratio: 1.0 }],
        Wet: true,
        Rate: 12
    },
    {
        Name: "Copper Ammonia Complex",
        Equation: "Cu²⁺ + 4NH₃ = [Cu(NH₃)₄]²⁺  (Deep Royal Blue)",
        Note: "Aqueous ammonia turns copper solution deep royal blue",
        Reactants: [{ Ion: "Cu2+", Amt: 0.5 }, { Key: "AmmoniaSolution", Amt: 0.8 }],
        Products: [{ Ion: "CuNH3", Ratio: 1.2 }, { Key: "Water", Ratio: 0.5 }],
        Rate: 8
    },
    {
        Name: "Turnbull's Blue Complex",
        Equation: "3Fe²⁺ + 2[Fe(CN)₆]³⁻ = Fe₃[Fe(CN)₆]₂↓  (Turnbull's Blue)",
        Note: "Iron(II) forms deep blue precipitate with ferricyanide",
        Reactants: [{ Ion: "Fe2+", Amt: 0.6 }, { Ion: "FeCN6_3-", Amt: 0.4 }],
        Products: [{ Precipitate: { Formula: "Fe3[Fe(CN)6]2", Color: [0.04, 0.12, 0.42] }, Ratio: 1.2 }],
        Wet: true,
        Rate: 14
    },
    {
        Name: "Prussian Blue Complex",
        Equation: "4Fe³⁺ + 3[Fe(CN)₆]⁴⁻ = Fe₄[Fe(CN)₆]₃↓  (Prussian Blue)",
        Note: "Iron(III) forms intense dark blue precipitate with ferrocyanide",
        Reactants: [{ Ion: "Fe3+", Amt: 0.6 }, { Ion: "FeCN6_4-", Amt: 0.4 }],
        Products: [{ Precipitate: { Formula: "Fe4[Fe(CN)6]3", Color: [0.03, 0.08, 0.36] }, Ratio: 1.3 }],
        Wet: true,
        Rate: 14
    },
    {
        Name: "Iodine Clock Redox",
        Equation: "IO₃⁻ + 3HSO₃⁻ = I⁻ + 3SO₄²⁻ + 3H⁺  (Landolt Clock)",
        Note: "Iodate oxidizes sulfite yielding iodide and sulfate",
        Reactants: [{ Ion: "IO3-", Amt: 0.5 }, { Ion: "SO3_2-", Amt: 1.0 }, { Ion: "H+", Amt: 0.4 }],
        Products: [{ Ion: "I-", Ratio: 0.6 }, { Ion: "SO4_2-", Ratio: 1.0 }, { Key: "Water", Ratio: 0.3 }],
        Wet: true,
        Rate: 5.5,
        Heat: 2
    },
    {
        Name: "Aqua Regia Gold Dissolution",
        Equation: "Au + HNO₃ + 4HCl = HAuCl₄ + NO↑ + 2H₂O  (Gold Dissolution)",
        Note: "Aqua regia dissolves elemental metallic gold",
        Reactants: [{ Key: "GoldMetal", Amt: 1 }, { Key: "AquaRegia", Amt: 2.2 }],
        Products: [{ Ion: "Au3+", Ratio: 0.8 }, { Ion: "Cl-", Ratio: 1.2 }, { Key: "NitricOxide", Ratio: 0.8 }, { Key: "Water", Ratio: 0.6 }],
        Rate: 2.4,
        Heat: 8,
        Fizz: 2
    },
    {
        Name: "Tollens Silver Mirror",
        Equation: "HCHO + 2[Ag(NH₃)₂]⁺ + 3OH⁻ = 2Ag↓ + HCOO⁻ + 4NH₃ + 2H₂O",
        Note: "Formaldehyde reduces silver to a lustrous metallic mirror",
        Reactants: [{ Key: "Formalin", Amt: 0.8 }, { Ion: "Ag+", Amt: 1.2 }, { Ion: "OH-", Amt: 1.0 }],
        Products: [{ Key: "SilverMetal", Ratio: 1.4 }, { Key: "Water", Ratio: 0.5 }, { Key: "Nh3", Ratio: 1.0 }],
        MinTemp: 35,
        Rate: 3.2,
        Heat: 3
    },
    {
        Name: "Luminol Oxidation",
        Equation: "C₈H₇N₃O₂ + H₂O₂ + [Fe] = C₈H₅NO₄²⁻ + N₂↑ + hν  (Chemiluminescence)",
        Note: "Luminol oxidizes producing light emission and nitrogen gas",
        Reactants: [{ Key: "Luminol", Amt: 0.5 }, { Key: "H2o2", Amt: 0.8 }, { Ion: "OH-", Amt: 0.5 }],
        Products: [{ Key: "Nitrogen", Ratio: 1.2 }, { Key: "Water", Ratio: 0.6 }],
        Catalysts: [{ Ion: "FeCN6_3-", Min: 0.05 }],
        Rate: 6.0,
        Heat: 2,
        Fizz: 2,
        Blue: true
    },
    {
        Name: "Barium Hydroxide Freezing Reaction",
        Equation: "Ba(OH)₂·8H₂O + 2NH₄Cl = BaCl₂ + 2NH₃↑ + 10H₂O  (Endothermic Freeze)",
        Note: "Highly endothermic solid-solid reaction cooling below zero",
        Reactants: [{ Key: "BariumHydroxide", Amt: 1 }, { Key: "Nh4clSolid", Amt: 1 }],
        Products: [{ Key: "Bacl2Solid", Ratio: 0.9 }, { Key: "Nh3", Ratio: 1.8 }, { Key: "Water", Ratio: 1.2 }],
        Rate: 5.5,
        Heat: -38,
        HeatCap: -15,
        Fizz: 1
    },
    {
        Name: "Nitric Oxide Oxidation",
        Equation: "2NO + O₂ = 2NO₂↑  (Brown Gas)",
        Note: "Colorless NO reacts instantly with oxygen to form brown NO₂",
        Reactants: [{ Key: "NitricOxide", Amt: 1 }, { Key: "O2", Amt: 0.5, Air: true }],
        Products: [{ Key: "No2", Ratio: 1 }],
        Rate: 20,
        Heat: 1
    },
    {
        Name: "Red Phosphorus Combustion",
        Equation: "4P + 5O₂ = P₄O₁₀  (White Smoke)",
        Note: "Burns above 260°C or when lit, emitting thick white smoke",
        Reactants: [{ Key: "RedPhosphorus", Amt: 1 }, { Key: "O2", Amt: 1.25, Air: true }],
        Products: [],
        MinTemp: 260,
        Rate: 4.5,
        Heat: 60,
        HeatCap: 900,
        Flame: 4,
        Smoke: [0.96, 0.97, 0.99]
    },
    {
        Name: "Esterification",
        Equation: "CH₃COOH + C₂H₅OH = CH₃COOC₂H₅ + H₂O  (Esterification)",
        Note: "Needs 45°C or more and a sulfuric acid catalyst",
        Reactants: [{ Key: "Ethanol", Amt: 1 }, { Key: "AceticAcid", Ion: "CH3COO-", Amt: 1 }, { Ion: "H+", Amt: 0.35 }],
        Products: [{ Key: "EthylAcetate", Ratio: 1 }, { Key: "Water", Ratio: 0.5 }],
        Catalysts: [{ Ion: "SO4_2-", Min: 0.5 }],
        MinTemp: 45,
        Rate: 2.5
    },
    {
        Name: "Aspirin Synthesis",
        Equation: "C₇H₆O₃ + (CH₃CO)₂O = C₉H₈O₄ + CH₃COOH  (Acetylation)",
        Note: "Needs 50°C or more and sulfuric or phosphoric acid",
        Reactants: [{ Key: "SalicylicAcid", Amt: 1 }, { Key: "AceticAnhydride", Amt: 1 }],
        Products: [{ Key: "Aspirin", Ratio: 1 }, { Key: "AceticAcid", Ratio: 1 }],
        Catalysts: [{ Ions: ["SO4_2-", "PO4_3-"], Min: 0.4 }],
        MinTemp: 50,
        Rate: 1.8,
        Heat: 3
    },
    {
        Name: "Ethanol Dehydration",
        Equation: "C₂H₅OH = C₂H₄↑ + H₂O  (Acid Dehydration)",
        Note: "Needs 95°C or more and sulfuric acid",
        Reactants: [{ Key: "Ethanol", Amt: 1 }],
        Products: [{ Key: "Ethylene", Ratio: 1.6 }, { Key: "Water", Ratio: 0.4 }],
        Catalysts: [{ Ion: "SO4_2-", Min: 1 }],
        MinTemp: 95,
        Rate: 1.2,
        Heat: -2,
        Fizz: 2
    },
    {
        Name: "Fermentation",
        Equation: "C₆H₁₂O₆ = 2C₂H₅OH + 2CO₂↑  (Fermentation)",
        Note: "Needs yeast, water and a temperature of 25 to 45°C",
        Reactants: [{ Key: "Glucose", Amt: 1 }],
        Products: [{ Key: "Ethanol", Ratio: 1 }, { Key: "Co2", Ratio: 1.4 }],
        Catalysts: [{ Key: "Yeast", Min: 0.1 }],
        MinTemp: 25,
        MaxTemp: 45,
        Wet: true,
        Rate: 0.35,
        Heat: 0.5,
        Fizz: 2
    },
    {
        Name: "Saponification",
        Equation: "Fat + 3NaOH = Glycerol + 3 Soap  (Saponification)",
        Note: "Needs sodium hydroxide and 60°C or more",
        Reactants: [{ Key: "VegetableOil", Amt: 1 }, { Key: "NaohSolid", Ion: "OH-", Amt: 0.7 }],
        Products: [{ Key: "Soap", Ratio: 1 }, { Key: "Glycerol", Ratio: 0.4 }],
        MinTemp: 60,
        Rate: 1.4,
        Heat: 2
    },
    {
        Name: "Bromination",
        Equation: "C₂H₄ + Br₂ = C₂H₄Br₂  (Bromination)",
        Note: "Decolourises bromine at room temperature",
        Reactants: [{ Key: "Ethylene", Amt: 1 }, { Key: "Bromine", Amt: 1 }],
        Products: [{ Key: "DibromoEthane", Ratio: 1 }],
        Rate: 3,
        Heat: 4
    },
    {
        Name: "Benedict's Test",
        Equation: "2Cu²⁺ + C₆H₁₂O₆ = Cu₂O↓  (Benedict's Test)",
        Note: "Needs copper (II) solution, glucose and 80°C or more",
        Reactants: [{ Key: "Glucose", Amt: 1 }, { Ion: "Cu2+", Amt: 1 }],
        Products: [{ Key: "Cu2oSolid", Ratio: 0.5 }],
        MinTemp: 80,
        Wet: true,
        Rate: 1.5
    },
    {
        Name: "Glucose Dehydration",
        Equation: "C₆H₁₂O₆ =(H₂SO₄)= 6C + 6H₂O  (Dehydration)",
        Note: "Concentrated sulfuric acid chars sugar",
        Reactants: [{ Key: "Glucose", Amt: 1 }],
        Products: [{ Key: "Charcoal", Ratio: 2.2 }, { Key: "Water", Ratio: 0.5 }],
        Catalysts: [{ Ion: "SO4_2-", Min: 1.5 }],
        Rate: 3,
        Heat: 25,
        HeatCap: 170,
        Smoke: [0.85, 0.86, 0.88]
    },
    {
        Name: "Ethanol Oxidation",
        Equation: "C₂H₅OH + [O] = CH₃COOH + H₂O  (Permanganate Oxidation)",
        Note: "Needs acid and permanganate, which fades to brown",
        Reactants: [{ Key: "Ethanol", Amt: 1 }, { Key: "PermanganateSolid", Ion: "MnO4-", Amt: 0.5 }],
        Products: [{ Key: "AceticAcid", Ratio: 1 }, { Key: "Mno2Solid", Ratio: 0.4 }],
        Catalysts: [{ Ion: "H+", Min: 0.5 }],
        Rate: 1.2,
        Heat: 4
    },
    {
        Name: "Isopropanol Oxidation",
        Equation: "(CH₃)₂CHOH + [O] = CH₃COCH₃ + H₂O  (Permanganate Oxidation)",
        Note: "Secondary alcohols oxidise to ketones",
        Reactants: [{ Key: "Isopropanol", Amt: 1 }, { Key: "PermanganateSolid", Ion: "MnO4-", Amt: 0.5 }],
        Products: [{ Key: "Acetone", Ratio: 1 }, { Key: "Mno2Solid", Ratio: 0.4 }],
        Catalysts: [{ Ion: "H+", Min: 0.5 }],
        Rate: 1.2,
        Heat: 4
    },
    {
        Name: "Oxalic Acid Titration",
        Equation: "5H₂C₂O₄ + 2MnO₄⁻ + 6H⁺ = 10CO₂↑ + 2Mn²⁺ + 8H₂O  (Permanganate Oxidation)",
        Note: "Needs acid and 45°C or more, purple fades to clear",
        Reactants: [{ Key: "OxalicAcid", Amt: 1 }, { Key: "PermanganateSolid", Ion: "MnO4-", Amt: 0.4 }],
        Products: [{ Key: "Co2", Ratio: 2.2 }, { Ion: "Mn2+", Ratio: 0.4 }, { Key: "Water", Ratio: 0.3 }],
        Catalysts: [{ Ion: "H+", Min: 0.5 }],
        MinTemp: 45,
        Rate: 1.5,
        Fizz: 2
    },
    {
        Name: "Bath Bomb",
        Equation: "3NaHCO₃ + C₆H₈O₇ = Na₃C₆H₅O₇ + 3H₂O + 3CO₂↑  (Neutralization)",
        Note: "Needs water, fizzes when wet",
        Reactants: [{ Key: "Bicarb", Amt: 1 }, { Key: "CitricAcid", Amt: 1 }],
        Products: [{ Key: "Co2", Ratio: 3 }, { Key: "Water", Ratio: 0.4 }],
        Wet: true,
        Rate: 4,
        Heat: -1.5,
        Fizz: 3
    },
    {
        Name: "Iron Sulfide",
        Equation: "Fe + S = FeS  (Synthesis)",
        Note: "Needs 120°C or more",
        Reactants: [{ Key: "Iron", Amt: 1 }, { Key: "Sulfur", Amt: 1 }],
        Products: [{ Key: "FesSolid", Ratio: 1.6 }],
        MinTemp: 120,
        Rate: 2,
        Heat: 18,
        HeatCap: 700,
        Flame: 1
    },
    {
        Name: "Copper and Nitric Acid",
        Equation: "Cu + 4HNO₃ = Cu(NO₃)₂ + 2NO₂↑ + 2H₂O  (Redox)",
        Note: "Releases toxic brown NO₂ gas",
        Reactants: [{ Key: "CopperMetal", Amt: 1 }, { Ion: "H+", Amt: 2 }, { Ion: "NO3-", Amt: 1 }],
        Products: [{ Key: "No2", Ratio: 2 }, { Ion: "Cu2+", Ratio: 0.5 }, { Key: "Water", Ratio: 0.5 }],
        Rate: 1.2,
        Heat: 3,
        Fizz: 2
    }
]

ChemistryClass.prototype.RecipeAirAvailable = function (Vessel) {
    return !Vessel.Sealed && !Vessel.HasBalloon && this.Physics.AirComposition !== "Nitrogen"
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
        const OxygenBoost = this.Physics.AirComposition === "Oxygen" ? 1.6 : 1.0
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