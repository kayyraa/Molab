const OrganicKeys = new Set([
    "Ethanol",
    "AceticAcid",
    "Acetone",
    "Methanol",
    "Methane",
    "Sucrose",
    "Phenolphthalein",
    "PhenolSolution",
    "BromothymolBlue"
])

for (const Item of globalThis.Chemicals) {
    if (OrganicKeys.has(Item.Key)) Item.Organic = true
}

function Add(Item, IsOrganic = true) {
    Item.Organic = IsOrganic
    globalThis.Chemicals.push(Item)
}

Add({ Key: "Glucose", Name: "Glucose", Formula: ["C-6", "H-12", "O-6"], State: "Particle", Color: [0.97, 0.96, 0.94], Roughness: 0.6, Metallic: 0, Transparency: 0.1, Density: 1.54, MolarMass: 180.16, Solubility: 90, Melt: 146, Boil: 410, Sugar: true, GrainSize: 0 })
Add({ Key: "SalicylicAcid", Name: "Salicylic Acid", Formula: ["C-7", "H-6", "O-3"], State: "Particle", Color: [0.98, 0.97, 0.95], Roughness: 0.6, Metallic: 0, Transparency: 0.1, Density: 1.44, MolarMass: 138.12, Solubility: 0.2, Melt: 159, Boil: 211, GrainSize: 1 })
Add({ Key: "Aspirin", Name: "Acetylsalicylic Acid", Formula: ["C-9", "H-8", "O-4"], State: "Particle", Color: [0.99, 0.99, 0.98], Roughness: 0.55, Metallic: 0, Transparency: 0.08, Density: 1.4, MolarMass: 180.16, Solubility: 0.3, Melt: 135, Boil: 140, GrainSize: 1 })
Add({ Key: "Urea", Name: "Urea", Formula: ["C", "H-4", "N-2", "O"], State: "Particle", Color: [0.97, 0.97, 0.97], Roughness: 0.5, Metallic: 0, Transparency: 0.15, Density: 1.32, MolarMass: 60.06, Solubility: 108, Melt: 133, Boil: 200, GrainSize: 0 })
Add({ Key: "CitricAcid", Name: "Citric Acid", Formula: ["C-6", "H-8", "O-7"], State: "Particle", Color: [0.98, 0.98, 0.96], Roughness: 0.55, Metallic: 0, Transparency: 0.18, Density: 1.66, MolarMass: 192.12, Solubility: 59, Melt: 153, Boil: 310, GrainSize: 0 })
Add({ Key: "BenzoicAcid", Name: "Benzoic Acid", Formula: ["C-7", "H-6", "O-2"], State: "Particle", Color: [0.98, 0.97, 0.96], Roughness: 0.6, Metallic: 0, Transparency: 0.1, Density: 1.27, MolarMass: 122.12, Solubility: 0.34, Melt: 122, Boil: 249, GrainSize: 1 })
Add({ Key: "SodiumAcetate", Name: "Sodium Acetate", Formula: ["C-2", "H-3", "Na", "O-2"], State: "Particle", Color: [0.97, 0.97, 0.96], Roughness: 0.6, Metallic: 0, Transparency: 0.12, Density: 1.53, MolarMass: 82.03, Solubility: 46, Melt: 324, Boil: 400, Cation: "Na+", Anion: "CH3COO-", SolubleSalt: true, GrainSize: 0 })
Add({ Key: "OxalicAcid", Name: "Oxalic Acid", Formula: ["C-2", "H-2", "O-4"], State: "Particle", Color: [0.97, 0.97, 0.98], Roughness: 0.55, Metallic: 0, Transparency: 0.2, Density: 1.9, MolarMass: 90.03, Solubility: 9.5, Melt: 189, Boil: 365, GrainSize: 0 })
Add({ Key: "Yeast", Name: "Baker's Yeast", Formula: ["Yeast"], State: "Particle", Color: [0.86, 0.74, 0.5], Roughness: 0.85, Metallic: 0, Transparency: 0, Density: 1.1, MolarMass: 0, Solubility: 0, Melt: 400, Boil: 500, GrainSize: 1 })
Add({ Key: "Soap", Name: "Sodium Stearate (Soap)", Formula: ["C-18", "H-35", "Na", "O-2"], State: "Particle", Color: [0.96, 0.93, 0.82], Roughness: 0.7, Metallic: 0, Transparency: 0.05, Density: 1.02, MolarMass: 306.46, Solubility: 3, Melt: 245, Boil: 300, GrainSize: 0 })
Add({ Key: "AscorbicAcid", Name: "Ascorbic Acid (Vitamin C)", Formula: ["C-6", "H-8", "O-6"], State: "Particle", Color: [0.98, 0.98, 0.95], Roughness: 0.55, Metallic: 0, Transparency: 0.12, Density: 1.65, MolarMass: 176.12, Solubility: 33, Melt: 190, Boil: 553, GrainSize: 0 })
Add({ Key: "TartaricAcid", Name: "Tartaric Acid", Formula: ["C-4", "H-6", "O-6"], State: "Particle", Color: [0.97, 0.97, 0.96], Roughness: 0.55, Metallic: 0, Transparency: 0.18, Density: 1.79, MolarMass: 150.09, Solubility: 133, Melt: 170, Boil: 200, GrainSize: 0 })
Add({ Key: "Luminol", Name: "Luminol", Formula: ["C-8", "H-7", "N-3", "O-2"], State: "Particle", Color: [0.94, 0.92, 0.68], Roughness: 0.62, Metallic: 0, Transparency: 0.10, Density: 1.45, MolarMass: 177.16, Solubility: 0.1, Melt: 319, Boil: 400, GrainSize: 1 })
Add({ Key: "Ninhydrin", Name: "Ninhydrin", Formula: ["C-9", "H-6", "O-4"], State: "Particle", Color: [0.95, 0.93, 0.80], Roughness: 0.65, Metallic: 0, Transparency: 0.08, Density: 1.52, MolarMass: 178.14, Solubility: 1.5, Melt: 250, Boil: 320, GrainSize: 1 })
Add({ Key: "Resorcinol", Name: "Resorcinol", Formula: ["C-6", "H-6", "O-2"], State: "Particle", Color: [0.96, 0.95, 0.92], Roughness: 0.58, Metallic: 0, Transparency: 0.14, Density: 1.27, MolarMass: 110.11, Solubility: 110, Melt: 110, Boil: 277, GrainSize: 0 })
Add({ Key: "Camphor", Name: "Camphor", Formula: ["C-10", "H-16", "O"], State: "Particle", Color: [0.96, 0.97, 0.98], Roughness: 0.35, Metallic: 0, Transparency: 0.28, Density: 0.99, MolarMass: 152.23, Solubility: 0.12, Melt: 175, Boil: 204, Sublimes: true, GrainSize: 1 })
Add({ Key: "Cysteine", Name: "L-Cysteine", Formula: ["C-3", "H-7", "N", "O-2", "S"], State: "Particle", Color: [0.97, 0.97, 0.96], Roughness: 0.6, Metallic: 0, Transparency: 0.12, Density: 1.49, MolarMass: 121.16, Solubility: 28, Melt: 240, Boil: 350, GrainSize: 0 })

Add({ Key: "Isopropanol", Name: "Isopropanol", Formula: ["C-3", "H-8", "O"], State: "Liquid", Color: [0.91, 0.96, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.9, Density: 0.786, MolarMass: 60.1, Solubility: 100, Melt: -89, Boil: 82.6, Hvap: 39.9, Flammable: { Rate: 3.6, Heat: 33, Blue: true, Soot: false, Eq: "2C₃H₈O + 9O₂ = 6CO₂ + 8H₂O" } })
Add({ Key: "Glycerol", Name: "Glycerol", Formula: ["C-3", "H-8", "O-3"], State: "Liquid", Color: [0.93, 0.96, 0.97], Roughness: 0.04, Metallic: 0, Transparency: 0.85, Density: 1.26, MolarMass: 92.09, Solubility: 100, Melt: 18, Boil: 290, Hvap: 61 })
Add({ Key: "Hexane", Name: "Hexane", Formula: ["C-6", "H-14"], State: "Liquid", Color: [0.95, 0.97, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.92, Density: 0.655, MolarMass: 86.18, Solubility: 0.001, Melt: -95, Boil: 69, Hvap: 28.9, Flammable: { Rate: 4.8, Heat: 45, Blue: false, Soot: true, Eq: "2C₆H₁₄ + 19O₂ = 12CO₂ + 14H₂O" } })
Add({ Key: "Benzene", Name: "Benzene", Formula: ["C-6", "H-6"], State: "Liquid", Color: [0.95, 0.96, 0.92], Roughness: 0.03, Metallic: 0, Transparency: 0.9, Density: 0.876, MolarMass: 78.11, Solubility: 0.18, Melt: 5.5, Boil: 80.1, Hvap: 30.7, Flammable: { Rate: 4.2, Heat: 42, Blue: false, Soot: true, Eq: "2C₆H₆ + 15O₂ = 12CO₂ + 6H₂O" } })
Add({ Key: "Toluene", Name: "Toluene", Formula: ["C-7", "H-8"], State: "Liquid", Color: [0.94, 0.96, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.92, Density: 0.867, MolarMass: 92.14, Solubility: 0.05, Melt: -95, Boil: 110.6, Hvap: 38.0, Flammable: { Rate: 4.1, Heat: 40, Blue: false, Soot: true, Eq: "C₇H₈ + 9O₂ = 7CO₂ + 4H₂O" } })
Add({ Key: "DiethylEther", Name: "Diethyl Ether", Formula: ["C-4", "H-10", "O"], State: "Liquid", Color: [0.94, 0.97, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.92, Density: 0.713, MolarMass: 74.12, Solubility: 6.9, Melt: -116, Boil: 34.6, Hvap: 26.5, Flammable: { Rate: 6.0, Heat: 40, Blue: true, Soot: false, Eq: "C₄H₁₀O + 6O₂ = 4CO₂ + 5H₂O" } })
Add({ Key: "EthylAcetate", Name: "Ethyl Acetate", Formula: ["C-4", "H-8", "O-2"], State: "Liquid", Color: [0.93, 0.97, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.9, Density: 0.902, MolarMass: 88.11, Solubility: 8.3, Melt: -84, Boil: 77.1, Hvap: 31.9, Flammable: { Rate: 3.8, Heat: 34, Blue: true, Soot: false, Eq: "C₄H₈O₂ + 5O₂ = 4CO₂ + 4H₂O" } })
Add({ Key: "AceticAnhydride", Name: "Acetic Anhydride", Formula: ["C-4", "H-6", "O-3"], State: "Liquid", Color: [0.94, 0.97, 0.99], Roughness: 0.04, Metallic: 0, Transparency: 0.88, Density: 1.08, MolarMass: 102.09, Solubility: 12, Melt: -73, Boil: 139.8, Hvap: 40 })
Add({ Key: "EthyleneGlycol", Name: "Ethylene Glycol", Formula: ["C-2", "H-6", "O-2"], State: "Liquid", Color: [0.92, 0.97, 0.98], Roughness: 0.04, Metallic: 0, Transparency: 0.88, Density: 1.11, MolarMass: 62.07, Solubility: 100, Melt: -13, Boil: 197, Hvap: 50.5 })
Add({ Key: "Chloroform", Name: "Chloroform", Formula: ["C", "H", "Cl-3"], State: "Liquid", Color: [0.94, 0.97, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.9, Density: 1.49, MolarMass: 119.38, Solubility: 0.8, Melt: -63, Boil: 61.2, Hvap: 29.2 })
Add({ Key: "FormicAcid", Name: "Formic Acid", Formula: ["C", "H-2", "O-2"], State: "Liquid", Color: [0.94, 0.97, 0.99], Roughness: 0.04, Metallic: 0, Transparency: 0.88, Density: 1.22, MolarMass: 46.03, Solubility: 100, Melt: 8.4, Boil: 100.8, Hvap: 22.7, Aqueous: true, AcidStrength: 0.4, Cation: "H+", Anion: "HCOO-" })
Add({ Key: "VegetableOil", Name: "Vegetable Oil", Formula: ["C-57", "H-104", "O-6"], State: "Liquid", Color: [0.96, 0.84, 0.3], Roughness: 0.05, Metallic: 0, Transparency: 0.55, Density: 0.92, MolarMass: 885.4, Solubility: 0, Melt: -5, Boil: 300, Hvap: 60 })
Add({ Key: "DibromoEthane", Name: "1,2-Dibromoethane", Formula: ["C-2", "H-4", "Br-2"], State: "Liquid", Color: [0.9, 0.94, 0.96], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 2.18, MolarMass: 187.86, Solubility: 0.4, Melt: 9.8, Boil: 131.6, Hvap: 35.6 })
Add({ Key: "Benzaldehyde", Name: "Benzaldehyde", Formula: ["C-7", "H-6", "O"], State: "Liquid", Color: [0.96, 0.92, 0.70], Roughness: 0.04, Metallic: 0, Transparency: 0.86, Density: 1.04, MolarMass: 106.12, Solubility: 0.6, Melt: -26, Boil: 178.1, Hvap: 42.5 })
Add({ Key: "Aniline", Name: "Aniline", Formula: ["C-6", "H-7", "N"], State: "Liquid", Color: [0.72, 0.48, 0.28], Roughness: 0.04, Metallic: 0, Transparency: 0.72, Density: 1.02, MolarMass: 93.13, Solubility: 3.6, Melt: -6.3, Boil: 184.1, Hvap: 43.1 })
Add({ Key: "Dmso", Name: "Dimethyl Sulfoxide", Formula: ["C-2", "H-6", "O", "S"], State: "Liquid", Color: [0.93, 0.96, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.92, Density: 1.10, MolarMass: 78.13, Solubility: 100, Melt: 19, Boil: 189, Hvap: 52.8 })
Add({ Key: "Formalin", Name: "Formaldehyde Solution", Formula: ["C", "H-2", "O", "(aq)"], State: "Liquid", IsMixture: true, Color: [0.88, 0.94, 0.98], Roughness: 0.03, Metallic: 0, Transparency: 0.88, Density: 1.09, MolarMass: 30.03, Solubility: 100, Melt: -15, Boil: 98, Aqueous: true })
Add({ Key: "Acetonitrile", Name: "Acetonitrile", Formula: ["C-2", "H-3", "N"], State: "Liquid", Color: [0.93, 0.96, 0.99], Roughness: 0.03, Metallic: 0, Transparency: 0.92, Density: 0.786, MolarMass: 41.05, Solubility: 100, Melt: -45, Boil: 81.6, Hvap: 33.2 })

Add({ Key: "Ethylene", Name: "Ethylene", Formula: ["C-2", "H-4"], State: "Gas", Color: [0.92, 0.96, 0.97], Roughness: 0.5, Metallic: 0, Transparency: 0.9, Density: 1.18, MolarMass: 28.05, Solubility: 0.01, Melt: -169, Boil: -104, FuelGas: true })
Add({ Key: "Acetylene", Name: "Acetylene", Formula: ["C-2", "H-2"], State: "Gas", Color: [0.94, 0.96, 0.97], Roughness: 0.5, Metallic: 0, Transparency: 0.9, Density: 1.09, MolarMass: 26.04, Solubility: 0.1, Melt: -80, Boil: -84, FuelGas: true })

Add({ Key: "FesSolid", Name: "Iron (II) Sulfide", Formula: ["Fe", "S"], State: "Particle", Color: [0.12, 0.11, 0.1], Roughness: 0.7, Metallic: 0.3, Transparency: 0, Density: 4.84, MolarMass: 87.91, Solubility: 0, Melt: 1188, Boil: 1200, GrainSize: 1 }, false)
Add({ Key: "Cu2oSolid", Name: "Copper (I) Oxide", Formula: ["Cu-2", "O"], State: "Particle", Color: [0.78, 0.22, 0.08], Roughness: 0.75, Metallic: 0.05, Transparency: 0, Density: 6.0, MolarMass: 143.09, Solubility: 0, Melt: 1232, Boil: 1800, GrainSize: 0 }, false)
Add({ Key: "Cr2o3Solid", Name: "Chromium (III) Oxide", Formula: ["Cr-2", "O-3"], State: "Particle", Color: [0.16, 0.42, 0.22], Roughness: 0.88, Metallic: 0.04, Transparency: 0, Density: 5.22, MolarMass: 151.99, Solubility: 0, Melt: 2435, Boil: 4000, GrainSize: 0 }, false)