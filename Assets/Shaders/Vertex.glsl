#version 300 es
precision highp float;

#ifdef SkyPass
out vec2 VUv;
void main() {
    VUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(VUv * 2.0 - 1.0, 0.999, 1.0);
}
#endif

#ifdef FloorPass
layout(location = 0) in vec3 APosition;
uniform mat4 ViewProj;
out vec3 VWorldPos;
void main() {
    VWorldPos = APosition;
    gl_Position = ViewProj * vec4(APosition, 1.0);
}
#endif

#ifdef VesselPass
layout(location = 0) in vec3 APosition;
layout(location = 1) in vec3 ANormal;
uniform mat4 ViewProj;
uniform mat4 Model;
uniform mat3 NormalMatrix;
out vec3 VWorldPos;
out vec3 VNormal;
out vec3 VLocalPos;
void main() {
    VLocalPos = APosition;
    vec4 World = Model * vec4(APosition, 1.0);
    VWorldPos = World.xyz;
    VNormal = normalize(NormalMatrix * ANormal);
    gl_Position = ViewProj * World;
}
#endif

#ifdef EquipmentPass
layout(location = 0) in vec3 APosition;
layout(location = 1) in vec3 ANormal;
layout(location = 2) in float AMatId;
uniform mat4 ViewProj;
uniform mat4 Model;
uniform mat3 NormalMatrix;
out vec3 VWorldPos;
out vec3 VNormal;
out vec3 VLocalPos;
out float VMatId;
void main() {
    VLocalPos = APosition;
    VMatId = AMatId;
    vec4 World = Model * vec4(APosition, 1.0);
    VWorldPos = World.xyz;
    VNormal = normalize(NormalMatrix * ANormal);
    gl_Position = ViewProj * World;
}
#endif

#ifdef CorkPass
layout(location = 0) in vec3 APosition;
layout(location = 1) in vec3 ANormal;
uniform mat4 ViewProj;
uniform mat4 Model;
uniform mat3 NormalMatrix;
uniform float NeckRadius;
uniform float Height;
out vec3 VWorldPos;
out vec3 VNormal;
out vec3 VLocalPos;
void main() {
    vec3 Local = vec3(APosition.x * NeckRadius, Height + APosition.y, APosition.z * NeckRadius);
    VLocalPos = Local;
    vec4 World = Model * vec4(Local, 1.0);
    VWorldPos = World.xyz;
    VNormal = normalize(NormalMatrix * ANormal);
    gl_Position = ViewProj * World;
}
#endif

#ifdef FlamePass
layout(location = 0) in vec3 APosition;
layout(location = 1) in vec3 ANormal;
uniform mat4 ViewProj;
uniform mat4 Model;
uniform mat3 NormalMatrix;
uniform float Time;
uniform float FlameHeight;
uniform float FlameRadius;
out float VH;
out vec3 VWorldPos;
out vec3 VNormal;
void main() {
    float H = clamp(APosition.y, 0.0, 1.0);
    float Env = pow(max(0.0, sin(H * 3.14159265)), 0.74) * (1.0 - H * 0.32);
    float Sway = sin(Time * 11.5 + H * 5.2) * 0.025 * H * H;
    float Swirl = cos(Time * 14.3 + H * 6.7) * 0.014 * H * H;
    vec3 Local = vec3(APosition.x * FlameRadius * Env + Sway, H * FlameHeight, APosition.z * FlameRadius * Env + Swirl);
    VH = H;
    vec4 World = Model * vec4(Local, 1.0);
    VWorldPos = World.xyz;
    VNormal = normalize(NormalMatrix * vec3(ANormal.x, ANormal.y * 0.25, ANormal.z));
    gl_Position = ViewProj * World;
}
#endif

#if defined(LiquidPass) || defined(PowderPass) || defined(GasPass)
layout(location = 0) in vec3 APosition;
layout(location = 1) in vec3 ANormal;
layout(location = 2) in float APart;
uniform mat4 ViewProj;
uniform mat4 Model;
uniform mat3 NormalMatrix;
uniform int ShapeId;
uniform float BaseRadius;
uniform float TopRadius;
uniform float NeckRadius;
uniform float Height;
uniform float NeckHeight;
uniform float LayerBottom;
uniform float LayerTop;
uniform vec2 TiltSlosh;
uniform float IsTopLayer;
uniform float Time;
uniform float Agitation;
uniform float Foam;
uniform float Wetness;
out vec3 VWorldPos;
out vec3 VNormal;
out vec3 VLocalPos;
out float VPart;
out float VRadial;
out float VDepthFrac;
out float VWave;
out float VLayerThick;
out float VLayerRadius;

float BottomFillet(float R, float T) {
    float Corner = min(0.05, Height * 0.08);
    float Y = T * Height;
    if (Y >= Corner) return R;
    float Dy = Corner - Y;
    return max(0.012, R - Corner + sqrt(max(0.0, Corner * Corner - Dy * Dy)));
}

float RadiusAt(float T) {
    float U = clamp(T, 0.0, 1.0);
    if (ShapeId == 0) return BottomFillet(mix(BaseRadius, TopRadius, U), U);
    if (ShapeId == 1) {
        float NeckFrac = NeckHeight / max(Height, 0.01);
        float BodyTop = 1.0 - NeckFrac;
        if (U >= BodyTop) return NeckRadius;
        float Lin = mix(BaseRadius, NeckRadius, U / max(BodyTop, 0.01));
        float Blend = smoothstep(BodyTop - 0.1, BodyTop, U);
        float Body = mix(Lin, NeckRadius, Blend);
        return BottomFillet(Body, U);
    }
    if (ShapeId == 2) {
        float NeckFrac = NeckHeight / max(Height, 0.01);
        float BodyTop = 1.0 - NeckFrac;
        if (U >= BodyTop) return NeckRadius;
        float S = (U / max(BodyTop, 0.01)) * 2.0 - 1.0;
        return max(NeckRadius * 0.9, BaseRadius * sqrt(max(0.05, 1.0 - S * S)));
    }
    if (ShapeId == 3) {
        float RoundPart = (BaseRadius * 0.9) / max(Height, 0.01);
        if (U < RoundPart) {
            float S = 1.0 - U / max(RoundPart, 0.01);
            return max(0.015, BaseRadius * sqrt(max(0.0, 1.0 - S * S)));
        }
        return mix(BaseRadius, TopRadius, U);
    }
    if (ShapeId == 6) {
        float NeckFrac = NeckHeight / max(Height, 0.01);
        float ShoulderStart = 1.0 - NeckFrac - 0.14;
        if (U >= 1.0 - NeckFrac) return NeckRadius;
        if (U >= ShoulderStart) {
            float Tm = (U - ShoulderStart) / max(0.01, 1.0 - NeckFrac - ShoulderStart);
            float Smooth = Tm * Tm * (3.0 - 2.0 * Tm);
            return mix(BaseRadius, NeckRadius, Smooth);
        }
        return BottomFillet(BaseRadius * (0.94 + 0.06 * sin(U * 3.14159)), U);
    }
    if (ShapeId == 7) {
        if (U < 0.44) return 0.065;
        return 0.065 + (TopRadius - 0.065) * ((U - 0.44) / 0.56);
    }
    return mix(BaseRadius, TopRadius, pow(U, 0.62));
}

#ifdef LiquidPass
float LiquidWave(vec2 P, out vec2 Grad) {
    float H = 0.0;
    Grad = vec2(0.0);
    if (Agitation < 0.005) return 0.0;
    for (int I = 0; I < 5; I++) {
        float F = float(I);
        float Ang = F * 1.7 + 0.6;
        vec2 Dir = vec2(cos(Ang), sin(Ang));
        float K = 3.2 + F * 2.4 + Agitation * F * 1.2;
        float W = 0.45 / (1.0 + F * 0.9);
        float Ph = dot(Dir, P) * K - Time * (1.8 + F * 1.1 + Agitation * 2.0 * (F + 1.0));
        H += sin(Ph) * W;
        Grad += Dir * cos(Ph) * W * K;
    }
    float Rr = length(P);
    float RingPh = Rr * 13.0 - Time * (3.4 + Agitation * 4.5);
    H += sin(RingPh) * 0.16 * Agitation;
    if (Rr > 0.001) Grad += (P / Rr) * cos(RingPh) * 0.16 * Agitation * 13.0;
    return H;
}
#endif

void main() {
    float Radial = length(APosition.xz);
    float T = mix(LayerBottom, LayerTop, APosition.y);
    #ifdef PowderPass
    float Mound = (APosition.y > 0.45 && IsTopLayer > 0.5)
        ? pow(max(0.0, 1.0 - pow(Radial, 1.75)), 1.30) * 0.076 * (1.0 - Wetness * 0.45) * APosition.y + sin(APosition.x * 9.5 + APosition.z * 7.5) * 0.004
        : 0.0;
    T = clamp(T + Mound, 0.015, 0.92);
    #elif defined(GasPass)
    T = clamp(T, 0.02, 0.96);
    #else
    float TiltOffset = (TiltSlosh.x * APosition.x + TiltSlosh.y * APosition.z) * APosition.y * 0.14;
    T = clamp(T + TiltOffset, 0.016, 0.92);
    #endif

    float Inset = 0.016;
    #ifdef GasPass
    Inset = 0.020;
    #endif
    #ifdef PowderPass
    Inset = 0.020;
    #endif
    float R = max(0.012, RadiusAt(T) - Inset);
    float Y = max(0.026, T) * Height;

    #ifdef LiquidPass
    float Surf = smoothstep(0.78, 1.0, APosition.y);
    float MeniscusClimb = smoothstep(0.62, 1.0, Radial) * 0.012 * (1.0 - Foam * 0.45);
    vec2 WaveGrad;
    float WaveH = LiquidWave(APosition.xz, WaveGrad);
    float EdgeFall = 1.0 - 0.58 * Radial * Radial;
    float Amp = Agitation * 0.024 * EdgeFall;
    float Bob = sin(Time * (2.6 + Agitation * 5.0) + APosition.x * 2.0) * 0.005 * Agitation;
    Y += (WaveH * Amp + Bob + MeniscusClimb) * Surf;
    VWave = WaveH * Amp * Surf;
    #else
    VWave = 0.0;
    #endif

    vec3 Local = vec3(APosition.x * R, Y, APosition.z * R);
    vec3 Norm = ANormal;
    if (APart > 1.5) {
        #ifdef PowderPass
        float SlopeR = Radial > 0.001 ? Radial : 1.0;
        vec2 MoundGrad = (APosition.xz / SlopeR) * (-0.42 * pow(max(0.0, 1.0 - Radial), 0.65));
        Norm = normalize(vec3(MoundGrad.x, 1.0, MoundGrad.y));
        #elif defined(GasPass)
        Norm = normalize(vec3(APosition.x * 0.35, 1.0, APosition.z * 0.35));
        #else
        float Inv = Amp / max(R, 0.05);
        float MenTilt = smoothstep(0.62, 1.0, Radial) * 0.22;
        vec2 RadialDir = Radial > 0.001 ? APosition.xz / Radial : vec2(0.0);
        Norm = normalize(vec3(
            -TiltSlosh.x * 0.25 - WaveGrad.x * Inv - RadialDir.x * MenTilt,
            1.0,
            -TiltSlosh.y * 0.25 - WaveGrad.y * Inv - RadialDir.y * MenTilt
        ));
        #endif
    } else if (APart > 0.5) {
        float Eps = 0.02;
        float Dr = RadiusAt(T + Eps) - RadiusAt(T - Eps);
        float Slope = Dr / max(2.0 * Eps * Height, 0.001);
        Norm = normalize(vec3(ANormal.x, -Slope, ANormal.z));
    }
    vec4 World = Model * vec4(Local, 1.0);
    VWorldPos = World.xyz;
    VLocalPos = Local;
    VNormal = normalize(NormalMatrix * Norm);
    VPart = APart;
    VRadial = Radial;
    VDepthFrac = APosition.y;
    VLayerThick = max(0.01, (LayerTop - LayerBottom) * Height);
    VLayerRadius = R;
    gl_Position = ViewProj * World;
}
#endif

#ifdef EffectPass
layout(location = 0) in vec3 APosition;
layout(location = 1) in vec3 ANormal;
layout(location = 2) in vec4 AInstPosRad;
layout(location = 3) in vec4 AInstColorAlpha;
layout(location = 4) in vec4 AInstMat;
uniform mat4 ViewProj;
out vec3 VWorldPos;
out vec3 VNormal;
out vec3 VColor;
out vec4 VMat;
out vec3 VLocal;
void main() {
    float Voxel = AInstMat.y;
    vec3 P = APosition;
    if (Voxel > 0.5) {
        P = clamp(APosition * 1.15, -1.0, 1.0);
    }
    float Phase = AInstMat.w * 6.28318;
    float C = cos(Phase);
    float S = sin(Phase);
    vec3 RP = vec3(P.x * C - P.z * S, P.y, P.x * S + P.z * C);
    vec3 RN = vec3(ANormal.x * C - ANormal.z * S, ANormal.y, ANormal.x * S + ANormal.z * C);
    vec3 World = AInstPosRad.xyz + RP * AInstPosRad.w;
    VWorldPos = World;
    VNormal = normalize(RN);
    VColor = AInstColorAlpha.rgb;
    VMat = vec4(AInstMat.x, Voxel, AInstMat.z, AInstColorAlpha.a);
    VLocal = RP;
    gl_Position = ViewProj * vec4(World, 1.0);
}
#endif

#ifdef PreviewPass
layout(location = 0) in vec3 APosition;
layout(location = 1) in vec3 ANormal;
uniform mat4 ViewProj;
uniform mat4 Model;
uniform mat3 NormalMatrix;
out vec3 VWorldPos;
out vec3 VNormal;
out vec3 VLocalPos;
void main() {
    VLocalPos = APosition;
    vec4 World = Model * vec4(APosition, 1.0);
    VWorldPos = World.xyz;
    VNormal = normalize(NormalMatrix * ANormal);
    gl_Position = ViewProj * World;
}
#endif