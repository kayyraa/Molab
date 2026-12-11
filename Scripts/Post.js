globalThis.PostProcessor = class PostProcessor {
    Api = null
    Gl = null
    Enabled = true
    Ready = false
    Width = 0
    Height = 0
    UseMsaa = false
    UseHdr = false
    BloomStrength = 0.28
    GlareStrength = 0.48
    Threshold = 1.02
    Knee = 0.36
    GlareThreshold = 1.65
    GlareKnee = 0.55
    FilterRadius = 1.15
    Exposure = 1.0

    EmptyVao = null
    SceneMsaaFbo = null
    SceneColorRb = null
    SceneDepthRb = null
    SceneResolveFbo = null
    SceneColorTex = null
    SceneResolveDepthRb = null
    DownMips = []
    UpMips = []
    GlareMipA = null
    GlareMipB = null

    PrefilterProgram = null
    DownsampleProgram = null
    UpsampleProgram = null
    GlareProgram = null
    CompositeProgram = null

    TexelVec = new Float32Array(2)

    constructor(Api) {
        this.Api = Api
        this.Gl = Api.Context
        const Gl = this.Gl
        this.HasFloatColor = !!Gl.getExtension("EXT_color_buffer_float")
        this.HasHalfFloatColor = !!Gl.getExtension("EXT_color_buffer_half_float")
        this.HasFloatBlend = !!Gl.getExtension("EXT_float_blend")
        this.MaxSamples = Math.min(4, Gl.getParameter(Gl.MAX_SAMPLES) || 0)
        this.EmptyVao = Gl.createVertexArray()
    }

    Init(Source) {
        const Inject = (Src, Pass) => Src.replace("\n", `\n#define ${Pass}Pass\n`)
        const Vs = Inject(Source, "Vertex")
        this.PrefilterProgram = this.Api.Link(Vs, Inject(Source, "Prefilter"))
        this.DownsampleProgram = this.Api.Link(Vs, Inject(Source, "Downsample"))
        this.UpsampleProgram = this.Api.Link(Vs, Inject(Source, "Upsample"))
        this.GlareProgram = this.Api.Link(Vs, Inject(Source, "Glare"))
        this.CompositeProgram = this.Api.Link(Vs, Inject(Source, "Composite"))
        this.Ready = true
    }

    #CreateTex(W, H, InternalFormat, Type) {
        const Gl = this.Gl
        const Tex = Gl.createTexture()
        Gl.bindTexture(Gl.TEXTURE_2D, Tex)
        Gl.texImage2D(Gl.TEXTURE_2D, 0, InternalFormat, W, H, 0, Gl.RGBA, Type, null)
        Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_MIN_FILTER, Gl.LINEAR)
        Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_MAG_FILTER, Gl.LINEAR)
        Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_WRAP_S, Gl.CLAMP_TO_EDGE)
        Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_WRAP_T, Gl.CLAMP_TO_EDGE)
        return Tex
    }

    #CreateMipTarget(W, H, InternalFormat, Type) {
        const Gl = this.Gl
        const Tex = this.#CreateTex(W, H, InternalFormat, Type)
        const Fbo = Gl.createFramebuffer()
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, Fbo)
        Gl.framebufferTexture2D(Gl.FRAMEBUFFER, Gl.COLOR_ATTACHMENT0, Gl.TEXTURE_2D, Tex, 0)
        const Ok = Gl.checkFramebufferStatus(Gl.FRAMEBUFFER) === Gl.FRAMEBUFFER_COMPLETE
        return { W, H, Tex, Fbo, Ok }
    }

    DisposeTargets() {
        const Gl = this.Gl
        if (this.SceneMsaaFbo) Gl.deleteFramebuffer(this.SceneMsaaFbo)
        if (this.SceneColorRb) Gl.deleteRenderbuffer(this.SceneColorRb)
        if (this.SceneDepthRb) Gl.deleteRenderbuffer(this.SceneDepthRb)
        if (this.SceneResolveFbo) Gl.deleteFramebuffer(this.SceneResolveFbo)
        if (this.SceneColorTex) Gl.deleteTexture(this.SceneColorTex)
        if (this.SceneResolveDepthRb) Gl.deleteRenderbuffer(this.SceneResolveDepthRb)
        this.SceneMsaaFbo = null
        this.SceneColorRb = null
        this.SceneDepthRb = null
        this.SceneResolveFbo = null
        this.SceneColorTex = null
        this.SceneResolveDepthRb = null

        for (const Mip of this.DownMips) {
            if (Mip.Fbo) Gl.deleteFramebuffer(Mip.Fbo)
            if (Mip.Tex) Gl.deleteTexture(Mip.Tex)
        }
        for (const Mip of this.UpMips) {
            if (Mip.Fbo) Gl.deleteFramebuffer(Mip.Fbo)
            if (Mip.Tex) Gl.deleteTexture(Mip.Tex)
        }
        if (this.GlareMipA) {
            if (this.GlareMipA.Fbo) Gl.deleteFramebuffer(this.GlareMipA.Fbo)
            if (this.GlareMipA.Tex) Gl.deleteTexture(this.GlareMipA.Tex)
        }
        if (this.GlareMipB) {
            if (this.GlareMipB.Fbo) Gl.deleteFramebuffer(this.GlareMipB.Fbo)
            if (this.GlareMipB.Tex) Gl.deleteTexture(this.GlareMipB.Tex)
        }
        this.DownMips.length = 0
        this.UpMips.length = 0
        this.GlareMipA = null
        this.GlareMipB = null
    }

    #BuildTargets(W, H, TryHdr, TryMsaa) {
        const Gl = this.Gl
        this.DisposeTargets()

        const InternalFormat = TryHdr ? Gl.RGBA16F : Gl.RGBA8
        const TexType = TryHdr ? Gl.HALF_FLOAT : Gl.UNSIGNED_BYTE

        this.SceneResolveFbo = Gl.createFramebuffer()
        this.SceneColorTex = this.#CreateTex(W, H, InternalFormat, TexType)
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, this.SceneResolveFbo)
        Gl.framebufferTexture2D(Gl.FRAMEBUFFER, Gl.COLOR_ATTACHMENT0, Gl.TEXTURE_2D, this.SceneColorTex, 0)

        let MsaaOk = false
        if (TryMsaa && this.MaxSamples >= 2) {
            this.SceneMsaaFbo = Gl.createFramebuffer()
            this.SceneColorRb = Gl.createRenderbuffer()
            this.SceneDepthRb = Gl.createRenderbuffer()

            Gl.bindRenderbuffer(Gl.RENDERBUFFER, this.SceneColorRb)
            Gl.renderbufferStorageMultisample(Gl.RENDERBUFFER, this.MaxSamples, InternalFormat, W, H)

            Gl.bindRenderbuffer(Gl.RENDERBUFFER, this.SceneDepthRb)
            Gl.renderbufferStorageMultisample(Gl.RENDERBUFFER, this.MaxSamples, Gl.DEPTH_COMPONENT24, W, H)

            Gl.bindFramebuffer(Gl.FRAMEBUFFER, this.SceneMsaaFbo)
            Gl.framebufferRenderbuffer(Gl.FRAMEBUFFER, Gl.COLOR_ATTACHMENT0, Gl.RENDERBUFFER, this.SceneColorRb)
            Gl.framebufferRenderbuffer(Gl.FRAMEBUFFER, Gl.DEPTH_ATTACHMENT, Gl.RENDERBUFFER, this.SceneDepthRb)

            MsaaOk = Gl.checkFramebufferStatus(Gl.FRAMEBUFFER) === Gl.FRAMEBUFFER_COMPLETE
            if (!MsaaOk) {
                Gl.deleteFramebuffer(this.SceneMsaaFbo)
                Gl.deleteRenderbuffer(this.SceneColorRb)
                Gl.deleteRenderbuffer(this.SceneDepthRb)
                this.SceneMsaaFbo = null
                this.SceneColorRb = null
                this.SceneDepthRb = null
            }
        }

        if (!MsaaOk) {
            this.SceneResolveDepthRb = Gl.createRenderbuffer()
            Gl.bindRenderbuffer(Gl.RENDERBUFFER, this.SceneResolveDepthRb)
            Gl.renderbufferStorage(Gl.RENDERBUFFER, Gl.DEPTH_COMPONENT24, W, H)
            Gl.bindFramebuffer(Gl.FRAMEBUFFER, this.SceneResolveFbo)
            Gl.framebufferRenderbuffer(Gl.FRAMEBUFFER, Gl.DEPTH_ATTACHMENT, Gl.RENDERBUFFER, this.SceneResolveDepthRb)
        }

        Gl.bindFramebuffer(Gl.FRAMEBUFFER, this.SceneResolveFbo)
        const ResolveOk = Gl.checkFramebufferStatus(Gl.FRAMEBUFFER) === Gl.FRAMEBUFFER_COMPLETE
        if (!ResolveOk) {
            Gl.bindFramebuffer(Gl.FRAMEBUFFER, null)
            return false
        }

        let Mw = Math.max(2, W >> 1)
        let Mh = Math.max(2, H >> 1)
        for (let I = 0; I < 5; I++) {
            const Down = this.#CreateMipTarget(Mw, Mh, InternalFormat, TexType)
            if (!Down.Ok) {
                Gl.bindFramebuffer(Gl.FRAMEBUFFER, null)
                return false
            }
            this.DownMips.push(Down)
            if (I < 4) {
                const Up = this.#CreateMipTarget(Mw, Mh, InternalFormat, TexType)
                if (!Up.Ok) {
                    Gl.bindFramebuffer(Gl.FRAMEBUFFER, null)
                    return false
                }
                this.UpMips.push(Up)
            }
            if (Mw <= 4 || Mh <= 4) break
            Mw = Math.max(2, Mw >> 1)
            Mh = Math.max(2, Mh >> 1)
        }

        const Gw = Math.max(2, W >> 2)
        const Gh = Math.max(2, H >> 2)
        this.GlareMipA = this.#CreateMipTarget(Gw, Gh, InternalFormat, TexType)
        this.GlareMipB = this.#CreateMipTarget(Gw, Gh, InternalFormat, TexType)
        if (!this.GlareMipA.Ok || !this.GlareMipB.Ok) {
            Gl.bindFramebuffer(Gl.FRAMEBUFFER, null)
            return false
        }

        Gl.bindFramebuffer(Gl.FRAMEBUFFER, null)
        this.UseMsaa = MsaaOk
        this.UseHdr = TryHdr
        return true
    }

    Resize(W, H) {
        const SafeW = Math.max(2, W | 0)
        const SafeH = Math.max(2, H | 0)
        if (this.Width === SafeW && this.Height === SafeH && this.SceneResolveFbo) return
        this.Width = SafeW
        this.Height = SafeH
        const CanHdr = this.HasFloatColor || this.HasHalfFloatColor
        if (CanHdr && this.#BuildTargets(SafeW, SafeH, true, true)) return
        if (CanHdr && this.#BuildTargets(SafeW, SafeH, true, false)) return
        if (this.#BuildTargets(SafeW, SafeH, false, true)) return
        this.#BuildTargets(SafeW, SafeH, false, false)
    }

    BeginScene() {
        const Gl = this.Gl
        if (!this.Ready || !this.Enabled || !this.SceneResolveFbo || !this.DownMips.length) {
            Gl.bindFramebuffer(Gl.FRAMEBUFFER, null)
            Gl.viewport(0, 0, this.Width || Gl.drawingBufferWidth, this.Height || Gl.drawingBufferHeight)
            return false
        }
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, this.UseMsaa ? this.SceneMsaaFbo : this.SceneResolveFbo)
        Gl.viewport(0, 0, this.Width, this.Height)
        return true
    }

    EndSceneAndRender(BloomBoost = 0, GlareBoost = 0) {
        const Gl = this.Gl
        if (this.UseMsaa) {
            Gl.bindFramebuffer(Gl.READ_FRAMEBUFFER, this.SceneMsaaFbo)
            Gl.bindFramebuffer(Gl.DRAW_FRAMEBUFFER, this.SceneResolveFbo)
            Gl.blitFramebuffer(0, 0, this.Width, this.Height, 0, 0, this.Width, this.Height, Gl.COLOR_BUFFER_BIT, Gl.NEAREST)
            Gl.bindFramebuffer(Gl.READ_FRAMEBUFFER, null)
            Gl.bindFramebuffer(Gl.DRAW_FRAMEBUFFER, null)
        }

        Gl.disable(Gl.DEPTH_TEST)
        Gl.disable(Gl.CULL_FACE)
        Gl.disable(Gl.BLEND)
        Gl.depthMask(false)
        Gl.bindVertexArray(this.EmptyVao)

        const FirstMip = this.DownMips[0]
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, FirstMip.Fbo)
        Gl.viewport(0, 0, FirstMip.W, FirstMip.H)
        Gl.useProgram(this.PrefilterProgram)
        this.TexelVec[0] = 1 / this.Width
        this.TexelVec[1] = 1 / this.Height
        this.Api.Set(this.PrefilterProgram, {
            SourceTex: this.SceneColorTex,
            TexelSize: this.TexelVec,
            Threshold: this.Threshold,
            Knee: this.Knee
        })
        Gl.drawArrays(Gl.TRIANGLES, 0, 3)

        Gl.useProgram(this.DownsampleProgram)
        for (let I = 1; I < this.DownMips.length; I++) {
            const Prev = this.DownMips[I - 1]
            const Curr = this.DownMips[I]
            Gl.bindFramebuffer(Gl.FRAMEBUFFER, Curr.Fbo)
            Gl.viewport(0, 0, Curr.W, Curr.H)
            this.TexelVec[0] = 1 / Prev.W
            this.TexelVec[1] = 1 / Prev.H
            this.Api.Set(this.DownsampleProgram, {
                SourceTex: Prev.Tex,
                TexelSize: this.TexelVec
            })
            Gl.drawArrays(Gl.TRIANGLES, 0, 3)
        }

        let BloomResultTex = FirstMip.Tex
        if (this.DownMips.length >= 2 && this.UpMips.length >= this.DownMips.length - 1) {
            Gl.useProgram(this.UpsampleProgram)
            const LastIdx = this.DownMips.length - 1
            for (let I = LastIdx - 1; I >= 0; I--) {
                const Lower = I === LastIdx - 1 ? this.DownMips[I + 1] : this.UpMips[I + 1]
                const Base = this.DownMips[I]
                const Target = this.UpMips[I]
                Gl.bindFramebuffer(Gl.FRAMEBUFFER, Target.Fbo)
                Gl.viewport(0, 0, Target.W, Target.H)
                this.TexelVec[0] = 1 / Lower.W
                this.TexelVec[1] = 1 / Lower.H
                this.Api.Set(this.UpsampleProgram, {
                    LowerTex: Lower.Tex,
                    BaseTex: Base.Tex,
                    TexelSize: this.TexelVec,
                    FilterRadius: this.FilterRadius
                })
                Gl.drawArrays(Gl.TRIANGLES, 0, 3)
            }
            BloomResultTex = this.UpMips[0].Tex
        }

        Gl.useProgram(this.GlareProgram)
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, this.GlareMipA.Fbo)
        Gl.viewport(0, 0, this.GlareMipA.W, this.GlareMipA.H)
        this.TexelVec[0] = 1 / FirstMip.W
        this.TexelVec[1] = 1 / FirstMip.H
        this.Api.Set(this.GlareProgram, {
            SourceTex: FirstMip.Tex,
            TexelSize: this.TexelVec,
            StepScale: 1.4,
            ApplyThreshold: 1,
            Threshold: this.GlareThreshold,
            Knee: this.GlareKnee
        })
        Gl.drawArrays(Gl.TRIANGLES, 0, 3)

        Gl.bindFramebuffer(Gl.FRAMEBUFFER, this.GlareMipB.Fbo)
        Gl.viewport(0, 0, this.GlareMipB.W, this.GlareMipB.H)
        this.TexelVec[0] = 1 / this.GlareMipA.W
        this.TexelVec[1] = 1 / this.GlareMipA.H
        this.Api.Set(this.GlareProgram, {
            SourceTex: this.GlareMipA.Tex,
            TexelSize: this.TexelVec,
            StepScale: 3.4,
            ApplyThreshold: 0,
            Threshold: this.GlareThreshold,
            Knee: this.GlareKnee
        })
        Gl.drawArrays(Gl.TRIANGLES, 0, 3)

        Gl.bindFramebuffer(Gl.FRAMEBUFFER, null)
        Gl.viewport(0, 0, this.Width, this.Height)
        Gl.useProgram(this.CompositeProgram)
        this.Api.Set(this.CompositeProgram, {
            SceneTex: this.SceneColorTex,
            BloomTex: BloomResultTex,
            GlareTex: this.GlareMipB.Tex,
            BloomStrength: this.BloomStrength + BloomBoost,
            GlareStrength: this.GlareStrength + GlareBoost,
            Exposure: this.Exposure
        })
        Gl.drawArrays(Gl.TRIANGLES, 0, 3)

        Gl.depthMask(true)
    }
}