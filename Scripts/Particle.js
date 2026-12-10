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
        if (this.Bubbles.length > 520) return
        const Size = (0.014 + Math.random() * 0.03) * Scale
        this.Bubbles.push({
            VesselId,
            X: X + (Math.random() - 0.5) * 0.04,
            Y, Z: Z + (Math.random() - 0.5) * 0.04,
            Vx: (Math.random() - 0.5) * 0.18,
            Vy: 0.55 + Math.random() * 1.15,
            Vz: (Math.random() - 0.5) * 0.18,
            Radius: Size,
            TargetRadius: Size * (0.85 + Math.random() * 0.35),
            Life: 0.9 + Math.random() * 1.2,
            MaxLife: 0.9 + Math.random() * 1.2,
            Wobble: Math.random() * Math.PI * 2,
            Color,
            Stretch: 1.0,
            Heat: 0,
            Soft: 0.55,
            Voxel: 0
        })
    }

    EmitSpark(VesselId, X, Y, Z) {
        if (this.Sparks.length > 300) return
        const Speed = 1.2 + Math.random() * 2.8
        const Angle = Math.random() * Math.PI * 2
        this.Sparks.push({
            VesselId, X, Y, Z,
            Vx: Math.cos(Angle) * Speed * 0.55,
            Vy: 1.8 + Math.random() * 3.0,
            Vz: Math.sin(Angle) * Speed * 0.55,
            Size: 0.018 + Math.random() * 0.025,
            Life: 0.35 + Math.random() * 0.55,
            MaxLife: 0.35 + Math.random() * 0.55,
            Heat: 1.0,
            Color: [1.0, 0.58, 0.14],
            Soft: 0.15,
            Voxel: 0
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

    EmitFlash(X, Y, Z) {
        this.Flashes.push({
            X, Y, Z,
            Life: 0.28,
            MaxLife: 0.28
        })
    }

    EmitSmoke(X, Y, Z, Color = [0.55, 0.58, 0.62], Strength = 1) {
        if (this.Smoke.length > 480) return
        const N = 2 + (Math.random() < Strength * 0.7 ? 1 : 0)
        for (let I = 0; I < N; I++) {
            this.Smoke.push({
                X: X + (Math.random() - 0.5) * 0.10,
                Y: Y + Math.random() * 0.05,
                Z: Z + (Math.random() - 0.5) * 0.10,
                Vx: (Math.random() - 0.5) * 0.15,
                Vy: 0.30 + Math.random() * 0.48,
                Vz: (Math.random() - 0.5) * 0.15,
                Radius: 0.06 + Math.random() * 0.10,
                Life: 1.6 + Math.random() * 2.2,
                MaxLife: 1.6 + Math.random() * 2.2,
                Color: [Color[0], Color[1], Color[2]],
                Soft: 0.92,
                Heat: 0.04,
                Voxel: 0
            })
        }
    }

    EmitVapour(VesselId, X, Y, Z, Color = [0.90, 0.94, 0.99]) {
        if (this.Vapour.length > 400) return
        this.Vapour.push({
            VesselId,
            X: X + (Math.random() - 0.5) * 0.06,
            Y, Z: Z + (Math.random() - 0.5) * 0.06,
            Vx: (Math.random() - 0.5) * 0.12,
            Vy: 0.42 + Math.random() * 0.68,
            Vz: (Math.random() - 0.5) * 0.12,
            Radius: 0.045 + Math.random() * 0.075,
            Life: 1.1 + Math.random() * 1.4,
            MaxLife: 1.1 + Math.random() * 1.4,
            Color, Soft: 0.88, Heat: 0.08, Voxel: 0
        })
    }

    EmitPourDrop(X, Y, Z, Vx, Vy, Vz, Color, IsSolid = false) {
        if (this.PourDrops.length > 480) return
        this.PourDrops.push({
            X, Y, Z, Vx, Vy, Vz,
            Radius: IsSolid ? 0.028 + Math.random() * 0.03 : 0.022 + Math.random() * 0.026,
            Life: 0.75 + Math.random() * 0.75,
            MaxLife: 0.75 + Math.random() * 0.75,
            Color,
            Soft: IsSolid ? 0.22 : 0.64,
            Heat: 0,
            Voxel: IsSolid ? 1 : 0,
            IsSolid
        })
    }

    EmitBurst(X, Y, Z, Power = 1, Color = [1.0, 0.55, 0.15]) {
        const Sparks = Math.floor(18 * Power)
        const Smoke = Math.floor(12 * Power)
        for (let I = 0; I < Sparks; I++) {
            const A = Math.random() * Math.PI * 2
            const Sp = (2.6 + Math.random() * 5.8) * Power
            this.Sparks.push({
                VesselId: -1,
                X: X + (Math.random() - 0.5) * 0.08,
                Y: Y + Math.random() * 0.06,
                Z: Z + (Math.random() - 0.5) * 0.08,
                Vx: Math.cos(A) * Sp,
                Vy: 2.5 + Math.random() * 4.8 * Power,
                Vz: Math.sin(A) * Sp,
                Size: 0.03 + Math.random() * 0.04,
                Life: 0.45 + Math.random() * 0.70,
                MaxLife: 0.45 + Math.random() * 0.70,
                Heat: 1.0,
                Color: [Color[0], Color[1] * (0.7 + Math.random() * 0.3), Color[2] * Math.random() * 0.4],
                Soft: 0.2,
                Voxel: 0
            })
        }
        for (let I = 0; I < Smoke; I++) {
            this.EmitSmoke(
                X + (Math.random() - 0.5) * 0.15,
                Y + Math.random() * 0.10,
                Z + (Math.random() - 0.5) * 0.15,
                [0.35 + Math.random() * 0.2, 0.35 + Math.random() * 0.15, 0.38 + Math.random() * 0.15],
                Power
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
                this.EmitSmoke(X, Y, Z, Color.map(V => V / 255), 1.0)
            } else {
                const Vx = (To[0] - From[0]) * (0.7 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.3
                const Vy = -0.5 - Math.random() * 1.3
                const Vz = (To[2] - From[2]) * (0.7 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.3
                this.EmitPourDrop(X, Y, Z, Vx, Vy, Vz, Color.map(V => V / 255), IsSolid)
            }
        }
    }

    #RadiusAtVessel(Vessel, LocalY) {
        const H = Math.max(0.01, Vessel.EffectiveHeight)
        const T = Math.max(0, Math.min(1, LocalY / H))
        if (typeof Vessel.RadiusAt === "function") {
            try { return Math.max(0.02, Vessel.RadiusAt(T) * 0.94) } catch { }
        }
        const Base = Vessel.EffectiveBaseRadius
        const Top = Vessel.EffectiveTopRadius
        const Neck = Vessel.EffectiveNeckRadius ?? Top
        const Shape = Vessel.Shape
        if (Shape === "Conical") {
            const NeckFrac = (Vessel.NeckHeight * (Vessel.EffectiveScaleY || 1)) / H
            const BodyTop = 1 - NeckFrac
            if (T >= BodyTop) return Neck * 0.94
            return (Base + (Neck - Base) * (T / Math.max(BodyTop, 0.01))) * 0.94
        }
        if (Shape === "Round") {
            const NeckFrac = (Vessel.NeckHeight * (Vessel.EffectiveScaleY || 1)) / H
            const BodyTop = 1 - NeckFrac
            if (T >= BodyTop) return Neck * 0.94
            const S = (T / Math.max(BodyTop, 0.01)) * 2 - 1
            return Math.max(Neck * 0.9, Base * Math.sqrt(Math.max(0.05, 1 - S * S))) * 0.94
        }
        if (Shape === "Bottle") {
            const NeckFrac = (Vessel.NeckHeight * (Vessel.EffectiveScaleY || 1)) / H
            const Shoulder = 1 - NeckFrac - 0.14
            if (T >= 1 - NeckFrac) return Neck * 0.94
            if (T >= Shoulder) {
                const U = (T - Shoulder) / Math.max(0.01, 1 - NeckFrac - Shoulder)
                const Smooth = U * U * (3 - 2 * U)
                return (Base + (Neck - Base) * Smooth) * 0.94
            }
            return Base * 0.94
        }
        return (Base + (Top - Base) * T) * 0.94
    }

    #CollideLocal(Vessel, P) {
        const Floor = 0.03
        if (P.Y < Floor) {
            P.Y = Floor
            P.Vy = Math.abs(P.Vy) * (P.IsSolid ? 0.25 : 0.35)
            P.Vx *= 0.70
            P.Vz *= 0.70
        }
        const MaxY = Vessel.EffectiveHeight * 0.98
        if (P.Y > MaxY) {
            P.Y = MaxY
            P.Vy = Math.min(0, P.Vy) * 0.40
        }
        const MaxR = this.#RadiusAtVessel(Vessel, P.Y)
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
            const MaxR = this.#RadiusAtVessel(V, Math.max(0, Ly)) + 0.04
            const Horiz = Math.hypot(Lx, Lz)
            if (Horiz < MaxR && Ly > 0 && Ly < V.EffectiveHeight) {
                const Local = { X: Lx, Y: Ly, Z: Lz, Vx: D.Vx, Vy: D.Vy, Vz: D.Vz, IsSolid: D.IsSolid }
                this.#CollideLocal(V, Local)
                D.X = V.Position[0] + Local.X
                D.Y = V.Position[1] + Local.Y
                D.Z = V.Position[2] + Local.Z
                D.Vx = Local.Vx
                D.Vy = Local.Vy
                D.Vz = Local.Vz
            }
        }
    }

    Step(Dt) {
        const Map = this.VesselMap
        for (let I = this.Bubbles.length - 1; I >= 0; I--) {
            const B = this.Bubbles[I]
            const Vessel = Map.get(B.VesselId)
            if (!Vessel || Vessel.IsDestroyed) { this.Bubbles.splice(I, 1); continue }
            B.Wobble += Dt * 9.5
            B.Vx += Math.sin(B.Wobble * 1.7) * 0.22 * Dt
            B.Vz += Math.cos(B.Wobble * 1.3) * 0.22 * Dt
            B.Vy += (1.05 - B.Vy * 0.5) * Dt
            B.X += B.Vx * Dt
            B.Y += B.Vy * Dt
            B.Z += B.Vz * Dt
            B.Vx *= (1 - 1.6 * Dt)
            B.Vz *= (1 - 1.6 * Dt)
            B.Radius += (B.TargetRadius - B.Radius) * Math.min(1, Dt * 3.5)
            B.Stretch = 1.0 + Math.min(0.55, B.Vy * 0.18)
            B.Life -= Dt * (0.5 + B.Vy * 0.1)
            this.#CollideLocal(Vessel, B)
            if (B.Life <= 0 || B.Y > Vessel.EffectiveHeight * 0.98) this.Bubbles.splice(I, 1)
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
            S.Vy += 0.22 * Dt
            S.X += S.Vx * Dt
            S.Y += S.Vy * Dt
            S.Z += S.Vz * Dt
            S.Radius += Dt * 0.05
            S.Vx *= (1 - 0.4 * Dt)
            S.Vz *= (1 - 0.4 * Dt)
            S.Life -= Dt * 0.45
            for (const V of this.Physics.Vessels) {
                if (V.IsDestroyed) continue
                const Lx = S.X - V.Position[0]
                const Ly = S.Y - V.Position[1]
                const Lz = S.Z - V.Position[2]
                if (Ly < 0 || Ly > V.EffectiveHeight) continue
                const MaxR = this.#RadiusAtVessel(V, Ly)
                const Horiz = Math.hypot(Lx, Lz)
                if (Horiz < MaxR * 0.98) {
                    const Push = (MaxR * 0.98) / Math.max(Horiz, 1e-4)
                    S.X = V.Position[0] + Lx * Push
                    S.Z = V.Position[2] + Lz * Push
                    S.Vx *= 0.5
                    S.Vz *= 0.5
                    S.Vy *= 0.85
                }
            }
            if (S.Life <= 0 || S.Y > 5) this.Smoke.splice(I, 1)
        }

        for (let I = this.Vapour.length - 1; I >= 0; I--) {
            const Vp = this.Vapour[I]
            const Vessel = Map.get(Vp.VesselId)
            Vp.Vx += (Math.random() - 0.5) * 0.28 * Dt
            Vp.Vz += (Math.random() - 0.5) * 0.28 * Dt
            Vp.Vy += 0.32 * Dt
            Vp.X += Vp.Vx * Dt
            Vp.Y += Vp.Vy * Dt
            Vp.Z += Vp.Vz * Dt
            Vp.Radius += Dt * 0.035
            Vp.Life -= Dt * 0.6
            if (Vessel && !Vessel.IsDestroyed) this.#CollideLocal(Vessel, Vp)
            if (Vp.Life <= 0) this.Vapour.splice(I, 1)
        }

        for (let I = this.PourDrops.length - 1; I >= 0; I--) {
            const D = this.PourDrops[I]
            D.Vy -= (D.IsSolid ? 10.5 : 9.2) * Dt
            D.X += D.Vx * Dt
            D.Y += D.Vy * Dt
            D.Z += D.Vz * Dt
            D.Life -= Dt * 0.85
            this.#CollideWorldDrop(D, Dt)
            if (D.Life <= 0 || D.Y < -0.3) this.PourDrops.splice(I, 1)
        }
    }

    CollectForRender(Out, Max = 640) {
        let Count = 0
        const Push = (Wx, Wy, Wz, Rad, R, G, B, Soft, Heat, LifeFrac, Voxel) => {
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
            Out[Base + 9] = Voxel || 0
            Out[Base + 10] = Heat
            Out[Base + 11] = 1 - LifeFrac
            Count++
        }

        for (const Fl of this.Flashes) {
            const Frac = Math.max(0, Fl.Life / Fl.MaxLife)
            Push(Fl.X, Fl.Y, Fl.Z, 1.25 * (1.0 - Frac * 0.5), 1.0, 1.0, 1.0, 0.95, 1.0, Frac, 0)
        }

        const Map = this.VesselMap
        const Mat4 = globalThis.Mat4
        for (const B of this.Bubbles) {
            const V = Map.get(B.VesselId)
            if (!V) continue
            Mat4.ComposeVessel(this.TmpModel, V.Position, V.Tilt, V.EffectiveHeight * 0.45, V.EffectiveScaleX, V.EffectiveScaleY)
            const Wp = Mat4.TransformPoint(this.TmpModel, B.X, B.Y, B.Z)
            const Life = Math.max(0, B.Life / (B.MaxLife || 1))
            Push(Wp[0], Wp[1], Wp[2], B.Radius * (B.Stretch || 1) * (0.8 + 0.2 * (1 - Life)), B.Color[0], B.Color[1], B.Color[2], B.Soft ?? 0.55, 0.06, Life, 0)
        }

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
            const Life = Math.max(0, S.Life / (S.MaxLife || 1))
            Push(S.X, S.Y, S.Z, S.Radius * (0.75 + 0.55 * (1 - Life)), S.Color[0], S.Color[1], S.Color[2], 0.95, 0.03, Life, 0)
        }

        for (const Vp of this.Vapour) {
            const Vessel = Map.get(Vp.VesselId)
            let Wx = Vp.X, Wy = Vp.Y, Wz = Vp.Z
            if (Vessel) {
                Mat4.ComposeVessel(this.TmpModel, Vessel.Position, Vessel.Tilt, Vessel.EffectiveHeight * 0.45, Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
                const Wp = Mat4.TransformPoint(this.TmpModel, Vp.X, Vp.Y, Vp.Z)
                Wx = Wp[0]; Wy = Wp[1]; Wz = Wp[2]
            }
            const Life = Math.max(0, Vp.Life / (Vp.MaxLife || 1))
            Push(Wx, Wy, Wz, Vp.Radius * (0.85 + 0.4 * (1 - Life)), Vp.Color[0], Vp.Color[1], Vp.Color[2], 0.9, 0.06, Life, 0)
        }

        for (const F of this.Flames) {
            const V = F.VesselId === -1 ? null : Map.get(F.VesselId)
            if (F.VesselId !== -1 && !V) continue
            let Wx = F.X, Wy = F.Y, Wz = F.Z
            if (V) {
                Mat4.ComposeVessel(this.TmpModel, V.Position, V.Tilt, V.EffectiveHeight * 0.45, V.EffectiveScaleX, V.EffectiveScaleY)
                const Wp = Mat4.TransformPoint(this.TmpModel, F.X, F.Y, F.Z)
                Wx = Wp[0]; Wy = Wp[1]; Wz = Wp[2]
            }
            const Life = Math.max(0, F.Life / (F.MaxLife || 1))
            let R = F.Blue ? 0.25 : 1.0
            let G = F.Blue ? 0.5 + 0.2 * Life : 0.35 + 0.5 * Life
            let B = F.Blue ? 1.0 : 0.05 + 0.25 * Life
            if (F.Tint) {
                R = F.Tint[0]; G = F.Tint[1]; B = F.Tint[2]
            }
            Push(Wx, Wy, Wz, F.Radius * (0.5 + 0.7 * Life), R, G, B, 0.7, F.Heat * Life, Life, 0)
        }

        for (const D of this.PourDrops) {
            const Life = Math.max(0, D.Life / (D.MaxLife || 1))
            Push(D.X, D.Y, D.Z, D.Radius * (0.75 + 0.35 * Life), D.Color[0], D.Color[1], D.Color[2], D.Soft ?? 0.5, 0, Life, D.Voxel || 0)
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
            if (S.Y > 2.4) continue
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