function Rng(Seed) {
    let A = (Seed * 2654435761) >>> 0
    return () => {
        A = (A + 0x6D2B79F5) >>> 0
        let T = Math.imul(A ^ (A >>> 15), 1 | A)
        T ^= T + Math.imul(T ^ (T >>> 7), 61 | T)
        return ((T ^ (T >>> 14)) >>> 0) / 4294967296
    }
}

function RotateEuler(V, Ax, Ay, Az) {
    let [X, Y, Z] = V
    let C = Math.cos(Ax), S = Math.sin(Ax)
    ;[Y, Z] = [Y * C - Z * S, Y * S + Z * C]
    C = Math.cos(Ay); S = Math.sin(Ay)
    ;[X, Z] = [X * C - Z * S, X * S + Z * C]
    C = Math.cos(Az); S = Math.sin(Az)
    ;[X, Y] = [X * C - Y * S, X * S + Y * C]
    return [X, Y, Z]
}

function PushTri(Out, A, B, C, Tr, Tg, Tb) {
    let Nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1])
    let Ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2])
    let Nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
    const Len = Math.hypot(Nx, Ny, Nz) || 1
    Nx /= Len
    Ny /= Len
    Nz /= Len
    for (const P of [A, B, C]) {
        Out.push(P[0], P[1], P[2], Nx, Ny, Nz, Tr, Tg, Tb)
    }
}

function BuildGrainClump(Variant, Count = 5) {
    const R = Rng(Variant + 11)
    const Ico = globalThis.BuildIcosphere(1)
    const Out = []
    for (let G = 0; G < Count; G++) {
        const Size = 0.30 + R() * 0.22
        const Center = [(R() - 0.5) * 0.9, (R() - 0.5) * 0.9, (R() - 0.5) * 0.9]
        const Scale = [Size * (0.7 + R() * 0.6), Size * (0.7 + R() * 0.6), Size * (0.7 + R() * 0.6)]
        const Rot = [R() * 6.28, R() * 6.28, R() * 6.28]
        const Seed = R() * 100
        const Tint = 0.78 + R() * 0.32
        const Warm = 0.95 + R() * 0.1
        const Shape = D => 1 + 0.28 * (Math.sin(D[0] * 3.1 + Seed) * Math.cos(D[1] * 2.7 + Seed * 1.3) + Math.sin(D[2] * 4.3 + Seed * 0.7)) * 0.5
        const Place = D => {
            const K = Shape(D)
            const P = RotateEuler([D[0] * Scale[0] * K, D[1] * Scale[1] * K, D[2] * Scale[2] * K], Rot[0], Rot[1], Rot[2])
            return [P[0] + Center[0], P[1] + Center[1], P[2] + Center[2]]
        }
        for (let I = 0; I < Ico.length; I += 18) {
            const A = Place([Ico[I], Ico[I + 1], Ico[I + 2]])
            const B = Place([Ico[I + 6], Ico[I + 7], Ico[I + 8]])
            const C = Place([Ico[I + 12], Ico[I + 13], Ico[I + 14]])
            let N = [
                (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]),
                (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]),
                (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
            ]
            const L = Math.hypot(...N) || 1
            N = N.map(V => V / L)
            const Mid = [(A[0] + B[0] + C[0]) / 3 - Center[0], (A[1] + B[1] + C[1]) / 3 - Center[1], (A[2] + B[2] + C[2]) / 3 - Center[2]]
            if (N[0] * Mid[0] + N[1] * Mid[1] + N[2] * Mid[2] < 0) N = N.map(V => -V)
            const Facet = Tint * (0.94 + R() * 0.12)
            for (const P of [A, B, C]) Out.push(P[0], P[1], P[2], N[0], N[1], N[2], Facet * Warm, Facet, Facet * Warm)
        }
    }
    return new Float32Array(Out)
}

function BuildGlassShard(Variant) {
    const R = Rng(Variant * 37 + 91)
    const Out = []
    const Poly = []
    const IsQuad = Variant % 3 === 0
    const Aspect = 0.65 + R() * 0.9
    const Skew = (R() - 0.5) * 0.65
    if (IsQuad) {
        Poly.push(
            [0.0, 0.0, 1.05 + R() * 0.45],
            [-0.42 - R() * 0.25, 0.0, -0.15 + R() * 0.35],
            [-0.18 + Skew * 0.4, 0.0, -0.88 - R() * 0.3],
            [0.44 + R() * 0.28, 0.0, -0.35 + R() * 0.4]
        )
    } else {
        Poly.push(
            [Skew * 0.35, 0.0, 1.15 + R() * 0.45],
            [-0.55 - R() * 0.3, 0.0, -0.75 - R() * 0.25],
            [0.48 + R() * 0.32, 0.0, -0.58 - R() * 0.35]
        )
    }
    for (const Pt of Poly) {
        Pt[0] *= Aspect
    }
    let Cx = 0
    let Cz = 0
    for (const Pt of Poly) {
        Cx += Pt[0]
        Cz += Pt[2]
    }
    Cx /= Poly.length
    Cz /= Poly.length
    for (const Pt of Poly) {
        Pt[0] -= Cx
        Pt[2] -= Cz
    }

    const HalfThick = 0.036 + R() * 0.026
    const Top = Poly.map((Pt, Idx) => [Pt[0], HalfThick * (Idx === 0 ? 0.55 : 1.0), Pt[2]])
    const Bot = Poly.map((Pt, Idx) => [Pt[0], -HalfThick * (Idx === 0 ? 0.55 : 1.0), Pt[2]])

    for (let I = 1; I < Poly.length - 1; I++) {
        PushTri(Out, Top[0], Top[I + 1], Top[I], 0.96, 0.99, 1.0)
        PushTri(Out, Bot[0], Bot[I], Bot[I + 1], 0.92, 0.97, 0.99)
    }

    for (let I = 0; I < Poly.length; I++) {
        const J = (I + 1) % Poly.length
        PushTri(Out, Top[I], Top[J], Bot[J], 0.78, 0.95, 0.92)
        PushTri(Out, Top[I], Bot[J], Bot[I], 0.78, 0.95, 0.92)
    }
    return new Float32Array(Out)
}

globalThis.ParticleKinds = {
    Kinds: new Map(),
    Defaults: { Wrap: 0.35, SpecPower: 28, SpecStrength: 0.25, Rim: 0.1, Emissive: 0, FresnelAlpha: 0, Alpha: 1, GlassMode: 0 },

    Register(Name, Def) {
        this.Kinds.set(Name, {
            Name,
            Variants: Def.Variants ?? 1,
            Build: Def.Build,
            Material: { ...this.Defaults, ...(Def.Material ?? {}) },
            Cache: new Map()
        })
    },

    RandomVariant(Name) {
        const K = this.Kinds.get(Name)
        return K ? Math.floor(Math.random() * K.Variants) : 0
    },

    BuildMesh(Name, Variant) {
        const K = this.Kinds.get(Name)
        if (!K) return null
        let Data = K.Cache.get(Variant)
        if (!Data) {
            Data = K.Build(Variant)
            K.Cache.set(Variant, Data)
        }
        return Data
    },

    GetMaterial(Name) {
        const M = (this.Kinds.get(Name) ?? { Material: this.Defaults }).Material
        return {
            A: [M.Wrap, M.SpecPower, M.SpecStrength, M.Rim],
            B: [M.Emissive, M.FresnelAlpha, M.Alpha, M.GlassMode ?? 0],
            Alpha: M.Alpha
        }
    }
}

globalThis.ParticleKinds.Register("Grain", {
    Variants: 10,
    Build: V => BuildGrainClump(V, 5),
    Material: { Wrap: 0.35, SpecPower: 28, SpecStrength: 0.25, Rim: 0.1 }
})

globalThis.ParticleKinds.Register("GlassShard", {
    Variants: 12,
    Build: V => BuildGlassShard(V),
    Material: { Wrap: 0.20, SpecPower: 150, SpecStrength: 1.9, Rim: 0.7, Emissive: 0, FresnelAlpha: 0.55, Alpha: 0.42, GlassMode: 1 }
})