const VesselPatches = {
    TestTube: { BaseRadius: 0.17, TopRadius: 0.185, NeckRadius: 0.185, Height: 2.1, WidthCm: 2.0, HeightCm: 14.0 },
    Erlenmeyer100: { BaseRadius: 0.5, TopRadius: 0.17, NeckRadius: 0.17, Height: 1.6, NeckHeight: 0.42, HeightCm: 10.5 },
    Erlenmeyer250: { BaseRadius: 0.66, TopRadius: 0.21, NeckRadius: 0.21, Height: 1.9, NeckHeight: 0.5, HeightCm: 14.0 },
    RoundFlask100: { BaseRadius: 0.46, TopRadius: 0.17, NeckRadius: 0.17, Height: 1.42, NeckHeight: 0.5, HeightCm: 11.5 },
    RoundFlask250: { BaseRadius: 0.6, TopRadius: 0.2, NeckRadius: 0.2, Height: 1.8, NeckHeight: 0.6, HeightCm: 14.5 },
    Funnel: { Height: 1.5, HeightCm: 12.0 }
}

for (const Item of globalThis.Vessels) {
    const Patch = VesselPatches[Item.Kind]
    if (!Patch) continue
    for (const Key in Patch) Item[Key] = Patch[Key]
}