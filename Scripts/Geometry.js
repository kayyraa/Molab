function PushVert(Out, P, N, Extra) {
    Out.push(P[0], P[1], P[2], N[0], N[1], N[2])
    if (Extra !== null && Extra !== undefined) Out.push(Extra)
}

function Lathe(Out, Profile, Segments, Opts = {}) {
    const Cx = Opts.Cx ?? 0
    const Cz = Opts.Cz ?? 0
    const Mat = Opts.Mat ?? null
    for (let I = 0; I < Profile.length - 1; I++) {
        const A = Profile[I]
        const B = Profile[I + 1]
        if (A.R <= 0 && B.R <= 0) continue
        const Dr = B.R - A.R
        const Dy = B.Y - A.Y
        const L = Math.hypot(Dr, Dy) || 1
        if (L < 1e-6) continue
        const Nr = Dy / L
        const Ny = -Dr / L
        const Extra = A.Seg ?? Mat
        for (let S = 0; S < Segments; S++) {
            const A0 = (S / Segments) * Math.PI * 2
            const A1 = ((S + 1) / Segments) * Math.PI * 2
            const C0 = Math.cos(A0), S0 = Math.sin(A0)
            const C1 = Math.cos(A1), S1 = Math.sin(A1)
            const P00 = [Cx + C0 * A.R, A.Y, Cz + S0 * A.R]
            const P10 = [Cx + C1 * A.R, A.Y, Cz + S1 * A.R]
            const P01 = [Cx + C0 * B.R, B.Y, Cz + S0 * B.R]
            const P11 = [Cx + C1 * B.R, B.Y, Cz + S1 * B.R]
            const N0 = [C0 * Nr, Ny, S0 * Nr]
            const N1 = [C1 * Nr, Ny, S1 * Nr]
            PushVert(Out, P00, N0, Extra)
            PushVert(Out, P11, N1, Extra)
            PushVert(Out, P10, N1, Extra)
            PushVert(Out, P00, N0, Extra)
            PushVert(Out, P01, N0, Extra)
            PushVert(Out, P11, N1, Extra)
        }
    }
}

function AddCylinder(Out, R0, R1, Y0, Y1, Mat, Cx = 0, Cz = 0, Segments = 24) {
    Lathe(Out, [{ R: 0, Y: Y0 }, { R: R0, Y: Y0 }, { R: R1, Y: Y1 }, { R: 0, Y: Y1 }], Segments, { Cx, Cz, Mat })
}

function AddTorus(Out, Radius, Rho, Y, Mat, Segments = 40, Sides = 10) {
    const Profile = []
    for (let K = 0; K <= Sides; K++) {
        const T = (K / Sides) * Math.PI * 2
        Profile.push({ R: Radius + Math.cos(T) * Rho, Y: Y + Math.sin(T) * Rho })
    }
    Lathe(Out, Profile, Segments, { Mat })
}

function AddBox(Out, Cx, Cy, Cz, Hx, Hy, Hz, Mat) {
    const Faces = [
        [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
        [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
        [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
        [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
        [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
        [[0, 0, -1], [0, 1, 0], [1, 0, 0]]
    ]
    const H = [Hx, Hy, Hz]
    for (const [N, U, V] of Faces) {
        const Corner = (Su, Sv) => [
            Cx + (N[0] + U[0] * Su + V[0] * Sv) * H[0],
            Cy + (N[1] + U[1] * Su + V[1] * Sv) * H[1],
            Cz + (N[2] + U[2] * Su + V[2] * Sv) * H[2]
        ]
        const Q0 = Corner(-1, -1), Q1 = Corner(1, -1), Q2 = Corner(1, 1), Q3 = Corner(-1, 1)
        PushVert(Out, Q0, N, Mat)
        PushVert(Out, Q1, N, Mat)
        PushVert(Out, Q2, N, Mat)
        PushVert(Out, Q0, N, Mat)
        PushVert(Out, Q2, N, Mat)
        PushVert(Out, Q3, N, Mat)
    }
}

function AddTube(Out, Ax, Ay, Az, Bx, By, Bz, R0, R1, Mat, Sides = 14) {
    let Tx = Bx - Ax
    let Ty = By - Ay
    let Tz = Bz - Az
    const Len = Math.hypot(Tx, Ty, Tz)
    if (Len < 1e-6) return
    Tx /= Len
    Ty /= Len
    Tz /= Len
    const Ref = Math.abs(Ty) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    let N1x = Ref[1] * Tz - Ref[2] * Ty
    let N1y = Ref[2] * Tx - Ref[0] * Tz
    let N1z = Ref[0] * Ty - Ref[1] * Tx
    const N1l = Math.hypot(N1x, N1y, N1z) || 1
    N1x /= N1l
    N1y /= N1l
    N1z /= N1l
    const N2x = Ty * N1z - Tz * N1y
    const N2y = Tz * N1x - Tx * N1z
    const N2z = Tx * N1y - Ty * N1x
    const Slope = (R1 - R0) / Len
    const Point = (End, Angle) => {
        const C = Math.cos(Angle)
        const S = Math.sin(Angle)
        const Rx = N1x * C + N2x * S
        const Ry = N1y * C + N2y * S
        const Rz = N1z * C + N2z * S
        const Radius = End === 0 ? R0 : R1
        const Base = End === 0 ? [Ax, Ay, Az] : [Bx, By, Bz]
        let Nx = Rx - Tx * Slope
        let Ny = Ry - Ty * Slope
        let Nz = Rz - Tz * Slope
        const Nl = Math.hypot(Nx, Ny, Nz) || 1
        return {
            P: [Base[0] + Rx * Radius, Base[1] + Ry * Radius, Base[2] + Rz * Radius],
            N: [Nx / Nl, Ny / Nl, Nz / Nl]
        }
    }
    const Push = V => PushVert(Out, V.P, V.N, Mat)
    for (let S = 0; S < Sides; S++) {
        const A0 = (S / Sides) * Math.PI * 2
        const A1 = ((S + 1) / Sides) * Math.PI * 2
        const P0a0 = Point(0, A0), P0a1 = Point(0, A1)
        const P1a0 = Point(1, A0), P1a1 = Point(1, A1)
        Push(P0a0)
        Push(P0a1)
        Push(P1a1)
        Push(P0a0)
        Push(P1a1)
        Push(P1a0)
        const CapB = [Bx, By, Bz]
        const CapA = [Ax, Ay, Az]
        PushVert(Out, CapB, [Tx, Ty, Tz], Mat)
        PushVert(Out, P1a0.P, [Tx, Ty, Tz], Mat)
        PushVert(Out, P1a1.P, [Tx, Ty, Tz], Mat)
        PushVert(Out, CapA, [-Tx, -Ty, -Tz], Mat)
        PushVert(Out, P0a1.P, [-Tx, -Ty, -Tz], Mat)
        PushVert(Out, P0a0.P, [-Tx, -Ty, -Tz], Mat)
    }
}

function BuildGlassShellMesh(Vessel, Segments = 72) {
    const Out = []
    const Height = Vessel.Height
    const Thick = Vessel.IsPorcelain ? 0.035 : 0.022
    const Open = !!Vessel.IsFunnel
    const Samples = []
    for (let K = 0; K <= 8; K++) Samples.push(((K / 8) ** 2) * 0.08)
    const Steps = 64
    for (let K = 1; K <= Steps; K++) Samples.push(0.08 + (K / Steps) * 0.92)
    const Profile = []
    if (!Open) Profile.push({ R: 0, Y: 0 })
    for (const T of Samples) {
        Profile.push({ R: Math.max(0.006, Vessel.RadiusAt(T)), Y: T * Height })
    }
    const TopOuter = Math.max(0.006, Vessel.RadiusAt(1))
    const TopInner = Math.max(0.003, TopOuter - Thick)
    Profile.push({ R: TopOuter + Thick * 0.85, Y: Height + Thick * 0.1 })
    Profile.push({ R: TopOuter + Thick * 0.5, Y: Height + Thick * 0.55 })
    Profile.push({ R: TopInner, Y: Height + Thick * 0.1 })
    const FloorY = Open ? 0 : Math.min(Thick, Height * 0.2)
    for (let K = Samples.length - 1; K >= 0; K--) {
        const T = Samples[K]
        const Y = Math.max(FloorY, T * Height)
        Profile.push({ R: Math.max(0.003, Vessel.RadiusAt(T) - Thick), Y })
    }
    if (Open) {
        Profile.push({ R: Math.max(0.006, Vessel.RadiusAt(0)), Y: 0 })
    } else {
        Profile.push({ R: 0, Y: FloorY })
    }
    Lathe(Out, Profile, Segments)
    const Data = new Float32Array(Out)

    if (Vessel.HasSpout) {
        const Start = Height * 0.86
        const Reach = Math.max(Vessel.RadiusAt(1), 0.1) * 0.16
        for (let I = 0; I < Data.length; I += 6) {
            const Y = Data[I + 1]
            if (Y <= Start) continue
            const X = Data[I]
            const Z = Data[I + 2]
            const Rad = Math.hypot(X, Z)
            if (Rad < 0.01) continue
            const Dir = Math.max(0, -X / Rad)
            const Weight = Dir ** 8
            if (Weight < 0.0001) continue
            const Frac = Math.min(1, (Y - Start) / Math.max(0.001, Height - Start))
            const Smooth = Frac * Frac * (3 - 2 * Frac)
            const Scale = 1 + (Reach * Weight * Smooth) / Rad
            Data[I] = X * Scale
            Data[I + 2] = Z * Scale
            Data[I + 1] = Y - Height * 0.03 * Weight * Smooth
        }
    }
    return Data
}

function BuildUnitCylinderMesh(Radial = 72, Rings = 36) {
    const Out = []
    const Profile = [{ R: 0, Y: 0, Seg: 0 }]
    for (let K = 0; K < Rings; K++) Profile.push({ R: 1, Y: K / Rings, Seg: 1 })
    Profile.push({ R: 1, Y: 1, Seg: 2 })
    for (let K = Rings - 1; K >= 0; K--) {
        const U = K / Rings
        const Rk = U * 0.65 + Math.sin(U * Math.PI * 0.5) * 0.35
        Profile.push({ R: Rk, Y: 1, Seg: 2 })
    }
    Lathe(Out, Profile, Radial)
    return new Float32Array(Out)
}

function BuildCorkMesh(Segments = 28) {
    const Out = []
    Lathe(Out, [
        { R: 0, Y: -0.2 },
        { R: 0.9, Y: -0.2 },
        { R: 1.08, Y: 0.12 },
        { R: 0, Y: 0.12 }
    ], Segments)
    return new Float32Array(Out)
}

function BuildBalloonMesh(Segments = 44, Rings = 32) {
    const Out = []
    const Profile = [
        { R: 1.14, Y: -0.08 },
        { R: 1.24, Y: -0.05 },
        { R: 1.08, Y: -0.03 },
        { R: 1.00, Y: 0.035 },
        { R: 0.56, Y: 0.048 }
    ]
    for (let K = 0; K <= Rings; K++) {
        const U = K / Rings
        const Y = 0.055 + U * 0.945
        const Bulb = Math.sin(Math.pow(U, 0.68) * Math.PI)
        const R = (0.36 * (1 - U) + 1.08 * Bulb) * (1 - Math.pow(U, 14))
        Profile.push({ R: Math.max(0, R), Y })
    }
    Lathe(Out, Profile, Segments)
    return new Float32Array(Out)
}

function BuildSolidSpecimenMesh(Shape = "Rod") {
    const Out = []
    if (Shape === "Rod" || Shape === "Wire") {
        const Rings = 18
        const Segs = Shape === "Wire" ? 20 : 32
        const Profile = [{ R: 0, Y: -0.5 }, { R: 0.86, Y: -0.5 }, { R: 1.0, Y: -0.475 }]
        for (let K = 1; K < Rings; K++) Profile.push({ R: 1.0, Y: K / Rings - 0.5 })
        Profile.push({ R: 1.0, Y: 0.475 }, { R: 0.86, Y: 0.5 }, { R: 0, Y: 0.5 })
        Lathe(Out, Profile, Segs)
        return new Float32Array(Out)
    }
    if (Shape === "Strip" || Shape === "Cube") {
        const Hx = Shape === "Strip" ? 1.25 : 1.0
        const Hz = Shape === "Strip" ? 0.24 : 1.0
        const Slices = 12
        for (let K = 0; K < Slices; K++) {
            const Y0 = K / Slices - 0.5
            const Y1 = (K + 1) / Slices - 0.5
            const Cy = (Y0 + Y1) * 0.5
            const Hy = (Y1 - Y0) * 0.5
            AddBox(Out, 0, Cy, 0, Hx, Hy, Hz, null)
        }
        return new Float32Array(Out)
    }
    const Profile = []
    const Rings = 22
    for (let K = 0; K <= Rings; K++) {
        const T = (K / Rings) * Math.PI
        Profile.push({ R: Math.sin(T), Y: -0.5 * Math.cos(T) })
    }
    Lathe(Out, Profile, 32)
    return new Float32Array(Out)
}

function BuildEquipmentMesh(Kind) {
    const Out = []
    if (Kind === "BunsenBurner") {
        Lathe(Out, [
            { R: 0, Y: 0 }, { R: 0.33, Y: 0 }, { R: 0.35, Y: 0.012 }, { R: 0.34, Y: 0.03 },
            { R: 0.28, Y: 0.05 }, { R: 0.18, Y: 0.07 }, { R: 0.1, Y: 0.1 }, { R: 0.075, Y: 0.16 },
            { R: 0.07, Y: 0.2 }, { R: 0, Y: 0.2 }
        ], 40, { Mat: 0 })
        AddCylinder(Out, 0.092, 0.092, 0.2, 0.33, 2, 0, 0, 32)
        AddCylinder(Out, 0.1, 0.1, 0.2, 0.216, 1, 0, 0, 32)
        AddCylinder(Out, 0.1, 0.1, 0.325, 0.34, 1, 0, 0, 32)
        AddBox(Out, 0, 0.265, 0.092, 0.032, 0.038, 0.006, 0)
        AddBox(Out, 0, 0.265, -0.092, 0.032, 0.038, 0.006, 0)
        AddBox(Out, 0.092, 0.265, 0, 0.006, 0.038, 0.032, 0)
        AddBox(Out, -0.092, 0.265, 0, 0.006, 0.038, 0.032, 0)
        AddCylinder(Out, 0.054, 0.054, 0.34, 0.74, 1, 0, 0, 28)
        AddCylinder(Out, 0.054, 0.066, 0.74, 0.78, 1, 0, 0, 28)
        AddCylinder(Out, 0.048, 0.048, 0.779, 0.781, 0, 0, 0, 24)
        AddTube(Out, 0.06, 0.12, 0, 0.3, 0.12, 0, 0.03, 0.03, 1, 16)
        AddTube(Out, 0.2, 0.12, 0, 0.225, 0.12, 0, 0.038, 0.038, 1, 16)
        AddTube(Out, 0.24, 0.12, 0, 0.42, 0.12, 0, 0.042, 0.042, 8, 16)
    } else if (Kind === "SpiritLamp") {
        Lathe(Out, [
            { R: 0, Y: 0 }, { R: 0.35, Y: 0 }, { R: 0.395, Y: 0.015 }, { R: 0.42, Y: 0.05 },
            { R: 0.43, Y: 0.1 }, { R: 0.43, Y: 0.17 }, { R: 0.415, Y: 0.23 }, { R: 0.37, Y: 0.28 },
            { R: 0.3, Y: 0.33 }, { R: 0.2, Y: 0.37 }, { R: 0.12, Y: 0.395 }, { R: 0.105, Y: 0.41 },
            { R: 0.105, Y: 0.42 }
        ], 48, { Mat: 3 })
        AddCylinder(Out, 0.112, 0.112, 0.4, 0.425, 1, 0, 0, 28)
        AddCylinder(Out, 0.072, 0.072, 0.425, 0.47, 1, 0, 0, 24)
        AddCylinder(Out, 0.082, 0.082, 0.452, 0.464, 1, 0, 0, 24)
        AddCylinder(Out, 0.03, 0.026, 0.47, 0.56, 4, 0, 0, 12)
    } else if (Kind === "IceBath") {
        Lathe(Out, [
            { R: 0, Y: 0 }, { R: 0.72, Y: 0 }, { R: 0.78, Y: 0.02 }, { R: 0.8, Y: 0.06 }, { R: 0.88, Y: 0.48 }
        ], 56, { Mat: 3 })
        AddTorus(Out, 0.89, 0.016, 0.482, 3, 56, 8)
        const Cubes = [
            [0.32, 0.12, 0.08, 0.34], [-0.28, 0.22, 0.07, 0.33], [0.04, -0.38, 0.075, 0.35],
            [-0.42, -0.14, 0.065, 0.32], [0.46, -0.26, 0.07, 0.33], [0.12, 0.46, 0.07, 0.34],
            [-0.06, 0.05, 0.085, 0.36], [0.22, -0.1, 0.06, 0.37], [-0.3, -0.4, 0.06, 0.33],
            [0.5, 0.18, 0.06, 0.32]
        ]
        for (const [X, Z, Size, Y] of Cubes) AddBox(Out, X, Y, Z, Size, Size * 0.9, Size, 7)
    } else if (Kind === "Tripod") {
        for (let I = 0; I < 3; I++) {
            const A = (I / 3) * Math.PI * 2 + Math.PI / 2
            const Ca = Math.cos(A)
            const Sa = Math.sin(A)
            AddTube(Out, Ca * 0.5, 0.88, Sa * 0.5, Ca * 0.62, 0.025, Sa * 0.62, 0.026, 0.03, 0, 12)
            AddCylinder(Out, 0.042, 0.042, 0, 0.03, 0, Ca * 0.62, Sa * 0.62, 12)
        }
        AddTorus(Out, 0.5, 0.024, 0.876, 2, 40, 10)
        AddCylinder(Out, 0.62, 0.62, 0.9, 0.93, 6, 0, 0, 48)
    } else if (Kind === "Stand") {
        AddBox(Out, -0.15, 0.025, 0, 0.62, 0.025, 0.4, 0)
        AddBox(Out, -0.15, 0.062, 0, 0.58, 0.012, 0.36, 0)
        AddCylinder(Out, 0.075, 0.06, 0.074, 0.16, 2, -0.62, 0, 20)
        AddCylinder(Out, 0.032, 0.032, 0.16, 2.2, 2, -0.62, 0, 16)
    } else if (Kind === "StopcockBody") {
        AddTube(Out, -0.15, 0, 0, 0.15, 0, 0, 0.078, 0.078, 5, 20)
        AddTube(Out, 0.15, 0, 0, 0.185, 0, 0, 0.095, 0.095, 5, 20)
        AddTube(Out, -0.19, 0, 0, -0.15, 0, 0, 0.05, 0.05, 5, 16)
    } else if (Kind === "StopcockHandle") {
        AddTube(Out, 0.185, 0, 0, 0.235, 0, 0, 0.06, 0.06, 8, 16)
        AddBox(Out, 0.22, 0, 0, 0.022, 0.035, 0.17, 8)
        AddBox(Out, 0.22, 0, 0.17, 0.03, 0.045, 0.03, 8)
        AddBox(Out, 0.22, 0, -0.17, 0.03, 0.045, 0.03, 8)
    } else if (Kind === "StandRing") {
        AddTorus(Out, 0.42, 0.022, 0, 2, 48, 10)
        AddCylinder(Out, 0.07, 0.07, -0.06, 0.06, 0, -0.62, 0, 20)
        AddTube(Out, -0.62, 0, 0, -0.4, 0, 0, 0.017, 0.017, 2, 12)
        AddTube(Out, -0.62, 0, 0.07, -0.62, 0, 0.15, 0.016, 0.016, 2, 10)
        AddTube(Out, -0.62, 0, 0.15, -0.62, 0, 0.17, 0.035, 0.035, 0, 12)
    } else {
        AddCylinder(Out, 0.2, 0.2, 0, 0.3, 0)
    }
    return new Float32Array(Out)
}

function BuildBentTubeMesh(Ax, Ay, Az, Bx, By, Bz, ArchY, Radius = 0.034, Sides = 14) {
    const Out = []
    const Samples = 32
    const Mx = (Ax + Bx) * 0.5
    const Mz = (Az + Bz) * 0.5
    const Cy = ArchY * 2 - (Ay + By) * 0.5
    const PointAt = T => {
        const U = 1 - T
        return [
            U * U * Ax + 2 * U * T * Mx + T * T * Bx,
            U * U * Ay + 2 * U * T * Cy + T * T * By,
            U * U * Az + 2 * U * T * Mz + T * T * Bz
        ]
    }
    const Rings = []
    for (let K = 0; K <= Samples; K++) {
        const T = K / Samples
        const P = PointAt(T)
        const Q = PointAt(Math.min(1, T + 0.01))
        const R = PointAt(Math.max(0, T - 0.01))
        let Tx = Q[0] - R[0], Ty = Q[1] - R[1], Tz = Q[2] - R[2]
        const Tl = Math.hypot(Tx, Ty, Tz) || 1
        Tx /= Tl; Ty /= Tl; Tz /= Tl
        const Ref = Math.abs(Ty) > 0.95 ? [0, 0, 1] : [0, 1, 0]
        let N1 = [Ty * Ref[2] - Tz * Ref[1], Tz * Ref[0] - Tx * Ref[2], Tx * Ref[1] - Ty * Ref[0]]
        const N1l = Math.hypot(...N1) || 1
        N1 = N1.map(V => V / N1l)
        const N2 = [N1[1] * Tz - N1[2] * Ty, N1[2] * Tx - N1[0] * Tz, N1[0] * Ty - N1[1] * Tx]
        const Ring = []
        for (let S = 0; S <= Sides; S++) {
            const A = (S / Sides) * Math.PI * 2
            const C = Math.cos(A), Sn = Math.sin(A)
            const N = [N1[0] * C + N2[0] * Sn, N1[1] * C + N2[1] * Sn, N1[2] * C + N2[2] * Sn]
            Ring.push({ P: [P[0] + N[0] * Radius, P[1] + N[1] * Radius, P[2] + N[2] * Radius], N })
        }
        Rings.push(Ring)
    }
    const Neg = N => [-N[0], -N[1], -N[2]]
    for (let K = 0; K < Samples; K++) {
        for (let S = 0; S < Sides; S++) {
            const V00 = Rings[K][S], V10 = Rings[K][S + 1], V01 = Rings[K + 1][S], V11 = Rings[K + 1][S + 1]
            for (const Tri of [[V00, V10, V11], [V00, V11, V01]]) {
                for (const V of Tri) PushVert(Out, V.P, V.N, null)
                for (const V of [...Tri].reverse()) PushVert(Out, V.P, Neg(V.N), null)
            }
        }
    }
    return new Float32Array(Out)
}

function BuildIcosphere(Subdivisions = 2) {
    const T = (1 + Math.sqrt(5)) / 2
    let Verts = [
        [-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0],
        [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T],
        [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]
    ].map(V => {
        const L = Math.hypot(...V)
        return V.map(C => C / L)
    })
    let Faces = [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
        [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
        [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
    ]
    for (let D = 0; D < Subdivisions; D++) {
        const Cache = new Map()
        const Mid = (A, B) => {
            const Key = A < B ? `${A}_${B}` : `${B}_${A}`
            if (Cache.has(Key)) return Cache.get(Key)
            const P = [0, 1, 2].map(I => (Verts[A][I] + Verts[B][I]) * 0.5)
            const L = Math.hypot(...P)
            Verts.push(P.map(C => C / L))
            Cache.set(Key, Verts.length - 1)
            return Verts.length - 1
        }
        const Next = []
        for (const [A, B, C] of Faces) {
            const Ab = Mid(A, B), Bc = Mid(B, C), Ca = Mid(C, A)
            Next.push([A, Ab, Ca], [B, Bc, Ab], [C, Ca, Bc], [Ab, Bc, Ca])
        }
        Faces = Next
    }
    const Out = []
    for (const Face of Faces) {
        for (const I of Face) PushVert(Out, Verts[I], Verts[I], null)
    }
    return new Float32Array(Out)
}

globalThis.BuildGlassShellMesh = BuildGlassShellMesh
globalThis.BuildUnitCylinderMesh = BuildUnitCylinderMesh
globalThis.BuildCorkMesh = BuildCorkMesh
globalThis.BuildBalloonMesh = BuildBalloonMesh
globalThis.BuildSolidSpecimenMesh = BuildSolidSpecimenMesh
globalThis.BuildEquipmentMesh = BuildEquipmentMesh
globalThis.BuildBentTubeMesh = BuildBentTubeMesh
globalThis.BuildIcosphere = BuildIcosphere