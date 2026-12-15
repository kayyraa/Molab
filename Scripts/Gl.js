globalThis.Quat = class Quat {
    static Identity(Out = new Float32Array(4)) {
        Out[0] = 0; Out[1] = 0; Out[2] = 0; Out[3] = 1
        return Out
    }

    static Normalize(Q, Out = Q) {
        const Len = Math.hypot(Q[0], Q[1], Q[2], Q[3])
        if (Len < 1e-8) {
            Out[0] = 0; Out[1] = 0; Out[2] = 0; Out[3] = 1
            return Out
        }
        const Inv = 1 / Len
        Out[0] = Q[0] * Inv
        Out[1] = Q[1] * Inv
        Out[2] = Q[2] * Inv
        Out[3] = Q[3] * Inv
        return Out
    }

    static Multiply(A, B, Out = new Float32Array(4)) {
        const Ax = A[0], Ay = A[1], Az = A[2], Aw = A[3]
        const Bx = B[0], By = B[1], Bz = B[2], Bw = B[3]
        Out[0] = Aw * Bx + Ax * Bw + Ay * Bz - Az * By
        Out[1] = Aw * By - Ax * Bz + Ay * Bw + Az * Bx
        Out[2] = Aw * Bz + Ax * By - Ay * Bx + Az * Bw
        Out[3] = Aw * Bw - Ax * Bx - Ay * By - Az * Bz
        return Out
    }

    static FromAxisAngle(Axis, Angle, Out = new Float32Array(4)) {
        const Half = Angle * 0.5
        const S = Math.sin(Half)
        const Len = Math.hypot(Axis[0], Axis[1], Axis[2]) || 1
        Out[0] = (Axis[0] / Len) * S
        Out[1] = (Axis[1] / Len) * S
        Out[2] = (Axis[2] / Len) * S
        Out[3] = Math.cos(Half)
        return Out
    }

    static Conjugate(Q, Out = new Float32Array(4)) {
        Out[0] = -Q[0]; Out[1] = -Q[1]; Out[2] = -Q[2]; Out[3] = Q[3]
        return Out
    }

    static RotateVec(Q, V, Out = [0, 0, 0]) {
        const Qx = Q[0], Qy = Q[1], Qz = Q[2], Qw = Q[3]
        const Vx = V[0], Vy = V[1], Vz = V[2]
        const Tx = 2 * (Qy * Vz - Qz * Vy)
        const Ty = 2 * (Qz * Vx - Qx * Vz)
        const Tz = 2 * (Qx * Vy - Qy * Vx)
        Out[0] = Vx + Qw * Tx + (Qy * Tz - Qz * Ty)
        Out[1] = Vy + Qw * Ty + (Qz * Tx - Qx * Tz)
        Out[2] = Vz + Qw * Tz + (Qx * Ty - Qy * Tx)
        return Out
    }

    static Integrate(Q, Omega, Dt, Out = Q) {
        const Wx = Omega[0], Wy = Omega[1], Wz = Omega[2]
        const Qx = Q[0], Qy = Q[1], Qz = Q[2], Qw = Q[3]
        const Half = 0.5 * Dt
        const Dx = (Wx * Qw + Wy * Qz - Wz * Qy) * Half
        const Dy = (-Wx * Qz + Wy * Qw + Wz * Qx) * Half
        const Dz = (Wx * Qy - Wy * Qx + Wz * Qw) * Half
        const Dw = (-Wx * Qx - Wy * Qy - Wz * Qz) * Half
        Out[0] = Qx + Dx
        Out[1] = Qy + Dy
        Out[2] = Qz + Dz
        Out[3] = Qw + Dw
        return Quat.Normalize(Out, Out)
    }

    static Slerp(A, B, T, Out = new Float32Array(4)) {
        let Bx = B[0], By = B[1], Bz = B[2], Bw = B[3]
        let Dot = A[0] * Bx + A[1] * By + A[2] * Bz + A[3] * Bw
        if (Dot < 0) {
            Dot = -Dot
            Bx = -Bx; By = -By; Bz = -Bz; Bw = -Bw
        }
        if (Dot > 0.9995) {
            Out[0] = A[0] + (Bx - A[0]) * T
            Out[1] = A[1] + (By - A[1]) * T
            Out[2] = A[2] + (Bz - A[2]) * T
            Out[3] = A[3] + (Bw - A[3]) * T
            return Quat.Normalize(Out, Out)
        }
        const Theta0 = Math.acos(Math.max(-1, Math.min(1, Dot)))
        const Theta = Theta0 * T
        const SinTheta = Math.sin(Theta)
        const SinTheta0 = Math.sin(Theta0)
        const S0 = Math.cos(Theta) - Dot * (SinTheta / SinTheta0)
        const S1 = SinTheta / SinTheta0
        Out[0] = S0 * A[0] + S1 * Bx
        Out[1] = S0 * A[1] + S1 * By
        Out[2] = S0 * A[2] + S1 * Bz
        Out[3] = S0 * A[3] + S1 * Bw
        return Out
    }

    static TransformInertiaInv(Q, InvILocal, Out = new Float32Array(9)) {
        const X = Q[0], Y = Q[1], Z = Q[2], W = Q[3]
        const X2 = X + X, Y2 = Y + Y, Z2 = Z + Z
        const Xx = X * X2, Xy = X * Y2, Xz = X * Z2
        const Yy = Y * Y2, Yz = Y * Z2, Zz = Z * Z2
        const Wx = W * X2, Wy = W * Y2, Wz = W * Z2
        const R00 = 1 - (Yy + Zz), R01 = Xy - Wz, R02 = Xz + Wy
        const R10 = Xy + Wz, R11 = 1 - (Xx + Zz), R12 = Yz - Wx
        const R20 = Xz - Wy, R21 = Yz + Wx, R22 = 1 - (Xx + Yy)
        const Ix = InvILocal[0], Iy = InvILocal[1], Iz = InvILocal[2]
        Out[0] = R00 * R00 * Ix + R01 * R01 * Iy + R02 * R02 * Iz
        Out[1] = R00 * R10 * Ix + R01 * R11 * Iy + R02 * R12 * Iz
        Out[2] = R00 * R20 * Ix + R01 * R21 * Iy + R02 * R22 * Iz
        Out[3] = Out[1]
        Out[4] = R10 * R10 * Ix + R11 * R11 * Iy + R12 * R12 * Iz
        Out[5] = R10 * R20 * Ix + R11 * R21 * Iy + R12 * R22 * Iz
        Out[6] = Out[2]
        Out[7] = Out[5]
        Out[8] = R20 * R20 * Ix + R21 * R21 * Iy + R22 * R22 * Iz
        return Out
    }
}

globalThis.Mat4 = class Mat4 {
    static Identity(Out = new Float32Array(16)) {
        Out[0] = 1; Out[1] = 0; Out[2] = 0; Out[3] = 0
        Out[4] = 0; Out[5] = 1; Out[6] = 0; Out[7] = 0
        Out[8] = 0; Out[9] = 0; Out[10] = 1; Out[11] = 0
        Out[12] = 0; Out[13] = 0; Out[14] = 0; Out[15] = 1
        return Out
    }

    static Perspective(Fov, Aspect, Near, Far, Out = new Float32Array(16)) {
        const F = 1 / Math.tan(Fov * 0.5)
        const Range = Near - Far
        Out[0] = F / Aspect; Out[1] = 0; Out[2] = 0; Out[3] = 0
        Out[4] = 0; Out[5] = F; Out[6] = 0; Out[7] = 0
        Out[8] = 0; Out[9] = 0; Out[10] = (Far + Near) / Range; Out[11] = -1
        Out[12] = 0; Out[13] = 0; Out[14] = (2 * Far * Near) / Range; Out[15] = 0
        return Out
    }

    static LookAt(Eye, Target, Up, Out = new Float32Array(16)) {
        let Z0 = Eye[0] - Target[0], Z1 = Eye[1] - Target[1], Z2 = Eye[2] - Target[2]
        let ZL = Math.hypot(Z0, Z1, Z2) || 1
        Z0 /= ZL; Z1 /= ZL; Z2 /= ZL
        let X0 = Up[1] * Z2 - Up[2] * Z1
        let X1 = Up[2] * Z0 - Up[0] * Z2
        let X2 = Up[0] * Z1 - Up[1] * Z0
        let XL = Math.hypot(X0, X1, X2) || 1
        X0 /= XL; X1 /= XL; X2 /= XL
        const Y0 = Z1 * X2 - Z2 * X1
        const Y1 = Z2 * X0 - Z0 * X2
        const Y2 = Z0 * X1 - Z1 * X0
        Out[0] = X0; Out[1] = Y0; Out[2] = Z0; Out[3] = 0
        Out[4] = X1; Out[5] = Y1; Out[6] = Z1; Out[7] = 0
        Out[8] = X2; Out[9] = Y2; Out[10] = Z2; Out[11] = 0
        Out[12] = -(X0 * Eye[0] + X1 * Eye[1] + X2 * Eye[2])
        Out[13] = -(Y0 * Eye[0] + Y1 * Eye[1] + Y2 * Eye[2])
        Out[14] = -(Z0 * Eye[0] + Z1 * Eye[1] + Z2 * Eye[2])
        Out[15] = 1
        return Out
    }

    static Multiply(A, B, Out = new Float32Array(16)) {
        for (let C = 0; C < 4; C++) {
            const B0 = B[C * 4], B1 = B[C * 4 + 1], B2 = B[C * 4 + 2], B3 = B[C * 4 + 3]
            Out[C * 4] = A[0] * B0 + A[4] * B1 + A[8] * B2 + A[12] * B3
            Out[C * 4 + 1] = A[1] * B0 + A[5] * B1 + A[9] * B2 + A[13] * B3
            Out[C * 4 + 2] = A[2] * B0 + A[6] * B1 + A[10] * B2 + A[14] * B3
            Out[C * 4 + 3] = A[3] * B0 + A[7] * B1 + A[11] * B2 + A[15] * B3
        }
        return Out
    }

    static Invert(M, Out = new Float32Array(16)) {
        const A00 = M[0], A01 = M[1], A02 = M[2], A03 = M[3]
        const A10 = M[4], A11 = M[5], A12 = M[6], A13 = M[7]
        const A20 = M[8], A21 = M[9], A22 = M[10], A23 = M[11]
        const A30 = M[12], A31 = M[13], A32 = M[14], A33 = M[15]
        const B00 = A00 * A11 - A01 * A10, B01 = A00 * A12 - A02 * A10
        const B02 = A00 * A13 - A03 * A10, B03 = A01 * A12 - A02 * A11
        const B04 = A01 * A13 - A03 * A11, B05 = A02 * A13 - A03 * A12
        const B06 = A20 * A31 - A21 * A30, B07 = A20 * A32 - A22 * A30
        const B08 = A20 * A33 - A23 * A30, B09 = A21 * A32 - A22 * A31
        const B10 = A21 * A33 - A23 * A31, B11 = A22 * A33 - A23 * A32
        let Det = B00 * B11 - B01 * B10 + B02 * B09 + B03 * B08 - B04 * B07 + B05 * B06
        if (!Det) return Out
        Det = 1 / Det
        Out[0] = (A11 * B11 - A12 * B10 + A13 * B09) * Det
        Out[1] = (A02 * B10 - A01 * B11 - A03 * B09) * Det
        Out[2] = (A31 * B05 - A32 * B04 + A33 * B03) * Det
        Out[3] = (A22 * B04 - A21 * B05 - A23 * B03) * Det
        Out[4] = (A12 * B08 - A10 * B11 - A13 * B07) * Det
        Out[5] = (A00 * B11 - A02 * B08 + A03 * B07) * Det
        Out[6] = (A32 * B02 - A30 * B05 - A33 * B01) * Det
        Out[7] = (A20 * B05 - A22 * B02 + A23 * B01) * Det
        Out[8] = (A10 * B10 - A11 * B08 + A13 * B06) * Det
        Out[9] = (A01 * B08 - A00 * B10 - A03 * B06) * Det
        Out[10] = (A30 * B04 - A31 * B02 + A33 * B00) * Det
        Out[11] = (A21 * B02 - A20 * B04 - A23 * B00) * Det
        Out[12] = (A11 * B07 - A10 * B09 - A12 * B06) * Det
        Out[13] = (A00 * B09 - A01 * B07 + A02 * B06) * Det
        Out[14] = (A31 * B01 - A30 * B03 - A32 * B00) * Det
        Out[15] = (A20 * B03 - A21 * B01 + A22 * B00) * Det
        return Out
    }

    static NormalFromMat4(Out, M) {
        const A00 = M[0], A01 = M[1], A02 = M[2]
        const A10 = M[4], A11 = M[5], A12 = M[6]
        const A20 = M[8], A21 = M[9], A22 = M[10]
        const B01 = A22 * A11 - A12 * A21
        const B11 = -A22 * A10 + A12 * A20
        const B21 = A21 * A10 - A11 * A20
        let Det = A00 * B01 + A01 * B11 + A02 * B21
        if (!Det) return Out
        Det = 1 / Det
        Out[0] = B01 * Det; Out[1] = B11 * Det; Out[2] = B21 * Det
        Out[3] = (-A22 * A01 + A02 * A21) * Det; Out[4] = (A22 * A00 - A02 * A20) * Det; Out[5] = (-A21 * A00 + A01 * A20) * Det
        Out[6] = (A12 * A01 - A02 * A11) * Det; Out[7] = (-A12 * A00 + A02 * A10) * Det; Out[8] = (A11 * A00 - A01 * A10) * Det
        return Out
    }

    static ComposeVessel(Out, Pos, Tilt, PivotY, Sx = 1, Sy = 1) {
        const C = Math.cos(Tilt)
        const S = Math.sin(Tilt)
        const Ox = Pos[0]
        const Oy = Pos[1] + PivotY
        const Oz = Pos[2]
        Out[0] = C * Sx; Out[1] = -S * Sx; Out[2] = 0; Out[3] = 0
        Out[4] = S * Sy; Out[5] = C * Sy; Out[6] = 0; Out[7] = 0
        Out[8] = 0; Out[9] = 0; Out[10] = Sx; Out[11] = 0
        Out[12] = Ox - S * PivotY
        Out[13] = Oy - C * PivotY
        Out[14] = Oz
        Out[15] = 1
        return Out
    }

    static ComposeBox(Out, Pos, Sx = 1, Sy = 1) {
        Out[0] = Sx; Out[1] = 0; Out[2] = 0; Out[3] = 0
        Out[4] = 0; Out[5] = Sy; Out[6] = 0; Out[7] = 0
        Out[8] = 0; Out[9] = 0; Out[10] = Sx; Out[11] = 0
        Out[12] = Pos[0]; Out[13] = Pos[1]; Out[14] = Pos[2]; Out[15] = 1
        return Out
    }

    static ComposeFromQuat(Out, Pos, Q, Sx = 1, Sy = 1, Sz = 1) {
        const X = Q[0], Y = Q[1], Z = Q[2], W = Q[3]
        const X2 = X + X, Y2 = Y + Y, Z2 = Z + Z
        const Xx = X * X2, Xy = X * Y2, Xz = X * Z2
        const Yy = Y * Y2, Yz = Y * Z2, Zz = Z * Z2
        const Wx = W * X2, Wy = W * Y2, Wz = W * Z2
        Out[0] = (1 - (Yy + Zz)) * Sx
        Out[1] = (Xy + Wz) * Sx
        Out[2] = (Xz - Wy) * Sx
        Out[3] = 0
        Out[4] = (Xy - Wz) * Sy
        Out[5] = (1 - (Xx + Zz)) * Sy
        Out[6] = (Yz + Wx) * Sy
        Out[7] = 0
        Out[8] = (Xz + Wy) * Sz
        Out[9] = (Yz - Wx) * Sz
        Out[10] = (1 - (Xx + Yy)) * Sz
        Out[11] = 0
        Out[12] = Pos[0]
        Out[13] = Pos[1]
        Out[14] = Pos[2]
        Out[15] = 1
        return Out
    }

    static TransformPoint(M, X, Y, Z) {
        return [
            M[0] * X + M[4] * Y + M[8] * Z + M[12],
            M[1] * X + M[5] * Y + M[9] * Z + M[13],
            M[2] * X + M[6] * Y + M[10] * Z + M[14]
        ]
    }
}

globalThis.ShapeIds = { Cylinder: 0, Conical: 1, Round: 2, Tube: 3, Dish: 4, Watch: 5, Bottle: 6, Funnel: 7, Separatory: 8, Buchner: 9 }
globalThis.EquipTypes = {
    BunsenBurner: 0,
    SpiritLamp: 1,
    Tripod: 4,
    IceBath: 5,
    Stand: 6,
    HotPlate: 7
}
globalThis.CamFixedPitch = 0.44
globalThis.CamMinDist = 3.5
globalThis.CamMaxDist = 15

globalThis.GlApi = class GlApi {
    constructor(Canvas) {
        this.Canvas = Canvas
        this.Gl = Canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" })
        if (!this.Gl) throw new Error("WebGL2 not available")
        this.Uniforms = new WeakMap()
        this.Warned = new Set()
    }

    get Context() {
        return this.Gl
    }

    Link(Vs, Fs) {
        const Gl = this.Gl
        const Program = Gl.createProgram()
        for (const [Type, Src] of [[Gl.VERTEX_SHADER, Vs], [Gl.FRAGMENT_SHADER, Fs]]) {
            const Shader = Gl.createShader(Type)
            Gl.shaderSource(Shader, Src)
            Gl.compileShader(Shader)
            if (!Gl.getShaderParameter(Shader, Gl.COMPILE_STATUS)) throw new Error(Gl.getShaderInfoLog(Shader))
            Gl.attachShader(Program, Shader)
        }
        Gl.linkProgram(Program)
        if (!Gl.getProgramParameter(Program, Gl.LINK_STATUS)) throw new Error(Gl.getProgramInfoLog(Program))
        const Locs = {}
        const Count = Gl.getProgramParameter(Program, Gl.ACTIVE_UNIFORMS)
        for (let I = 0; I < Count; I++) {
            const Info = Gl.getActiveUniform(Program, I)
            const Name = Info.name.replace(/\[0\]$/, "")
            Locs[Name] = { Location: Gl.getUniformLocation(Program, Name), Type: Info.type, Size: Info.size }
        }
        this.Uniforms.set(Program, Locs)
        return Program
    }

    #Warn(Key, Message, Val) {
        if (this.Warned.has(Key)) return
        this.Warned.add(Key)
        console.warn(`[GlApi.Set] Uniform "${Key}" ${Message}; skipped.`, Val)
    }

    #IsValidVector(Val, MinLength) {
        if (Val === undefined || Val === null) return false
        if (typeof Val === "number" || typeof Val === "string" || typeof Val === "boolean") return false
        if (typeof Val.length !== "number" || Val.length < MinLength) return false
        for (let I = 0; I < Val.length; I++) {
            if (!Number.isFinite(Val[I])) return false
        }
        return true
    }

    Set(Program, Values) {
        const Gl = this.Gl
        const Locs = this.Uniforms.get(Program)
        if (!Locs) return
        let Unit = 0
        for (const Key in Values) {
            const Entry = Locs[Key]
            if (!Entry) continue
            const Val = Values[Key]
            if (Val === undefined || Val === null) {
                this.#Warn(Key, `is ${Val}`, Val)
                continue
            }
            try {
                if (Val instanceof WebGLTexture) {
                    Gl.activeTexture(Gl.TEXTURE0 + Unit)
                    Gl.bindTexture(Gl.TEXTURE_2D, Val)
                    Gl.uniform1i(Entry.Location, Unit++)
                } else if (typeof Val === "number" || typeof Val === "boolean") {
                    const Num = Number(Val)
                    if (!Number.isFinite(Num)) {
                        this.#Warn(Key, "is not a finite number", Val)
                        continue
                    }
                    if (Entry.Type === Gl.INT || Entry.Type === Gl.BOOL) Gl.uniform1i(Entry.Location, Num | 0)
                    else Gl.uniform1f(Entry.Location, Num)
                } else if (Entry.Type === Gl.FLOAT_MAT4) {
                    if (!this.#IsValidVector(Val, 16)) {
                        this.#Warn(Key, "is not a valid mat4", Val)
                        continue
                    }
                    Gl.uniformMatrix4fv(Entry.Location, false, Val)
                } else if (Entry.Type === Gl.FLOAT_MAT3) {
                    if (!this.#IsValidVector(Val, 9)) {
                        this.#Warn(Key, "is not a valid mat3", Val)
                        continue
                    }
                    Gl.uniformMatrix3fv(Entry.Location, false, Val)
                } else if (Entry.Type === Gl.FLOAT_VEC4) {
                    if (!this.#IsValidVector(Val, 4)) {
                        this.#Warn(Key, "is not a valid vec4 (or vec4 array)", Val)
                        continue
                    }
                    Gl.uniform4fv(Entry.Location, Val)
                } else if (Entry.Type === Gl.FLOAT_VEC2) {
                    if (!this.#IsValidVector(Val, 2)) {
                        this.#Warn(Key, "is not a valid vec2 (or vec2 array)", Val)
                        continue
                    }
                    Gl.uniform2fv(Entry.Location, Val)
                } else {
                    if (!this.#IsValidVector(Val, 3)) {
                        this.#Warn(Key, "is not a valid vec3", Val)
                        continue
                    }
                    Gl.uniform3fv(Entry.Location, Val)
                }
            } catch (Err) {
                this.#Warn(Key, `threw ${Err?.message ?? Err}`, Val)
            }
        }
    }

    CreateTextureFromCanvas(Canvas) {
        const Gl = this.Gl
        const Tex = Gl.createTexture()
        Gl.bindTexture(Gl.TEXTURE_2D, Tex)
        Gl.texImage2D(Gl.TEXTURE_2D, 0, Gl.RGBA, Gl.RGBA, Gl.UNSIGNED_BYTE, Canvas)
        Gl.generateMipmap(Gl.TEXTURE_2D)
        Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_MIN_FILTER, Gl.LINEAR_MIPMAP_LINEAR)
        Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_MAG_FILTER, Gl.LINEAR)
        Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_WRAP_S, Gl.CLAMP_TO_EDGE)
        Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_WRAP_T, Gl.CLAMP_TO_EDGE)
        return Tex
    }

    UploadStaticVao(Data, StrideFloats = 6) {
        const Gl = this.Gl
        const Vao = Gl.createVertexArray()
        Gl.bindVertexArray(Vao)
        Gl.bindBuffer(Gl.ARRAY_BUFFER, Gl.createBuffer())
        Gl.bufferData(Gl.ARRAY_BUFFER, Data, Gl.STATIC_DRAW)
        Gl.enableVertexAttribArray(0)
        Gl.vertexAttribPointer(0, 3, Gl.FLOAT, false, StrideFloats * 4, 0)
        Gl.enableVertexAttribArray(1)
        Gl.vertexAttribPointer(1, 3, Gl.FLOAT, false, StrideFloats * 4, 12)
        if (StrideFloats >= 7) {
            Gl.enableVertexAttribArray(2)
            Gl.vertexAttribPointer(2, 1, Gl.FLOAT, false, StrideFloats * 4, 24)
        }
        return { Vao, Count: Data.length / StrideFloats }
    }

    DeleteVao(Mesh) {
        if (Mesh?.Vao) this.Gl.deleteVertexArray(Mesh.Vao)
    }

    DeleteTexture(Tex) {
        if (Tex) this.Gl.deleteTexture(Tex)
    }
}