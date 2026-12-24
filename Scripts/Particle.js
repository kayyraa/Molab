globalThis.ParticleSystem = class ParticleSystem {
    constructor(Physics) {
        this.Physics = Physics
        this.Bubbles = []
        this.Crystals = []
        this.Sparks = []
        this.Smoke = []
        this.Vapour = []
        this.PourDrops = []
        this.Flames = []
        this.Flashes = []
        this.Shards = []
        this.Foam = []
        this.Piles = []
        this.TmpModel = new Float32Array(16)
        this.LayoutCache = new Map()
        this.ShapeCache = new Map()
        this.SeedCounter = 1
        this.InitProceduralProfiles()
    }

    InitProceduralProfiles() {
        this.ShapeProfiles = {
            Bubble: {
                LobeCount: 3,
                LobeAmp: 0.08,
                NoiseAmp: 0.04,
                StretchScale: 0.16,
                AngularFreq: 3.2,
                RadialHarmonics: [0.07, 0.04, 0.02],
                SoftMin: 0.22,
                SoftMax: 0.30
            },
            Crystal: {
                LobeCount: 4,
                LobeAmp: 0.16,
                NoiseAmp: 0.06,
                StretchScale: 0.10,
                AngularFreq: 1.5,
                RadialHarmonics: [0.10, 0.06, 0.03],
                SoftMin: 0.16,
                SoftMax: 0.24
            },
            Spark: {
                LobeCount: 2,
                LobeAmp: 0.14,
                NoiseAmp: 0.10,
                StretchScale: 0.42,
                AngularFreq: 7.5,
                RadialHarmonics: [0.12, 0.06, 0.03],
                SoftMin: 0.12,
                SoftMax: 0.22
            },
            Smoke: {
                LobeCount: 5,
                LobeAmp: 0.22,
                NoiseAmp: 0.16,
                StretchScale: 0.12,
                AngularFreq: 1.4,
                RadialHarmonics: [0.18, 0.11, 0.07],
                SoftMin: 0.88,
                SoftMax: 0.96
            },
            Vapour: {
                LobeCount: 4,
                LobeAmp: 0.18,
                NoiseAmp: 0.13,
                StretchScale: 0.14,
                AngularFreq: 1.8,
                RadialHarmonics: [0.15, 0.09, 0.05],
                SoftMin: 0.80,
                SoftMax: 0.92
            },
            Flame: {
                LobeCount: 4,
                LobeAmp: 0.24,
                NoiseAmp: 0.15,
                StretchScale: 0.34,
                AngularFreq: 5.2,
                RadialHarmonics: [0.20, 0.12, 0.06],
                SoftMin: 0.62,
                SoftMax: 0.78
            },
            LiquidDrop: {
                LobeCount: 2,
                LobeAmp: 0.10,
                NoiseAmp: 0.05,
                StretchScale: 0.28,
                AngularFreq: 4.0,
                RadialHarmonics: [0.09, 0.04, 0.02],
                SoftMin: 0.56,
                SoftMax: 0.70
            },
            SolidGrain: {
                LobeCount: 6,
                LobeAmp: 0.26,
                NoiseAmp: 0.18,
                StretchScale: 0.08,
                AngularFreq: 2.1,
                RadialHarmonics: [0.22, 0.14, 0.08],
                SoftMin: 0.18,
                SoftMax: 0.28
            }
        }
    }

    HashSeed(Seed) {
        let X = (Seed ^ 0x6D2B79F5) >>> 0
        X = Math.imul(X ^ (X >>> 15), 1 | X)
        X ^= X + Math.imul(X ^ (X >>> 7), 61 | X)
        return ((X ^ (X >>> 14)) >>> 0) / 4294967296
    }

    CreateProceduralShape(Kind, SeedInput = null) {
        const Seed = SeedInput !== null ? SeedInput : this.SeedCounter++
        const Key = `${Kind}_${Seed & 255}`
        const Cached = this.ShapeCache.get(Key)
        if (Cached) return Cached

        const Profile = this.ShapeProfiles[Kind] || this.ShapeProfiles.Smoke
        const R1 = this.HashSeed(Seed * 17 + 3)
        const R2 = this.HashSeed(Seed * 31 + 7)
        const R3 = this.HashSeed(Seed * 47 + 13)
        const R4 = this.HashSeed(Seed * 71 + 19)
        const R5 = this.HashSeed(Seed * 97 + 29)

        const PhaseA = R1 * Math.PI * 2
        const PhaseB = R2 * Math.PI * 2
        const PhaseC = R3 * Math.PI * 2
        const AspectX = 1.0 + (R4 - 0.5) * Profile.LobeAmp
        const AspectZ = 1.0 + (R5 - 0.5) * Profile.LobeAmp
        const CurlDir = R1 > 0.5 ? 1 : -1
        const CurlRate = Profile.AngularFreq * (0.75 + R2 * 0.5)
        const SoftBias = Profile.SoftMin + R3 * (Profile.SoftMax - Profile.SoftMin)

        const Shape = {
            Seed,
            Kind,
            PhaseA,
            PhaseB,
            PhaseC,
            AspectX,
            AspectZ,
            CurlDir,
            CurlRate,
            SoftBias,
            LobeCount: Profile.LobeCount,
            LobeAmp: Profile.LobeAmp,
            NoiseAmp: Profile.NoiseAmp,
            StretchScale: Profile.StretchScale,
            Harmonics: Profile.RadialHarmonics
        }

        if (this.ShapeCache.size > 512) {
            const FirstKey = this.ShapeCache.keys().next().value
            this.ShapeCache.delete(FirstKey)
        }
        this.ShapeCache.set(Key, Shape)
        return Shape
    }

    EvaluateProceduralRadius(Shape, BaseRadius, LifeFrac, Speed = 0, Time = 0) {
        const Age = 1.0 - LifeFrac
        const Theta = Time * Shape.CurlRate * Shape.CurlDir + Shape.PhaseA
        const H0 = Math.sin(Theta * Shape.LobeCount + Shape.PhaseB) * Shape.Harmonics[0]
        const H1 = Math.cos(Theta * (Shape.LobeCount + 1) + Shape.PhaseC) * Shape.Harmonics[1]
        const H2 = Math.sin(Age * Math.PI * 2 + Shape.PhaseA) * Shape.Harmonics[2]
        const OrganicMod = 1.0 + (H0 + H1 + H2) * (0.65 + 0.35 * Math.sin(Age * Math.PI))
        const VelocityStretch = 1.0 + Math.min(0.45, Speed * Shape.StretchScale * 0.18)
        const UniformEnvelope = 0.82 + 0.18 * Math.sin(Math.min(1, Age * 2.2) * Math.PI * 0.5)
        return Math.max(0.002, BaseRadius * OrganicMod * VelocityStretch * UniformEnvelope)
    }

    EvaluateProceduralSoftness(Shape, BaseSoft, LifeFrac) {
        const Age = 1.0 - LifeFrac
        const Pulse = Math.sin(Age * Math.PI * 2 + Shape.PhaseB) * 0.04
        const Blended = BaseSoft * 0.55 + Shape.SoftBias * 0.45 + Pulse
        return Math.max(0.06, Math.min(0.98, Blended))
    }

    ComputeLocalTurbulence(Shape, Time, Scale = 1.0) {
        const T = Time * Shape.CurlRate
        const Tx = Math.sin(T + Shape.PhaseA) * 0.6 + Math.cos(T * 1.7 + Shape.PhaseB) * 0.4
        const Tz = Math.cos(T * 1.3 + Shape.PhaseC) * 0.6 + Math.sin(T * 1.9 + Shape.PhaseA) * 0.4
        const Ty = Math.sin(T * 0.9 + Shape.PhaseB) * 0.25
        const Mag = Shape.NoiseAmp * Scale
        return [Tx * Mag, Ty * Mag, Tz * Mag]
    }

    get VesselMap() {
        return this.Physics.VesselMap
    }

    Clear() {
        this.Bubbles.length = 0
        this.Crystals.length = 0
        this.Sparks.length = 0
        this.Smoke.length = 0
        this.Vapour.length = 0
        this.PourDrops.length = 0
        this.Flames.length = 0
        this.Flashes.length = 0
        this.Shards.length = 0
        this.Foam.length = 0
        this.Piles.length = 0
    }

    EmitSolidSpill(Vessel, Color, Overflow) {
        const Want = Overflow * 0.9
        let Count = Math.floor(Want)
        if (Math.random() < Want - Count) Count++
        Count = Math.min(Count, 24)
        const Rim = Vessel.RadiusAt(1) * Vessel.EffectiveScaleX
        const Top = Vessel.Position[1] + Vessel.EffectiveHeight
        for (let I = 0; I < Count; I++) {
            if (this.Piles.length >= 700) break
            const Ang = Math.random() * Math.PI * 2
            const Ca = Math.cos(Ang)
            const Sa = Math.sin(Ang)
            const Out = 0.25 + Math.random() * 0.75
            const Life = 6 + Math.random() * 5
            const Shade = 0.88 + Math.random() * 0.2
            this.Piles.push({
                X: Vessel.Position[0] + Ca * (Rim + 0.02),
                Y: Top + Math.random() * 0.04,
                Z: Vessel.Position[2] + Sa * (Rim + 0.02),
                Vx: Ca * Out,
                Vy: 0.3 + Math.random() * 0.9,
                Vz: Sa * Out,
                Size: 0.028 + Math.random() * 0.03,
                MeshKind: "Grain",
                Variant: globalThis.ParticleKinds.RandomVariant("Grain"),
                R: Math.min(1, Color[0] * Shade),
                G: Math.min(1, Color[1] * Shade),
                B: Math.min(1, Color[2] * Shade),
                Phase: Math.random(),
                Life,
                MaxLife: Life,
                Grounded: false
            })
        }
    }

    EmitSpill(Vessel, Color, Count) {
        const Rim = Vessel.RadiusAt(1) * Vessel.EffectiveScaleX
        const Top = Vessel.Position[1] + Vessel.EffectiveHeight
        for (let I = 0; I < Count; I++) {
            const Ang = Math.random() * Math.PI * 2
            const Ca = Math.cos(Ang)
            const Sa = Math.sin(Ang)
            const Out = 0.25 + Math.random() * 0.5
            this.EmitPourDrop(
                Vessel.Position[0] + Ca * (Rim + 0.03),
                Top,
                Vessel.Position[2] + Sa * (Rim + 0.03),
                Ca * Out,
                0.4 + Math.random() * 0.6,
                Sa * Out,
                Color,
                false
            )
        }
    }

    EmitFoam(Vessel, Count, Color, Intensity = 1.0) {
        const Sx = Vessel.EffectiveScaleX
        const Rim = Math.max(0.05, Vessel.RadiusAt(1) * Sx)
        const Top = Vessel.Position[1] + Vessel.EffectiveHeight
        const SizeScale = Math.max(0.85, Math.min(1.8, Rim / 0.26))
        const Tinted = [0.62 + Color[0] * 0.38, 0.62 + Color[1] * 0.38, 0.62 + Color[2] * 0.38]
        for (let I = 0; I < Count; I++) {
            if (this.Foam.length >= 620) this.Foam.shift()
            const Ang = Math.random() * Math.PI * 2
            const Rad = Math.sqrt(Math.random()) * Rim * 0.68
            const Ca = Math.cos(Ang)
            const Sa = Math.sin(Ang)
            const Spread = 0.16 + Math.random() * 0.36 * Math.min(1.4, Intensity)
            const Life = 16 + Math.random() * 9
            const Radius = (0.085 + Math.random() * 0.065) * SizeScale
            this.Foam.push({
                X: Vessel.Position[0] + Ca * Rad,
                Y: Top - 0.015 + Math.random() * 0.03,
                Z: Vessel.Position[2] + Sa * Rad,
                Vx: Ca * Spread,
                Vy: 0.28 + Math.random() * 0.38 * Math.min(1.3, Intensity),
                Vz: Sa * Spread,
                Radius,
                R: Tinted[0],
                G: Tinted[1],
                B: Tinted[2],
                Tint: Math.random(),
                Life,
                MaxLife: Life,
                Grounded: false
            })
        }
    }

    EmitGlassShatter(Vessel) {
        const Sx = Vessel.EffectiveScaleX
        const Height = Vessel.EffectiveHeight
        const Count = Math.round(Math.min(180, 70 + Vessel.EffectiveCapacity * 0.3))
        const Contents = []
        for (const L of Vessel.Liquids) {
            Contents.push({ Color: [L.R, L.G, L.B], Volume: L.Volume, IsSolid: false })
        }
        for (const S of Vessel.Solids) {
            Contents.push({ Color: [S.R, S.G, S.B], Volume: S.Volume, IsSolid: true })
        }
        for (let I = 0; I < Count; I++) {
            if (this.Shards.length > 450) break
            const OnFloor = Math.random() < 0.18
            const T = OnFloor ? 0.02 : Math.random()
            const R = Vessel.RadiusAt(T) * Sx
            const Ang = Math.random() * Math.PI * 2
            const Rad = OnFloor ? Math.sqrt(Math.random()) * R : R
            const Ca = Math.cos(Ang)
            const Sa = Math.sin(Ang)
            const Out = 0.8 + Math.random() * 3.5
            const Life = 4.0 + Math.random() * 3.5
            let ContentPayload = null
            if (Contents.length > 0 && Math.random() < 0.65) {
                const Pick = Contents[Math.floor(Math.random() * Contents.length)]
                ContentPayload = { Color: Pick.Color, IsSolid: Pick.IsSolid }
            }
            this.Shards.push({
                X: Vessel.Position[0] + Ca * Rad,
                Y: Vessel.Position[1] + T * Height,
                Z: Vessel.Position[2] + Sa * Rad,
                Vx: Ca * Out + (Math.random() - 0.5) * 1.2,
                Vy: (OnFloor ? 0.6 : 1.2) + Math.random() * 3.2,
                Vz: Sa * Out + (Math.random() - 0.5) * 1.2,
                Size: (0.038 + Math.pow(Math.random(), 2.0) * 0.10) * Math.max(0.7, Math.min(Sx, 1.4)),
                Variant: globalThis.ParticleKinds.RandomVariant("GlassShard"),
                Tint: Math.random(),
                Tilt: Math.random() * Math.PI * 2,
                TiltV: (Math.random() - 0.5) * 26,
                Spin: Math.random() * Math.PI * 2,
                SpinV: (Math.random() - 0.5) * 26,
                Yaw: Math.random() * Math.PI * 2,
                YawV: (Math.random() - 0.5) * 18,
                Life,
                MaxLife: Life,
                Grounded: false,
                ContentPayload
            })
        }
    }

    EmitFluidExplosionSplatter(Vessel, Power = 2.5) {
        if (!Vessel || Vessel.IsDestroyed) return
        for (const L of Vessel.Liquids) {
            const Color = [L.R, L.G, L.B]
            const Count = Math.round(Math.min(60, 20 + L.Volume * 0.5))
            for (let I = 0; I < Count; I++) {
                const Ang = Math.random() * Math.PI * 2
                const Up = 0.5 + Math.random() * 2.5 * Power
                const Spd = (1.5 + Math.random() * 4.0) * Power
                this.EmitPourDrop(
                    Vessel.Position[0],
                    Vessel.Position[1] + Vessel.EffectiveHeight * 0.5,
                    Vessel.Position[2],
                    Math.cos(Ang) * Spd,
                    Up,
                    Math.sin(Ang) * Spd,
                    Color,
                    false
                )
            }
        }
    }

    EmitFlashVaporCloud(Vessel, VolumeMl, Color = [0.93, 0.96, 1.0], Superheat = 20, NeckJetOnly = false) {
        if (!Vessel) return
        const Sx = Vessel.EffectiveScaleX
        const EffH = Vessel.EffectiveHeight
        const Count = Math.min(84, Math.max(14, Math.round(10 + Math.sqrt(Math.max(1, VolumeMl)) * 4.8)))
        const ForceScale = 1 + Math.min(1.6, Math.max(0, Superheat) / 45)
        const BaseRad = Math.min(0.18, Math.max(0.06, 0.055 + Math.sqrt(Math.max(1, VolumeMl)) * 0.008))

        for (let I = 0; I < Count; I++) {
            while (this.Vapour.length >= 520) this.Vapour.shift()
            const Shape = this.CreateProceduralShape("Vapour")
            const Ang = Math.random() * Math.PI * 2
            const Ca = Math.cos(Ang)
            const Sa = Math.sin(Ang)
            const Life = 1.8 + Math.random() * 2.2
            let X
            let Y
            let Z
            let Vx
            let Vy
            let Vz
            if (NeckJetOnly) {
                const NeckR = Math.max(0.02, Vessel.EffectiveNeckRadius * 0.7)
                const Rad = Math.sqrt(Math.random()) * NeckR
                X = Vessel.Position[0] + Ca * Rad
                Y = Vessel.Position[1] + EffH + Math.random() * 0.08
                Z = Vessel.Position[2] + Sa * Rad
                const Spread = (0.15 + Math.random() * 0.55) * ForceScale
                Vx = Ca * Spread
                Vy = (1.6 + Math.random() * 2.6) * ForceScale
                Vz = Sa * Spread
            } else {
                const FracY = 0.08 + Math.random() * 0.78
                const LayerR = Math.max(0.04, Vessel.RadiusAt(FracY) * Sx)
                const Rad = Math.sqrt(Math.random()) * LayerR * 0.9
                X = Vessel.Position[0] + Ca * Rad
                Y = Vessel.Position[1] + FracY * EffH
                Z = Vessel.Position[2] + Sa * Rad
                const Out = (1.2 + Math.random() * 2.8) * ForceScale
                Vx = Ca * Out + (Math.random() - 0.5) * 0.6
                Vy = (0.9 + Math.random() * 2.9) * ForceScale
                Vz = Sa * Out + (Math.random() - 0.5) * 0.6
            }
            this.Vapour.push({
                VesselId: -1,
                X, Y, Z,
                Vx, Vy, Vz,
                Radius: BaseRad * (0.75 + Math.random() * 0.85),
                Life,
                MaxLife: Life,
                Color: [Color[0], Color[1], Color[2]],
                Density: 0.55,
                Soft: 0.92,
                Heat: 0,
                Mode: 0,
                Shape
            })
        }

        if (!NeckJetOnly) {
            const Puffs = Math.min(24, Math.max(8, Math.round(Count * 0.35)))
            for (let I = 0; I < Puffs; I++) {
                while (this.Smoke.length >= 540) this.Smoke.shift()
                const Shape = this.CreateProceduralShape("Smoke")
                const Ang = Math.random() * Math.PI * 2
                const Out = (0.8 + Math.random() * 2.2) * ForceScale
                const Life = 2.0 + Math.random() * 2.2
                this.Smoke.push({
                    VesselId: -1,
                    X: Vessel.Position[0] + Math.cos(Ang) * 0.08,
                    Y: Vessel.Position[1] + EffH * (0.3 + Math.random() * 0.55),
                    Z: Vessel.Position[2] + Math.sin(Ang) * 0.08,
                    Vx: Math.cos(Ang) * Out,
                    Vy: (1.1 + Math.random() * 2.4) * ForceScale,
                    Vz: Math.sin(Ang) * Out,
                    Radius: BaseRad * (1.05 + Math.random() * 0.75),
                    Life,
                    MaxLife: Life,
                    Color: [Color[0], Color[1], Color[2]],
                    Soft: 0.95,
                    Heat: 0,
                    Mode: 0,
                    Shape
                })
            }
        }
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
        const Shape = this.CreateProceduralShape("Bubble")
        const Size = (0.013 + this.HashSeed(Shape.Seed * 11) * 0.020) * Scale
        const Life = 1.15 + this.HashSeed(Shape.Seed * 23) * 1.3
        this.Bubbles.push({
            VesselId,
            X: Bx,
            Y: By,
            Z: Bz,
            Vx: (Math.random() - 0.5) * 0.10,
            Vy: 0.42 + Math.random() * 0.80,
            Vz: (Math.random() - 0.5) * 0.10,
            Radius: Size * 0.65,
            TargetRadius: Size * (0.96 + Math.random() * 0.30),
            Life,
            MaxLife: Life,
            Wobble: Shape.PhaseA,
            Color,
            Stretch: 1.0,
            Heat: 0,
            Soft: Shape.SoftBias,
            Mode: 2,
            Shape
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
        const Shape = this.CreateProceduralShape("Bubble")
        const Size = (0.012 + this.HashSeed(Shape.Seed * 13) * 0.019) * Scale
        const Life = 1.2 + this.HashSeed(Shape.Seed * 29) * 1.5
        this.Bubbles.push({
            VesselId: Vessel.Id,
            X: Bx,
            Y: By,
            Z: Bz,
            Vx: (Math.random() - 0.5) * 0.07,
            Vy: 0.35 + Math.random() * 0.68,
            Vz: (Math.random() - 0.5) * 0.07,
            Radius: Size * 0.62,
            TargetRadius: Size * (0.96 + Math.random() * 0.34),
            Life,
            MaxLife: Life,
            Wobble: Shape.PhaseA,
            Color,
            Stretch: 1.0,
            Heat: 0,
            Soft: Shape.SoftBias,
            Mode: 2,
            Shape
        })
    }

    EmitCrystalInLayer(Vessel, MinT, MaxT, Color = [0.85, 0.94, 1.0], Scale = 1.0, FloatUp = false) {
        if (!Vessel || Vessel.IsDestroyed || this.Crystals.length > 360) return
        const Span = Math.max(0.01, MaxT - MinT)
        const T = Math.min(0.90, Math.max(0.03, MinT + Math.random() * Span))
        const MaxR = Math.max(0.012, Vessel.RadiusAt(T) - 0.025)
        const Ang = Math.random() * Math.PI * 2
        const Rad = Math.sqrt(Math.random()) * MaxR
        const Shape = this.CreateProceduralShape("Crystal")
        const Size = (0.011 + this.HashSeed(Shape.Seed * 19) * 0.015) * Scale
        const Life = 1.4 + this.HashSeed(Shape.Seed * 31) * 1.8
        this.Crystals.push({
            VesselId: Vessel.Id,
            X: Math.cos(Ang) * Rad,
            Y: T * Vessel.Height,
            Z: Math.sin(Ang) * Rad,
            Vx: (Math.random() - 0.5) * 0.04,
            Vy: FloatUp ? (0.05 + Math.random() * 0.10) : -(0.06 + Math.random() * 0.12),
            Vz: (Math.random() - 0.5) * 0.04,
            Radius: Size * 0.45,
            TargetRadius: Size,
            Life,
            MaxLife: Life,
            FloatUp,
            Color: [Color[0], Color[1], Color[2]],
            Soft: Shape.SoftBias,
            Shape
        })
    }

    EmitSurfaceVapour(Vessel, SurfaceT, Color = [0.92, 0.95, 0.99], Scale = 1.0, Density = 0.6) {
        if (!Vessel || Vessel.IsDestroyed || this.Vapour.length > 420) return
        const Shape = this.CreateProceduralShape("Vapour")
        const InnerR = Math.max(0.015, Vessel.RadiusAt(SurfaceT) - 0.026)
        const RawR = (0.036 + this.HashSeed(Shape.Seed * 37) * 0.044) * Scale
        const SafeR = Math.min(RawR, InnerR * 0.72)
        const MaxCenterR = Math.max(0.002, InnerR - SafeR * 0.85)
        const Ang = Math.random() * Math.PI * 2
        const Rad = Math.sqrt(Math.random()) * MaxCenterR
        const Life = 1.25 + this.HashSeed(Shape.Seed * 19) * 1.3
        const Heavy = Density > 1.4
        const SpawnY = Math.min(Vessel.Height * 0.94, SurfaceT * Vessel.Height + SafeR * 0.72)
        this.Vapour.push({
            VesselId: Vessel.Id,
            X: Math.cos(Ang) * Rad,
            Y: SpawnY,
            Z: Math.sin(Ang) * Rad,
            Vx: (Math.random() - 0.5) * 0.07,
            Vy: Heavy ? (0.05 + Math.random() * 0.09) : (0.28 + Math.random() * 0.38),
            Vz: (Math.random() - 0.5) * 0.07,
            Radius: SafeR,
            Life,
            MaxLife: Life,
            Color: [Color[0], Color[1], Color[2]],
            Density,
            Soft: Heavy ? 0.82 : Shape.SoftBias,
            Heat: 0.0,
            Mode: 0,
            Shape
        })
    }

    EmitSpark(VesselId, X, Y, Z) {
        if (this.Sparks.length > 300) return
        const Shape = this.CreateProceduralShape("Spark")
        const Speed = 1.3 + this.HashSeed(Shape.Seed * 41) * 2.6
        const Angle = Shape.PhaseA
        const Life = 0.36 + this.HashSeed(Shape.Seed * 43) * 0.50
        this.Sparks.push({
            VesselId, X, Y, Z,
            Vx: Math.cos(Angle) * Speed * 0.55,
            Vy: 1.85 + Math.random() * 2.8,
            Vz: Math.sin(Angle) * Speed * 0.55,
            Size: 0.019 + this.HashSeed(Shape.Seed * 53) * 0.022,
            Life,
            MaxLife: Life,
            Heat: 1.0,
            Color: [1.0, 0.58, 0.14],
            Soft: Shape.SoftBias,
            Mode: 0,
            Shape
        })
    }

    EmitFlame(VesselId, X, Y, Z, Blue = false, Scale = 1, Tint = null) {
        if (this.Flames.length > 260) return
        const Shape = this.CreateProceduralShape("Flame")
        const Life = 0.36 + this.HashSeed(Shape.Seed * 59) * 0.32
        this.Flames.push({
            VesselId,
            X, Y, Z,
            Vx: (Math.random() - 0.5) * 0.12,
            Vy: 0.56 + Math.random() * 0.70,
            Vz: (Math.random() - 0.5) * 0.12,
            Radius: (0.056 + this.HashSeed(Shape.Seed * 61) * 0.048) * Scale,
            Life,
            MaxLife: Life,
            Blue,
            Heat: Blue ? 0.25 : 0.92,
            Tint,
            Shape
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
        const Vessel = VesselId !== -1 ? this.VesselMap.get(VesselId) : null
        const N = 2 + (Math.random() < Strength * 0.7 ? 1 : 0)
        for (let I = 0; I < N; I++) {
            const Shape = this.CreateProceduralShape("Smoke")
            const Life = 1.65 + this.HashSeed(Shape.Seed * 67) * 2.0
            const OffsetAng = Shape.PhaseA + I * 2.094
            let SafeR = (VesselId === -1 ? 0.062 : 0.042) + this.HashSeed(Shape.Seed * 79) * 0.052
            let Px = X + Math.cos(OffsetAng) * (VesselId === -1 ? 0.045 : 0.018)
            let Py = Y + Math.random() * 0.035
            let Pz = Z + Math.sin(OffsetAng) * (VesselId === -1 ? 0.045 : 0.018)
            if (Vessel && !Vessel.IsDestroyed) {
                const Layout = Vessel.GetLayerLayout()
                const FloorY = this.VesselGasFloor(Vessel, Layout)
                const InnerR = this.RadiusAtUnscaled(Vessel, Py)
                SafeR = Math.min(SafeR, InnerR * 0.72)
                Py = Math.max(Py, FloorY + SafeR * 0.68)
                const MaxC = Math.max(0.002, InnerR - SafeR * 0.85)
                const H = Math.hypot(Px, Pz)
                if (H > MaxC && H > 1e-5) {
                    Px = (Px / H) * MaxC
                    Pz = (Pz / H) * MaxC
                }
            }
            this.Smoke.push({
                VesselId,
                X: Px,
                Y: Py,
                Z: Pz,
                Vx: (Math.random() - 0.5) * 0.11,
                Vy: 0.29 + Math.random() * 0.40,
                Vz: (Math.random() - 0.5) * 0.11,
                Radius: SafeR,
                Life,
                MaxLife: Life,
                Color: [Color[0], Color[1], Color[2]],
                Soft: Shape.SoftBias,
                Heat: 0.0,
                Mode: 0,
                Shape
            })
        }
    }

    EmitVapour(VesselId, X, Y, Z, Color = [0.92, 0.95, 0.99], Scale = 1.0, Density = 0.6) {
        if (this.Vapour.length > 420) return
        const Shape = this.CreateProceduralShape("Vapour")
        const Life = 1.05 + this.HashSeed(Shape.Seed * 83) * 1.2
        const Heavy = Density > 1.4
        let SafeR = (0.040 + this.HashSeed(Shape.Seed * 89) * 0.048) * Scale
        let Px = X + Math.cos(Shape.PhaseA) * 0.014
        let Py = Y
        let Pz = Z + Math.sin(Shape.PhaseA) * 0.014
        if (VesselId !== -1) {
            const Vessel = this.VesselMap.get(VesselId)
            if (Vessel && !Vessel.IsDestroyed) {
                const Layout = Vessel.GetLayerLayout()
                const FloorY = this.VesselGasFloor(Vessel, Layout)
                const InnerR = this.RadiusAtUnscaled(Vessel, Py)
                SafeR = Math.min(SafeR, InnerR * 0.72)
                Py = Math.max(Py, FloorY + SafeR * 0.68)
                const MaxC = Math.max(0.002, InnerR - SafeR * 0.85)
                const H = Math.hypot(Px, Pz)
                if (H > MaxC && H > 1e-5) {
                    Px = (Px / H) * MaxC
                    Pz = (Pz / H) * MaxC
                }
            }
        }
        this.Vapour.push({
            VesselId,
            X: Px,
            Y: Py,
            Z: Pz,
            Vx: (Math.random() - 0.5) * 0.08,
            Vy: Heavy ? (0.04 + Math.random() * 0.10) : (0.32 + Math.random() * 0.45),
            Vz: (Math.random() - 0.5) * 0.08,
            Radius: SafeR,
            Life,
            MaxLife: Life,
            Color: [Color[0], Color[1], Color[2]],
            Density,
            Soft: Heavy ? 0.82 : Shape.SoftBias,
            Heat: 0.0,
            Mode: 0,
            Shape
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
                    Vessel.Position[1] + Vessel.EffectiveHeight + 0.06,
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
        const Shape = this.CreateProceduralShape(IsSolid ? "SolidGrain" : "LiquidDrop")
        const Life = 0.78 + this.HashSeed(Shape.Seed * 101) * 0.68
        this.PourDrops.push({
            X, Y, Z, Vx, Vy, Vz,
            Radius: IsSolid ? 0.034 + this.HashSeed(Shape.Seed * 103) * 0.030 : 0.023 + this.HashSeed(Shape.Seed * 107) * 0.022,
            Life,
            MaxLife: Life,
            Color,
            Soft: Shape.SoftBias,
            Heat: 0,
            Mode: 0,
            IsSolid,
            MeshKind: IsSolid ? "Grain" : null,
            Variant: IsSolid ? globalThis.ParticleKinds.RandomVariant("Grain") : 0,
            Phase: Math.random(),
            Shape
        })
    }

    EmitValveDrop(X, Y, Z, Color, Radius, Packet, DestId, KillY) {
        const Shape = this.CreateProceduralShape("LiquidDrop")
        const Life = 2.5
        this.PourDrops.push({
            X, Y, Z,
            Vx: 0, Vy: -0.12, Vz: 0,
            Radius,
            Life,
            MaxLife: Life,
            Color,
            Soft: 0.88,
            Heat: 0,
            Mode: 2,
            IsSolid: false,
            Packet,
            DestId,
            KillY,
            Shape
        })
    }

    EmitBurst(X, Y, Z, Power = 1, Color = [1.0, 0.55, 0.15]) {
        this.EmitFlash(X, Y, Z, [Math.min(1, Color[0] + 0.35), Math.min(1, Color[1] + 0.35), Math.min(1, Color[2] + 0.25)], 8.5 * Power, 11.0)
        const Sparks = Math.floor(18 * Power)
        const Smoke = Math.floor(12 * Power)
        const GoldenAngle = 2.39996323
        for (let I = 0; I < Sparks; I++) {
            const Shape = this.CreateProceduralShape("Spark")
            const A = I * GoldenAngle + Shape.PhaseA * 0.25
            const Sp = (2.7 + this.HashSeed(Shape.Seed * 109) * 5.4) * Power
            const Life = 0.45 + this.HashSeed(Shape.Seed * 113) * 0.65
            this.Sparks.push({
                VesselId: -1,
                X: X + Math.cos(A) * 0.035,
                Y: Y + Math.random() * 0.05,
                Z: Z + Math.sin(A) * 0.035,
                Vx: Math.cos(A) * Sp,
                Vy: 2.5 + Math.random() * 4.6 * Power,
                Vz: Math.sin(A) * Sp,
                Size: 0.03 + this.HashSeed(Shape.Seed * 127) * 0.035,
                Life,
                MaxLife: Life,
                Heat: 1.0,
                Color: [Color[0], Color[1] * (0.72 + Math.random() * 0.28), Color[2] * Math.random() * 0.38],
                Soft: Shape.SoftBias,
                Mode: 0,
                Shape
            })
        }
        for (let I = 0; I < Smoke; I++) {
            const A = I * GoldenAngle
            const R = 0.06 * Math.sqrt((I + 0.5) / Math.max(1, Smoke))
            this.EmitSmoke(
                X + Math.cos(A) * R,
                Y + Math.random() * 0.08,
                Z + Math.sin(A) * R,
                [0.35 + Math.random() * 0.18, 0.35 + Math.random() * 0.14, 0.38 + Math.random() * 0.14],
                Power,
                -1
            )
        }
    }

    EmitPourStream(From, To, Color, IsSolid, IsGas, Dt) {
        const Count = IsGas ? 6 : IsSolid ? 8 : 10
        for (let I = 0; I < Count; I++) {
            const T = (I + Math.random() * 0.85) / Count
            const Spiral = T * Math.PI * 3.0 + I
            const RadialJitter = 0.022
            const X = From[0] + (To[0] - From[0]) * T + Math.cos(Spiral) * RadialJitter
            const Y = From[1] + (To[1] - From[1]) * T + Math.random() * 0.03
            const Z = From[2] + (To[2] - From[2]) * T + Math.sin(Spiral) * RadialJitter
            if (IsGas) {
                this.EmitSmoke(X, Y, Z, Color.map(V => V / 255), 1.0, -1)
            } else {
                const Vx = (To[0] - From[0]) * (0.72 + Math.random() * 0.85) + (Math.random() - 0.5) * 0.25
                const Vy = -0.5 - Math.random() * 1.25
                const Vz = (To[2] - From[2]) * (0.72 + Math.random() * 0.85) + (Math.random() - 0.5) * 0.25
                this.EmitPourDrop(X, Y, Z, Vx, Vy, Vz, Color.map(V => V / 255), IsSolid)
            }
        }
    }

    RadiusAtUnscaled(Vessel, LocalY) {
        const H = Math.max(0.01, Vessel.Height)
        const T = Math.max(0, Math.min(1, LocalY / H))
        return Math.max(0.015, Vessel.RadiusAt(T) - 0.026)
    }

    RadiusAtWorld(Vessel, LocalWorldY) {
        const H = Math.max(0.01, Vessel.EffectiveHeight)
        const T = Math.max(0, Math.min(1, LocalWorldY / H))
        return Math.max(0.02, Vessel.RadiusAt(T) * Vessel.EffectiveScaleX)
    }

    VesselGasFloor(Vessel, Layout) {
        const BaseFloor = (Layout?.SurfaceTopT ?? Math.max(Layout?.SolidTopT ?? 0.03, Layout?.HasLiquid ? Layout.LiquidTopT : 0.03)) * Vessel.Height
        return Math.max(0.03 * Vessel.Height, BaseFloor)
    }

    CollideLocal(Vessel, P, MaxYFrac = 0.98) {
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
        const MaxR = this.RadiusAtUnscaled(Vessel, P.Y)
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

    DeflectWorldGas(P) {
        const RPad = (P.Radius || 0.05) * 0.92
        for (const V of this.Physics.Vessels) {
            if (V.IsDestroyed) continue
            const Lx = P.X - V.Position[0]
            const Ly = P.Y - V.Position[1]
            const Lz = P.Z - V.Position[2]
            const ExtraH = V.HasBalloon ? (0.24 + V.BalloonInflation * 0.56) : V.Sealed ? 0.14 : RPad * 0.7
            if (Ly < -RPad || Ly > V.EffectiveHeight + ExtraH) continue
            let OuterR = 0
            if (Ly <= V.EffectiveHeight) {
                OuterR = this.RadiusAtWorld(V, Math.max(0, Ly)) + RPad
            } else if (V.HasBalloon) {
                OuterR = (0.10 + V.BalloonInflation * 0.26) * V.EffectiveScaleX + RPad
            } else if (V.Sealed) {
                OuterR = V.EffectiveNeckRadius * 1.12 + RPad * 0.6
            } else {
                OuterR = V.EffectiveTopRadius + RPad
            }
            const Horiz = Math.hypot(Lx, Lz)
            if (Horiz < OuterR && OuterR > 0.01) {
                if (!V.Sealed && !V.HasBalloon && Ly > V.EffectiveHeight * 0.86) {
                    const TopCap = V.Position[1] + V.EffectiveHeight + RPad * 0.72
                    if (P.Y < TopCap) P.Y = TopCap
                    P.Vy = Math.max(0.02, P.Vy * 0.4)
                } else {
                    const Nx = Horiz > 1e-4 ? Lx / Horiz : 1
                    const Nz = Horiz > 1e-4 ? Lz / Horiz : 0
                    P.X = V.Position[0] + Nx * OuterR
                    P.Z = V.Position[2] + Nz * OuterR
                    const Vn = P.Vx * Nx + P.Vz * Nz
                    if (Vn < 0) {
                        P.Vx -= Vn * Nx * 1.2
                        P.Vz -= Vn * Nz * 1.2
                    }
                    P.Vx *= 0.65
                    P.Vz *= 0.65
                }
            }
        }
        const FloorPad = RPad * 0.65
        if (P.Y < FloorPad) {
            P.Y = FloorPad
            P.Vy = Math.max(0, Math.abs(P.Vy) * 0.12)
            P.Vx += (Math.random() - 0.5) * 0.08
            P.Vz += (Math.random() - 0.5) * 0.08
        }
    }

    StepVesselConfinedGas(P, Vessel, Layout, Dt) {
        const IsSealed = Vessel.Sealed || Vessel.HasBalloon
        const CeilingY = IsSealed ? Vessel.Height * 0.90 : Vessel.Height * 0.96
        const FloorY = this.VesselGasFloor(Vessel, Layout)
        const InnerAtY = this.RadiusAtUnscaled(Vessel, P.Y)
        const SafeR = Math.min(P.Radius, Math.max(0.012, InnerAtY * 0.78))
        const MinY = Math.min(CeilingY - 0.01, FloorY + SafeR * 0.65)

        if (P.Y < MinY) {
            P.Y = MinY
            P.Vy = Math.max(0, P.Vy * 0.15)
        }

        if (IsSealed) {
            if (P.Y >= CeilingY - SafeR * 0.45) {
                P.Y = CeilingY - SafeR * 0.45
                P.Vy = -Math.abs(P.Vy) * 0.35 - 0.04
                P.Vx += (Math.random() - 0.5) * 0.20
                P.Vz += (Math.random() - 0.5) * 0.20
            }
        } else if (P.Y >= CeilingY) {
            const Mat4 = globalThis.Mat4
            Mat4.ComposeVessel(this.TmpModel, Vessel.Position, Vessel.Tilt, Vessel.EffectiveHeight * 0.45, Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
            const Wp = Mat4.TransformPoint(this.TmpModel, P.X, P.Y, P.Z)
            P.VesselId = -1
            P.X = Wp[0]
            P.Y = Math.max(Vessel.Position[1] + Vessel.EffectiveHeight + SafeR * 0.65, Wp[1])
            P.Z = Wp[2]
            P.Vx *= Vessel.EffectiveScaleX
            P.Vy *= Vessel.EffectiveScaleY
            P.Vz *= Vessel.EffectiveScaleX
            return
        }

        const MaxR = Math.max(0.002, InnerAtY - SafeR * 0.85)
        const Horiz = Math.hypot(P.X, P.Z)
        if (Horiz > MaxR && Horiz > 1e-5) {
            const S = MaxR / Horiz
            P.X *= S
            P.Z *= S
            const Nx = P.X / Math.max(MaxR, 1e-5)
            const Nz = P.Z / Math.max(MaxR, 1e-5)
            const Vn = P.Vx * Nx + P.Vz * Nz
            if (Vn > 0) {
                P.Vx -= Vn * Nx * 1.4
                P.Vz -= Vn * Nz * 1.4
            }
            P.Vx *= 0.65
            P.Vz *= 0.65
        }
    }

    CollideWorldDrop(D, Dt) {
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
            const MaxR = this.RadiusAtWorld(V, Math.max(0, Ly)) * 0.94 + 0.04
            const Horiz = Math.hypot(Lx, Lz)
            if (Horiz < MaxR && Ly > 0 && Ly < V.EffectiveHeight) {
                const Sx = Math.max(0.1, V.EffectiveScaleX)
                const Sy = Math.max(0.1, V.EffectiveScaleY)
                const Local = { X: Lx / Sx, Y: Ly / Sy, Z: Lz / Sx, Vx: D.Vx / Sx, Vy: D.Vy / Sy, Vz: D.Vz / Sx, IsSolid: D.IsSolid }
                this.CollideLocal(V, Local)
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
        const Time = this.Physics.Time || 0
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
            const Shape = B.Shape || this.CreateProceduralShape("Bubble")
            B.Wobble += Dt * (8.5 + Shape.CurlRate)
            const Turb = this.ComputeLocalTurbulence(Shape, Time, 2.2)
            B.Vx += (Math.sin(B.Wobble * 1.7) * 0.16 + Turb[0]) * Dt
            B.Vz += (Math.cos(B.Wobble * 1.3) * 0.16 + Turb[2]) * Dt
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
            this.CollideLocal(Vessel, B)
            if (B.Y >= LiquidTopY - 0.008) {
                const SurfR = Math.max(0.02, Vessel.RadiusAt(Layout.LiquidTopT) - 0.016)
                Vessel.AddRipple(B.X / SurfR, B.Z / SurfR, Math.min(0.018, B.Radius * 0.52), Time)
                if (Vessel.Temperature > 62 && !Vessel.Sealed && !Vessel.HasBalloon && Math.random() < 0.35) {
                    this.EmitVapour(Vessel.Id, B.X, LiquidTopY + 0.012, B.Z, B.Color, 0.55, 0.6)
                }
                this.Bubbles.splice(I, 1)
                continue
            }
            if (B.Life <= 0) this.Bubbles.splice(I, 1)
        }

        for (let I = this.Crystals.length - 1; I >= 0; I--) {
            const C = this.Crystals[I]
            const Vessel = Map.get(C.VesselId)
            const Layout = this.LayoutCache.get(C.VesselId)
            if (!Vessel || Vessel.IsDestroyed || !Layout || !Layout.HasLiquid) {
                this.Crystals.splice(I, 1)
                continue
            }
            const LiquidTopY = Layout.LiquidTopT * Vessel.Height
            const SolidFloorY = Math.max(0.028, Layout.SolidTopT) * Vessel.Height
            const Shape = C.Shape || this.CreateProceduralShape("Crystal")
            const Turb = this.ComputeLocalTurbulence(Shape, Time, 0.65)
            C.Vx += Turb[0] * Dt
            C.Vz += Turb[2] * Dt
            const TargetVy = C.FloatUp ? 0.07 : -0.10
            C.Vy += (TargetVy - C.Vy) * Math.min(1, Dt * 2.5)
            C.X += C.Vx * Dt
            C.Y += C.Vy * Dt
            C.Z += C.Vz * Dt
            if (Math.abs(Vessel.SwirlOmega) > 0.05) {
                const Ang = Vessel.SwirlOmega * 0.45 * Dt
                const Cos = Math.cos(Ang)
                const Sin = Math.sin(Ang)
                const Rx = C.X * Cos - C.Z * Sin
                const Rz = C.X * Sin + C.Z * Cos
                C.X = Rx
                C.Z = Rz
            }
            C.Vx *= (1 - 2.4 * Dt)
            C.Vz *= (1 - 2.4 * Dt)
            C.Radius += (C.TargetRadius - C.Radius) * Math.min(1, Dt * 3.8)
            C.Life -= Dt * 0.45
            if (C.Y < SolidFloorY + 0.008) {
                C.Y = SolidFloorY + 0.008
                C.Vy = 0
                if (!C.FloatUp) C.Life -= Dt * 0.8
            }
            if (C.Y > LiquidTopY - 0.01) {
                C.Y = LiquidTopY - 0.01
                C.Vy = 0
                if (C.FloatUp) C.Life -= Dt * 0.45
            }
            this.CollideLocal(Vessel, C)
            if (C.Life <= 0) this.Crystals.splice(I, 1)
        }

        for (let I = this.Sparks.length - 1; I >= 0; I--) {
            const S = this.Sparks[I]
            const Vessel = Map.get(S.VesselId)
            const Shape = S.Shape || this.CreateProceduralShape("Spark")
            const Turb = this.ComputeLocalTurbulence(Shape, Time, 1.4)
            S.Vy -= 11.5 * Dt
            S.Vx = S.Vx * (1 - 1.4 * Dt) + Turb[0] * Dt
            S.Vz = S.Vz * (1 - 1.4 * Dt) + Turb[2] * Dt
            S.X += S.Vx * Dt
            S.Y += S.Vy * Dt
            S.Z += S.Vz * Dt
            S.Life -= Dt
            S.Heat = Math.max(0, S.Heat - Dt * 1.3)
            if (Vessel && !Vessel.IsDestroyed) this.CollideLocal(Vessel, S)
            if (S.Y < 0.02) { S.Y = 0.02; S.Vy *= -0.2; S.Life -= Dt }
            if (S.Life <= 0) this.Sparks.splice(I, 1)
        }

        for (let I = this.Flames.length - 1; I >= 0; I--) {
            const F = this.Flames[I]
            if (F.VesselId !== -1) {
                const Vessel = Map.get(F.VesselId)
                if (!Vessel || Vessel.IsDestroyed) { this.Flames.splice(I, 1); continue }
            }
            const Shape = F.Shape || this.CreateProceduralShape("Flame")
            const Turb = this.ComputeLocalTurbulence(Shape, Time, 2.8)
            F.Vx += (Turb[0] + (Math.random() - 0.5) * 0.45) * Dt
            F.Vz += (Turb[2] + (Math.random() - 0.5) * 0.45) * Dt
            F.Vy += (0.8 + Turb[1]) * Dt
            F.X += F.Vx * Dt
            F.Y += F.Vy * Dt
            F.Z += F.Vz * Dt
            F.Radius *= (1 - 0.9 * Dt)
            F.Life -= Dt
            if (F.Life <= 0) this.Flames.splice(I, 1)
        }

        for (let I = this.Foam.length - 1; I >= 0; I--) {
            const F = this.Foam[I]
            F.Life -= Dt
            if (F.Life <= 0) {
                this.Foam.splice(I, 1)
                continue
            }
            if (F.Grounded) {
                F.X += F.Vx * Dt
                F.Z += F.Vz * Dt
                const Damp = Math.max(0, 1 - 5.2 * Dt)
                F.Vx *= Damp
                F.Vz *= Damp
                continue
            }
            F.Vy -= 2.8 * Dt
            const Drag = Math.max(0, 1 - 2.6 * Dt)
            F.Vx *= Drag
            F.Vz *= Drag
            F.X += F.Vx * Dt
            F.Y += F.Vy * Dt
            F.Z += F.Vz * Dt
            for (const V of this.Physics.Vessels) {
                if (V.IsDestroyed) continue
                const Ly = F.Y - V.Position[1]
                if (Ly < 0 || Ly > V.EffectiveHeight + 0.06) continue
                const Lx = F.X - V.Position[0]
                const Lz = F.Z - V.Position[2]
                const Reach = this.RadiusAtWorld(V, Math.min(V.EffectiveHeight, Ly)) + F.Radius * 0.72
                const H = Math.hypot(Lx, Lz)
                if (H >= Reach) continue
                const Nx = H > 1e-4 ? Lx / H : 1
                const Nz = H > 1e-4 ? Lz / H : 0
                F.X = V.Position[0] + Nx * Reach
                F.Z = V.Position[2] + Nz * Reach
                F.Vx = F.Vx * 0.35 + Nx * 0.24
                F.Vz = F.Vz * 0.35 + Nz * 0.24
                F.Vy = Math.max(-0.55, F.Vy * Math.max(0, 1 - 4.5 * Dt))
            }
            const Rest = F.Radius * 0.66
            if (F.Y < Rest) {
                F.Y = Rest
                F.Vx *= 0.45
                F.Vz *= 0.45
                F.Vy = 0
                F.Grounded = true
            }
        }

        for (let I = this.Piles.length - 1; I >= 0; I--) {
            const P = this.Piles[I]
            P.Life -= Dt
            if (P.Life <= 0) {
                this.Piles.splice(I, 1)
                continue
            }
            const Rest = P.Size * 0.5
            if (!P.Grounded) {
                P.Vy -= 9.8 * Dt
                P.Vx *= 1 - 0.4 * Dt
                P.Vz *= 1 - 0.4 * Dt
                P.X += P.Vx * Dt
                P.Y += P.Vy * Dt
                P.Z += P.Vz * Dt
                if (P.Y < Rest) {
                    P.Y = Rest
                    if (P.Vy < -0.8) {
                        P.Vy = -P.Vy * 0.2
                        P.Vx *= 0.5
                        P.Vz *= 0.5
                    } else {
                        P.Vy = 0
                        P.Grounded = true
                    }
                }
            } else {
                const Drag = Math.max(0, 1 - 8 * Dt)
                P.Vx *= Drag
                P.Vz *= Drag
                P.X += P.Vx * Dt
                P.Z += P.Vz * Dt
                P.Y = Rest
            }
        }

        for (let I = this.Shards.length - 1; I >= 0; I--) {
            const S = this.Shards[I]
            S.Life -= Dt
            if (S.Life <= 0) {
                this.Shards.splice(I, 1)
                continue
            }
            const Rest = S.Size * 0.08 + 0.012
            if (!S.Grounded) {
                S.Vy -= 9.8 * Dt
                S.Vx *= 1 - 0.15 * Dt
                S.Vz *= 1 - 0.15 * Dt
                S.X += S.Vx * Dt
                S.Y += S.Vy * Dt
                S.Z += S.Vz * Dt
                S.Tilt += S.TiltV * Dt
                S.Spin += S.SpinV * Dt
                S.Yaw += S.YawV * Dt
                if (S.Y < Rest) {
                    S.Y = Rest
                    if (S.Vy < -0.9) {
                        S.Vy = -S.Vy * 0.25
                        S.Vx *= 0.55
                        S.Vz *= 0.55
                        S.TiltV *= 0.4
                        S.SpinV *= 0.4
                        S.YawV *= 0.5
                    } else {
                        S.Vy = 0
                        S.Grounded = true
                    }
                }
            } else {
                const K = Math.min(1, Dt * 11)
                const Drag = Math.max(0, 1 - 4 * Dt)
                S.Vx *= Drag
                S.Vz *= Drag
                S.X += S.Vx * Dt
                S.Z += S.Vz * Dt
                S.Y = Rest
                S.Tilt += (Math.round(S.Tilt / Math.PI) * Math.PI - S.Tilt) * K
                S.Spin += (Math.round(S.Spin / Math.PI) * Math.PI - S.Spin) * K
                S.YawV *= Math.max(0, 1 - 4 * Dt)
                S.Yaw += S.YawV * Dt
            }
        }

        for (let I = this.Flashes.length - 1; I >= 0; I--) {
            const Fl = this.Flashes[I]
            Fl.Life -= Dt
            if (Fl.Life <= 0) this.Flashes.splice(I, 1)
        }

        for (let I = this.Smoke.length - 1; I >= 0; I--) {
            const S = this.Smoke[I]
            const Shape = S.Shape || this.CreateProceduralShape("Smoke")
            const Turb = this.ComputeLocalTurbulence(Shape, Time, 1.5)
            S.Vx += (Turb[0] + (Math.random() - 0.5) * 0.14) * Dt
            S.Vz += (Turb[2] + (Math.random() - 0.5) * 0.14) * Dt
            S.Vy += (0.20 + Turb[1] * 0.4) * Dt
            S.X += S.Vx * Dt
            S.Y += S.Vy * Dt
            S.Z += S.Vz * Dt
            if (S.VesselId === -1) S.Radius += Dt * 0.045
            S.Vx *= (1 - 0.45 * Dt)
            S.Vz *= (1 - 0.45 * Dt)
            S.Life -= Dt * 0.45
            if (S.VesselId !== -1) {
                const Vessel = Map.get(S.VesselId)
                const Layout = this.LayoutCache.get(S.VesselId)
                if (!Vessel || Vessel.IsDestroyed) { this.Smoke.splice(I, 1); continue }
                this.StepVesselConfinedGas(S, Vessel, Layout, Dt)
            } else {
                this.DeflectWorldGas(S)
            }
            if (S.Life <= 0 || S.Y > 5) this.Smoke.splice(I, 1)
        }

        for (let I = this.Vapour.length - 1; I >= 0; I--) {
            const Vp = this.Vapour[I]
            const Vessel = Vp.VesselId !== -1 ? Map.get(Vp.VesselId) : null
            const Layout = Vp.VesselId !== -1 ? this.LayoutCache.get(Vp.VesselId) : null
            const Heavy = (Vp.Density ?? 0.6) > 1.4
            const Shape = Vp.Shape || this.CreateProceduralShape("Vapour")
            const Turb = this.ComputeLocalTurbulence(Shape, Time, 1.0)
            Vp.Vx += (Turb[0] + (Math.random() - 0.5) * 0.08) * Dt
            Vp.Vz += (Turb[2] + (Math.random() - 0.5) * 0.08) * Dt
            Vp.Vy += (Heavy ? -0.14 : 0.28) * Dt
            Vp.X += Vp.Vx * Dt
            Vp.Y += Vp.Vy * Dt
            Vp.Z += Vp.Vz * Dt
            if (Vp.VesselId === -1) Vp.Radius += Dt * 0.04
            Vp.Vx *= (1 - 0.45 * Dt)
            Vp.Vz *= (1 - 0.45 * Dt)
            Vp.Life -= Dt * (Heavy ? 0.42 : 0.55)
            if (Vp.VesselId !== -1) {
                if (!Vessel || Vessel.IsDestroyed) { this.Vapour.splice(I, 1); continue }
                this.StepVesselConfinedGas(Vp, Vessel, Layout, Dt)
            } else {
                this.DeflectWorldGas(Vp)
            }
            if (Vp.Life <= 0 || Vp.Y > 6) this.Vapour.splice(I, 1)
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
            this.CollideWorldDrop(D, Dt)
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
        const Time = this.Physics.Time || 0
        const Mat4 = globalThis.Mat4
        Mat4.ComposeVessel(this.TmpModel, Vessel.Position, Vessel.Tilt, Vessel.EffectiveHeight * 0.45, Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
        const ScaleRad = Math.min(Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
        for (const B of this.Bubbles) {
            if (B.VesselId !== Vessel.Id) continue
            if (Count >= Max) break
            const Wp = Mat4.TransformPoint(this.TmpModel, B.X, B.Y, B.Z)
            const Life = Math.max(0, B.Life / (B.MaxLife || 1))
            const Shape = B.Shape || this.CreateProceduralShape("Bubble")
            const Speed = Math.hypot(B.Vx, B.Vy, B.Vz)
            const ProcRad = this.EvaluateProceduralRadius(Shape, B.Radius * ScaleRad * (0.85 + 0.15 * (1 - Life)), Life, Speed, Time)
            const ProcSoft = this.EvaluateProceduralSoftness(Shape, B.Soft ?? 0.25, Life)
            const Base = Count * 12
            Out[Base] = Wp[0]
            Out[Base + 1] = Wp[1]
            Out[Base + 2] = Wp[2]
            Out[Base + 3] = ProcRad
            Out[Base + 4] = B.Color[0]
            Out[Base + 5] = B.Color[1]
            Out[Base + 6] = B.Color[2]
            Out[Base + 7] = Math.min(1, Life * 2.5)
            Out[Base + 8] = ProcSoft
            Out[Base + 9] = 2
            Out[Base + 10] = 0
            Out[Base + 11] = 1 - Life
            Count++
        }
        for (const C of this.Crystals) {
            if (C.VesselId !== Vessel.Id) continue
            if (Count >= Max) break
            const Wp = Mat4.TransformPoint(this.TmpModel, C.X, C.Y, C.Z)
            const Life = Math.max(0, C.Life / (C.MaxLife || 1))
            const Shape = C.Shape || this.CreateProceduralShape("Crystal")
            const Speed = Math.hypot(C.Vx, C.Vy, C.Vz)
            const ProcRad = this.EvaluateProceduralRadius(Shape, C.Radius * ScaleRad, Life, Speed, Time)
            const Base = Count * 12
            Out[Base] = Wp[0]
            Out[Base + 1] = Wp[1]
            Out[Base + 2] = Wp[2]
            Out[Base + 3] = ProcRad
            Out[Base + 4] = C.Color[0]
            Out[Base + 5] = C.Color[1]
            Out[Base + 6] = C.Color[2]
            Out[Base + 7] = Math.min(1, Life * 2.2)
            Out[Base + 8] = C.Soft ?? 0.2
            Out[Base + 9] = 1
            Out[Base + 10] = 0
            Out[Base + 11] = Shape.PhaseA / (Math.PI * 2)
            Count++
        }
        return Count
    }

    CollectVesselInternalEffects(Vessel, Out, Max = 256) {
        let Count = 0
        const Time = this.Physics.Time || 0
        const Mat4 = globalThis.Mat4
        Mat4.ComposeVessel(this.TmpModel, Vessel.Position, Vessel.Tilt, Vessel.EffectiveHeight * 0.45, Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
        const ScaleRad = Math.min(Vessel.EffectiveScaleX, Vessel.EffectiveScaleY)
        const Push = (Wx, Wy, Wz, Rad, R, G, B, Soft, Heat, LifeFrac, Mode = 0, Shape = null, Speed = 0) => {
            if (Count >= Max) return
            const ActiveShape = Shape || this.CreateProceduralShape("Smoke")
            const ProcRad = this.EvaluateProceduralRadius(ActiveShape, Rad, LifeFrac, Speed, Time)
            const ProcSoft = this.EvaluateProceduralSoftness(ActiveShape, Soft, LifeFrac)
            const Base = Count * 12
            Out[Base] = Wx
            Out[Base + 1] = Wy
            Out[Base + 2] = Wz
            Out[Base + 3] = ProcRad
            Out[Base + 4] = R
            Out[Base + 5] = G
            Out[Base + 6] = B
            Out[Base + 7] = Math.max(0.04, ProcSoft * (0.35 + LifeFrac * 0.65))
            Out[Base + 8] = ProcSoft
            Out[Base + 9] = Mode
            Out[Base + 10] = Heat
            Out[Base + 11] = 1 - LifeFrac
            Count++
        }
        for (const Vp of this.Vapour) {
            if (Vp.VesselId !== Vessel.Id) continue
            const Wp = Mat4.TransformPoint(this.TmpModel, Vp.X, Vp.Y, Vp.Z)
            const Life = Math.max(0, Vp.Life / (Vp.MaxLife || 1))
            const Speed = Math.hypot(Vp.Vx, Vp.Vy, Vp.Vz)
            Push(Wp[0], Wp[1], Wp[2], Vp.Radius * ScaleRad * (0.85 + 0.25 * (1 - Life)), Vp.Color[0], Vp.Color[1], Vp.Color[2], Vp.Soft ?? 0.88, 0, Life, 0, Vp.Shape, Speed)
        }
        for (const S of this.Smoke) {
            if (S.VesselId !== Vessel.Id) continue
            const Wp = Mat4.TransformPoint(this.TmpModel, S.X, S.Y, S.Z)
            const Life = Math.max(0, S.Life / (S.MaxLife || 1))
            const Speed = Math.hypot(S.Vx, S.Vy, S.Vz)
            Push(Wp[0], Wp[1], Wp[2], S.Radius * ScaleRad * (0.75 + 0.30 * (1 - Life)), S.Color[0], S.Color[1], S.Color[2], S.Soft ?? 0.92, 0, Life, 0, S.Shape, Speed)
        }
        for (const F of this.Flames) {
            if (F.VesselId !== Vessel.Id) continue
            const Wp = Mat4.TransformPoint(this.TmpModel, F.X, F.Y, F.Z)
            const Life = Math.max(0, F.Life / (F.MaxLife || 1))
            const Speed = Math.hypot(F.Vx, F.Vy, F.Vz)
            let R = F.Blue ? 0.25 : 1.0
            let G = F.Blue ? 0.5 + 0.2 * Life : 0.35 + 0.5 * Life
            let B = F.Blue ? 1.0 : 0.05 + 0.25 * Life
            if (F.Tint) { R = F.Tint[0]; G = F.Tint[1]; B = F.Tint[2] }
            Push(Wp[0], Wp[1], Wp[2], F.Radius * ScaleRad * (0.5 + 0.7 * Life), R, G, B, 0.7, F.Heat * Life, Life, 0, F.Shape, Speed)
        }
        return Count
    }

    CollectForRender(Out, Max = 640) {
        let Count = 0
        const Time = this.Physics.Time || 0
        const Push = (Wx, Wy, Wz, Rad, R, G, B, Soft, Heat, LifeFrac, Mode, Shape = null, Speed = 0) => {
            if (Count >= Max) return
            const ActiveShape = Shape || this.CreateProceduralShape("Smoke")
            const ProcRad = this.EvaluateProceduralRadius(ActiveShape, Rad, LifeFrac, Speed, Time)
            const ProcSoft = this.EvaluateProceduralSoftness(ActiveShape, Soft, LifeFrac)
            const Base = Count * 12
            Out[Base] = Wx
            Out[Base + 1] = Wy
            Out[Base + 2] = Wz
            Out[Base + 3] = ProcRad
            Out[Base + 4] = R
            Out[Base + 5] = G
            Out[Base + 6] = B
            Out[Base + 7] = Math.max(0.05, ProcSoft * (0.35 + LifeFrac * 0.65))
            Out[Base + 8] = ProcSoft
            Out[Base + 9] = Mode || 0
            Out[Base + 10] = Heat
            Out[Base + 11] = Mode === 6 ? (ActiveShape.PhaseA / 6.2831853) : 1 - LifeFrac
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
            const Speed = Math.hypot(S.Vx, S.Vy, S.Vz)
            Push(Wx, Wy, Wz, (S.Size || 0.04) * (1 - Life * 0.35), 1.0, 0.58 + S.Heat * 0.35, 0.14 + S.Heat * 0.2, S.Soft ?? 0.18, S.Heat, Life, 0, S.Shape, Speed)
        }

        for (const S of this.Smoke) {
            if (S.VesselId !== -1) continue
            const Life = Math.max(0, S.Life / (S.MaxLife || 1))
            const Speed = Math.hypot(S.Vx, S.Vy, S.Vz)
            Push(S.X, S.Y, S.Z, S.Radius * (0.75 + 0.55 * (1 - Life)), S.Color[0], S.Color[1], S.Color[2], S.Soft ?? 0.95, 0, Life, 0, S.Shape, Speed)
        }

        for (const Vp of this.Vapour) {
            if (Vp.VesselId !== -1) continue
            const Life = Math.max(0, Vp.Life / (Vp.MaxLife || 1))
            const Speed = Math.hypot(Vp.Vx, Vp.Vy, Vp.Vz)
            Push(Vp.X, Vp.Y, Vp.Z, Vp.Radius * (0.85 + 0.4 * (1 - Life)), Vp.Color[0], Vp.Color[1], Vp.Color[2], Vp.Soft ?? 0.9, 0, Life, 0, Vp.Shape, Speed)
        }

        for (const F of this.Flames) {
            if (F.VesselId !== -1) continue
            const Life = Math.max(0, F.Life / (F.MaxLife || 1))
            const Speed = Math.hypot(F.Vx, F.Vy, F.Vz)
            let R = F.Blue ? 0.25 : 1.0
            let G = F.Blue ? 0.5 + 0.2 * Life : 0.35 + 0.5 * Life
            let B = F.Blue ? 1.0 : 0.05 + 0.25 * Life
            if (F.Tint) { R = F.Tint[0]; G = F.Tint[1]; B = F.Tint[2] }
            Push(F.X, F.Y, F.Z, F.Radius * (0.5 + 0.7 * Life), R, G, B, 0.7, F.Heat * Life, Life, 0, F.Shape, Speed)
        }

        for (const D of this.PourDrops) {
            if (D.MeshKind) continue
            const Life = Math.max(0, D.Life / (D.MaxLife || 1))
            const Speed = Math.hypot(D.Vx, D.Vy, D.Vz)
            Push(D.X, D.Y, D.Z, D.Radius * (0.75 + 0.35 * Life), D.Color[0], D.Color[1], D.Color[2], D.Soft ?? 0.5, 0, Life, D.Mode || 0, D.Shape, Speed)
        }

        for (const F of this.Foam) {
            if (Count >= Max) break
            const Frac = Math.max(0, F.Life / F.MaxLife)
            let Shrink = Frac < 0.22 ? Frac / 0.22 : 1
            Shrink = Shrink * Shrink * (3 - 2 * Shrink)
            const Grow = Math.min(1, (F.MaxLife - F.Life) / 0.35)
            const Size = F.Radius * Shrink * (0.45 + 0.55 * Grow) * (F.Grounded ? 1.25 : 1)
            if (Size < 0.0005) continue
            const Base = Count * 12
            Out[Base] = F.X
            Out[Base + 1] = F.Y
            Out[Base + 2] = F.Z
            Out[Base + 3] = Size
            Out[Base + 4] = F.R
            Out[Base + 5] = F.G
            Out[Base + 6] = F.B
            Out[Base + 7] = Math.min(1, Shrink * 1.6)
            Out[Base + 8] = 0.5
            Out[Base + 9] = 5
            Out[Base + 10] = F.Tint
            Out[Base + 11] = F.Tint
            Count++
        }

        for (const P of this.Piles) {
            if (P.MeshKind) continue
            if (Count >= Max) break
            const Frac = Math.max(0, P.Life / P.MaxLife)
            let Shrink = Frac < 0.35 ? Frac / 0.35 : 1
            Shrink = Shrink * Shrink * (3 - 2 * Shrink)
            const Size = P.Size * Shrink
            if (Size < 0.0005) continue
            const Base = Count * 12
            Out[Base] = P.X
            Out[Base + 1] = P.Y
            Out[Base + 2] = P.Z
            Out[Base + 3] = Size
            Out[Base + 4] = P.R
            Out[Base + 5] = P.G
            Out[Base + 6] = P.B
            Out[Base + 7] = 1
            Out[Base + 8] = 0.2
            Out[Base + 9] = 6
            Out[Base + 10] = 0
            Out[Base + 11] = P.Phase
            Count++
        }
        return Count
    }

    CollectMeshes(Groups) {
        for (const G of Groups.values()) G.Count = 0
        const Add = (Kind, Variant, X, Y, Z, Rad, Col, Tilt, Spin, YawNorm, Alpha = 1) => {
            const Key = `${Kind}#${Variant}`
            let Group = Groups.get(Key)
            if (!Group) {
                Group = { Kind, Variant, Data: new Float32Array(12 * 768), Count: 0 }
                Groups.set(Key, Group)
            }
            if (Group.Count >= 768) return
            const B = Group.Count * 12
            const D = Group.Data
            D[B] = X
            D[B + 1] = Y
            D[B + 2] = Z
            D[B + 3] = Rad
            D[B + 4] = Col[0]
            D[B + 5] = Col[1]
            D[B + 6] = Col[2]
            D[B + 7] = Alpha
            D[B + 8] = Tilt
            D[B + 9] = 0
            D[B + 10] = Spin
            D[B + 11] = YawNorm
            Group.Count++
        }
        for (const D of this.PourDrops) {
            if (!D.MeshKind) continue
            const Life = Math.max(0, D.Life / (D.MaxLife || 1))
            Add(D.MeshKind, D.Variant, D.X, D.Y, D.Z, D.Radius * (0.75 + 0.35 * Life), D.Color, (D.MaxLife - D.Life) * 6, 0, D.Phase ?? 0, 1)
        }
        for (const P of this.Piles) {
            if (!P.MeshKind) continue
            const Frac = Math.max(0, P.Life / P.MaxLife)
            let Shrink = Frac < 0.35 ? Frac / 0.35 : 1
            Shrink = Shrink * Shrink * (3 - 2 * Shrink)
            const Size = P.Size * Shrink
            if (Size < 0.0005) continue
            Add(P.MeshKind, P.Variant, P.X, P.Y, P.Z, Size, [P.R, P.G, P.B], 0, 0, P.Phase ?? 0, 1)
        }
        for (const S of this.Shards) {
            const Frac = Math.max(0, S.Life / S.MaxLife)
            let Shrink = Frac < 0.35 ? Frac / 0.35 : 1
            Shrink = Shrink * Shrink * (3 - 2 * Shrink)
            const Size = S.Size * Shrink
            if (Size < 0.0005) continue
            const YawNorm = (((S.Yaw / (Math.PI * 2)) % 1) + 1) % 1
            Add("GlassShard", S.Variant ?? 0, S.X, S.Y, S.Z, Size, [0.88, 0.94, 0.98], S.Tilt, S.Spin, YawNorm, Math.min(1, Shrink * 1.5))
        }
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