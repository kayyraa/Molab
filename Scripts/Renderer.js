const Mat4 = globalThis.Mat4
const GlApi = globalThis.GlApi
const Quat = globalThis.Quat
const BuildGlassShellMesh = (...A) => globalThis.BuildGlassShellMesh(...A)
const BuildFilterConeMesh = (...A) => globalThis.BuildFilterConeMesh(...A)
const BuildEquipmentMesh = (...A) => globalThis.BuildEquipmentMesh(...A)
const BuildCorkMesh = (...A) => globalThis.BuildCorkMesh(...A)
const BuildBalloonMesh = (...A) => globalThis.BuildBalloonMesh(...A)
const BuildSolidSpecimenMesh = (...A) => globalThis.BuildSolidSpecimenMesh(...A)
const BuildBentTubeMesh = (...A) => globalThis.BuildBentTubeMesh(...A)
const BuildUnitCylinderMesh = (...A) => globalThis.BuildUnitCylinderMesh(...A)
const BuildIcosphere = (...A) => globalThis.BuildIcosphere(...A)
const Fin = (Value, Fallback) => Number.isFinite(Value) ? Value : Fallback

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

function BuildFormulaSegments(Parts, StateTag) {
    const Segs = []
    for (const Raw of Parts ?? []) {
        const Part = String(Raw)
        const Match = Part.match(/^([A-Za-z()]+)-(\d+)$/)
        if (Match) {
            Segs.push({ Text: Match[1], Sub: false })
            Segs.push({ Text: Match[2], Sub: true })
        } else if (Part.startsWith("-") && /^\-\d+$/.test(Part)) {
            Segs.push({ Text: Part.slice(1), Sub: true })
        } else {
            Segs.push({ Text: Part.replace("-", ""), Sub: false })
        }
    }
    if (StateTag) {
        Segs.push({ Text: `(${StateTag})`, Sub: true })
    }
    return Segs
}

function DrawRichFormula(Ctx, Parts, StateTag, AnchorX, Y, Align = "right") {
    const Segs = BuildFormulaSegments(Parts, StateTag)
    const MainFont = `11.5px "Fragment Mono", monospace`
    const SubFont = `8.6px "Fragment Mono", monospace`
    let TotalW = 0
    for (const Seg of Segs) {
        Ctx.font = Seg.Sub ? SubFont : MainFont
        Seg.Width = Ctx.measureText(Seg.Text).width
        TotalW += Seg.Width
    }
    let CursorX = Align === "right" ? AnchorX - TotalW : Align === "center" ? AnchorX - TotalW * 0.5 : AnchorX
    Ctx.textAlign = "left"
    for (const Seg of Segs) {
        Ctx.font = Seg.Sub ? SubFont : MainFont
        Ctx.fillText(Seg.Text, CursorX, Seg.Sub ? Y + 3.2 : Y)
        CursorX += Seg.Width
    }
    Ctx.font = MainFont
    return TotalW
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
    StopcockQuat = new Float32Array(4)
    StirQuat = new Float32Array(4)
    DefaultColorVec = new Float32Array([1, 1, 1])

    AoData = new Float32Array(96)
    AoTint = new Float32Array(96)
    LightPosRad = new Float32Array(16)
    LightColor = new Float32Array(16)
    LightCount = 0
    EffectData = new Float32Array(960 * 12)
    BubbleInstData = new Float32Array(256 * 12)
    RippleVecs = new Float32Array(24)
    VesselMeshCache = new Map()
    FilterMeshCache = new Map()
    EquipmentMeshCache = new Map()
    SolidMeshCache = new Map()
    ConnectorMeshCache = new Map()
    ParticleMeshCache = new Map()
    MeshGroups = new Map()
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
        this.Post = globalThis.PostProcessor ? new globalThis.PostProcessor(this.Api) : null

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
        const [Vs, Fs, PostSrc] = await Promise.all([
            fetch("Assets/Shaders/Vertex.glsl").then(R => R.text()),
            fetch("Assets/Shaders/Fragment.glsl").then(R => R.text()),
            fetch("Assets/Shaders/Post.glsl").then(R => R.text())
        ])
        const Inject = (Src, Pass) => Src.replace("\n", `\n#define ${Pass}Pass\n`)
        for (const Pass of ["Sky", "Floor", "Vessel", "Equipment", "Flame", "Cork", "Balloon", "SolidObj", "Liquid", "FoamCol", "Powder", "Gas", "Effect", "Mesh", "Preview"]) {
            this[`${Pass}Program`] = this.Api.Link(Inject(Vs, Pass), Inject(Fs, Pass))
        }
        if (this.Post) {
            this.Post.Init(PostSrc)
            this.Post.Resize(this.Canvas.width, this.Canvas.height)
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

    #GetFilterMesh(Vessel) {
        const Key = Vessel.GetMeshKey()
        let Mesh = this.FilterMeshCache.get(Key)
        if (!Mesh) {
            const Data = BuildFilterConeMesh(Vessel, 48)
            Mesh = this.Api.UploadStaticVao(Data, 7)
            this.FilterMeshCache.set(Key, Mesh)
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

    #GetSolidMesh(Shape) {
        let Mesh = this.SolidMeshCache.get(Shape)
        if (!Mesh) {
            const Data = BuildSolidSpecimenMesh(Shape)
            Mesh = this.Api.UploadStaticVao(Data)
            this.SolidMeshCache.set(Shape, Mesh)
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
        this.BalloonMesh = this.Api.UploadStaticVao(BuildBalloonMesh(64, 48))
        this.StandRingMesh = this.Api.UploadStaticVao(BuildEquipmentMesh("StandRing"), 7)
        this.StandClampMesh = this.Api.UploadStaticVao(BuildEquipmentMesh("StandClamp"), 7)
        this.StirBarMesh = this.Api.UploadStaticVao(BuildEquipmentMesh("StirBar"), 7)
        this.StopcockBodyMesh = this.Api.UploadStaticVao(BuildEquipmentMesh("StopcockBody"), 7)
        this.StopcockHandleMesh = this.Api.UploadStaticVao(BuildEquipmentMesh("StopcockHandle"), 7)

        const DiscData = BuildDiscMesh(64)
        this.DiscMesh = this.Api.UploadStaticVao(DiscData)

        const DummyBottle = new globalThis.Vessel("ReagentBottle")
        this.GhostBottleMesh = this.Api.UploadStaticVao(BuildGlassShellMesh(DummyBottle, 56))
        DummyBottle.Destroy()

        const LiqData = BuildUnitCylinderMesh(128, 64)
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

        const SphereData = BuildIcosphere(2)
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
        if (this.Post) this.Post.Resize(this.Canvas.width, this.Canvas.height)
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
        let T
        if (Math.abs(Dy) > 0.001) {
            T = (PlaneY - Ray.Origin[1]) / Dy
            if (T < 0.1) T = 0.1
            if (T > 40) T = 40
        } else {
            T = 8
        }
        const X = Ray.Origin[0] + Ray.Direction[0] * T
        const Z = Ray.Origin[2] + Ray.Direction[2] * T
        return [
            Math.max(-6.5, Math.min(6.5, X)),
            PlaneY,
            Math.max(-3.0, Math.min(3.0, Z))
        ]
    }

    ScreenToVerticalPlane(ClientX, ClientY, PlaneZ = 0) {
        const Ray = this.ScreenRay(ClientX, ClientY)
        const Dz = Ray.Direction[2]
        const T = Math.abs(Dz) > 0.02 ? Math.max(0.5, Math.min(28, (PlaneZ - Ray.Origin[2]) / Dz)) : 8
        const X = Math.max(-6.2, Math.min(6.2, Ray.Origin[0] + Ray.Direction[0] * T))
        const Y = Math.max(0.02, Math.min(4.2, Ray.Origin[1] + Ray.Direction[1] * T))
        return [X, Y, PlaneZ]
    }

    SolidObjectHalfExtents(Obj) {
        const [Hx, Hy, Hz] = Obj.HalfExtents
        if (Obj.Shape === "Sphere") {
            const R = Math.max(Hx, 0.05)
            return [R, R, R]
        }
        if (Obj.Shape === "Cube") {
            const R = Math.max(Hx, 0.05)
            return [R, R, R]
        }
        if (Obj.Shape === "Strip") {
            return [Math.max(Hx, 0.04), Math.max(Hy, 0.04), Math.max(Hz, 0.02)]
        }
        return [Math.max(Hx, 0.03), Math.max(Hy, 0.05), Math.max(Hz, 0.03)]
    }

    SolidObjectEndpoints(Obj) {
        const Half = this.SolidObjectHalfExtents(Obj)
        const HalfVec = [0, Half[1], 0]
        const WorldHalf = [0, 0, 0]
        Quat.RotateVec(Obj.Orientation, HalfVec, WorldHalf)
        return {
            A: [Obj.Position[0] - WorldHalf[0], Obj.Position[1] - WorldHalf[1], Obj.Position[2] - WorldHalf[2]],
            B: [Obj.Position[0] + WorldHalf[0], Obj.Position[1] + WorldHalf[1], Obj.Position[2] + WorldHalf[2]]
        }
    }

    HitTestSolidObject(ClientX, ClientY) {
        if (!this.Physics || !this.Physics.SolidObjects.length) return null
        const Ray = this.ScreenRay(ClientX, ClientY)
        let Best = null
        let BestDist = Infinity
        const Ox = Ray.Origin[0], Oy = Ray.Origin[1], Oz = Ray.Origin[2]
        const Dx = Ray.Direction[0], Dy = Ray.Direction[1], Dz = Ray.Direction[2]
        const InvQ = new Float32Array(4)
        const LocalOrigin = [0, 0, 0]
        const LocalDir = [0, 0, 0]

        for (const Obj of this.Physics.SolidObjects) {
            if (Obj.IsDestroyed) continue
            const Half = this.SolidObjectHalfExtents(Obj)
            const Pad = 0.04
            const Hx = Half[0] + Pad
            const Hy = Half[1] + Pad
            const Hz = Half[2] + Pad

            Quat.Conjugate(Obj.Orientation, InvQ)
            const Rel = [Ox - Obj.Position[0], Oy - Obj.Position[1], Oz - Obj.Position[2]]
            Quat.RotateVec(InvQ, Rel, LocalOrigin)
            Quat.RotateVec(InvQ, [Dx, Dy, Dz], LocalDir)

            let TMin = 0.02
            let TMax = 40.0
            let Hit = true
            const Axes = [
                [LocalOrigin[0], LocalDir[0], Hx],
                [LocalOrigin[1], LocalDir[1], Hy],
                [LocalOrigin[2], LocalDir[2], Hz]
            ]
            for (const [O, D, H] of Axes) {
                if (Math.abs(D) < 1e-8) {
                    if (O < -H || O > H) { Hit = false; break }
                    continue
                }
                const InvD = 1 / D
                let T1 = (-H - O) * InvD
                let T2 = (H - O) * InvD
                if (T1 > T2) { const Tmp = T1; T1 = T2; T2 = Tmp }
                if (T1 > TMin) TMin = T1
                if (T2 < TMax) TMax = T2
                if (TMin > TMax) { Hit = false; break }
            }
            if (Hit && TMin < BestDist) {
                BestDist = TMin
                Best = {
                    SolidObject: Obj,
                    Dist: TMin,
                    LocalY: LocalOrigin[1] + LocalDir[1] * TMin
                }
            }
        }
        return Best
    }

    HitTestVessel(ClientX, ClientY) {
        if (!this.Physics) return null
        const Ray = this.ScreenRay(ClientX, ClientY)
        const Model = (this.HitModel ??= new Float32Array(16))
        const Inv = (this.HitInv ??= new Float32Array(16))
        let Best = null
        let BestDist = Infinity

        for (const V of this.Physics.Vessels) {
            if (V.IsDestroyed) continue
            const Sx = V.EffectiveScaleX
            const Sy = V.EffectiveScaleY
            const H = V.Height
            Mat4.ComposeVessel(Model, V.Position, V.Tilt, V.EffectiveHeight * 0.45, Sx, Sy)
            Mat4.Invert(Model, Inv)

            const Ox = Ray.Origin[0], Oy = Ray.Origin[1], Oz = Ray.Origin[2]
            const Dx = Ray.Direction[0], Dy = Ray.Direction[1], Dz = Ray.Direction[2]
            const Lo = [
                Inv[0] * Ox + Inv[4] * Oy + Inv[8] * Oz + Inv[12],
                Inv[1] * Ox + Inv[5] * Oy + Inv[9] * Oz + Inv[13],
                Inv[2] * Ox + Inv[6] * Oy + Inv[10] * Oz + Inv[14]
            ]
            const Ld = [
                Inv[0] * Dx + Inv[4] * Dy + Inv[8] * Dz,
                Inv[1] * Dx + Inv[5] * Dy + Inv[9] * Dz,
                Inv[2] * Dx + Inv[6] * Dy + Inv[10] * Dz
            ]

            const Pad = 0.04
            let MaxR = 0
            for (let K = 0; K <= 8; K++) MaxR = Math.max(MaxR, V.RadiusAt(K / 8))
            const Inf = V.HasBalloon ? V.BalloonInflation : 0
            const BulbR = 0.08 + Inf * 0.235
            const BalloonTop = V.HasBalloon ? 0.04 + (0.18 + Inf * 0.56) * 0.96 : 0
            if (V.HasBalloon) MaxR = Math.max(MaxR, BulbR * 1.05)
            MaxR += Pad
            const YMin = -Pad
            const YMax = H + Pad + BalloonTop

            let TNear = 0.02
            let TFar = 60
            const Slabs = [[Lo[0], Ld[0], -MaxR, MaxR], [Lo[1], Ld[1], YMin, YMax], [Lo[2], Ld[2], -MaxR, MaxR]]
            let Miss = false
            for (const [O, D, A, B] of Slabs) {
                if (Math.abs(D) < 1e-9) {
                    if (O < A || O > B) { Miss = true; break }
                    continue
                }
                let T1 = (A - O) / D
                let T2 = (B - O) / D
                if (T1 > T2) { const T = T1; T1 = T2; T2 = T }
                if (T1 > TNear) TNear = T1
                if (T2 < TFar) TFar = T2
                if (TNear > TFar) { Miss = true; break }
            }
            if (Miss) continue

            const Inside = T => {
                const X = Lo[0] + Ld[0] * T
                const Y = Lo[1] + Ld[1] * T
                const Z = Lo[2] + Ld[2] * T
                const R = Math.hypot(X, Z)
                if (Y >= -Pad && Y <= H + Pad) {
                    return R <= V.RadiusAt(Math.max(0, Math.min(1, Y / H))) + Pad
                }
                if (V.HasBalloon && Y > H && Y <= H + BalloonTop) {
                    const Lim = Y < H + 0.06 ? V.NeckRadius * 1.04 : BulbR * 1.05
                    return R <= Lim + Pad
                }
                return false
            }

            const Steps = 48
            const Span = TFar - TNear
            let Hit = -1
            let Prev = TNear
            if (Inside(TNear)) {
                Hit = TNear
            } else {
                for (let S = 1; S <= Steps; S++) {
                    const T = TNear + (Span * S) / Steps
                    if (Inside(T)) {
                        let A = Prev
                        let B = T
                        for (let I = 0; I < 8; I++) {
                            const M = (A + B) * 0.5
                            if (Inside(M)) B = M
                            else A = M
                        }
                        Hit = B
                        break
                    }
                    Prev = T
                }
            }
            if (Hit < 0 || Hit >= BestDist) continue

            BestDist = Hit
            const Ly = Lo[1] + Ld[1] * Hit
            const ClampedY = Math.max(0, Math.min(H, Ly))
            Best = {
                Vessel: V,
                LocalX: (Lo[0] + Ld[0] * Hit) * Sx,
                LocalY: ClampedY * Sy,
                LocalZ: (Lo[2] + Ld[2] * Hit) * Sx,
                RelativeY: H > 0.001 ? ClampedY / H : 0,
                Dist: Hit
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
        const ChemSys = this.Physics?.Chemistry
        for (const V of Vessels) {
            const Count = this.BubbleCounts.get(V.Id) ?? 0
            let Boil = 0
            if (ChemSys && V.Liquids.length > 0) {
                for (const L of V.Liquids) {
                    const Chem = globalThis.Chemicals[L.Kind]
                    if (!Chem) continue
                    const EffBoil = ChemSys.EffectiveBoilingPoint(Chem, V.Pressure)
                    if (V.Temperature > EffBoil - 6) {
                        Boil = Math.max(Boil, Math.min(1, (V.Temperature - (EffBoil - 6)) / 12))
                    }
                }
            }
            const Slosh = Math.min(0.55, Math.abs(V.SloshVx) * 0.065 + Math.abs(V.SloshVz) * 0.065)
            const Swirl = Math.min(0.45, Math.abs(V.SwirlOmega) * 0.05)
            const AgitTarget = Math.min(1, Count * 0.032 + Boil * 0.55 + Swirl + Slosh + Math.abs(V.Tilt) * 0.38 + (V.Grabbed ? 0.12 : 0))
            const FoamTarget = Math.min(1, Count * 0.035 + Boil * 0.6)
            const PrevAgit = V.RenderAgitation ?? 0
            const PrevFoam = V.RenderFoam ?? 0
            V.RenderAgitation = PrevAgit + (AgitTarget - PrevAgit) * Math.min(1, Dt * 5)
            V.RenderFoam = PrevFoam + (FoamTarget - PrevFoam) * Math.min(1, Dt * (FoamTarget > PrevFoam ? 2.4 : 0.9))
        }
    }

    #FillRippleBuffer(Vessel, SimTime) {
        const Ripples = Vessel.Ripples
        for (let I = 0; I < 6; I++) {
            const R = Ripples?.[I]
            if (R) {
                const Age = SimTime - R.BirthTime
                if (Age >= 0 && Age <= 2.4) {
                    this.RippleVecs[I * 4] = R.X
                    this.RippleVecs[I * 4 + 1] = R.Z
                    this.RippleVecs[I * 4 + 2] = Age
                    this.RippleVecs[I * 4 + 3] = R.Amp
                    continue
                }
            }
            this.RippleVecs[I * 4] = 0
            this.RippleVecs[I * 4 + 1] = 0
            this.RippleVecs[I * 4 + 2] = -1
            this.RippleVecs[I * 4 + 3] = 0
        }
    }

    #ComputeVesselLayers(Vessel) {
        const Layout = Vessel.GetLayerLayout()
        const Cap = Math.max(1, Vessel.EffectiveCapacity)
        const Sx = Vessel.EffectiveScaleX
        const Sy = Vessel.EffectiveScaleY
        const BetaL = Math.max(-2.8, Math.min(2.8, Vessel.Tilt - (Vessel.SloshX ?? 0) * 0.6))
        const BetaP = Math.max(-2.8, Math.min(2.8, Vessel.PowderBeta ?? 0))
        const AbOf = Beta => [-Math.sin(Beta) * Sx, Math.cos(Beta) * Sy]
        const AbL = AbOf(BetaL)
        const AbP = AbOf(BetaP)

        let Cum = 0
        let PrevLo = -1e4
        const BottomSolids = Layout.SolidLayers.filter(Info => !Info.Buoyant)
        const TopSolids = Layout.SolidLayers.filter(Info => Info.Buoyant)

        const MapSolid = Info => {
            const UseLiquidBeta = !!Info.Solid.Frozen || Info.Buoyant
            const Beta = UseLiquidBeta ? BetaL : BetaP
            const Ab = UseLiquidBeta ? AbL : AbP
            const Lo = Cum > 0 ? Vessel.PlaneOffsetForVolume(Beta, Cum) : -1e4
            Cum += Info.Solid.Volume
            const Hi = Vessel.PlaneOffsetForVolume(Beta, Cum)
            const Trans = Fin(Info.Solid.Transparency, 0)
            return {
                Ab, Lo, Hi,
                Bottom: Info.BottomT,
                Top: Info.TopT,
                Thick: (Info.Solid.Volume / Cap) * 0.8,
                R: Fin(Info.Solid.R, 0.8),
                G: Fin(Info.Solid.G, 0.8),
                B: Fin(Info.Solid.B, 0.8),
                Roughness: Fin(Info.Solid.Roughness, 0.7),
                Metallic: Fin(Info.Solid.Metallic, 0),
                Transparency: Trans,
                Emissive: Fin(Info.Solid.Emissive, 0),
                IsTop: Info.IsTop ? 1 : 0,
                Wetness: Vessel.TotalLiquidVolume > 0.1 ? 1 : 0,
                GrainSize: Info.Solid.GrainSize ?? 0,
                IsFrozen: Info.Solid.Frozen ? 1 : 0,
                Buoyant: !!Info.Buoyant,
                IsTranslucent: Trans > 0.05
            }
        }

        const SolidLayers = BottomSolids.map(MapSolid)

        PrevLo = Cum > 0 ? Vessel.PlaneOffsetForVolume(BetaL, Cum) : -1e4
        const LiquidLayers = Layout.LiquidLayers.map(Info => {
            const Chem = globalThis.Chemicals[Info.Liquid.Kind]
            const IsMercury = Info.Liquid.Metallic > 0.5 || Chem?.Key === "Mercury"
            Cum += Info.Liquid.Volume
            const Hi = Vessel.PlaneOffsetForVolume(BetaL, Cum)
            const Layer = {
                Ab: AbL, Lo: PrevLo, Hi,
                Bottom: Info.BottomT,
                Top: Info.TopT,
                Thick: (Info.Liquid.Volume / Cap) * 0.85,
                R: Fin(Info.Liquid.R, 0.64),
                G: Fin(Info.Liquid.G, 0.88),
                B: Fin(Info.Liquid.B, 0.99),
                Transparency: Fin(Info.Liquid.Transparency, 0.85),
                Metallic: Fin(Info.Liquid.Metallic, 0),
                Wetting: IsMercury ? -1 : 1
            }
            PrevLo = Hi
            return Layer
        })

        for (const Info of TopSolids) {
            SolidLayers.push(MapSolid(Info))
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
                    Bottom: Math.max(0.02, Layout.SurfaceTopT ?? Layout.LiquidTopT),
                    Top: 0.96,
                    R: Fin(Gr / TotalGas, 0.9),
                    G: Fin(Gg / TotalGas, 0.9),
                    B: Fin(Gb / TotalGas, 0.9),
                    Density: Fin(Math.min(0.68, (Gt / TotalGas) * (0.38 + (TotalGas / Cap) * 0.62)), 0.2)
                }
            }
        }

        let FoamLayer = null
        if ((Vessel.FoamColumn ?? 0) > 0.5) {
            const BaseFloor = Vessel.Shape === "Funnel" ? 0.45 : Vessel.Shape === "Buchner" ? 0.57 : 0.028
            const FoamBotT = Layout.HasLiquid ? Layout.LiquidTopT : Math.max(BaseFloor, Layout.SolidTopT)
            const TargetTopT = BaseFloor + Vessel.HeightForVolumeFrac((Vessel.TotalVolume + Vessel.FoamColumn) / Cap) * (1 - BaseFloor)
            const FoamTopT = Math.min(0.985, Math.max(FoamBotT + 0.02, TargetTopT))
            let Fr = 0.95, Fg = 0.98, Fb = 1.0, TotalL = 0
            for (const L of Vessel.Liquids) {
                if (TotalL === 0) { Fr = 0; Fg = 0; Fb = 0 }
                Fr += L.R * L.Volume
                Fg += L.G * L.Volume
                Fb += L.B * L.Volume
                TotalL += L.Volume
            }
            if (TotalL > 0) {
                Fr = 0.60 + (Fr / TotalL) * 0.40
                Fg = 0.60 + (Fg / TotalL) * 0.40
                Fb = 0.60 + (Fb / TotalL) * 0.40
            }
            FoamLayer = {
                Bottom: FoamBotT,
                Top: FoamTopT,
                R: Fr,
                G: Fg,
                B: Fb
            }
        }

        return { SolidLayers, LiquidLayers, GasLayer, FoamLayer }
    }

    #DrawSolidLayer(V, Layer, SimTime, SteepPowder, DrawBackFront = false) {
        const Gl = this.Gl
        const IsIceSlope = !!Layer.IsFrozen || Layer.Buoyant
        const SlopeX = IsIceSlope ? (Math.tan(V.Tilt) - V.SloshX * 0.5) : 0
        const SlopeZ = IsIceSlope ? (V.SloshZ * 0.5) : 0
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
            LayerBottom: SteepPowder ? 0 : Layer.Bottom,
            LayerTop: SteepPowder ? 0.995 : Layer.Top,
            UseClip: SteepPowder ? 1 : 0,
            PlaneAB: Layer.Ab,
            PlaneD: [Layer.Lo, Layer.Hi],
            ClipThick: Layer.Thick,
            TiltSlosh: [SlopeX, SlopeZ],
            BottomTiltSlosh: [0, 0],
            TopWaveScale: 0,
            BottomWaveScale: 0,
            IsTopLayer: Layer.IsTop,
            IsFrozen: Layer.IsFrozen,
            Time: SimTime,
            Agitation: 0,
            Foam: 0,
            Wetness: Layer.Wetness,
            ScaleX: V.EffectiveScaleX,
            ScaleY: V.EffectiveScaleY,
            SwirlOmega: 0,
            SwirlAngle: 0,
            Wetting: 1,
            RippleData: this.RippleVecs,
            BaseColor: [Layer.R, Layer.G, Layer.B],
            Roughness: Layer.Roughness,
            Metallic: Layer.Metallic,
            Transparency: Layer.Transparency,
            Emissive: Layer.Emissive,
            GrainScale: 4.0 / (1.0 + (Layer.GrainSize ?? 0) * 2.8),
            LightCount: this.LightCount,
            LightPosRad: this.LightPosRad,
            LightColor: this.LightColor
        })
        if (DrawBackFront) {
            Gl.cullFace(Gl.FRONT)
            Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
            Gl.cullFace(Gl.BACK)
            Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
        } else {
            Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
        }
    }

    #DrawInstancedEffects(Data, Count) {
        if (Count <= 0) return
        const Gl = this.Gl
        Gl.bindBuffer(Gl.ARRAY_BUFFER, this.EffectInstBuf)
        Gl.bufferSubData(Gl.ARRAY_BUFFER, 0, Data, 0, Count * 12)
        Gl.enable(Gl.BLEND)
        Gl.blendFunc(Gl.SRC_ALPHA, Gl.ONE_MINUS_SRC_ALPHA)
        Gl.depthMask(false)
        Gl.useProgram(this.EffectProgram)
        this.Api.Set(this.EffectProgram, { ViewProj: this.ViewProj, CameraPos: this.CamPos })
        Gl.bindVertexArray(this.EffectVao)
        Gl.drawArraysInstanced(Gl.TRIANGLES, 0, this.EffectVertCount, Count)
    }

    #GetParticleMesh(Kind, Variant) {
        const Key = `${Kind}#${Variant}`
        let Mesh = this.ParticleMeshCache.get(Key)
        if (Mesh) return Mesh
        const Data = globalThis.ParticleKinds.BuildMesh(Kind, Variant)
        if (!Data) return null
        const Gl = this.Gl
        const Vao = Gl.createVertexArray()
        Gl.bindVertexArray(Vao)
        Gl.bindBuffer(Gl.ARRAY_BUFFER, Gl.createBuffer())
        Gl.bufferData(Gl.ARRAY_BUFFER, Data, Gl.STATIC_DRAW)
        Gl.enableVertexAttribArray(0)
        Gl.vertexAttribPointer(0, 3, Gl.FLOAT, false, 36, 0)
        Gl.enableVertexAttribArray(1)
        Gl.vertexAttribPointer(1, 3, Gl.FLOAT, false, 36, 12)
        Gl.enableVertexAttribArray(5)
        Gl.vertexAttribPointer(5, 3, Gl.FLOAT, false, 36, 24)
        const InstBuf = Gl.createBuffer()
        Gl.bindBuffer(Gl.ARRAY_BUFFER, InstBuf)
        Gl.bufferData(Gl.ARRAY_BUFFER, 12 * 768 * 4, Gl.DYNAMIC_DRAW)
        for (let I = 0; I < 3; I++) {
            Gl.enableVertexAttribArray(2 + I)
            Gl.vertexAttribPointer(2 + I, 4, Gl.FLOAT, false, 48, I * 16)
            Gl.vertexAttribDivisor(2 + I, 1)
        }
        Mesh = { Vao, InstBuf, Count: Data.length / 9 }
        this.ParticleMeshCache.set(Key, Mesh)
        return Mesh
    }

    #DrawMeshParticles() {
        const Particles = this.Physics?.Particles
        if (!Particles || !this.MeshProgram) return
        Particles.CollectMeshes(this.MeshGroups)
        const Gl = this.Gl
        let Started = false
        for (const Group of this.MeshGroups.values()) {
            if (Group.Count <= 0) continue
            const Mesh = this.#GetParticleMesh(Group.Kind, Group.Variant)
            if (!Mesh) continue
            if (!Started) {
                Started = true
                Gl.disable(Gl.CULL_FACE)
                Gl.enable(Gl.BLEND)
                Gl.blendFunc(Gl.SRC_ALPHA, Gl.ONE_MINUS_SRC_ALPHA)
                Gl.useProgram(this.MeshProgram)
                this.Api.Set(this.MeshProgram, { ViewProj: this.ViewProj, CameraPos: this.CamPos })
            }
            const Mat = globalThis.ParticleKinds.GetMaterial(Group.Kind)
            Gl.depthMask(Mat.Alpha >= 1)
            this.Api.Set(this.MeshProgram, { MatA: Mat.A, MatB: Mat.B })
            Gl.bindVertexArray(Mesh.Vao)
            Gl.bindBuffer(Gl.ARRAY_BUFFER, Mesh.InstBuf)
            Gl.bufferSubData(Gl.ARRAY_BUFFER, 0, Group.Data, 0, Group.Count * 12)
            Gl.drawArraysInstanced(Gl.TRIANGLES, 0, Mesh.Count, Group.Count)
        }
        if (Started) Gl.depthMask(true)
    }

    #DrawEffects() {
        const P = this.Physics
        if (!P?.Particles) return
        const Count = P.Particles.CollectForRender(this.EffectData, 960)
        this.#DrawInstancedEffects(this.EffectData, Count)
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

        if (this.Physics && this.ShowLabels) {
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
                const ShowBalloon = V.HasBalloon && V.BalloonVolume > 0.5
                if (!Summary.length && !ShowTemp && !ShowPress && !ShowBalloon) continue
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
                if (ShowBalloon) {
                    Ctx.textAlign = "right"
                    Ctx.fillStyle = "rgb(255, 196, 202)"
                    Ctx.fillText(`Balloon ${Math.round(V.BalloonVolume)}mL`, X, Y)
                    Y += 15
                }
                const MaxItems = Math.min(5, Summary.length)
                for (let I = 0; I < MaxItems; I++) {
                    const Row = Summary[I]
                    let AmountStr = Row.Amount < 0.2 ? "<0.2" : Row.Amount.toFixed(1)
                    if (this.LabelUnit === "g") {
                        const MatchedChem = globalThis.Chemicals.find(C => C.Formula.join("").replace(/\(aq\)/g, "") === Row.Formula.join(""))
                        const Grams = Row.Amount * (MatchedChem?.Density ?? 1.0)
                        AmountStr = Grams < 0.2 ? "<0.2g" : `${Grams.toFixed(1)}g`
                    } else if (this.LabelUnit === "mol") {
                        const MatchedChem = globalThis.Chemicals.find(C => C.Formula.join("").replace(/\(aq\)/g, "") === Row.Formula.join(""))
                        const Grams = Row.Amount * (MatchedChem?.Density ?? 1.0)
                        const Mol = MatchedChem?.MolarMass ? Grams / MatchedChem.MolarMass : 0
                        AmountStr = Mol < 0.02 ? "<0.02" : `${Mol.toFixed(2)}m`
                    }
                    Ctx.font = `11.5px "Fragment Mono", monospace`
                    const AmtW = Ctx.measureText(AmountStr).width
                    const FormulaRightX = X - Math.max(46, AmtW + 10)
                    Ctx.fillStyle = `rgb(${Math.min(255, Row.Color[0] + 75)}, ${Math.min(255, Row.Color[1] + 75)}, ${Math.min(255, Row.Color[2] + 75)})`
                    DrawRichFormula(Ctx, Row.Formula, Row.StateTag, FormulaRightX, Y, "right")
                    Ctx.textAlign = "right"
                    Ctx.fillStyle = "rgba(255, 255, 255, 0.94)"
                    Ctx.fillText(AmountStr, X, Y)
                    Y += 15
                }
            }

            for (const Obj of this.Physics.SolidObjects) {
                if (Obj.IsDestroyed) continue
                const Pt = this.ProjectToScreen(Obj.Position[0], Obj.Position[1] + Obj.EffectiveRadius + 0.16, Obj.Position[2])
                if (!Pt) continue
                const Chem = globalThis.Chemicals[Obj.Kind]
                const StateTag = Obj.Temperature >= 2500 ? "p" : (!Obj.Burning && Chem?.Melt != null && Obj.Temperature >= Chem.Melt ? "l" : "s")
                const Grams = Obj.VolumeMl * Obj.Density
                Ctx.fillStyle = "rgba(255, 255, 255, 0.92)"
                if (Obj.Label) {
                    Ctx.textAlign = "center"
                    Ctx.fillText(`${Obj.Label} ${Grams.toFixed(1)}g`, Pt.X, Pt.Y)
                } else {
                    const MassText = ` ${Grams.toFixed(1)}g`
                    Ctx.font = `11.5px "Fragment Mono", monospace`
                    const MassW = Ctx.measureText(MassText).width
                    const Segs = BuildFormulaSegments(Obj.Formula, StateTag)
                    let FormulaW = 0
                    for (const Seg of Segs) {
                        Ctx.font = Seg.Sub ? `8.6px "Fragment Mono", monospace` : `11.5px "Fragment Mono", monospace`
                        FormulaW += Ctx.measureText(Seg.Text).width
                    }
                    const StartX = Pt.X - (FormulaW + MassW) * 0.5
                    DrawRichFormula(Ctx, Obj.Formula, StateTag, StartX, Pt.Y, "left")
                    Ctx.textAlign = "left"
                    Ctx.fillText(MassText, StartX + FormulaW, Pt.Y)
                }
                if (Math.abs(Obj.Temperature - this.Physics.AmbientTemperature) > 4) {
                    Ctx.textAlign = "center"
                    Ctx.fillStyle = Obj.Temperature > 150 ? "rgb(255, 195, 118)" : "rgb(176, 232, 255)"
                    Ctx.fillText(`${Math.round(Obj.Temperature)}°C`, Pt.X, Pt.Y + 14)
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
                        : Eq.IsStirrer
                            ? `${Eq.Active ? Math.round(Eq.TargetTemp) + "°C" : "OFF"}${Eq.Active && Eq.StirActive ? " · STIR" : ""}`
                            : `${Eq.Active ? "ON" : "OFF"} ${Eq.Active ? Math.round(Eq.TargetTemp) + "°C" : ""}`
                    Ctx.fillText(Label.trim(), Pt.X, Y)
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

        const UsingPost = this.Post ? this.Post.BeginScene() : false
        if (!UsingPost) {
            Gl.viewport(0, 0, this.Canvas.width, this.Canvas.height)
        }
        Gl.clear(Gl.COLOR_BUFFER_BIT | Gl.DEPTH_BUFFER_BIT)

        Gl.disable(Gl.DEPTH_TEST)
        Gl.depthMask(false)
        Gl.disable(Gl.CULL_FACE)
        Gl.disable(Gl.BLEND)
        Gl.useProgram(this.SkyProgram)
        Gl.bindVertexArray(this.EmptyVao)
        Gl.drawArrays(Gl.TRIANGLES, 0, 3)

        if (!this.Physics) {
            if (UsingPost) this.Post.EndSceneAndRender(0, 0)
            this.#DrawHudOverlay()
            return
        }

        const SimTime = this.Physics.Time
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

        this.LightCount = this.Physics.Particles
            ? this.Physics.Particles.CollectLights(this.LightPosRad, this.LightColor, 4)
            : 0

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
        for (const Obj of this.Physics.SolidObjects) {
            if (AoCount >= 24 || Obj.IsDestroyed || Obj.Position[1] > 0.6) continue
            this.AoData[AoCount * 4] = Obj.Position[0]
            this.AoData[AoCount * 4 + 1] = Obj.Position[1]
            this.AoData[AoCount * 4 + 2] = Obj.Position[2]
            this.AoData[AoCount * 4 + 3] = Math.max(0.10, Obj.EffectiveRadius * 1.4)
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
            CameraPos: this.CamPos,
            AoCount,
            AoData: this.AoData,
            AoTint: this.AoTint,
            LightCount: this.LightCount,
            LightPosRad: this.LightPosRad,
            LightColor: this.LightColor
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
                HasCustomColor: Eq.CustomColor ? 1 : 0,
                LightCount: this.LightCount,
                LightPosRad: this.LightPosRad,
                LightColor: this.LightColor
            })
            Gl.bindVertexArray(Mesh.Vao)
            Gl.drawArrays(Gl.TRIANGLES, 0, Mesh.Count)

            if (Eq.Kind === "Stand") {
                const HeldNarrow = Vessels.some(V => !V.OnStandBase && V.ParentSupport === Eq && V.EffectiveBaseRadius < 0.36 && !V.IsFunnel && !V.IsSeparatory)
                const SupportMesh = HeldNarrow ? this.StandClampMesh : this.StandRingMesh
                Mat4.ComposeBox(this.ModelMatrix, [Eq.Position[0], Eq.Position[1] + Eq.EffectiveSupportHeight, Eq.Position[2]], 1, 1)
                Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
                this.Api.Set(this.EquipmentProgram, {
                    Model: this.ModelMatrix,
                    NormalMatrix: this.NormalMatrix
                })
                Gl.bindVertexArray(SupportMesh.Vao)
                Gl.drawArrays(Gl.TRIANGLES, 0, SupportMesh.Count)
            }
        }

        for (const V of Vessels) {
            if (V.IsFunnel && V.HasFilter) {
                const FilterMesh = this.#GetFilterMesh(V)
                if (FilterMesh) {
                    Mat4.ComposeVessel(this.ModelMatrix, V.Position, V.Tilt, V.EffectiveHeight * 0.45, V.EffectiveScaleX, V.EffectiveScaleY)
                    Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
                    Gl.useProgram(this.EquipmentProgram)
                    this.Api.Set(this.EquipmentProgram, {
                        ViewProj: this.ViewProj,
                        Model: this.ModelMatrix,
                        NormalMatrix: this.NormalMatrix,
                        CameraPos: this.CamPos,
                        EquipType: 0,
                        Active: 0,
                        Highlight: 0,
                        CustomColor: this.DefaultColorVec,
                        HasCustomColor: 0,
                        LightCount: this.LightCount,
                        LightPosRad: this.LightPosRad,
                        LightColor: this.LightColor
                    })
                    Gl.disable(Gl.CULL_FACE)
                    Gl.bindVertexArray(FilterMesh.Vao)
                    Gl.drawArrays(Gl.TRIANGLES, 0, FilterMesh.Count)
                    Gl.enable(Gl.CULL_FACE)
                }
            }
            if (V.MagneticStirring) {
                Quat.FromAxisAngle([0, 1, 0], -V.StirBarAngle, this.StirQuat)
                Mat4.ComposeFromQuat(this.ModelMatrix, [V.Position[0], V.Position[1] + 0.055, V.Position[2]], this.StirQuat, V.EffectiveScaleX, V.EffectiveScaleY, V.EffectiveScaleX)
                Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
                Gl.useProgram(this.EquipmentProgram)
                this.Api.Set(this.EquipmentProgram, {
                    ViewProj: this.ViewProj,
                    Model: this.ModelMatrix,
                    NormalMatrix: this.NormalMatrix,
                    CameraPos: this.CamPos,
                    EquipType: 0,
                    Active: 1,
                    Highlight: 0,
                    CustomColor: this.DefaultColorVec,
                    HasCustomColor: 0,
                    LightCount: this.LightCount,
                    LightPosRad: this.LightPosRad,
                    LightColor: this.LightColor
                })
                Gl.bindVertexArray(this.StirBarMesh.Vao)
                Gl.drawArrays(Gl.TRIANGLES, 0, this.StirBarMesh.Count)
            }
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
                Condensation: 0,
                LiquidTopY: 0,
                VesselTemp: V.Temperature,
                CustomColor: V.CustomColor ?? this.DefaultColorVec,
                HasCustomColor: V.CustomColor ? 1 : 0,
                LightCount: this.LightCount,
                LightPosRad: this.LightPosRad,
                LightColor: this.LightColor
            })
            Gl.bindVertexArray(Mesh.Vao)
            Gl.drawArrays(Gl.TRIANGLES, 0, Mesh.Count)
        }

        for (const V of Vessels) {
            if (!V.IsSeparatory) continue
            const Sx = V.EffectiveScaleX
            const Sy = V.EffectiveScaleY
            const StopPos = [V.Position[0], V.Position[1] + 0.24 * Sy, V.Position[2]]
            Gl.useProgram(this.EquipmentProgram)
            Quat.Identity(this.StopcockQuat)
            Mat4.ComposeFromQuat(this.ModelMatrix, StopPos, this.StopcockQuat, Sx, Sy, Sx)
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
            this.Api.Set(this.EquipmentProgram, {
                ViewProj: this.ViewProj,
                Model: this.ModelMatrix,
                NormalMatrix: this.NormalMatrix,
                CameraPos: this.CamPos,
                EquipType: 0,
                Active: 0,
                Highlight: V.Highlight,
                CustomColor: this.DefaultColorVec,
                HasCustomColor: 0,
                LightCount: this.LightCount,
                LightPosRad: this.LightPosRad,
                LightColor: this.LightColor
            })
            Gl.bindVertexArray(this.StopcockBodyMesh.Vao)
            Gl.drawArrays(Gl.TRIANGLES, 0, this.StopcockBodyMesh.Count)
            Quat.FromAxisAngle([1, 0, 0], V.ValveVisual * Math.PI * 0.5, this.StopcockQuat)
            Mat4.ComposeFromQuat(this.ModelMatrix, StopPos, this.StopcockQuat, Sx, Sy, Sx)
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
            this.Api.Set(this.EquipmentProgram, { Model: this.ModelMatrix, NormalMatrix: this.NormalMatrix })
            Gl.bindVertexArray(this.StopcockHandleMesh.Vao)
            Gl.drawArrays(Gl.TRIANGLES, 0, this.StopcockHandleMesh.Count)
        }

        for (const Obj of this.Physics.SolidObjects) {
            if (Obj.IsDestroyed) continue
            const Mesh = this.#GetSolidMesh(Obj.Shape)
            if (!Mesh) continue
            const [Hx, Hy, Hz] = Obj.HalfExtents
            let Sx
            let Sy
            let Sz
            if (Obj.Shape === "Strip") {
                Sx = Hx / 1.25
                Sy = Hy / 0.5
                Sz = Hz / 0.24
            } else if (Obj.Shape === "Cube") {
                Sx = Hx / 1.0
                Sy = Hy / 0.5
                Sz = Hz / 1.0
            } else {
                Sx = Hx
                Sy = Hy / 0.5
                Sz = Hz
            }
            Mat4.ComposeFromQuat(this.ModelMatrix, Obj.Position, Obj.Orientation, Sx, Sy, Sz)
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)

            Gl.useProgram(this.SolidObjProgram)
            this.Api.Set(this.SolidObjProgram, {
                ViewProj: this.ViewProj,
                Model: this.ModelMatrix,
                NormalMatrix: this.NormalMatrix,
                CameraPos: this.CamPos,
                TaperEnd: Obj.TaperEnd,
                TaperTip: Obj.TaperTip,
                TaperSpan: Obj.TaperSpan,
                BaseColor: Obj.CustomColor ?? Obj.Color,
                Roughness: Obj.Roughness,
                Metallic: Obj.Metallic,
                Transparency: Obj.Transparency,
                WetWorldY: Obj.WetWorldY,
                WetMemory: Obj.WetMemory,
                CoatMinY: Obj.CoatMinY,
                CoatMaxY: Obj.CoatMaxY,
                CoatColor: Obj.CoatColor ?? Obj.Color,
                Temperature: Obj.Temperature,
                BurnEnd: Obj.Burning ? (Obj.BurnEnd || 1) : 0,
                Highlight: Obj.Highlight,
                LightCount: this.LightCount,
                LightPosRad: this.LightPosRad,
                LightColor: this.LightColor
            })
            Gl.bindVertexArray(Mesh.Vao)
            Gl.drawArrays(Gl.TRIANGLES, 0, Mesh.Count)
        }

        for (const V of Vessels) {
            const { SolidLayers } = LayersMap.get(V.Id)
            const OpaqueSolids = SolidLayers.filter(L => !L.IsTranslucent)
            if (!OpaqueSolids.length) continue
            Mat4.ComposeVessel(this.ModelMatrix, V.Position, V.Tilt, V.EffectiveHeight * 0.45, V.EffectiveScaleX, V.EffectiveScaleY)
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
            this.#FillRippleBuffer(V, SimTime)
            Gl.useProgram(this.PowderProgram)
            Gl.bindVertexArray(this.LiquidVao)
            Gl.enable(Gl.POLYGON_OFFSET_FILL)
            Gl.polygonOffset(-2, -2)
            const BetaP = Math.max(-2.8, Math.min(2.8, V.PowderBeta ?? 0))
            const SteepPowder = Math.abs(V.Tilt) > 0.28 || Math.abs(BetaP) > 0.28
            for (const Layer of OpaqueSolids) {
                this.#DrawSolidLayer(V, Layer, SimTime, SteepPowder, false)
            }
            Gl.disable(Gl.POLYGON_OFFSET_FILL)
        }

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

            const MeshKey = [Ax, Ay, Az, Bx, By, Bz, ArchY].map(V => V.toFixed(3)).join("|")
            let Cached = this.ConnectorMeshCache.get(Conn.Id)
            if (!Cached || Cached.Key !== MeshKey) {
                if (Cached) this.Api.DeleteVao(Cached.Mesh)
                Cached = {
                    Key: MeshKey,
                    Mesh: this.Api.UploadStaticVao(BuildBentTubeMesh(Ax, Ay - 0.02, Az, Bx, By - 0.02, Bz, ArchY, 0.028, 16), 7)
                }
                this.ConnectorMeshCache.set(Conn.Id, Cached)
            }
            const TubeMesh = Cached.Mesh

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
                HasCustomColor: 0,
                LightCount: this.LightCount,
                LightPosRad: this.LightPosRad,
                LightColor: this.LightColor
            })
            Gl.bindVertexArray(TubeMesh.Vao)
            Gl.drawArrays(Gl.TRIANGLES, 0, TubeMesh.Count)
        }

        for (let I = 0; I < 24; I++) this.RippleVecs[I] = I % 4 === 2 ? -1 : 0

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
                    UseClip: 0,
                    TiltSlosh: [0, 0],
                    BottomTiltSlosh: [0, 0],
                    TopWaveScale: 1,
                    BottomWaveScale: 0,
                    IsTopLayer: 1,
                    BaseColor: [0.46, 0.82, 0.98],
                    Transparency: 0.82,
                    Metallic: 0,
                    Time: SimTime,
                    Agitation: Eq.Grabbed ? 0.45 : 0.14,
                    Foam: 0,
                    Wetness: 0,
                    ScaleX: 1,
                    ScaleY: 1,
                    SwirlOmega: 0,
                    SwirlAngle: 0,
                    Wetting: 1,
                    RippleData: this.RippleVecs,
                    LightCount: this.LightCount,
                    LightPosRad: this.LightPosRad,
                    LightColor: this.LightColor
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
                    UseClip: 0,
                    TiltSlosh: [0, 0],
                    BottomTiltSlosh: [0, 0],
                    TopWaveScale: 1,
                    BottomWaveScale: 0,
                    IsTopLayer: 1,
                    BaseColor: [0.86, 0.93, 0.98],
                    Transparency: 0.88,
                    Metallic: 0,
                    Time: SimTime,
                    Agitation: (Eq.Active ? 0.2 : 0.05) + (Eq.Grabbed ? 0.4 : 0),
                    Foam: 0,
                    Wetness: 0,
                    ScaleX: 1,
                    ScaleY: 1,
                    SwirlOmega: 0,
                    SwirlAngle: 0,
                    Wetting: 1,
                    RippleData: this.RippleVecs,
                    LightCount: this.LightCount,
                    LightPosRad: this.LightPosRad,
                    LightColor: this.LightColor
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
                        HasCustomColor: Eq.CustomColor ? 1 : 0,
                        LightCount: this.LightCount,
                        LightPosRad: this.LightPosRad,
                        LightColor: this.LightColor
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
                Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)
                Gl.useProgram(this.FlameProgram)
                Gl.bindVertexArray(this.LiquidVao)
                this.Api.Set(this.FlameProgram, {
                    ViewProj: this.ViewProj,
                    Model: this.ModelMatrix,
                    NormalMatrix: this.NormalMatrix,
                    CameraPos: this.CamPos,
                    Time: Now * 0.001,
                    FlameHeight: (Eq.Kind === "BunsenBurner" ? 0.38 : 0.25) * Eq.EffectiveScaleY * (0.25 + 0.75 * Fl),
                    FlameRadius: (Eq.Kind === "BunsenBurner" ? 0.095 : 0.075) * Eq.EffectiveScaleX * (0.4 + 0.6 * Fl),
                    IsBunsen: Eq.Kind === "BunsenBurner" ? 1 : 0
                })
                Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
            }
        }

        const Particles = this.Physics.Particles
        for (const V of Vessels) {
            const { SolidLayers, LiquidLayers, GasLayer, FoamLayer } = LayersMap.get(V.Id)
            const SunkenTranslucent = SolidLayers.filter(L => L.IsTranslucent && !L.Buoyant && LiquidLayers.length > 0)
            const TopTranslucent = SolidLayers.filter(L => L.IsTranslucent && (L.Buoyant || LiquidLayers.length === 0))
            Mat4.ComposeVessel(this.ModelMatrix, V.Position, V.Tilt, V.EffectiveHeight * 0.45, V.EffectiveScaleX, V.EffectiveScaleY)
            Mat4.NormalFromMat4(this.NormalMatrix, this.ModelMatrix)

            if (SunkenTranslucent.length > 0) {
                this.#FillRippleBuffer(V, SimTime)
                Gl.useProgram(this.PowderProgram)
                Gl.bindVertexArray(this.LiquidVao)
                Gl.enable(Gl.CULL_FACE)
                Gl.enable(Gl.POLYGON_OFFSET_FILL)
                Gl.polygonOffset(-2, -2)
                const BetaP = Math.max(-2.8, Math.min(2.8, V.PowderBeta ?? 0))
                const SteepPowder = Math.abs(V.Tilt) > 0.28 || Math.abs(BetaP) > 0.28
                for (const Layer of SunkenTranslucent) {
                    this.#DrawSolidLayer(V, Layer, SimTime, SteepPowder, true)
                }
                Gl.disable(Gl.POLYGON_OFFSET_FILL)
            }

            if (Particles && LiquidLayers.length > 0) {
                const BubbleCount = Particles.CollectVesselBubbles(V, this.BubbleInstData, 256)
                if (BubbleCount > 0) {
                    Gl.enable(Gl.CULL_FACE)
                    Gl.cullFace(Gl.BACK)
                    this.#DrawInstancedEffects(this.BubbleInstData, BubbleCount)
                }
            }

            const SteepTilt = Math.abs(V.Tilt) > 0.28
            const TopSlopeX = Math.tan(V.Tilt) - V.SloshX
            const TopSlopeZ = V.SloshZ
            const IntSlopeX = Math.tan(V.Tilt) - (V.InternalSloshX ?? V.SloshX * 0.68)
            const IntSlopeZ = V.InternalSloshZ ?? V.SloshZ * 0.68

            if (LiquidLayers.length > 0) {
                this.#FillRippleBuffer(V, SimTime)
                Gl.useProgram(this.LiquidProgram)
                Gl.bindVertexArray(this.LiquidVao)
                Gl.enable(Gl.CULL_FACE)
                Gl.cullFace(Gl.BACK)
                Gl.enable(Gl.POLYGON_OFFSET_FILL)
                Gl.polygonOffset(-2, -2)
                for (let Li = 0; Li < LiquidLayers.length; Li++) {
                    const Layer = LiquidLayers[Li]
                    const IsTop = Li === LiquidLayers.length - 1 ? 1 : 0
                    const TopS = IsTop ? [TopSlopeX, TopSlopeZ] : [IntSlopeX, IntSlopeZ]
                    const BotS = Li > 0 ? [IntSlopeX, IntSlopeZ] : [0, 0]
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
                        LayerBottom: SteepTilt ? 0 : Layer.Bottom,
                        LayerTop: SteepTilt ? 0.995 : Layer.Top,
                        UseClip: SteepTilt ? 1 : 0,
                        PlaneAB: Layer.Ab,
                        PlaneD: [Layer.Lo, Layer.Hi],
                        ClipThick: Layer.Thick,
                        TiltSlosh: TopS,
                        BottomTiltSlosh: BotS,
                        TopWaveScale: IsTop ? 1.0 : 0.45,
                        BottomWaveScale: Li > 0 ? 0.45 : 0.0,
                        IsTopLayer: IsTop,
                        BaseColor: [Layer.R, Layer.G, Layer.B],
                        Transparency: Layer.Transparency,
                        Metallic: Layer.Metallic,
                        Time: SimTime,
                        Agitation: V.RenderAgitation ?? 0,
                        Foam: V.RenderFoam ?? 0,
                        Wetness: 0,
                        ScaleX: V.EffectiveScaleX,
                        ScaleY: V.EffectiveScaleY,
                        SwirlOmega: V.SwirlOmega,
                        SwirlAngle: V.SwirlAngle,
                        Wetting: Layer.Wetting,
                        RippleData: this.RippleVecs,
                        LightCount: this.LightCount,
                        LightPosRad: this.LightPosRad,
                        LightColor: this.LightColor
                    })
                    Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
                }
                Gl.disable(Gl.POLYGON_OFFSET_FILL)
            }

            if (TopTranslucent.length > 0) {
                this.#FillRippleBuffer(V, SimTime)
                Gl.useProgram(this.PowderProgram)
                Gl.bindVertexArray(this.LiquidVao)
                Gl.enable(Gl.CULL_FACE)
                Gl.enable(Gl.POLYGON_OFFSET_FILL)
                Gl.polygonOffset(-2, -2)
                const SteepIce = Math.abs(V.Tilt) > 0.28
                for (const Layer of TopTranslucent) {
                    this.#DrawSolidLayer(V, Layer, SimTime, SteepIce, true)
                }
                Gl.disable(Gl.POLYGON_OFFSET_FILL)
            }

            if (FoamLayer) {
                Gl.useProgram(this.FoamColProgram)
                Gl.bindVertexArray(this.LiquidVao)
                Gl.enable(Gl.CULL_FACE)
                Gl.cullFace(Gl.BACK)
                this.Api.Set(this.FoamColProgram, {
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
                    LayerBottom: FoamLayer.Bottom,
                    LayerTop: FoamLayer.Top,
                    UseClip: 0,
                    TiltSlosh: [0, 0],
                    BottomTiltSlosh: LiquidLayers.length > 0 && !SteepTilt ? [TopSlopeX, TopSlopeZ] : [0, 0],
                    TopWaveScale: 0,
                    BottomWaveScale: LiquidLayers.length > 0 && !SteepTilt ? 1.0 : 0,
                    IsTopLayer: 1,
                    Time: SimTime,
                    Agitation: V.RenderAgitation ?? 0,
                    Foam: 1,
                    Wetness: 0,
                    ScaleX: V.EffectiveScaleX,
                    ScaleY: V.EffectiveScaleY,
                    SwirlOmega: 0,
                    SwirlAngle: 0,
                    Wetting: 0,
                    RippleData: this.RippleVecs,
                    BaseColor: [FoamLayer.R, FoamLayer.G, FoamLayer.B],
                    LightCount: this.LightCount,
                    LightPosRad: this.LightPosRad,
                    LightColor: this.LightColor
                })
                Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
            }

            if (GasLayer) {
                Gl.useProgram(this.GasProgram)
                Gl.bindVertexArray(this.LiquidVao)
                Gl.enable(Gl.CULL_FACE)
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
                    UseClip: 0,
                    TiltSlosh: [0, 0],
                    BottomTiltSlosh: [0, 0],
                    TopWaveScale: 0,
                    BottomWaveScale: 0,
                    IsTopLayer: 1,
                    Time: SimTime,
                    Agitation: 0,
                    Foam: 0,
                    Wetness: 0,
                    ScaleX: V.EffectiveScaleX,
                    ScaleY: V.EffectiveScaleY,
                    SwirlOmega: 0,
                    SwirlAngle: 0,
                    Wetting: 1,
                    RippleData: this.RippleVecs,
                    BaseColor: [GasLayer.R, GasLayer.G, GasLayer.B],
                    Density: GasLayer.Density
                })
                Gl.drawArrays(Gl.TRIANGLES, 0, this.LiquidVertCount)
            }

            if (Particles) {
                const InternalCount = Particles.CollectVesselInternalEffects(V, this.BubbleInstData, 256)
                if (InternalCount > 0) {
                    Gl.enable(Gl.CULL_FACE)
                    Gl.cullFace(Gl.BACK)
                    this.#DrawInstancedEffects(this.BubbleInstData, InternalCount)
                }
            }

            if (!V.IsPorcelain) {
                const Mesh = this.#GetVesselMesh(V)
                if (Mesh) {
                    const GradTex = this.#GradTextureFor(V)
                    const Layout = V.GetLayerLayout()
                    const LiqTopY = Layout.HasLiquid ? Layout.LiquidTopT * V.EffectiveHeight : 0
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
                        Condensation: V.Condensation ?? 0,
                        LiquidTopY: LiqTopY,
                        VesselTemp: V.Temperature,
                        CustomColor: V.CustomColor ?? this.DefaultColorVec,
                        HasCustomColor: V.CustomColor ? 1 : 0,
                        LightCount: this.LightCount,
                        LightPosRad: this.LightPosRad,
                        LightColor: this.LightColor
                    })
                    Gl.bindVertexArray(Mesh.Vao)
                    Gl.enable(Gl.CULL_FACE)
                    Gl.cullFace(Gl.FRONT)
                    Gl.drawArrays(Gl.TRIANGLES, 0, Mesh.Count)
                    Gl.enable(Gl.POLYGON_OFFSET_FILL)
                    Gl.polygonOffset(-1, -1)
                    Gl.cullFace(Gl.BACK)
                    Gl.drawArrays(Gl.TRIANGLES, 0, Mesh.Count)
                    Gl.disable(Gl.POLYGON_OFFSET_FILL)
                }
            }

            if (V.HasBalloon) {
                Gl.useProgram(this.BalloonProgram)
                this.Api.Set(this.BalloonProgram, {
                    ViewProj: this.ViewProj,
                    Model: this.ModelMatrix,
                    NormalMatrix: this.NormalMatrix,
                    CameraPos: this.CamPos,
                    NeckRadius: V.NeckRadius,
                    Height: V.Height,
                    Inflation: V.BalloonInflation,
                    DroopTilt: V.BalloonDroop,
                    WobbleX: V.BalloonWobbleX,
                    WobbleZ: V.BalloonWobbleZ,
                    Time: SimTime,
                    BalloonColor: V.CustomColor ?? V.BalloonColor,
                    GasColor: GasLayer ? [GasLayer.R, GasLayer.G, GasLayer.B] : [0.95, 0.98, 1.0],
                    GasDensity: GasLayer ? GasLayer.Density : 0,
                    Highlight: V.Highlight,
                    LightCount: this.LightCount,
                    LightPosRad: this.LightPosRad,
                    LightColor: this.LightColor
                })
                Gl.bindVertexArray(this.BalloonMesh.Vao)
                Gl.enable(Gl.CULL_FACE)
                Gl.cullFace(Gl.FRONT)
                Gl.drawArrays(Gl.TRIANGLES, 0, this.BalloonMesh.Count)
                Gl.cullFace(Gl.BACK)
                Gl.drawArrays(Gl.TRIANGLES, 0, this.BalloonMesh.Count)
            }
        }

        this.#DrawEffects()
        this.#DrawMeshParticles()
        this.#DrawFillPreview()

        let BloomBoost = 0
        let GlareBoost = 0
        if (Particles?.Flashes?.length) {
            for (const Fl of Particles.Flashes) {
                const Frac = Math.max(0, Fl.Life / Math.max(0.01, Fl.MaxLife))
                BloomBoost = Math.max(BloomBoost, Math.min(0.45, Frac * 0.45))
                GlareBoost = Math.max(GlareBoost, Math.min(0.65, Frac * 0.65))
            }
        }

        Gl.depthMask(true)
        Gl.disable(Gl.BLEND)
        Gl.disable(Gl.CULL_FACE)

        if (UsingPost) {
            this.Post.EndSceneAndRender(BloomBoost, GlareBoost)
        }

        this.#DrawHudOverlay()
    }
}