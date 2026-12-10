const Mat4 = globalThis.Mat4
const GlApi = globalThis.GlApi
const BuildGlassShellMesh = (...A) => globalThis.BuildGlassShellMesh(...A)
const BuildEquipmentMesh = (...A) => globalThis.BuildEquipmentMesh(...A)
const BuildCorkMesh = (...A) => globalThis.BuildCorkMesh(...A)
const BuildBentTubeMesh = (...A) => globalThis.BuildBentTubeMesh(...A)
const BuildUnitCylinderMesh = (...A) => globalThis.BuildUnitCylinderMesh(...A)
const BuildIcosphere = (...A) => globalThis.BuildIcosphere(...A)

function CreateGraduationCanvas(Capacity, MajorCount, HeightForFrac = Frac => Frac * 0.81) {
    const Canvas = document.createElement("canvas")
    Canvas.width = 2048
    Canvas.height = 2048
    const Ctx = Canvas.getContext("2d")
    Ctx.clearRect(0, 0, 2048, 2048)
    Ctx.strokeStyle = "rgba(255, 255, 255, 0.94)"
    Ctx.fillStyle = "rgba(255, 255, 255, 0.96)"
    Ctx.lineWidth = 14
    Ctx.lineCap = "round"
    Ctx.font = "bold 88px 'Fragment Mono', monospace"
    Ctx.textAlign = "left"
    Ctx.textBaseline = "middle"

    const Step = globalThis.NiceStep(Capacity / Math.max(1, MajorCount))
    const YOf = Vol => (1 - (0.008 + HeightForFrac(Vol / Capacity))) * 2048

    for (let Vol = Step; Vol <= Capacity + Step * 0.001; Vol += Step) {
        const Y = YOf(Vol)
        Ctx.beginPath()
        Ctx.moveTo(1264, Y)
        Ctx.lineTo(1408, Y)
        Ctx.stroke()
        Ctx.fillText(String(Math.round(Vol)), 1448, Y)
    }

    Ctx.lineWidth = 9
    for (let Vol = Step * 0.5; Vol < Capacity; Vol += Step) {
        const Y = YOf(Vol)
        Ctx.beginPath()
        Ctx.moveTo(1336, Y)
        Ctx.lineTo(1408, Y)
        Ctx.stroke()
    }

    Ctx.fillStyle = "rgba(255, 255, 255, 0.92)"
    Ctx.beginPath()
    Ctx.roundRect(544, 1464, 160, 160, 28)
    Ctx.fill()

    Ctx.font = "bold 76px 'Fragment Mono', monospace"
    Ctx.fillStyle = "rgba(255, 255, 255, 0.90)"
    Ctx.fillText(`${Capacity}mL`, 512, 1696)
    return Canvas
}

function CreateFormulaTextureCanvas(FormulaText) {
    const Canvas = document.createElement("canvas")
    Canvas.width = 512
    Canvas.height = 512
    const Ctx = Canvas.getContext("2d")
    Ctx.clearRect(0, 0, 512, 512)
    Ctx.fillStyle = "rgba(255, 255, 255, 0.98)"
    Ctx.font = "bold 96px 'Fragment Mono', sans-serif"
    Ctx.textAlign = "center"
    Ctx.textBaseline = "middle"
    Ctx.fillText(FormulaText, 256, 256)
    return Canvas
}

function BuildDiscMesh(Segments = 64) {
    const Verts = []
    for (let S = 0; S < Segments; S++) {
        const A0 = (S / Segments) * Math.PI * 2
        const A1 = ((S + 1) / Segments) * Math.PI * 2
        const C0 = Math.cos(A0), S0 = Math.sin(A0)
        const C1 = Math.cos(A1), S1 = Math.sin(A1)
        Verts.push(0, 0, 0, 0, 1, 0)
        Verts.push(C1, 0, S1, 0, 1, 0)
        Verts.push(C0, 0, S0, 0, 1, 0)
        Verts.push(0, 0, 0, 0, -1, 0)
        Verts.push(C0, 0, S0, 0, -1, 0)
        Verts.push(C1, 0, S1, 0, -1, 0)
    }
    return new Float32Array(Verts)
}

globalThis.Renderer = class Renderer {
    Physics = null
    Ready = false
    ShowLabels = true
    LabelUnit = "mL"
    Width = 1
    Height = 1
    Dpr = 1
    CamTarget = [0, 0.72, 0]
    CamPos = [0, 4, 8]
    ActiveCursor = null
    CursorPour = null
    LastNow = 0
    BubbleCounts = new Map()

    #Dist = 8.6

    ViewMatrix = new Float32Array(16)
    ProjMatrix = new Float32Array(16)
    ViewProj = new Float32Array(16)
    InvViewProj = new Float32Array(16)
    ModelMatrix = new Float32Array(16)
    NormalMatrix = new Float32Array(9)
    ScreenSizeVec = new Float32Array(2)
    DefaultColorVec = new Float32Array([1, 1, 1])

    AoData = new Float32Array(96)
    AoTint = new Float32Array(96)
    EffectData = new Float32Array(640 * 12)
    VesselMeshCache = new Map()
    EquipmentMeshCache = new Map()
    ConnectorMeshCache = new Map()
    GradTextures = new Map()
    FormulaTextures = new Map()
    Uniforms = new WeakMap()

    get CamYaw() { return 0 }
    set CamYaw(Value) {}

    get CamPitch() { return globalThis.CamFixedPitch }
    set CamPitch(Value) {}

    get CamDist() { return this.#Dist }
    set CamDist(Value) {
        if (!Number.isFinite(Value)) return
        this.#Dist = Math.max(globalThis.CamMinDist, Math.min(globalThis.CamMaxDist, Value))
    }

    Zoom(Delta) {
        this.CamDist = this.#Dist + Delta
    }

    constructor(Canvas) {
        this.Canvas = Canvas
        this.Api = new GlApi(Canvas)
        this.Gl = this.Api.Context

        this.HudCanvas = document.createElement("canvas")
        this.HudCanvas.style.position = "absolute"
        this.HudCanvas.style.inset = "0"
        this.HudCanvas.style.width = "100%"
        this.HudCanvas.style.height = "100%"
        this.HudCanvas.style.pointerEvents = "none"
        this.HudCanvas.style.zIndex = "2"
        Canvas.parentElement.insertBefore(this.HudCanvas, Canvas.nextSibling)
        this.HudCtx = this.HudCanvas.getContext("2d")

        this.#InitGeometry()
        this.#Resize()
        window.addEventListener("resize", () => this.#Resize())
        this.#Init()
    }

    Start() {}

    async #Init() {
        const [Vs, Fs] = await Promise.all(["Vertex", "Fragment"].map(async Name => (await fetch(`Assets/Shaders/${Name}.glsl`)).text()))
        const Inject = (Src, Pass) => Src.replace("\n", `\n#define ${Pass}Pass\n`)
        for (const Pass of ["Sky", "Floor", "Vessel", "Equipment", "Flame", "Cork", "Liquid", "Powder", "Gas", "Effect", "Preview"]) {
            this[`${Pass}Program`] = this.Api.Link(Inject(Vs, Pass), Inject(Fs, Pass))
        }
        this.Ready = true
        if (typeof globalThis.OnRendererReady === "function") globalThis.OnRendererReady()
    }

    #GradTextureFor(Vessel) {
        if (!Vessel.Graduations.length) return this.DefaultGradTex
        const Capacity = Math.max(1, Vessel.EffectiveCapacity)
        const Key = `${Vessel.Kind}_${Capacity}`
        let Tex = this.GradTextures.get(Key)
        if (!Tex) {
            if (this.GradTextures.size >= 48) {
                const Oldest = this.GradTextures.keys().next().value
                this.Api.DeleteTexture(this.GradTextures.get(Oldest))
                this.GradTextures.delete(Oldest)
            }
            Tex = this.Api.CreateTextureFromCanvas(CreateGraduationCanvas(Capacity, Vessel.Graduations.length, Frac => Vessel.HeightForVolumeFrac(Frac)))
            this.GradTextures.set(Key, Tex)
        }
        return Tex
    }

    #FormulaTextureFor(FormulaText) {
        if (!FormulaText) return this.DefaultGradTex
        let Tex = this.FormulaTextures.get(FormulaText)
        if (!Tex) {
            Tex = this.Api.CreateTextureFromCanvas(CreateFormulaTextureCanvas(FormulaText))
            this.FormulaTextures.set(FormulaText, Tex)
        }
        return Tex
    }

    #GetVesselMesh(Vessel) {
        const Key = Vessel.GetMeshKey()
        let Mesh = this.VesselMeshCache.get(Key)
        if (!Mesh) {
            if (this.VesselMeshCache.size >= 64) {
                const Oldest = this.VesselMeshCache.keys().next().value
                this.Api.DeleteVao(this.VesselMeshCache.get(Oldest))
                this.VesselMeshCache.delete(Oldest)
            }
            const Data = BuildGlassShellMesh(Vessel, 72)
            Mesh = this.Api.UploadStaticVao(Data)
            this.VesselMeshCache.set(Key, Mesh)
        }
        return Mesh
    }

    #GetEquipmentMesh(Equipment) {
        const Key = Equipment.GetMeshKey()
        let Mesh = this.EquipmentMeshCache.get(Key)
        if (!Mesh) {
            if (this.EquipmentMeshCache.size >= 64) {
                const Oldest = this.EquipmentMeshCache.keys().next().value
                this.Api.DeleteVao(this.EquipmentMeshCache.get(Oldest))
                this.EquipmentMeshCache.delete(Oldest)
            }
            const Data = BuildEquipmentMesh(Equipment.Kind)
            Mesh = this.Api.UploadStaticVao(Data, 7)
            this.EquipmentMeshCache.set(Key, Mesh)
        }
        return Mesh
    }

    #InitGeometry() {
        const Gl = this.Gl
        this.EmptyVao = Gl.createVertexArray()

        const FloorVerts = new Float32Array([
            -28, 0, -28, 28, 0, -28, 28, 0, 28,
            -28, 0, -28, 28, 0, 28, -28, 0, 28
        ])
        this.FloorVao = Gl.createVertexArray()
        Gl.bindVertexArray(this.FloorVao)
        Gl.bindBuffer(Gl.ARRAY_BUFFER, Gl.createBuffer())
        Gl.bufferData(Gl.ARRAY_BUFFER, FloorVerts, Gl.STATIC_DRAW)
        Gl.enableVertexAttribArray(0)
        Gl.vertexAttribPointer(0, 3, Gl.FLOAT, false, 12, 0)

        this.DefaultGradTex = this.Api.CreateTextureFromCanvas(CreateGraduationCanvas(250, 5))

        this.CorkMesh = this.Api.UploadStaticVao(BuildCorkMesh(28))
        this.StandRingMesh = this.Api.UploadStaticVao(BuildEquipmentMesh("StandRing"), 7)

        const DiscData = BuildDiscMesh(64)
        this.DiscMesh = this.Api.UploadStaticVao(DiscData)

        const DummyBottle = new globalThis.Vessel("ReagentBottle")
        this.GhostBottleMesh = this.Api.UploadStaticVao(BuildGlassShellMesh(DummyBottle, 56))
        DummyBottle.Destroy()

        const LiqData = BuildUnitCylinderMesh(56, 24)
        this.LiquidVao = Gl.createVertexArray()
        this.LiquidVertCount = LiqData.length / 7
        Gl.bindVertexArray(this.LiquidVao)
        Gl.bindBuffer(Gl.ARRAY_BUFFER, Gl.createBuffer())
        Gl.bufferData(Gl.ARRAY_BUFFER, LiqData, Gl.STATIC_DRAW)
        Gl.enableVertexAttribArray(0)
        Gl.vertexAttribPointer(0, 3, Gl.FLOAT, false, 28, 0)
        Gl.enableVertexAttribArray(1)
        Gl.vertexAttribPointer(1, 3, Gl.FLOAT, false, 28, 12)
        Gl.enableVertexAttribArray(2)
        Gl.vertexAttribPointer(2, 1, Gl.FLOAT, false, 28, 24)

        const SphereData = BuildIcosphere(1)
        this.EffectVertCount = SphereData.length / 6
        this.EffectVao = Gl.createVertexArray()
        this.EffectInstBuf = Gl.createBuffer()
        Gl.bindVertexArray(this.EffectVao)
        Gl.bindBuffer(Gl.ARRAY_BUFFER, Gl.createBuffer())
        Gl.bufferData(Gl.ARRAY_BUFFER, SphereData, Gl.STATIC_DRAW)
        Gl.enableVertexAttribArray(0)
        Gl.vertexAttribPointer(0, 3, Gl.FLOAT, false, 24, 0)
        Gl.enableVertexAttribArray(1)
        Gl.vertexAttribPointer(1, 3, Gl.FLOAT, false, 24, 12)
        Gl.bindBuffer(Gl.ARRAY_BUFFER, this.EffectInstBuf)
        Gl.bufferData(Gl.ARRAY_BUFFER, this.EffectData.byteLength, Gl.DYNAMIC_DRAW)
        for (let I = 0; I < 3; I++) {
            Gl.enableVertexAttribArray(2 + I)
            Gl.vertexAttribPointer(2 + I, 4, Gl.FLOAT, false, 48, I * 16)
            Gl.vertexAttribDivisor(2 + I, 1)
        }
    }

    #Resize() {
        this.Dpr = Math.min(window.devicePixelRatio || 1, 2)
        const W = Math.max(1, this.Canvas.clientWidth || window.innerWidth)
        const H = Math.max(1, this.Canvas.clientHeight || window.innerHeight)
        this.Width = W
        this.Height = H
        this.Canvas.width = Math.floor(W * this.Dpr)
        this.Canvas.height = Math.floor(H * this.Dpr)
        this.HudCanvas.width = this.Canvas.width
        this.HudCanvas.height = this.Canvas.height
        this.ScreenSizeVec[0] = this.Canvas.width
        this.ScreenSizeVec[1] = this.Canvas.height
    }

    #UpdateCamera() {
        const Cp = Math.cos(globalThis.CamFixedPitch)
        const Sp = Math.sin(globalThis.CamFixedPitch)
        this.CamPos[0] = this.CamTarget[0]
        this.CamPos[1] = this.CamTarget[1] + this.#Dist * Sp
        this.CamPos[2] = this.CamTarget[2] + this.#Dist * Cp
        const Aspect = this.Width / Math.max(1, this.Height)
        Mat4.Perspective(Math.PI / 4.4, Aspect, 0.1, 80, this.ProjMatrix)
        Mat4.LookAt(this.CamPos, this.CamTarget, [0, 1, 0], this.ViewMatrix)
        Mat4.Multiply(this.ProjMatrix, this.ViewMatrix, this.ViewProj)
        Mat4.Invert(this.ViewProj, this.InvViewProj)
    }

    ScreenRay(ClientX, ClientY) {
        const Rect = this.Canvas.getBoundingClientRect()
        const NdcX = ((ClientX - Rect.left) / Math.max(Rect.width, 1)) * 2 - 1
        const NdcY = 1 - ((ClientY - Rect.top) / Math.max(Rect.height, 1)) * 2
        const M = this.InvViewProj
        const Unproj = Z => {
            const W = M[3] * NdcX + M[7] * NdcY + M[11] * Z + M[15]
            return [
                (M[0] * NdcX + M[4] * NdcY + M[8] * Z + M[12]) / (W || 1),
                (M[1] * NdcX + M[5] * NdcY + M[9] * Z + M[13]) / (W || 1),
                (M[2] * NdcX + M[6] * NdcY + M[10] * Z + M[14]) / (W || 1)
            ]
        }
        const NearPt = Unproj(-1)
        const FarPt = Unproj(1)
        const Dx = FarPt[0] - NearPt[0], Dy = FarPt[1] - NearPt[1], Dz = FarPt[2] - NearPt[2]
        const Len = Math.hypot(Dx, Dy, Dz) || 1
        return { Origin: NearPt, Direction: [Dx / Len, Dy / Len, Dz / Len] }
    }

    ScreenToBench(ClientX, ClientY, PlaneY = 0) {
        const Ray = this.ScreenRay(ClientX, ClientY)
        const Dy = Ray.Direction[1]
        const T = Math.abs(Dy) > 0.02 ? Math.max(0.5, Math.min(28, (PlaneY - Ray.Origin[1]) / Dy)) : 8
        const X = Math.max(-6.2, Math.min(6.2, Ray.Origin[0] + Ray.Direction[0] * T))
        const Z = Math.max(-2.6, Math.min(2.6, Ray.Origin[2] + Ray.Direction[2] * T))
        return [X, PlaneY, Z]
    }

    ScreenToBenchHorizontal(ClientX, ClientY, PlaneY = 0, FixedZ = 0) {
        const Ray = this.ScreenRay(ClientX, ClientY)
        const Dy = Ray.Direction[1]
        const T = Math.abs(Dy) > 0.02 ? Math.max(0.5, Math.min(28, (PlaneY - Ray.Origin[1]) / Dy)) : 8
        const X = Math.max(-6.2, Math.min(6.2, Ray.Origin[0] + Ray.Direction[0] * T))
        return [X, PlaneY, FixedZ]
    }

    HitTestVessel(ClientX, ClientY) {
        if (!this.Physics) return null
        const Ray = this.ScreenRay(ClientX, ClientY)
        let Best = null
        let BestDist = Infinity

        for (const V of this.Physics.Vessels) {
            if (V.IsDestroyed) continue
            const Rad = Math.max(V.EffectiveBaseRadius, V.EffectiveTopRadius) * 1.15
            const EffH = V.EffectiveHeight
            const CenterX = V.Position[0]
            const CenterY = V.Position[1] + EffH * 0.5
            const CenterZ = V.Position[2]
            const OcX = Ray.Origin[0] - CenterX
            const OcY = Ray.Origin[1] - CenterY
            const OcZ = Ray.Origin[2] - CenterZ
            const B = OcX * Ray.Direction[0] + OcY * Ray.Direction[1] + OcZ * Ray.Direction[2]
            const BoundR = Math.hypot(Rad, EffH * 0.58)
            const C = OcX * OcX + OcY * OcY + OcZ * OcZ - BoundR * BoundR
            const Disc = B * B - C
            if (Disc < 0) continue

            const TCenter = -B
            const HitX = Ray.Origin[0] + Ray.Direction[0] * TCenter
            const HitY = Ray.Origin[1] + Ray.Direction[1] * TCenter
            const HitZ = Ray.Origin[2] + Ray.Direction[2] * TCenter
            const LocalY = HitY - V.Position[1]
            const LocalHoriz = Math.hypot(HitX - V.Position[0], HitZ - V.Position[2])
            if (LocalY < -0.15 || LocalY > EffH + 0.25 || LocalHoriz > Rad * 1.18) continue

            if (TCenter < BestDist && TCenter > 0) {
                BestDist = TCenter
                const ClampedY = Math.max(0, Math.min(EffH, LocalY))
                Best = {
                    Vessel: V,
                    LocalX: HitX - V.Position[0],
                    LocalY: ClampedY,
                    LocalZ: HitZ - V.Position[2],
                    RelativeY: EffH > 0.001 ? ClampedY / EffH : 0,
                    Dist: TCenter
                }
            }
        }
        return Best
    }

    HitTestEquipment(ClientX, ClientY) {
        if (!this.Physics) return null
        const Ray = this.ScreenRay(ClientX, ClientY)
        let Best = null
        let BestDist = Infinity

        for (const Eq of this.Physics.Equipment) {
            const Rad = Eq.EffectiveRadius * 1.15
            const EffH = Eq.EffectiveHeight
            const CenterX = Eq.Position[0]
            const CenterY = Eq.Position[1] + EffH * 0.5
            const CenterZ = Eq.Position[2]
            const OcX = Ray.Origin[0] - CenterX
            const OcY = Ray.Origin[1] - CenterY
            const OcZ = Ray.Origin[2] - CenterZ
            const B = OcX * Ray.Direction[0] + OcY * Ray.Direction[1] + OcZ * Ray.Direction[2]
            const BoundR = Math.hypot(Rad, EffH * 0.55)
            const C = OcX * OcX + OcY * OcY + OcZ * OcZ - BoundR * BoundR
            const Disc = B * B - C
            if (Disc < 0) continue

            const TCenter = -B
            const HitX = Ray.Origin[0] + Ray.Direction[0] * TCenter
            const HitY = Ray.Origin[1] + Ray.Direction[1] * TCenter
            const HitZ = Ray.Origin[2] + Ray.Direction[2] * TCenter
            const LocalY = HitY - Eq.Position[1]
            const LocalHoriz = Math.hypot(HitX - Eq.Position[0], HitZ - Eq.Position[2])
            const Margin = (Eq.Kind === "SpiritLamp" || Eq.Kind === "BunsenBurner" || Eq.Kind === "Stand") ? 1.55 : 1.22
            if (LocalY < -0.22 || LocalY > EffH + 0.38 || LocalHoriz > Rad * Margin) continue

            if (TCenter < BestDist && TCenter > 0) {
                BestDist = TCenter
                Best = { Equipment: Eq, Dist: TCenter }
            }
        }
        return Best
    }

    ProjectToScreen(X, Y, Z) {
        const M = this.ViewProj
        const Cx = M[0] * X + M[4] * Y + M[8] * Z + M[12]
        const Cy = M[1] * X + M[5] * Y + M[9] * Z + M[13]
        const Cw = M[3] * X + M[7] * Y + M[11] * Z + M[15]
        if (Cw <= 0.01) return null
        return {
            X: (Cx / Cw * 0.5 + 0.5) * this.Width,
            Y: (0.5 - Cy / Cw * 0.5) * this.Height
        }
    }

    #VesselTintColor(Vessel) {
        if (!Vessel.Liquids.length) return [0, 0, 0, 0]
        let R = 0, G = 0, B = 0, Total = 0
        for (const L of Vessel.Liquids) {
            R += L.R * L.Volume
            G += L.G * L.Volume
            B += L.B * L.Volume
            Total += L.Volume
        }
        if (Total <= 0) return [0, 0, 0, 0]
        return [R / Total, G / Total, B / Total, Math.min(1, Total / 40)]
    }

    #UpdateAgitation(Vessels, Dt) {
        this.BubbleCounts.clear()
        const Bubbles = this.Physics?.Particles?.Bubbles
        if (Bubbles) {
            for (const B of Bubbles) {
                this.BubbleCounts.set(B.VesselId, (this.BubbleCounts.get(B.VesselId) ?? 0) + 1)
            }
        }
        for (const V of Vessels) {
            const Count = this.BubbleCounts.get(V.Id) ?? 0
            const Boil = V.Temperature > 90 ? Math.min(1, (V.Temperature - 90) / 14) : 0
            const Slosh = Math.min(0.5, Math.abs(V.SloshVx) * 0.06 + Math.abs(V.SloshVz) * 0.06)
            const AgitTarget = Math.min(1, Count * 0.045 + Boil * 0.55 + (V.Stirring ? 0.75 : 0) + Slosh + Math.abs(V.Tilt) * 0.4 + (V.Grabbed ? 0.12 : 0))
            const FoamTarget = Math.min(1, Count * 0.04 + Boil * 0.6)
            const PrevAgit = V.RenderAgitation ?? 0
            const PrevFoam = V.RenderFoam ?? 0
            V.RenderAgitation = PrevAgit + (AgitTarget - PrevAgit) * Math.min(1, Dt * 5)
            V.RenderFoam = PrevFoam + (FoamTarget - PrevFoam) * Math.min(1, Dt * (FoamTarget > PrevFoam ? 2.4 : 0.9))
        }
    }

    #ComputeVesselLayers(Vessel) {
        const Cap = Math.max(1, Vessel.EffectiveCapacity)
        const SolidLayers = []
        let Cursor = 0.028
        let Used = 0
        for (let I = 0; I < Vessel.Solids.length; I++) {
            const S = Vessel.Solids[I]
            Used += S.Volume
            const Top = Math.min(0.90, Math.max(Cursor + 0.01, 0.008 + Vessel.HeightForVolumeFrac(Used / Cap)))
            SolidLayers.push({
                Bottom: Cursor,
                Top,
                R: S.R,
                G: S.G,
                B: S.B,
                Roughness: S.Roughness,
                Metallic: S.Metallic,
                Emissive: S.Emissive,
                IsTop: I === Vessel.Solids.length - 1 ? 1 : 0,
                Wetness: Vessel.TotalLiquidVolume > 0.1 ? 1 : 0,
                GrainSize: S.GrainSize ?? 0
            })
            Cursor = Top
        }
        const SolidTop = Cursor
        const LiquidLayers = []
        const SortedLiq = [...Vessel.Liquids].sort((A, B) => B.Density - A.Density)
        let LiqCursor = SolidTop > 0.03 ? SolidTop : 0.028
        for (const L of SortedLiq) {
            Used += L.Volume
            const Top = Math.min(0.92, Math.max(SolidTop + 0.015, LiqCursor + 0.005, 0.008 + Vessel.HeightForVolumeFrac(Used / Cap)))
            LiquidLayers.push({
                Bottom: LiqCursor,
                Top,
                R: L.R,
                G: L.G,
                B: L.B,
                Transparency: L.Transparency,
                Metallic: L.Metallic
            })
            LiqCursor = Top
        }

        let GasLayer = null
        if (Vessel.Gases.length > 0) {
            let Gr = 0, Gg = 0, Gb = 0, Gt = 0, TotalGas = 0
            for (const G of Vessel.Gases) {
                Gr += G.R * G.Volume; Gg += G.G * G.Volume; Gb += G.B * G.Volume
                Gt += (1 - G.Transparency) * G.Volume
                TotalGas += G.Volume
            }
            if (TotalGas > 0.05) {
                GasLayer = {
                    Bottom: Math.max(0.02, LiqCursor),
                    Top: 0.96,
                    R: Gr / TotalGas,
                    G: Gg / TotalGas,
                    B: Gb / TotalGas,
                    Density: Math.min(0.55, (Gt / TotalGas) * (0.35 + (TotalGas / Cap) * 0.65))
                }
            }
        }

        return { SolidLayers, LiquidLayers, GasLayer }
    }

    #DrawEffects() {
        const P = this.Physics
        if (!P?.Particles) return
        const Gl = this.Gl
        const Data = this.EffectData
        const Count = P.Particles.CollectForRender(Data, 640)
        if (Count > 0) {
            Gl.bindBuffer(Gl.ARRAY_BUFFER, this.EffectInstBuf)
            Gl.bufferSubData(Gl.ARRAY_BUFFER, 0, Data, 0, Count * 12)
            Gl.enable(Gl.BLEND)
            Gl.blendFunc(Gl.SRC_ALPHA, Gl.ONE_MINUS_SRC_ALPHA)
            Gl.depthMask(false)
            Gl.useProgram(this.EffectProgram)
            this.Api.Set(this.EffectProgram, { ViewProj: this.ViewProj, CameraPos: this.CamPos })
            Gl.bindVertexArray(this.EffectVao)
            Gl.drawArraysInstanced(Gl.TRIANGLES, 0, this.EffectVertCount, Count)
            Gl.depthMask(true)
        }
    }

    #DrawFillPreview() {
        const Cursor = this.ActiveCursor
        if (!Cursor || !Cursor.DoseLabel || !Cursor.Vessel) return
        const Gl = this.Gl
        const V = Cursor.Vessel
        const RelY = Math.max(0.03, Math.min(0.92, Cursor.RelativeY ?? 0.5))
        const FillR = Math.max(0.03, V.RadiusAt(RelY) * V.EffectiveScaleX * 0.96)
        const WorldY = V.Position[1] + V.EffectiveHeight * RelY

        Gl.enable(Gl.BLEND)
        Gl.blendFunc(Gl.SRC_ALPHA, Gl.ONE_MINUS_SRC_ALPHA)
        Gl.depthMask(false)
        Gl.depthFunc(Gl.LEQUAL)
        Gl.disable(Gl.CULL_FACE)
        Gl.useProgram(this.PreviewProgram)

        Mat4.Identity(this.ModelMatrix)
        this.ModelMatrix[0] = FillR
        this.ModelMatrix[5] = 1
        this.ModelMatrix[10] = FillR
        this.ModelMatrix[12] = V.Position[0]
        this.ModelMatrix[13] = WorldY
        this.ModelMatrix[14] = V.Position[2]
        Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)

        this.Api.Set(this.PreviewProgram, {
            ViewProj: this.ViewProj,
            Model: this.ModelMatrix,
            NormalMatrix: this.NormalMatrix,
            CameraPos: this.CamPos,
            PreviewMode: 0,
            PreviewColor: [1, 1, 1],
            PreviewAlpha: 0.88,
            FormulaTex: this.DefaultGradTex,
            HasFormulaTex: 0
        })

        Gl.bindVertexArray(this.DiscMesh.Vao)
        Gl.drawArrays(Gl.TRIANGLES, 0, this.DiscMesh.Count)

        const Chem = Cursor.Chemical
        if (Chem) {
            const FormulaText = Chem.Formula ? Chem.Formula.map(P => P.replace("-", "")).join("") : Chem.Name
            const FormTex = this.#FormulaTextureFor(FormulaText)

            const TopR = V.EffectiveTopRadius
            const SpoutX = V.Position[0] + TopR * 0.72
            const SpoutY = V.Position[1] + V.EffectiveHeight + 0.16
            const SpoutZ = V.Position[2] + 0.04

            const TiltAngle = -0.84
            const CosT = Math.cos(TiltAngle)
            const SinT = Math.sin(TiltAngle)
            const PivotY = 1.35
            const Scale = 0.68

            Mat4.Identity(this.ModelMatrix)
            this.ModelMatrix[0] = CosT * Scale
            this.ModelMatrix[1] = -SinT * Scale
            this.ModelMatrix[4] = SinT * Scale
            this.ModelMatrix[5] = CosT * Scale
            this.ModelMatrix[10] = Scale
            this.ModelMatrix[12] = SpoutX - SinT * PivotY * Scale
            this.ModelMatrix[13] = SpoutY - CosT * PivotY * Scale + PivotY * Scale
            this.ModelMatrix[14] = SpoutZ
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)

            this.Api.Set(this.PreviewProgram, {
                ViewProj: this.ViewProj,
                Model: this.ModelMatrix,
                NormalMatrix: this.NormalMatrix,
                CameraPos: this.CamPos,
                PreviewMode: 1,
                PreviewColor: Chem.Color,
                PreviewAlpha: 0.88,
                FormulaTex: FormTex,
                HasFormulaTex: FormTex ? 1 : 0
            })

            Gl.bindVertexArray(this.GhostBottleMesh.Vao)
            Gl.drawArrays(Gl.TRIANGLES, 0, this.GhostBottleMesh.Count)
        }

        Gl.depthMask(true)
        Gl.depthFunc(Gl.LESS)
    }

    #DrawHudOverlay() {
        const Ctx = this.HudCtx
        Ctx.save()
        Ctx.setTransform(this.Dpr, 0, 0, this.Dpr, 0, 0)
        Ctx.clearRect(0, 0, this.Width, this.Height)

        if (this.CursorPour) {
            const Dest = this.ProjectToScreen(this.CursorPour.ToX, this.CursorPour.ToY, this.CursorPour.ToZ)
            if (Dest) {
                const TopY = Math.max(0, Dest.Y - 95)
                Ctx.strokeStyle = `rgba(${this.CursorPour.Color[0]}, ${this.CursorPour.Color[1]}, ${this.CursorPour.Color[2]}, 0.85)`
                Ctx.lineWidth = this.CursorPour.IsLiquid ? 4.5 : 3.2
                Ctx.lineCap = "round"
                if (!this.CursorPour.IsLiquid) Ctx.setLineDash([4, 5])
                Ctx.beginPath()
                Ctx.moveTo(Dest.X, TopY)
                Ctx.lineTo(Dest.X, Dest.Y)
                Ctx.stroke()
                Ctx.setLineDash([])
            }
        }

        if (this.Physics) {
            if (this.ShowLabels) {
                Ctx.font = `11.5px "Fragment Mono", monospace`
                Ctx.textBaseline = "middle"
                for (const V of this.Physics.Vessels) {
                    if (V.IsDestroyed) continue
                    if (V.Label) {
                        const TagPt = this.ProjectToScreen(V.Position[0], V.Position[1] + V.EffectiveHeight + 0.22, V.Position[2])
                        if (TagPt) {
                            Ctx.textAlign = "center"
                            const W = Ctx.measureText(V.Label).width + 12
                            Ctx.fillStyle = "rgba(12, 34, 70, 0.55)"
                            Ctx.beginPath()
                            Ctx.roundRect(TagPt.X - W * 0.5, TagPt.Y - 9, W, 18, 9)
                            Ctx.fill()
                            Ctx.fillStyle = "rgba(255, 255, 255, 0.96)"
                            Ctx.fillText(V.Label, TagPt.X, TagPt.Y)
                        }
                    }

                    const Summary = this.Physics.Chemistry.SummarizeVessel(V)
                    const ShowTemp = Math.abs(V.Temperature - this.Physics.AmbientTemperature) > 2
                    const ShowPress = V.Sealed || V.Pressure > 1.05
                    if (!Summary.length && !ShowTemp && !ShowPress) continue
                    const TopPt = this.ProjectToScreen(V.Position[0] - V.EffectiveTopRadius * 0.95, V.Position[1] + V.EffectiveHeight, V.Position[2])
                    if (!TopPt) continue
                    const X = TopPt.X - 10
                    let Y = TopPt.Y - 6
                    if (ShowTemp) {
                        Ctx.textAlign = "right"
                        Ctx.fillStyle = V.Temperature > 70 ? "rgb(255, 200, 128)" : "rgb(176, 232, 255)"
                        Ctx.fillText(`${Math.round(V.Temperature)}°C`, X, Y)
                        Y += 15
                    }
                    if (ShowPress) {
                        Ctx.textAlign = "right"
                        Ctx.fillStyle = "rgb(240, 224, 152)"
                        Ctx.fillText(`${V.Pressure.toFixed(1)} atm`, X, Y)
                        Y += 15
                    }
                    const MaxItems = Math.min(5, Summary.length)
                    for (let I = 0; I < MaxItems; I++) {
                        const Row = Summary[I]
                        const TextFormula = Row.Formula.map(Part => Part.replace("-", "")).join("")
                        let AmountStr = Row.Amount < 0.2 ? "<0.2" : Row.Amount.toFixed(1)
                        if (this.LabelUnit === "g") {
                            const MatchedChem = globalThis.Chemicals.find(C => C.Formula.join("") === Row.Formula.join(""))
                            const Grams = Row.Amount * (MatchedChem?.Density ?? 1.0)
                            AmountStr = Grams < 0.2 ? "<0.2g" : `${Grams.toFixed(1)}g`
                        } else if (this.LabelUnit === "mol") {
                            const MatchedChem = globalThis.Chemicals.find(C => C.Formula.join("") === Row.Formula.join(""))
                            const Grams = Row.Amount * (MatchedChem?.Density ?? 1.0)
                            const Mol = MatchedChem?.MolarMass ? Grams / MatchedChem.MolarMass : 0
                            AmountStr = Mol < 0.02 ? "<0.02" : `${Mol.toFixed(2)}m`
                        }
                        Ctx.textAlign = "right"
                        Ctx.fillStyle = `rgb(${Math.min(255, Row.Color[0] + 75)}, ${Math.min(255, Row.Color[1] + 75)}, ${Math.min(255, Row.Color[2] + 75)})`
                        Ctx.fillText(TextFormula, X - 48, Y)
                        Ctx.fillStyle = "rgba(255, 255, 255, 0.94)"
                        Ctx.fillText(AmountStr, X, Y)
                        Y += 15
                    }
                }

                for (const Eq of this.Physics.Equipment) {
                    const Pt = this.ProjectToScreen(Eq.Position[0], Eq.Position[1] + Eq.EffectiveHeight + 0.16, Eq.Position[2])
                    if (!Pt) continue
                    Ctx.textAlign = "center"
                    let Y = Pt.Y
                    if (Eq.Label) {
                        const W = Ctx.measureText(Eq.Label).width + 12
                        Ctx.fillStyle = "rgba(12, 34, 70, 0.55)"
                        Ctx.beginPath()
                        Ctx.roundRect(Pt.X - W * 0.5, Y - 24, W, 18, 9)
                        Ctx.fill()
                        Ctx.fillStyle = "rgba(255, 255, 255, 0.96)"
                        Ctx.fillText(Eq.Label, Pt.X, Y - 15)
                    }
                    if (Eq.Category === "Heater" || Eq.Category === "Cooler") {
                        Ctx.fillStyle = Eq.Category === "Cooler"
                            ? "rgba(176, 236, 255, 0.90)"
                            : Eq.Active
                                ? "rgba(255, 198, 122, 0.94)"
                                : "rgba(255, 255, 255, 0.58)"
                        const Label = Eq.Category === "Cooler"
                            ? `${Math.round(Eq.TargetTemp)}°C`
                            : `${Eq.Active ? "ON" : "OFF"} ${Eq.Active ? Math.round(Eq.TargetTemp) + "°C" : ""}`
                        Ctx.fillText(Label.trim(), Pt.X, Y)
                    }
                }
            }
        }

        if (this.ActiveCursor) {
            const { DoseLabel, Vessel, RelativeY, DoseValues } = this.ActiveCursor
            if (DoseLabel && Vessel && DoseValues) {
                const Ry = Math.max(0.02, Math.min(0.96, RelativeY ?? 0.5))
                const WorldY = Vessel.Position[1] + Vessel.EffectiveHeight * Ry
                const FillR = Math.max(0.04, Vessel.RadiusAt(Ry) * Vessel.EffectiveScaleX * 0.96)
                const Mark = this.ProjectToScreen(Vessel.Position[0] - FillR, WorldY, Vessel.Position[2])
                if (Mark) {
                    const Mx = Mark.X
                    const My = Mark.Y
                    Ctx.save()

                    const Val1 = DoseValues.MlStr
                    const Val2 = DoseValues.MolStr
                    const Unit1 = "mL"
                    const Unit2 = "mol"

                    Ctx.font = "bold 15px 'Fragment Mono', sans-serif"
                    const W1 = Ctx.measureText(Val1).width
                    const W2 = Ctx.measureText(Val2).width
                    const MaxNumW = Math.max(W1, W2, 32)

                    Ctx.font = "14px 'Fragment Mono', sans-serif"
                    const UnitW = Math.max(Ctx.measureText(Unit1).width, Ctx.measureText(Unit2).width)
                    const BubbleW = MaxNumW + UnitW + 36
                    const BubbleH = 46

                    const Bx = Mx - BubbleW - 14
                    const By = My - BubbleH * 0.5

                    Ctx.beginPath()
                    Ctx.fillStyle = "#ffffff"
                    Ctx.shadowColor = "rgba(10, 32, 70, 0.32)"
                    Ctx.shadowBlur = 14
                    Ctx.shadowOffsetY = 3

                    const R = BubbleH * 0.5
                    Ctx.moveTo(Bx + R, By)
                    Ctx.lineTo(Bx + BubbleW - R * 0.3, By)
                    Ctx.quadraticCurveTo(Bx + BubbleW, By, Bx + BubbleW, By + R * 0.35)
                    Ctx.quadraticCurveTo(Bx + BubbleW + 6, My - 2, Mx - 1, My)
                    Ctx.quadraticCurveTo(Bx + BubbleW + 6, My + 2, Bx + BubbleW, By + BubbleH - R * 0.35)
                    Ctx.quadraticCurveTo(Bx + BubbleW, By + BubbleH, Bx + BubbleW - R * 0.3, By + BubbleH)
                    Ctx.lineTo(Bx + R, By + BubbleH)
                    Ctx.arc(Bx + R, By + R, R, Math.PI * 0.5, Math.PI * 1.5)
                    Ctx.closePath()
                    Ctx.fill()

                    Ctx.shadowColor = "transparent"

                    const ColNumX = Bx + MaxNumW + 14
                    const ColUnitX = ColNumX + 10

                    Ctx.textAlign = "right"
                    Ctx.textBaseline = "middle"
                    Ctx.font = "bold 15px 'Fragment Mono', sans-serif"
                    Ctx.fillStyle = "#1e293b"
                    Ctx.fillText(Val1, ColNumX, By + 15)
                    Ctx.fillText(Val2, ColNumX, By + 32)

                    Ctx.textAlign = "left"
                    Ctx.font = "13.5px 'Fragment Mono', sans-serif"
                    Ctx.fillStyle = "#64748b"
                    Ctx.fillText(Unit1, ColUnitX, By + 15)
                    Ctx.fillText(Unit2, ColUnitX, By + 32)

                    Ctx.restore()
                }
            }
        }

        Ctx.restore()
    }

    Render(Now = performance.now()) {
        if (!this.Ready) return
        const Gl = this.Gl
        const Dt = Math.min(0.05, Math.max(0, (Now - this.LastNow) * 0.001))
        this.LastNow = Now
        this.#UpdateCamera()

        Gl.viewport(0, 0, this.Canvas.width, this.Canvas.height)
        Gl.clear(Gl.COLOR_BUFFER_BIT | Gl.DEPTH_BUFFER_BIT)

        Gl.disable(Gl.DEPTH_TEST)
        Gl.depthMask(false)
        Gl.disable(Gl.CULL_FACE)
        Gl.disable(Gl.BLEND)
        Gl.useProgram(this.SkyProgram)
        Gl.bindVertexArray(this.EmptyVao)
        Gl.drawArrays(Gl.TRIANGLES, 0, 3)

        if (!this.Physics) {
            this.#DrawHudOverlay()
            return
        }

        const Vessels = [...this.Physics.Vessels].filter(V => !V.IsDestroyed).sort((A, B) => {
            const Da = (A.Position[0] - this.CamPos[0]) ** 2 + (A.Position[2] - this.CamPos[2]) ** 2
            const Db = (B.Position[0] - this.CamPos[0]) ** 2 + (B.Position[2] - this.CamPos[2]) ** 2
            return Db - Da
        })

        this.#UpdateAgitation(Vessels, Dt)

        const LayersMap = new Map()
        for (const V of Vessels) {
            LayersMap.set(V.Id, this.#ComputeVesselLayers(V))
        }

        let AoCount = 0
        for (const V of Vessels) {
            if (AoCount >= 24) break
            this.AoData[AoCount * 4] = V.Position[0]
            this.AoData[AoCount * 4 + 1] = V.Position[1]
            this.AoData[AoCount * 4 + 2] = V.Position[2]
            this.AoData[AoCount * 4 + 3] = V.EffectiveBaseRadius
            const Tint = V.IsPorcelain ? [0, 0, 0, -1] : this.#VesselTintColor(V)
            this.AoTint[AoCount * 4] = Tint[0]
            this.AoTint[AoCount * 4 + 1] = Tint[1]
            this.AoTint[AoCount * 4 + 2] = Tint[2]
            this.AoTint[AoCount * 4 + 3] = Tint[3]
            AoCount++
        }
        for (const Eq of this.Physics.Equipment) {
            if (AoCount >= 24) break
            this.AoData[AoCount * 4] = Eq.Position[0]
            this.AoData[AoCount * 4 + 1] = Eq.Position[1]
            this.AoData[AoCount * 4 + 2] = Eq.Position[2]
            this.AoData[AoCount * 4 + 3] = Eq.EffectiveRadius
            this.AoTint[AoCount * 4] = 0; this.AoTint[AoCount * 4 + 1] = 0; this.AoTint[AoCount * 4 + 2] = 0; this.AoTint[AoCount * 4 + 3] = -1
            AoCount++
        }
        if (this.Physics.Particles) {
            AoCount = this.Physics.Particles.CollectAo(this.AoData, this.AoTint, AoCount, 24)
        }

        Gl.enable(Gl.DEPTH_TEST)
        Gl.depthMask(true)
        Gl.enable(Gl.BLEND)
        Gl.blendFunc(Gl.SRC_ALPHA, Gl.ONE_MINUS_SRC_ALPHA)
        Gl.useProgram(this.FloorProgram)
        this.Api.Set(this.FloorProgram, {
            ViewProj: this.ViewProj,
            ScreenSize: this.ScreenSizeVec,
            AoCount,
            AoData: this.AoData,
            AoTint: this.AoTint
        })
        Gl.bindVertexArray(this.FloorVao)
        Gl.drawArrays(Gl.TRIANGLES, 0, 6)
        Gl.disable(Gl.BLEND)

        Gl.enable(Gl.CULL_FACE)
        Gl.cullFace(Gl.BACK)
        for (const Eq of this.Physics.Equipment) {
            if (Eq.Kind === "SpiritLamp" || Eq.Kind === "IceBath") continue
            const Mesh = this.#GetEquipmentMesh(Eq)
            if (!Mesh) continue
            Mat4.ComposeBox(this.ModelMatrix, Eq.Position, 1, 1)
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
            Gl.useProgram(this.EquipmentProgram)
            this.Api.Set(this.EquipmentProgram, {
                ViewProj: this.ViewProj,
                Model: this.ModelMatrix,
                NormalMatrix: this.NormalMatrix,
                CameraPos: this.CamPos,
                EquipType: globalThis.EquipTypes[Eq.Kind] ?? 0,
                Active: Eq.Active ? 1 : 0,
                Highlight: Eq.Highlight,
                CustomColor: Eq.CustomColor ?? this.DefaultColorVec,
                HasCustomColor: Eq.CustomColor ? 1 : 0
            })
            Gl.bindVertexArray(Mesh.Vao)
            Gl.drawArrays(Gl.TRIANGLES, 0, Mesh.Count)

            if (Eq.Kind === "Stand") {
                Mat4.ComposeBox(this.ModelMatrix, [Eq.Position[0], Eq.Position[1] + Eq.EffectiveSupportHeight, Eq.Position[2]], 1, 1)
                Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
                this.Api.Set(this.EquipmentProgram, {
                    Model: this.ModelMatrix,
                    NormalMatrix: this.NormalMatrix
                })
                Gl.bindVertexArray(this.StandRingMesh.Vao)
                Gl.drawArrays(Gl.TRIANGLES, 0, this.StandRingMesh.Count)
            }
        }

        for (const V of Vessels) {
            if (!V.IsPorcelain) continue
            const Mesh = this.#GetVesselMesh(V)
            if (!Mesh) continue
            Mat4.ComposeVessel(this.ModelMatrix, V.Position, V.Tilt, V.EffectiveHeight * 0.45, V.EffectiveScaleX, V.EffectiveScaleY)
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
            Gl.useProgram(this.VesselProgram)
            this.Api.Set(this.VesselProgram, {
                ViewProj: this.ViewProj,
                Model: this.ModelMatrix,
                NormalMatrix: this.NormalMatrix,
                CameraPos: this.CamPos,
                IsPorcelain: 1,
                Highlight: V.Highlight,
                Height: V.EffectiveHeight,
                HasGrad: 0,
                GradTex: this.DefaultGradTex,
                Heating: V.Heating ? 1 : 0,
                Cooling: V.Cooling ? 1 : 0,
                CustomColor: V.CustomColor ?? this.DefaultColorVec,
                HasCustomColor: V.CustomColor ? 1 : 0
            })
            Gl.bindVertexArray(Mesh.Vao)
            Gl.drawArrays(Gl.TRIANGLES, 0, Mesh.Count)
        }

        for (const V of Vessels) {
            const { SolidLayers } = LayersMap.get(V.Id)
            if (!SolidLayers.length) continue
            Mat4.ComposeVessel(this.ModelMatrix, V.Position, V.Tilt, V.EffectiveHeight * 0.45, V.EffectiveScaleX, V.EffectiveScaleY)
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
            Gl.useProgram(this.PowderProgram)
            Gl.bindVertexArray(this.LiquidVao)
            Gl.enable(Gl.POLYGON_OFFSET_FILL)
            Gl.polygonOffset(-2, -2)
            for (const Layer of SolidLayers) {
                this.Api.Set(this.PowderProgram, {
                    ViewProj: this.ViewProj,
                    Model: this.ModelMatrix,
                    NormalMatrix: this.NormalMatrix,
                    CameraPos: this.CamPos,
                    ShapeId: globalThis.ShapeIds[V.Shape] ?? 0,
                    BaseRadius: V.BaseRadius,
                    TopRadius: V.TopRadius,
                    NeckRadius: V.NeckRadius,
                    Height: V.Height,
                    NeckHeight: V.NeckHeight,
                    LayerBottom: Layer.Bottom,
                    LayerTop: Layer.Top,
                    TiltSlosh: [0, 0],
                    IsTopLayer: Layer.IsTop,
                    BaseColor: [Layer.R, Layer.G, Layer.B],
                    Roughness: Layer.Roughness,
                    Metallic: Layer.Metallic,
                    Wetness: Layer.Wetness,
                    Emissive: Layer.Emissive,
                    GrainScale: 1.0 / (1.0 + (Layer.GrainSize ?? 0) * 2.8)
                })
                Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
            }
            Gl.disable(Gl.POLYGON_OFFSET_FILL)
        }

        this.#DrawEffects()

        for (const V of Vessels) {
            if (!V.Sealed) continue
            Mat4.ComposeVessel(this.ModelMatrix, V.Position, V.Tilt, V.EffectiveHeight * 0.45, V.EffectiveScaleX, V.EffectiveScaleY)
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
            Gl.useProgram(this.CorkProgram)
            this.Api.Set(this.CorkProgram, {
                ViewProj: this.ViewProj,
                Model: this.ModelMatrix,
                NormalMatrix: this.NormalMatrix,
                NeckRadius: V.NeckRadius,
                Height: V.Height
            })
            Gl.bindVertexArray(this.CorkMesh.Vao)
            Gl.drawArrays(Gl.TRIANGLES, 0, this.CorkMesh.Count)
        }

        Gl.enable(Gl.BLEND)
        Gl.blendFunc(Gl.SRC_ALPHA, Gl.ONE_MINUS_SRC_ALPHA)
        Gl.depthMask(false)

        for (const Conn of this.Physics.Connectors) {
            const Va = this.Physics.VesselMap.get(Conn.VesselAId)
            const Vb = this.Physics.VesselMap.get(Conn.VesselBId)
            if (!Va || !Vb || Va.IsDestroyed || Vb.IsDestroyed) continue

            const Ax = Va.Position[0], Ay = Va.Position[1] + Va.EffectiveHeight, Az = Va.Position[2]
            const Bx = Vb.Position[0], By = Vb.Position[1] + Vb.EffectiveHeight, Bz = Vb.Position[2]
            const ArchY = Math.max(Ay, By) + 0.52

            const TubeData = BuildBentTubeMesh(Ax, Ay - 0.05, Az, Bx, By - 0.05, Bz, ArchY, 0.034, 14)
            const TubeMesh = this.Api.UploadStaticVao(TubeData)

            Mat4.ComposeBox(this.ModelMatrix, [0, 0, 0], 1, 1)
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
            Gl.useProgram(this.EquipmentProgram)
            this.Api.Set(this.EquipmentProgram, {
                ViewProj: this.ViewProj,
                Model: this.ModelMatrix,
                NormalMatrix: this.NormalMatrix,
                CameraPos: this.CamPos,
                EquipType: 5,
                Active: 0,
                Highlight: 0,
                CustomColor: this.DefaultColorVec,
                HasCustomColor: 0
            })
            Gl.bindVertexArray(TubeMesh.Vao)
            Gl.drawArrays(Gl.TRIANGLES, 0, TubeMesh.Count)
            this.Api.DeleteVao(TubeMesh)
        }

        for (const Eq of this.Physics.Equipment) {
            if (Eq.Kind === "IceBath") {
                Mat4.ComposeBox(this.ModelMatrix, Eq.Position, 1, 1)
                Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
                Gl.useProgram(this.LiquidProgram)
                Gl.bindVertexArray(this.LiquidVao)
                this.Api.Set(this.LiquidProgram, {
                    ViewProj: this.ViewProj,
                    Model: this.ModelMatrix,
                    NormalMatrix: this.NormalMatrix,
                    CameraPos: this.CamPos,
                    ShapeId: 0,
                    BaseRadius: 0.72 * Eq.EffectiveScaleX,
                    TopRadius: 0.80 * Eq.EffectiveScaleX,
                    NeckRadius: 0.80 * Eq.EffectiveScaleX,
                    Height: 0.44 * Eq.EffectiveScaleY,
                    NeckHeight: 0,
                    LayerBottom: 0.14,
                    LayerTop: 0.82,
                    TiltSlosh: [0, 0],
                    IsTopLayer: 1,
                    BaseColor: [0.46, 0.82, 0.98],
                    Transparency: 0.82,
                    Metallic: 0,
                    Time: Now * 0.001,
                    Agitation: Eq.Grabbed ? 0.45 : 0.14,
                    Foam: 0
                })
                Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
            }
            if (Eq.Kind === "SpiritLamp") {
                Eq.Fuel = Eq.Fuel ?? 1
                if (Eq.Active) Eq.Fuel = Math.max(0.3, Eq.Fuel - Dt * 0.0015)
                Mat4.ComposeBox(this.ModelMatrix, Eq.Position, 1, 1)
                Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
                Gl.useProgram(this.LiquidProgram)
                Gl.bindVertexArray(this.LiquidVao)
                this.Api.Set(this.LiquidProgram, {
                    ViewProj: this.ViewProj,
                    Model: this.ModelMatrix,
                    NormalMatrix: this.NormalMatrix,
                    CameraPos: this.CamPos,
                    ShapeId: 0,
                    BaseRadius: 0.33 * Eq.EffectiveScaleX,
                    TopRadius: 0.40 * Eq.EffectiveScaleX,
                    NeckRadius: 0.40 * Eq.EffectiveScaleX,
                    Height: 0.22 * Eq.EffectiveScaleY,
                    NeckHeight: 0,
                    LayerBottom: 0.1,
                    LayerTop: 0.1 + 0.75 * Eq.Fuel,
                    TiltSlosh: [0, 0],
                    IsTopLayer: 1,
                    BaseColor: [0.86, 0.93, 0.98],
                    Transparency: 0.88,
                    Metallic: 0,
                    Time: Now * 0.001,
                    Agitation: (Eq.Active ? 0.2 : 0.05) + (Eq.Grabbed ? 0.4 : 0),
                    Foam: 0
                })
                Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
            }
            if (Eq.Kind === "SpiritLamp" || Eq.Kind === "IceBath") {
                const Mesh = this.#GetEquipmentMesh(Eq)
                if (Mesh) {
                    Mat4.ComposeBox(this.ModelMatrix, Eq.Position, 1, 1)
                    Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
                    Gl.useProgram(this.EquipmentProgram)
                    this.Api.Set(this.EquipmentProgram, {
                        ViewProj: this.ViewProj,
                        Model: this.ModelMatrix,
                        NormalMatrix: this.NormalMatrix,
                        CameraPos: this.CamPos,
                        EquipType: globalThis.EquipTypes[Eq.Kind] ?? 1,
                        Active: Eq.Active ? 1 : 0,
                        Highlight: Eq.Highlight,
                        CustomColor: Eq.CustomColor ?? this.DefaultColorVec,
                        HasCustomColor: Eq.CustomColor ? 1 : 0
                    })
                    Gl.bindVertexArray(Mesh.Vao)
                    Gl.cullFace(Gl.FRONT)
                    Gl.drawArrays(Gl.TRIANGLES, 0, Mesh.Count)
                    Gl.enable(Gl.POLYGON_OFFSET_FILL)
                    Gl.polygonOffset(-1, -1)
                    Gl.cullFace(Gl.BACK)
                    Gl.drawArrays(Gl.TRIANGLES, 0, Mesh.Count)
                    Gl.disable(Gl.POLYGON_OFFSET_FILL)
                }
            }
            if (Eq.HasFlame && (Eq.FlameLevel ?? 0) > 0.02) {
                const Fl = Eq.FlameLevel
                Mat4.ComposeBox(this.ModelMatrix, [Eq.Position[0], Eq.Position[1] + Eq.EffectiveHeight - 0.02, Eq.Position[2]], 1, 1)
                Gl.useProgram(this.FlameProgram)
                Gl.bindVertexArray(this.LiquidVao)
                this.Api.Set(this.FlameProgram, {
                    ViewProj: this.ViewProj,
                    Model: this.ModelMatrix,
                    Time: Now * 0.001,
                    FlameHeight: (Eq.Kind === "BunsenBurner" ? 0.38 : 0.25) * Eq.EffectiveScaleY * (0.25 + 0.75 * Fl),
                    FlameRadius: (Eq.Kind === "BunsenBurner" ? 0.095 : 0.075) * Eq.EffectiveScaleX * (0.4 + 0.6 * Fl),
                    IsBunsen: Eq.Kind === "BunsenBurner" ? 1 : 0
                })
                Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
            }
        }

        for (const V of Vessels) {
            const { LiquidLayers, GasLayer } = LayersMap.get(V.Id)
            Mat4.ComposeVessel(this.ModelMatrix, V.Position, V.Tilt, V.EffectiveHeight * 0.45, V.EffectiveScaleX, V.EffectiveScaleY)
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)

            if (LiquidLayers.length > 0) {
                Gl.useProgram(this.LiquidProgram)
                Gl.bindVertexArray(this.LiquidVao)
                Gl.cullFace(Gl.BACK)
                Gl.enable(Gl.POLYGON_OFFSET_FILL)
                Gl.polygonOffset(-2, -2)
                for (let Li = 0; Li < LiquidLayers.length; Li++) {
                    const Layer = LiquidLayers[Li]
                    const IsTop = Li === LiquidLayers.length - 1 ? 1 : 0
                    this.Api.Set(this.LiquidProgram, {
                        ViewProj: this.ViewProj,
                        Model: this.ModelMatrix,
                        NormalMatrix: this.NormalMatrix,
                        CameraPos: this.CamPos,
                        ShapeId: globalThis.ShapeIds[V.Shape] ?? 0,
                        BaseRadius: V.BaseRadius,
                        TopRadius: V.TopRadius,
                        NeckRadius: V.NeckRadius,
                        Height: V.Height,
                        NeckHeight: V.NeckHeight,
                        LayerBottom: Layer.Bottom,
                        LayerTop: Layer.Top,
                        TiltSlosh: [V.SloshX - V.Tilt * 1.4, V.SloshZ],
                        IsTopLayer: IsTop,
                        BaseColor: [Layer.R, Layer.G, Layer.B],
                        Transparency: Layer.Transparency,
                        Metallic: Layer.Metallic,
                        Time: Now * 0.001,
                        Agitation: V.RenderAgitation ?? 0,
                        Foam: V.RenderFoam ?? 0
                    })
                    Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
                }
                Gl.disable(Gl.POLYGON_OFFSET_FILL)
            }

            if (GasLayer) {
                Gl.useProgram(this.GasProgram)
                Gl.bindVertexArray(this.LiquidVao)
                Gl.cullFace(Gl.BACK)
                this.Api.Set(this.GasProgram, {
                    ViewProj: this.ViewProj,
                    Model: this.ModelMatrix,
                    NormalMatrix: this.NormalMatrix,
                    CameraPos: this.CamPos,
                    ShapeId: globalThis.ShapeIds[V.Shape] ?? 0,
                    BaseRadius: V.BaseRadius,
                    TopRadius: V.TopRadius,
                    NeckRadius: V.NeckRadius,
                    Height: V.Height,
                    NeckHeight: V.NeckHeight,
                    LayerBottom: GasLayer.Bottom,
                    LayerTop: GasLayer.Top,
                    TiltSlosh: [0, 0],
                    IsTopLayer: 1,
                    BaseColor: [GasLayer.R, GasLayer.G, GasLayer.B],
                    Density: GasLayer.Density,
                    Time: Now * 0.001
                })
                Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
            }

            if (!V.IsPorcelain) {
                const Mesh = this.#GetVesselMesh(V)
                if (Mesh) {
                    const GradTex = this.#GradTextureFor(V)
                    Gl.useProgram(this.VesselProgram)
                    this.Api.Set(this.VesselProgram, {
                        ViewProj: this.ViewProj,
                        Model: this.ModelMatrix,
                        NormalMatrix: this.NormalMatrix,
                        CameraPos: this.CamPos,
                        IsPorcelain: 0,
                        Highlight: V.Highlight,
                        Height: V.EffectiveHeight,
                        HasGrad: V.Graduations.length > 0 ? 1 : 0,
                        GradTex,
                        Heating: V.Heating ? 1 : 0,
                        Cooling: V.Cooling ? 1 : 0,
                        CustomColor: V.CustomColor ?? this.DefaultColorVec,
                        HasCustomColor: V.CustomColor ? 1 : 0
                    })
                    Gl.bindVertexArray(Mesh.Vao)
                    Gl.cullFace(Gl.FRONT)
                    Gl.drawArrays(Gl.TRIANGLES, 0, Mesh.Count)
                    Gl.enable(Gl.POLYGON_OFFSET_FILL)
                    Gl.polygonOffset(-1, -1)
                    Gl.cullFace(Gl.BACK)
                    Gl.drawArrays(Gl.TRIANGLES, 0, Mesh.Count)
                    Gl.disable(Gl.POLYGON_OFFSET_FILL)
                }
            }
        }

        this.#DrawFillPreview()

        Gl.depthMask(true)
        Gl.disable(Gl.BLEND)
        Gl.disable(Gl.CULL_FACE)

        this.#DrawHudOverlay()
    }
}