globalThis.ParticleSystem = class ParticleSystem {
    constructor(Physics) {
        this.Physics = Physics
        this.Bubbles = []
        this.Sparks = []
        this.Smoke = []
        this.Vapour = []
        this.PourDrops = []
        this.Flames = []
        this.Flashes = []
        this.TmpModel = new Float32Array(16)
        this.LayoutCache = new Map()
    }

    get VesselMap() {
        return this.Physics.VesselMap
    }

    Clear() {
        this.Bubbles.length = 0
        this.Sparks.length = 0
        this.Smoke.length = 0
        this.Vapour.length = 0
        this.PourDrops.length = 0
        this.Flames.length = 0
        this.Flashes.length = 0
    }

    EmitBubble(VesselId, X, Y, Z, Color = [0.95, 0.98, 1.0], Scale = 1.0) {
        if (this.Bubbles.length > 640) return
        const Vessel = this.VesselMap.get(VesselId)
        let Bx = X
        let By = Y
        let Bz = Z
        if (Vessel && !Vessel.IsDestroyed) {
            By = Math.max(0.03, Math.min(Vessel.Height * 0.9, Y))
            const MaxR = Math.max(0.012, Vessel.RadiusAt(By / Math.max(0.01, Vessel.Height)) - 0.025)
            const CurR = Math.hypot(Bx, Bz)
            if (CurR > MaxR && CurR > 1e-5) {
                const S = MaxR / CurR
                Bx *= S
                Bz *= S
            }
        }
        const Size = (0.012 + Math.random() * 0.024) * Scale
        const Life = 1.1 + Math.random() * 1.4
        this.Bubbles.push({
            VesselId,
            X: Bx,
            Y: By,
            Z: Bz,
            Vx: (Math.random() - 0.5) * 0.12,
            Vy: 0.42 + Math.random() * 0.85,
            Vz: (Math.random() - 0.5) * 0.12,
            Radius: Size * 0.65,
            TargetRadius: Size * (0.95 + Math.random() * 0.35),
            Life,
            MaxLife: Life,
            Wobble: Math.random() * Math.PI * 2,
            Color,
            Stretch: 1.0,
            Heat: 0,
            Soft: 0.25,
            Mode: 2
        })
    }

    EmitBubbleInLayer(Vessel, MinT, MaxT, Color = [0.95, 0.98, 1.0], Scale = 1.0, BiasBottom = false) {
        if (!Vessel || Vessel.IsDestroyed || this.Bubbles.length > 640) return
        const Span = Math.max(0.008, MaxT - MinT)
        const U = BiasBottom ? Math.pow(Math.random(), 2.1) : Math.random()
        const T = Math.min(0.91, Math.max(0.025, MinT + U * Span))
        const MaxR = Math.max(0.012, Vessel.RadiusAt(T) - 0.024)
        const Ang = Math.random() * Math.PI * 2
        const Rad = Math.sqrt(Math.random()) * MaxR
        const Bx = Math.cos(Ang) * Rad
        const Bz = Math.sin(Ang) * Rad
        const By = T * Vessel.Height
        const Size = (0.011 + Math.random() * 0.022) * Scale
        const Life = 1.2 + Math.random() * 1.6
        this.Bubbles.push({
            VesselId: Vessel.Id,
            X: Bx,
            Y: By,
            Z: Bz,
            Vx: (Math.random() - 0.5) * 0.08,
            Vy: 0.34 + Math.random() * 0.72,
            Vz: (Math.random() - 0.5) * 0.08,
            Radius: Size * 0.62,
            TargetRadius: Size * (0.95 + Math.random() * 0.4),
            Life,
            MaxLife: Life,
            Wobble: Math.random() * Math.PI * 2,
            Color,
            Stretch: 1.0,
            Heat: 0,
            Soft: 0.25,
            Mode: 2
        })
    }

    EmitSurfaceVapour(Vessel, SurfaceT, Color = [0.92, 0.95, 0.99], Scale = 1.0, Density = 0.6) {
        if (!Vessel || Vessel.IsDestroyed || this.Vapour.length > 420) return
        const MaxR = Math.max(0.015, Vessel.RadiusAt(SurfaceT) - 0.028)
        const Ang = Math.random() * Math.PI * 2
        const Rad = Math.sqrt(Math.random()) * MaxR
        const Life = 1.1 + Math.random() * 1.3
        const Heavy = Density > 1.4
        this.Vapour.push({
            VesselId: Vessel.Id,
            X: Math.cos(Ang) * Rad,
            Y: SurfaceT * Vessel.Height + 0.015,
            Z: Math.sin(Ang) * Rad,
            Vx: (Math.random() - 0.5) * 0.09,
            Vy: Heavy ? (0.08 + Math.random() * 0.14) : (0.28 + Math.random() * 0.42),
            Vz: (Math.random() - 0.5) * 0.09,
            Radius: (0.036 + Math.random() * 0.056) * Scale,
            Life,
            MaxLife: Life,
            Color: [Color[0], Color[1], Color[2]],
            Density,
            Soft: Heavy ? 0.78 : 0.90,
            Heat: 0.0,
            Mode: 0
        })
    }

    EmitSpark(VesselId, X, Y, Z) {
        if (this.Sparks.length > 300) return
        const Speed = 1.2 + Math.random() * 2.8
        const Angle = Math.random() * Math.PI * 2
        const Life = 0.35 + Math.random() * 0.55
        this.Sparks.push({
            VesselId, X, Y, Z,
            Vx: Math.cos(Angle) * Speed * 0.55,
            Vy: 1.8 + Math.random() * 3.0,
            Vz: Math.sin(Angle) * Speed * 0.55,
            Size: 0.018 + Math.random() * 0.025,
            Life,
            MaxLife: Life,
            Heat: 1.0,
            Color: [1.0, 0.58, 0.14],
            Soft: 0.15,
            Mode: 0
        })
    }

    EmitFlame(VesselId, X, Y, Z, Blue = false, Scale = 1, Tint = null) {
        if (this.Flames.length > 260) return
        const Life = 0.35 + Math.random() * 0.35
        this.Flames.push({
            VesselId,
            X, Y, Z,
            Vx: (Math.random() - 0.5) * 0.14,
            Vy: 0.55 + Math.random() * 0.75,
            Vz: (Math.random() - 0.5) * 0.14,
            Radius: (0.055 + Math.random() * 0.055) * Scale,
            Life,
            MaxLife: Life,
            Blue,
            Heat: Blue ? 0.25 : 0.92,
            Tint
        })
    }

    EmitFlash(X, Y, Z, Color = [1.0, 0.99, 0.96], Intensity = 12.0, Range = 13.0) {
        for (const Fl of this.Flashes) {
            const D = Math.hypot(Fl.X - X, Fl.Y - Y, Fl.Z - Z)
            if (D < 0.45) {
                Fl.X = (Fl.X + X) * 0.5
                Fl.Y = (Fl.Y + Y) * 0.5
                Fl.Z = (Fl.Z + Z) * 0.5
                Fl.Intensity = Math.max(Fl.Intensity, Intensity)
                Fl.Life = Fl.MaxLife
                Fl.Color = Color
                return
            }
        }
        this.Flashes.push({
            X, Y, Z,
            Color,
            Intensity,
            Range,
            Life: 0.16,
            MaxLife: 0.16
        })
    }

    EmitSmoke(X, Y, Z, Color = [0.55, 0.58, 0.62], Strength = 1, VesselId = -1) {
        if (this.Smoke.length > 480) return
        const N = 2 + (Math.random() < Strength * 0.7 ? 1 : 0)
        for (let I = 0; I < N; I++) {
            const Life = 1.6 + Math.random() * 2.2
            this.Smoke.push({
                VesselId,
                X: X + (Math.random() - 0.5) * (VesselId === -1 ? 0.10 : 0.05),
                Y: Y + Math.random() * 0.04,
                Z: Z + (Math.random() - 0.5) * (VesselId === -1 ? 0.10 : 0.05),
                Vx: (Math.random() - 0.5) * 0.15,
                Vy: 0.28 + Math.random() * 0.44,
                Vz: (Math.random() - 0.5) * 0.15,
                Radius: (VesselId === -1 ? 0.06 : 0.04) + Math.random() * 0.08,
                Life,
                MaxLife: Life,
                Color: [Color[0], Color[1], Color[2]],
                Soft: 0.92,
                Heat: 0.0,
                Mode: 0
            })
        }
    }

    EmitVapour(VesselId, X, Y, Z, Color = [0.92, 0.95, 0.99], Scale = 1.0, Density = 0.6) {
        if (this.Vapour.length > 420) return
        const Life = 1.0 + Math.random() * 1.3
        const Heavy = Density > 1.4
        this.Vapour.push({
            VesselId,
            X: X + (Math.random() - 0.5) * 0.04,
            Y,
            Z: Z + (Math.random() - 0.5) * 0.04,
            Vx: (Math.random() - 0.5) * 0.10,
            Vy: Heavy ? (0.08 + Math.random() * 0.14) : (0.32 + Math.random() * 0.50),
            Vz: (Math.random() - 0.5) * 0.10,
            Radius: (0.04 + Math.random() * 0.06) * Scale,
            Life,
            MaxLife: Life,
            Color: [Color[0], Color[1], Color[2]],
            Density,
            Soft: Heavy ? 0.78 : 0.88,
            Heat: 0.0,
            Mode: 0
        })
    }

    ReleaseVesselPlume(Vessel) {
        if (!Vessel) return
        const Mat4 = globalThis.Mat4
        Mat4.ComposeVessel(this.TmpModel, Vessel.Position, Vessel.Tilt, Vessel.EffectiveHeight * 0.45, Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
        for (const List of [this.Vapour, this.Smoke]) {
            for (const P of List) {
                if (P.VesselId !== Vessel.Id) continue
                const Wp = Mat4.TransformPoint(this.TmpModel, P.X, P.Y, P.Z)
                P.VesselId = -1
                P.X = Wp[0]
                P.Y = Wp[1] + 0.05
                P.Z = Wp[2]
                P.Vy = Math.max(0.38, P.Vy + 0.45)
            }
        }
        for (const G of Vessel.Gases) {
            if (G.Volume > 0.5) {
                this.EmitSmoke(
                    Vessel.Position[0],
                    Vessel.Position[1] + Vessel.EffectiveHeight + 0.04,
                    Vessel.Position[2],
                    [G.R, G.G, G.B],
                    Math.min(1.5, G.Volume / 25),
                    -1
                )
            }
        }
    }

    EmitPourDrop(X, Y, Z, Vx, Vy, Vz, Color, IsSolid = false) {
        if (this.PourDrops.length > 480) return
        const Life = 0.75 + Math.random() * 0.75
        this.PourDrops.push({
            X, Y, Z, Vx, Vy, Vz,
            Radius: IsSolid ? 0.028 + Math.random() * 0.03 : 0.022 + Math.random() * 0.026,
            Life,
            MaxLife: Life,
            Color,
            Soft: IsSolid ? 0.22 : 0.64,
            Heat: 0,
            Mode: IsSolid ? 1 : 0,
            IsSolid
        })
    }

    EmitValveDrop(X, Y, Z, Color, Radius, Packet, DestId, KillY) {
        const Life = 2.5
        this.PourDrops.push({
            X, Y, Z,
            Vx: 0, Vy: -0.12, Vz: 0,
            Radius,
            Life,
            MaxLife: Life,
            Color,
            Soft: 0.9,
            Heat: 0,
            Mode: 2,
            IsSolid: false,
            Packet,
            DestId,
            KillY
        })
    }

    EmitBurst(X, Y, Z, Power = 1, Color = [1.0, 0.55, 0.15]) {
        this.EmitFlash(X, Y, Z, [Math.min(1, Color[0] + 0.35), Math.min(1, Color[1] + 0.35), Math.min(1, Color[2] + 0.25)], 8.5 * Power, 11.0)
        const Sparks = Math.floor(18 * Power)
        const Smoke = Math.floor(12 * Power)
        for (let I = 0; I < Sparks; I++) {
            const A = Math.random() * Math.PI * 2
            const Sp = (2.6 + Math.random() * 5.8) * Power
            const Life = 0.45 + Math.random() * 0.70
            this.Sparks.push({
                VesselId: -1,
                X: X + (Math.random() - 0.5) * 0.08,
                Y: Y + Math.random() * 0.06,
                Z: Z + (Math.random() - 0.5) * 0.08,
                Vx: Math.cos(A) * Sp,
                Vy: 2.5 + Math.random() * 4.8 * Power,
                Vz: Math.sin(A) * Sp,
                Size: 0.03 + Math.random() * 0.04,
                Life,
                MaxLife: Life,
                Heat: 1.0,
                Color: [Color[0], Color[1] * (0.7 + Math.random() * 0.3), Color[2] * Math.random() * 0.4],
                Soft: 0.2,
                Mode: 0
            })
        }
        for (let I = 0; I < Smoke; I++) {
            this.EmitSmoke(
                X + (Math.random() - 0.5) * 0.15,
                Y + Math.random() * 0.10,
                Z + (Math.random() - 0.5) * 0.15,
                [0.35 + Math.random() * 0.2, 0.35 + Math.random() * 0.15, 0.38 + Math.random() * 0.15],
                Power,
                -1
            )
        }
    }

    EmitPourStream(From, To, Color, IsSolid, IsGas, Dt) {
        const Count = IsGas ? 6 : IsSolid ? 8 : 10
        for (let I = 0; I < Count; I++) {
            const T = Math.random()
            const X = From[0] + (To[0] - From[0]) * T + (Math.random() - 0.5) * 0.05
            const Y = From[1] + (To[1] - From[1]) * T + Math.random() * 0.04
            const Z = From[2] + (To[2] - From[2]) * T + (Math.random() - 0.5) * 0.05
            if (IsGas) {
                this.EmitSmoke(X, Y, Z, Color.map(V => V / 255), 1.0, -1)
            } else {
                const Vx = (To[0] - From[0]) * (0.7 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.3
                const Vy = -0.5 - Math.random() * 1.3
                const Vz = (To[2] - From[2]) * (0.7 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.3
                this.EmitPourDrop(X, Y, Z, Vx, Vy, Vz, Color.map(V => V / 255), IsSolid)
            }
        }
    }

    #RadiusAtUnscaled(Vessel, LocalY) {
        const H = Math.max(0.01, Vessel.Height)
        const T = Math.max(0, Math.min(1, LocalY / H))
        return Math.max(0.015, Vessel.RadiusAt(T) - 0.024)
    }

    #RadiusAtWorld(Vessel, LocalWorldY) {
        const H = Math.max(0.01, Vessel.EffectiveHeight)
        const T = Math.max(0, Math.min(1, LocalWorldY / H))
        return Math.max(0.02, Vessel.RadiusAt(T) * Vessel.EffectiveScaleX * 0.94)
    }

    #CollideLocal(Vessel, P, MaxYFrac = 0.98) {
        const Floor = 0.03
        if (P.Y < Floor) {
            P.Y = Floor
            P.Vy = Math.abs(P.Vy) * (P.IsSolid ? 0.25 : 0.35)
            P.Vx *= 0.70
            P.Vz *= 0.70
        }
        const MaxY = Vessel.Height * MaxYFrac
        if (P.Y > MaxY) {
            P.Y = MaxY
            P.Vy = Math.min(0, P.Vy) * 0.40
        }
        const MaxR = this.#RadiusAtUnscaled(Vessel, P.Y)
        const Horiz = Math.hypot(P.X, P.Z)
        if (Horiz > MaxR && Horiz > 1e-5) {
            const S = MaxR / Horiz
            P.X *= S
            P.Z *= S
            const Nx = P.X / Math.max(MaxR, 1e-5)
            const Nz = P.Z / Math.max(MaxR, 1e-5)
            const Vn = P.Vx * Nx + P.Vz * Nz
            if (Vn > 0) {
                P.Vx -= Vn * Nx * 1.35
                P.Vz -= Vn * Nz * 1.35
            }
            P.Vx *= 0.75
            P.Vz *= 0.75
            if (P.IsSolid) P.Vy *= 0.85
        }
    }

    #DeflectWorldGas(P) {
        for (const V of this.Physics.Vessels) {
            if (V.IsDestroyed) continue
            const Lx = P.X - V.Position[0]
            const Ly = P.Y - V.Position[1]
            const Lz = P.Z - V.Position[2]
            const ExtraH = V.HasBalloon ? (0.24 + V.BalloonInflation * 0.56) : V.Sealed ? 0.12 : 0
            if (Ly < 0 || Ly > V.EffectiveHeight + ExtraH) continue
            let MaxR = 0
            if (Ly <= V.EffectiveHeight) {
                MaxR = this.#RadiusAtWorld(V, Ly) + 0.04
            } else if (V.HasBalloon) {
                MaxR = (0.10 + V.BalloonInflation * 0.26) * V.EffectiveScaleX + 0.04
            } else if (V.Sealed) {
                MaxR = V.EffectiveNeckRadius * 1.12
            }
            const Horiz = Math.hypot(Lx, Lz)
            if (Horiz < MaxR && MaxR > 0.01) {
                const Push = MaxR / Math.max(Horiz, 1e-4)
                P.X = V.Position[0] + Lx * Push
                P.Z = V.Position[2] + Lz * Push
                P.Vx *= 0.5
                P.Vz *= 0.5
                P.Vy *= 0.85
            }
        }
        if (P.Y < 0.03) {
            P.Y = 0.03
            P.Vy = Math.abs(P.Vy) * 0.15
            P.Vx += (Math.random() - 0.5) * 0.15
            P.Vz += (Math.random() - 0.5) * 0.15
        }
    }

    #StepVesselConfinedGas(P, Vessel, Dt) {
        const IsSealed = Vessel.Sealed || Vessel.HasBalloon
        const CeilingY = Vessel.Height * 0.91
        const FloorY = 0.05
        if (IsSealed) {
            if (P.Y >= CeilingY) {
                P.Y = CeilingY
                P.Vy = -Math.abs(P.Vy) * 0.35 - 0.05
                P.Vx += (Math.random() - 0.5) * 0.25
                P.Vz += (Math.random() - 0.5) * 0.25
            }
            if (P.Y < FloorY) {
                P.Y = FloorY
                P.Vy = Math.abs(P.Vy) * 0.3
            }
            const MaxR = this.#RadiusAtUnscaled(Vessel, P.Y)
            const Horiz = Math.hypot(P.X, P.Z)
            if (Horiz > MaxR && Horiz > 1e-5) {
                const S = MaxR / Horiz
                P.X *= S
                P.Z *= S
                P.Vx *= -0.4
                P.Vz *= -0.4
            }
        } else {
            if (P.Y >= Vessel.Height * 0.98) {
                const Mat4 = globalThis.Mat4
                Mat4.ComposeVessel(this.TmpModel, Vessel.Position, Vessel.Tilt, Vessel.EffectiveHeight * 0.45, Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
                const Wp = Mat4.TransformPoint(this.TmpModel, P.X, P.Y, P.Z)
                P.VesselId = -1
                P.X = Wp[0]
                P.Y = Wp[1]
                P.Z = Wp[2]
                P.Vx *= Vessel.EffectiveScaleX
                P.Vy *= Vessel.EffectiveScaleY
                P.Vz *= Vessel.EffectiveScaleX
            } else {
                const MaxR = this.#RadiusAtUnscaled(Vessel, P.Y)
                const Horiz = Math.hypot(P.X, P.Z)
                if (Horiz > MaxR && Horiz > 1e-5) {
                    const S = MaxR / Horiz
                    P.X *= S
                    P.Z *= S
                    P.Vx *= 0.4
                    P.Vz *= 0.4
                }
            }
        }
    }

    #CollideWorldDrop(D, Dt) {
        if (D.Y < 0.02) {
            D.Y = 0.02
            D.Vy *= -0.28
            D.Vx *= 0.55
            D.Vz *= 0.55
            D.Life -= Dt * 1.5
        }
        for (const V of this.Physics.Vessels) {
            if (V.IsDestroyed) continue
            const Lx = D.X - V.Position[0]
            const Ly = D.Y - V.Position[1]
            const Lz = D.Z - V.Position[2]
            if (Ly < -0.05 || Ly > V.EffectiveHeight + 0.15) continue
            const MaxR = this.#RadiusAtWorld(V, Math.max(0, Ly)) + 0.04
            const Horiz = Math.hypot(Lx, Lz)
            if (Horiz < MaxR && Ly > 0 && Ly < V.EffectiveHeight) {
                const Sx = Math.max(0.1, V.EffectiveScaleX)
                const Sy = Math.max(0.1, V.EffectiveScaleY)
                const Local = { X: Lx / Sx, Y: Ly / Sy, Z: Lz / Sx, Vx: D.Vx / Sx, Vy: D.Vy / Sy, Vz: D.Vz / Sx, IsSolid: D.IsSolid }
                this.#CollideLocal(V, Local)
                D.X = V.Position[0] + Local.X * Sx
                D.Y = V.Position[1] + Local.Y * Sy
                D.Z = V.Position[2] + Local.Z * Sx
                D.Vx = Local.Vx * Sx
                D.Vy = Local.Vy * Sy
                D.Vz = Local.Vz * Sx
            }
        }
    }

    Step(Dt) {
        const Map = this.VesselMap
        this.LayoutCache.clear()
        for (const V of this.Physics.Vessels) {
            if (!V.IsDestroyed) this.LayoutCache.set(V.Id, V.GetLayerLayout())
        }

        for (let I = this.Bubbles.length - 1; I >= 0; I--) {
            const B = this.Bubbles[I]
            const Vessel = Map.get(B.VesselId)
            const Layout = this.LayoutCache.get(B.VesselId)
            if (!Vessel || Vessel.IsDestroyed || !Layout || !Layout.HasLiquid) {
                this.Bubbles.splice(I, 1)
                continue
            }
            const LiquidTopY = Layout.LiquidTopT * Vessel.Height
            const SolidFloorY = Math.max(0.028, Layout.SolidTopT) * Vessel.Height
            B.Wobble += Dt * 9.5
            B.Vx += Math.sin(B.Wobble * 1.7) * 0.18 * Dt
            B.Vz += Math.cos(B.Wobble * 1.3) * 0.18 * Dt
            B.Vy += (0.95 - B.Vy * 0.55) * Dt
            B.X += B.Vx * Dt
            B.Y += B.Vy * Dt
            B.Z += B.Vz * Dt
            if (Math.abs(Vessel.SwirlOmega) > 0.05) {
                const Ang = Vessel.SwirlOmega * 0.45 * Dt
                const C = Math.cos(Ang)
                const S = Math.sin(Ang)
                const Rx = B.X * C - B.Z * S
                const Rz = B.X * S + B.Z * C
                B.X = Rx * (1 - 0.12 * Dt)
                B.Z = Rz * (1 - 0.12 * Dt)
            }
            B.Vx *= (1 - 1.8 * Dt)
            B.Vz *= (1 - 1.8 * Dt)
            B.Radius += (B.TargetRadius - B.Radius) * Math.min(1, Dt * 3.0)
            B.Stretch = 1.0 + Math.min(0.45, B.Vy * 0.15)
            B.Life -= Dt * 0.35
            if (B.Y < SolidFloorY) B.Y = SolidFloorY
            this.#CollideLocal(Vessel, B)
            if (B.Y >= LiquidTopY - 0.008) {
                const SurfR = Math.max(0.02, Vessel.RadiusAt(Layout.LiquidTopT) - 0.016)
                Vessel.AddRipple(B.X / SurfR, B.Z / SurfR, Math.min(0.018, B.Radius * 0.52), this.Physics.Time)
                if (Vessel.Temperature > 62 && !Vessel.Sealed && !Vessel.HasBalloon && Math.random() < 0.35) {
                    this.EmitVapour(Vessel.Id, B.X, LiquidTopY + 0.012, B.Z, B.Color, 0.55, 0.6)
                }
                this.Bubbles.splice(I, 1)
                continue
            }
            if (B.Life <= 0) this.Bubbles.splice(I, 1)
        }

        for (let I = this.Sparks.length - 1; I >= 0; I--) {
            const S = this.Sparks[I]
            const Vessel = Map.get(S.VesselId)
            S.Vy -= 11.5 * Dt
            S.Vx *= (1 - 1.4 * Dt)
            S.Vz *= (1 - 1.4 * Dt)
            S.X += S.Vx * Dt
            S.Y += S.Vy * Dt
            S.Z += S.Vz * Dt
            S.Life -= Dt
            S.Heat = Math.max(0, S.Heat - Dt * 1.3)
            if (Vessel && !Vessel.IsDestroyed) this.#CollideLocal(Vessel, S)
            if (S.Y < 0.02) { S.Y = 0.02; S.Vy *= -0.2; S.Life -= Dt }
            if (S.Life <= 0) this.Sparks.splice(I, 1)
        }

        for (let I = this.Flames.length - 1; I >= 0; I--) {
            const F = this.Flames[I]
            if (F.VesselId !== -1) {
                const Vessel = Map.get(F.VesselId)
                if (!Vessel || Vessel.IsDestroyed) { this.Flames.splice(I, 1); continue }
            }
            F.Vx += (Math.random() - 0.5) * 0.9 * Dt
            F.Vz += (Math.random() - 0.5) * 0.9 * Dt
            F.Vy += 0.8 * Dt
            F.X += F.Vx * Dt
            F.Y += F.Vy * Dt
            F.Z += F.Vz * Dt
            F.Radius *= (1 - 0.9 * Dt)
            F.Life -= Dt
            if (F.Life <= 0) this.Flames.splice(I, 1)
        }

        for (let I = this.Flashes.length - 1; I >= 0; I--) {
            const Fl = this.Flashes[I]
            Fl.Life -= Dt
            if (Fl.Life <= 0) this.Flashes.splice(I, 1)
        }

        for (let I = this.Smoke.length - 1; I >= 0; I--) {
            const S = this.Smoke[I]
            S.Vx += (Math.random() - 0.5) * 0.35 * Dt
            S.Vz += (Math.random() - 0.5) * 0.35 * Dt
            S.Vy += 0.20 * Dt
            S.X += S.Vx * Dt
            S.Y += S.Vy * Dt
            S.Z += S.Vz * Dt
            S.Radius += Dt * 0.045
            S.Vx *= (1 - 0.45 * Dt)
            S.Vz *= (1 - 0.45 * Dt)
            S.Life -= Dt * 0.45
            if (S.VesselId !== -1) {
                const Vessel = Map.get(S.VesselId)
                if (!Vessel || Vessel.IsDestroyed) { this.Smoke.splice(I, 1); continue }
                this.#StepVesselConfinedGas(S, Vessel, Dt)
            } else {
                this.#DeflectWorldGas(S)
            }
            if (S.Life <= 0 || S.Y > 5) this.Smoke.splice(I, 1)
        }

        for (let I = this.Vapour.length - 1; I >= 0; I--) {
            const Vp = this.Vapour[I]
            const Vessel = Vp.VesselId !== -1 ? Map.get(Vp.VesselId) : null
            const Heavy = (Vp.Density ?? 0.6) > 1.4
            Vp.Vx += (Math.random() - 0.5) * 0.22 * Dt
            Vp.Vz += (Math.random() - 0.5) * 0.22 * Dt
            Vp.Vy += (Heavy ? -0.24 : 0.28) * Dt
            Vp.X += Vp.Vx * Dt
            Vp.Y += Vp.Vy * Dt
            Vp.Z += Vp.Vz * Dt
            Vp.Radius += Dt * 0.03
            Vp.Vx *= (1 - 0.4 * Dt)
            Vp.Vz *= (1 - 0.4 * Dt)
            Vp.Life -= Dt * 0.58
            if (Vp.VesselId !== -1) {
                if (!Vessel || Vessel.IsDestroyed) { this.Vapour.splice(I, 1); continue }
                this.#StepVesselConfinedGas(Vp, Vessel, Dt)
            } else {
                this.#DeflectWorldGas(Vp)
            }
            if (Vp.Life <= 0 || Vp.Y > 5) this.Vapour.splice(I, 1)
        }

        for (let I = this.PourDrops.length - 1; I >= 0; I--) {
            const D = this.PourDrops[I]
            D.Vy -= (D.IsSolid ? 10.5 : 9.2) * Dt
            D.X += D.Vx * Dt
            D.Y += D.Vy * Dt
            D.Z += D.Vz * Dt
            D.Life -= Dt * 0.85
            if (D.Packet) {
                if (D.Y <= D.KillY || D.Life <= 0.02) {
                    this.Physics.LandValveDrop(D)
                    this.PourDrops.splice(I, 1)
                }
                continue
            }
            this.#CollideWorldDrop(D, Dt)
            if (D.Life <= 0 || D.Y < -0.3) this.PourDrops.splice(I, 1)
        }
    }

    CollectLights(LightPosRad, LightColor, MaxLights = 4) {
        let Count = 0
        const Add = (X, Y, Z, Range, R, G, B) => {
            if (Count >= MaxLights) return
            LightPosRad[Count * 4] = X
            LightPosRad[Count * 4 + 1] = Y
            LightPosRad[Count * 4 + 2] = Z
            LightPosRad[Count * 4 + 3] = Range
            LightColor[Count * 4] = R
            LightColor[Count * 4 + 1] = G
            LightColor[Count * 4 + 2] = B
            LightColor[Count * 4 + 3] = 1
            Count++
        }
        for (const Fl of this.Flashes) {
            const Frac = Math.max(0, Fl.Life / Math.max(0.01, Fl.MaxLife))
            const Flicker = 0.85 + 0.15 * Math.sin(this.Physics.Time * 68)
            const Mult = Fl.Intensity * Frac * Flicker
            Add(Fl.X, Fl.Y, Fl.Z, Fl.Range, Fl.Color[0] * Mult, Fl.Color[1] * Mult, Fl.Color[2] * Mult)
        }
        for (const Eq of this.Physics.Equipment) {
            if (!Eq.HasFlame || (Eq.FlameLevel ?? 0) < 0.05) continue
            const Fl = Eq.FlameLevel
            const IsBunsen = Eq.Kind === "BunsenBurner"
            Add(
                Eq.Position[0],
                Eq.Position[1] + Eq.EffectiveHeight + 0.14,
                Eq.Position[2],
                4.2,
                (IsBunsen ? 0.30 : 1.05) * Fl,
                (IsBunsen ? 0.58 : 0.62) * Fl,
                (IsBunsen ? 1.15 : 0.18) * Fl
            )
        }
        return Count
    }

    CollectVesselBubbles(Vessel, Out, Max = 256) {
        let Count = 0
        const Mat4 = globalThis.Mat4
        Mat4.ComposeVessel(this.TmpModel, Vessel.Position, Vessel.Tilt, Vessel.EffectiveHeight * 0.45, Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
        const ScaleRad = Math.min(Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
        for (const B of this.Bubbles) {
            if (B.VesselId !== Vessel.Id) continue
            if (Count >= Max) break
            const Wp = Mat4.TransformPoint(this.TmpModel, B.X, B.Y, B.Z)
            const Life = Math.max(0, B.Life / (B.MaxLife || 1))
            const Base = Count * 12
            Out[Base] = Wp[0]
            Out[Base + 1] = Wp[1]
            Out[Base + 2] = Wp[2]
            Out[Base + 3] = B.Radius * ScaleRad * (0.85 + 0.15 * (1 - Life))
            Out[Base + 4] = B.Color[0]
            Out[Base + 5] = B.Color[1]
            Out[Base + 6] = B.Color[2]
            Out[Base + 7] = Math.min(1, Life * 2.5)
            Out[Base + 8] = 0.25
            Out[Base + 9] = 2
            Out[Base + 10] = 0
            Out[Base + 11] = 1 - Life
            Count++
        }
        return Count
    }

    CollectVesselInternalEffects(Vessel, Out, Max = 256) {
        let Count = 0
        const Mat4 = globalThis.Mat4
        Mat4.ComposeVessel(this.TmpModel, Vessel.Position, Vessel.Tilt, Vessel.EffectiveHeight * 0.45, Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
        const ScaleRad = Math.min(Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
        const Push = (Wx, Wy, Wz, Rad, R, G, B, Soft, Heat, LifeFrac, Mode = 0) => {
            if (Count >= Max) return
            const Base = Count * 12
            Out[Base] = Wx
            Out[Base + 1] = Wy
            Out[Base + 2] = Wz
            Out[Base + 3] = Rad
            Out[Base + 4] = R
            Out[Base + 5] = G
            Out[Base + 6] = B
            Out[Base + 7] = Math.max(0.04, Soft * (0.35 + LifeFrac * 0.65))
            Out[Base + 8] = Soft
            Out[Base + 9] = Mode
            Out[Base + 10] = Heat
            Out[Base + 11] = 1 - LifeFrac
            Count++
        }
        for (const Vp of this.Vapour) {
            if (Vp.VesselId !== Vessel.Id) continue
            const Wp = Mat4.TransformPoint(this.TmpModel, Vp.X, Vp.Y, Vp.Z)
            const Life = Math.max(0, Vp.Life / (Vp.MaxLife || 1))
            Push(Wp[0], Wp[1], Wp[2], Vp.Radius * ScaleRad * (0.85 + 0.4 * (1 - Life)), Vp.Color[0], Vp.Color[1], Vp.Color[2], Vp.Soft ?? 0.88, 0, Life, 0)
        }
        for (const S of this.Smoke) {
            if (S.VesselId !== Vessel.Id) continue
            const Wp = Mat4.TransformPoint(this.TmpModel, S.X, S.Y, S.Z)
            const Life = Math.max(0, S.Life / (S.MaxLife || 1))
            Push(Wp[0], Wp[1], Wp[2], S.Radius * ScaleRad * (0.75 + 0.45 * (1 - Life)), S.Color[0], S.Color[1], S.Color[2], 0.92, 0, Life, 0)
        }
        for (const F of this.Flames) {
            if (F.VesselId !== Vessel.Id) continue
            const Wp = Mat4.TransformPoint(this.TmpModel, F.X, F.Y, F.Z)
            const Life = Math.max(0, F.Life / (F.MaxLife || 1))
            let R = F.Blue ? 0.25 : 1.0
            let G = F.Blue ? 0.5 + 0.2 * Life : 0.35 + 0.5 * Life
            let B = F.Blue ? 1.0 : 0.05 + 0.25 * Life
            if (F.Tint) { R = F.Tint[0]; G = F.Tint[1]; B = F.Tint[2] }
            Push(Wp[0], Wp[1], Wp[2], F.Radius * ScaleRad * (0.5 + 0.7 * Life), R, G, B, 0.7, F.Heat * Life, Life, 0)
        }
        return Count
    }

    CollectForRender(Out, Max = 640) {
        let Count = 0
        const Push = (Wx, Wy, Wz, Rad, R, G, B, Soft, Heat, LifeFrac, Mode) => {
            if (Count >= Max) return
            const Base = Count * 12
            Out[Base] = Wx
            Out[Base + 1] = Wy
            Out[Base + 2] = Wz
            Out[Base + 3] = Rad
            Out[Base + 4] = R
            Out[Base + 5] = G
            Out[Base + 6] = B
            Out[Base + 7] = Math.max(0.05, Soft * (0.35 + LifeFrac * 0.65))
            Out[Base + 8] = Soft
            Out[Base + 9] = Mode || 0
            Out[Base + 10] = Heat
            Out[Base + 11] = 1 - LifeFrac
            Count++
        }

        for (const Fl of this.Flashes) {
            const Frac = Math.max(0, Fl.Life / Math.max(0.01, Fl.MaxLife))
            const CoreRad = 0.08 + 0.07 * Frac
            if (Count < Max) {
                const Base = Count * 12
                Out[Base] = Fl.X
                Out[Base + 1] = Fl.Y
                Out[Base + 2] = Fl.Z
                Out[Base + 3] = CoreRad
                Out[Base + 4] = Fl.Color[0]
                Out[Base + 5] = Fl.Color[1]
                Out[Base + 6] = Fl.Color[2]
                Out[Base + 7] = Frac
                Out[Base + 8] = 0.85
                Out[Base + 9] = 3
                Out[Base + 10] = 1
                Out[Base + 11] = 0
                Count++
            }
        }

        const Map = this.VesselMap
        const Mat4 = globalThis.Mat4

        for (const S of this.Sparks) {
            const V = Map.get(S.VesselId)
            let Wx = S.X, Wy = S.Y, Wz = S.Z
            if (V) {
                Mat4.ComposeVessel(this.TmpModel, V.Position, V.Tilt, V.EffectiveHeight * 0.45, V.EffectiveScaleX, V.EffectiveScaleY)
                const Wp = Mat4.TransformPoint(this.TmpModel, S.X, S.Y, S.Z)
                Wx = Wp[0]; Wy = Wp[1]; Wz = Wp[2]
            }
            const Life = Math.max(0, S.Life / (S.MaxLife || 1))
            Push(Wx, Wy, Wz, (S.Size || 0.04) * (1 - Life * 0.35), 1.0, 0.58 + S.Heat * 0.35, 0.14 + S.Heat * 0.2, 0.18, S.Heat, Life, 0)
        }

        for (const S of this.Smoke) {
            if (S.VesselId !== -1) continue
            const Life = Math.max(0, S.Life / (S.MaxLife || 1))
            Push(S.X, S.Y, S.Z, S.Radius * (0.75 + 0.55 * (1 - Life)), S.Color[0], S.Color[1], S.Color[2], 0.95, 0, Life, 0)
        }

        for (const Vp of this.Vapour) {
            if (Vp.VesselId !== -1) continue
            const Life = Math.max(0, Vp.Life / (Vp.MaxLife || 1))
            Push(Vp.X, Vp.Y, Vp.Z, Vp.Radius * (0.85 + 0.4 * (1 - Life)), Vp.Color[0], Vp.Color[1], Vp.Color[2], Vp.Soft ?? 0.9, 0, Life, 0)
        }

        for (const F of this.Flames) {
            if (F.VesselId !== -1) continue
            const Life = Math.max(0, F.Life / (F.MaxLife || 1))
            let R = F.Blue ? 0.25 : 1.0
            let G = F.Blue ? 0.5 + 0.2 * Life : 0.35 + 0.5 * Life
            let B = F.Blue ? 1.0 : 0.05 + 0.25 * Life
            if (F.Tint) { R = F.Tint[0]; G = F.Tint[1]; B = F.Tint[2] }
            Push(F.X, F.Y, F.Z, F.Radius * (0.5 + 0.7 * Life), R, G, B, 0.7, F.Heat * Life, Life, 0)
        }

        for (const D of this.PourDrops) {
            const Life = Math.max(0, D.Life / (D.MaxLife || 1))
            Push(D.X, D.Y, D.Z, D.Radius * (0.75 + 0.35 * Life), D.Color[0], D.Color[1], D.Color[2], D.Soft ?? 0.5, 0, Life, D.Mode || 0)
        }
        return Count
    }

    CollectAo(AoData, AoTint, Start, MaxSlots = 24) {
        let Count = Start
        const Add = (X, Y, Z, R, Cr, Cg, Cb, Strength) => {
            if (Count >= MaxSlots) return
            AoData[Count * 4] = X
            AoData[Count * 4 + 1] = Math.max(0.02, Y)
            AoData[Count * 4 + 2] = Z
            AoData[Count * 4 + 3] = R
            AoTint[Count * 4] = Cr
            AoTint[Count * 4 + 1] = Cg
            AoTint[Count * 4 + 2] = Cb
            AoTint[Count * 4 + 3] = Strength
            Count++
        }
        for (const S of this.Smoke) {
            if (S.VesselId !== -1 || S.Y > 2.4) continue
            const Life = Math.max(0, S.Life / (S.MaxLife || 1))
            const Lead = 0.04
            const Hx = S.X + (S.Vx || 0) * Lead
            const Hz = S.Z + (S.Vz || 0) * Lead
            const Height = Math.max(0.04, S.Y)
            const Fade = Math.exp(-Height * 0.55) * Life
            if (Fade < 0.03) continue
            Add(Hx, Height, Hz, S.Radius * (1.6 + Height * 0.35), S.Color[0] * 0.3, S.Color[1] * 0.3, S.Color[2] * 0.3, 0.32 * Fade)
        }
        for (const D of this.PourDrops) {
            if (D.Y > 1.2) continue
            const Lead = 0.03
            const Hx = D.X + (D.Vx || 0) * Lead
            const Hz = D.Z + (D.Vz || 0) * Lead
            const Height = Math.max(0.03, D.Y)
            const Fade = Math.exp(-Height * 0.9)
            if (Fade < 0.04) continue
            Add(Hx, Height, Hz, D.Radius * (1.8 + Height * 0.4), D.Color[0] * 0.4, D.Color[1] * 0.4, D.Color[2] * 0.4, 0.26 * Fade)
        }
        for (const S of this.Sparks) {
            if (S.VesselId !== -1 || S.Y > 1.5) continue
            const Height = Math.max(0.03, S.Y)
            const Fade = Math.exp(-Height * 1.1) * Math.max(0, S.Life / (S.MaxLife || 1))
            if (Fade < 0.05) continue
            Add(S.X, Height, S.Z, (S.Size || 0.04) * 2.5, 0.2, 0.08, 0.02, 0.2 * Fade)
        }
        return Count
    }
}