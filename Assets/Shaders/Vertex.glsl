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

#ifdef BalloonPass
layout(location = 0) in vec3 APosition;
layout(location = 1) in vec3 ANormal;
uniform mat4 ViewProj;
uniform mat4 Model;
uniform mat3 NormalMatrix;
uniform float NeckRadius;
uniform float Height;
uniform float Inflation;
uniform float DroopTilt;
uniform float WobbleX;
uniform float WobbleZ;
uniform float Time;
out vec3 VWorldPos;
out vec3 VNormal;
out vec3 VLocalPos;
out float VU;
void main() {
    float U = clamp((APosition.y - 0.04) / 0.96, 0.0, 1.0);
    float BlendBulb = smoothstep(0.04, 0.16, APosition.y);
    float CollarR = NeckRadius * 1.03;
    float BulbR = 0.08 + Inflation * 0.235;
    float RadScale = mix(CollarR, BulbR, BlendBulb);
    float HScale = 0.18 + Inflation * 0.56;
    float FlatZ = mix(0.42, 1.0, smoothstep(0.0, 0.24, Inflation));
    float RadScaleZ = mix(CollarR, BulbR * FlatZ, BlendBulb);

    float Px = APosition.x * RadScale;
    float Pz = APosition.z * RadScaleZ;
    float Py = APosition.y <= 0.04 ? APosition.y : 0.04 + (APosition.y - 0.04) * HScale;

    float DeflatedDroop = DroopTilt >= 0.0
        ? clamp(1.0 - Inflation * 2.2, 0.0, 1.0) * 1.15 + DroopTilt
        : DroopTilt * clamp(Inflation * 1.5, 0.2, 1.0);

    float Bend = DeflatedDroop * U * U;
    float Cs = cos(Bend);
    float Sn = sin(Bend);
    float RelY = max(0.0, Py - 0.04);
    float Bx = Px * Cs + RelY * Sn;
    float By = 0.04 - Px * Sn + RelY * Cs;
    if (APosition.y <= 0.04) {
        Bx = Px;
        By = Py;
    }

    float Breath = sin(Time * 3.4 + U * 3.2) * 0.005 * clamp(Inflation, 0.0, 1.0) * U;
    Bx += WobbleX * U * U + (APosition.x * Breath);
    float Bz = Pz + WobbleZ * U * U + (APosition.z * Breath);

    vec3 Local = vec3(Bx, Height + By, Bz);
    float EffHScale = APosition.y <= 0.04 ? 1.0 : HScale;
    vec3 NLocal = normalize(vec3(
        ANormal.x / max(RadScale, 0.02),
        ANormal.y / max(EffHScale, 0.05),
        ANormal.z / max(RadScaleZ, 0.02)
    ));
    if (APosition.y > 0.04) {
        NLocal = normalize(vec3(NLocal.x * Cs + NLocal.y * Sn, -NLocal.x * Sn + NLocal.y * Cs, NLocal.z));
    }
    VU = U;
    VLocalPos = Local;
    vec4 World = Model * vec4(Local, 1.0);
    VWorldPos = World.xyz;
    VNormal = normalize(NormalMatrix * NLocal);
    gl_Position = ViewProj * World;
}
#endif

#ifdef SolidObjPass
layout(location = 0) in vec3 APosition;
layout(location = 1) in vec3 ANormal;
uniform mat4 ViewProj;
uniform mat4 Model;
uniform mat3 NormalMatrix;
uniform float TaperEnd;
uniform float TaperTip;
uniform float TaperSpan;
out vec3 VWorldPos;
out vec3 VNormal;
out vec3 VLocalPos;
void main() {
    vec3 P = APosition;
    if (TaperTip < 0.995 && abs(TaperEnd) > 0.5) {
        float Span = max(TaperSpan, 0.05);
        float Along = TaperEnd < 0.0 ? (P.y + 0.5) / Span : (0.5 - P.y) / Span;
        float Mask = 1.0 - smoothstep(0.0, 1.0, clamp(Along, 0.0, 1.0));
        float S = mix(1.0, TaperTip, Mask);
        P.x *= S;
        P.z *= S;
    }
    VLocalPos = P;
    vec4 World = Model * vec4(P, 1.0);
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

#if defined(LiquidPass) || defined(PowderPass) || defined(GasPass) || defined(FoamColPass)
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
uniform vec2 BottomTiltSlosh;
uniform float TopWaveScale;
uniform float BottomWaveScale;
uniform float IsTopLayer;
uniform float IsFrozen;
uniform float Time;
uniform float Agitation;
uniform float Foam;
uniform float Wetness;
uniform float ScaleX;
uniform float ScaleY;
uniform float SwirlOmega;
uniform float SwirlAngle;
uniform float Wetting;
uniform vec4 RippleData[6];
uniform float UseClip;
uniform vec2 PlaneAB;
uniform vec2 PlaneD;
uniform float ClipThick;
out vec3 VWorldPos;
out vec3 VNormal;
out vec3 VLocalPos;
out vec2 VUnitXZ;
out vec2 VSwirlXZ;
out float VSurfY;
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
    if (ShapeId == 8) {
        if (U < 0.26) return 0.042;
        if (U < 0.68) return 0.042 + (BaseRadius - 0.042) * sin((U - 0.26) / 0.42 * 1.5707963);
        if (U < 0.88) {
            float Tm = (U - 0.68) / 0.20;
            return mix(BaseRadius, NeckRadius, Tm * Tm * (3.0 - 2.0 * Tm));
        }
        return NeckRadius;
    }
    if (ShapeId == 9) {
        if (U < 0.40) return 0.065;
        if (U < 0.56) return mix(0.065, TopRadius, (U - 0.40) / 0.16);
        return TopRadius;
    }
    return mix(BaseRadius, TopRadius, pow(U, 0.62));
}

#if defined(LiquidPass) || defined(FoamColPass)
float EvaluatePlaneLocalY(vec2 NormXZ, float BaseR, float MetricR, vec2 PlaneSlope, float WaveMul, float FreeFlag, out float WaveComponent) {
    float Rad = length(NormXZ);
    vec2 P = NormXZ * MetricR;
    float ScaleRatio = max(ScaleX, 0.05) / max(ScaleY, 0.05);
    float TiltY = (PlaneSlope.x * NormXZ.x + PlaneSlope.y * NormXZ.y) * BaseR * ScaleRatio;

    float R2 = dot(NormXZ, NormXZ);
    float VortexAmp = min(0.095, SwirlOmega * SwirlOmega * 0.0011) * Height * FreeFlag;
    float VortexY = VortexAmp * (R2 - 0.5);

    float WallDist = max(0.0, 1.0 - min(Rad, 1.0));
    float MenWidth = clamp(0.042 / max(MetricR, 0.04), 0.06, 0.28);
    float MeniscusY = (0.015 * Wetting * FreeFlag) * exp(-WallDist / MenWidth) * (1.0 - Foam * 0.35);

    float RippleH = 0.0;
    if (FreeFlag > 0.5) {
        for (int I = 0; I < 6; I++) {
            float Age = RippleData[I].z;
            float Amp = RippleData[I].w;
            if (Age < 0.0 || Age > 2.4 || Amp <= 0.0001) continue;
            vec2 Orig = RippleData[I].xy * MetricR;
            float D = length(P - Orig);
            float Speed = 1.45;
            float Front = Speed * Age;
            float Width = 0.058 + Age * 0.135;
            float Delta = D - Front;
            float Env = exp(-(Delta * Delta) / (Width * Width)) * exp(-Age * 2.15) * smoothstep(0.0, 0.025, Age);
            float Primary = cos(34.0 * Delta) * Env;

            float OrigLen = length(Orig);
            float SymRefl = 2.0 * MetricR - length(P);
            float ImgRefl = SymRefl;
            if (OrigLen > 0.01) {
                vec2 ImgCenter = (Orig / OrigLen) * (2.0 * MetricR - OrigLen);
                ImgRefl = mix(SymRefl, length(P - ImgCenter), smoothstep(0.01, 0.14 * MetricR, OrigLen));
            }
            float ReflDelta = ImgRefl - Front;
            float ReflEnv = exp(-(ReflDelta * ReflDelta) / (Width * Width * 1.45)) * exp(-Age * 2.25) * smoothstep(MetricR * 0.35, MetricR * 0.95, Front);
            float Refl = 0.28 * cos(34.0 * ReflDelta) * ReflEnv;
            RippleH += Amp * (Primary + Refl);
        }
    }

    float AgitH = 0.0;
    if (Agitation > 0.005 && WaveMul > 0.005) {
        float Cs = cos(SwirlAngle * 0.35);
        float Sn = sin(SwirlAngle * 0.35);
        vec2 RotP = vec2(P.x * Cs - P.y * Sn, P.x * Sn + P.y * Cs);
        for (int J = 0; J < 4; J++) {
            float Fj = float(J);
            float Ang = Fj * 1.48 + 0.42;
            vec2 Dir = vec2(cos(Ang), sin(Ang));
            float K = 14.0 + Fj * 8.2;
            float Omega = sqrt(9.8 * K + 0.06 * K * K * K) * 0.24;
            float Ph = dot(Dir, RotP) * K - Time * (Omega + Agitation * 2.2);
            float W = 0.42 / (1.0 + Fj * 0.8);
            AgitH += (sin(Ph) + 0.22 * cos(2.0 * Ph)) * W;
        }
        float RadialPh = length(P) * 20.0 - Time * (3.8 + Agitation * 4.4);
        AgitH += sin(RadialPh) * 0.16;
        float WallDamp = 1.0 - 0.38 * smoothstep(0.76, 1.0, min(Rad, 1.0));
        AgitH *= Agitation * 0.012 * WallDamp * WaveMul;
    }

    WaveComponent = (RippleH + AgitH) / max(ScaleY, 0.1);
    float MenTiltScale = 1.0 / max(ScaleY, 0.1);
    return TiltY + VortexY * MenTiltScale + MeniscusY * MenTiltScale + WaveComponent;
}
#endif

#if defined(LiquidPass) || defined(PowderPass)
void ClipMain() {
    float Radial = length(APosition.xz);
    float Inset = 0.016;
    #ifdef PowderPass
    Inset = 0.018;
    #endif
    float Len = max(length(PlaneAB), 0.00001);
    vec2 Nn = PlaneAB / Len;
    vec3 Local;
    vec3 Norm = ANormal;
    if (APart > 1.5) {
        float Rm = max(max(BaseRadius, TopRadius), NeckRadius) * 1.15;
        vec2 M = vec2(0.0, Height * 0.5);
        vec2 C0 = M + Nn * (PlaneD.y / Len - dot(Nn, M));
        vec2 Tt = vec2(Nn.y, -Nn.x);
        float Lu = 0.5 * length(vec2(2.0 * Rm, Height)) * 1.45;
        Local = vec3(C0 + Tt * (APosition.x * Lu), APosition.z * Rm * 1.45);
        Norm = vec3(Nn, 0.0);
        float RLocal = max(0.01, RadiusAt(clamp(Local.y / max(Height, 0.01), 0.0, 1.0)) - Inset);
        Radial = clamp(length(Local.xz) / RLocal, 0.0, 1.0);
    } else {
        float T = clamp(mix(LayerBottom, LayerTop, APosition.y), 0.0, 0.995);
        float R = max(0.012, RadiusAt(T) - Inset);
        Local = vec3(APosition.x * R, max(0.024, T) * Height, APosition.z * R);
        if (APart > 0.5) {
            float Eps = 0.02;
            float Dr = RadiusAt(clamp(T + Eps, 0.0, 1.0)) - RadiusAt(clamp(T - Eps, 0.0, 1.0));
            Norm = normalize(vec3(ANormal.x, -Dr / max(2.0 * Eps * Height, 0.001), ANormal.z));
        }
    }
    vec4 World = Model * vec4(Local, 1.0);
    VWorldPos = World.xyz;
    VLocalPos = Local;
    VUnitXZ = APosition.xz;
    float CsSwirl = cos(-SwirlAngle);
    float SnSwirl = sin(-SwirlAngle);
    vec2 ScaledXZ = Local.xz * max(ScaleX, 0.05);
    VSwirlXZ = vec2(ScaledXZ.x * CsSwirl - ScaledXZ.y * SnSwirl, ScaledXZ.x * SnSwirl + ScaledXZ.y * CsSwirl);
    float Bs = abs(PlaneAB.y) < 0.05 ? (PlaneAB.y < 0.0 ? -0.05 : 0.05) : PlaneAB.y;
    VSurfY = clamp((PlaneD.y - PlaneAB.x * Local.x) / Bs, 0.0, Height);
    VNormal = normalize(NormalMatrix * Norm);
    VPart = APart;
    VRadial = Radial;
    VDepthFrac = APosition.y;
    VWave = 0.0;
    VLayerThick = max(0.01, ClipThick * Height * ScaleY);
    VLayerRadius = max(0.02, RadiusAt(clamp(Local.y / max(Height, 0.01), 0.0, 1.0)));
    gl_Position = ViewProj * World;
}
#endif

void main() {
    #if defined(LiquidPass) || defined(PowderPass)
    if (UseClip > 0.5) {
        ClipMain();
        return;
    }
    #endif

    float Radial = length(APosition.xz);
    float BaseT = mix(LayerBottom, LayerTop, APosition.y);
    float Inset = 0.016;
    #ifdef GasPass
    Inset = 0.020;
    #endif
    #ifdef PowderPass
    Inset = 0.018;
    #endif
    #ifdef FoamColPass
    Inset = 0.015;
    #endif

    float BaseSurfR = max(0.016, RadiusAt(LayerTop) - Inset);
    float MetricSurfR = max(0.02, BaseSurfR * ScaleX);
    float BaseBotR = max(0.016, RadiusAt(LayerBottom) - Inset);
    float MetricBotR = max(0.02, BaseBotR * ScaleX);

    #ifdef PowderPass
    float Mound = (IsTopLayer > 0.5 && IsFrozen < 0.5)
        ? pow(max(0.0, 1.0 - pow(Radial, 1.85)), 1.45) * 0.045 * (1.0 - Wetness * 0.5) * smoothstep(0.1, 1.0, APosition.y)
        : (IsTopLayer > 0.5 && IsFrozen > 0.5)
            ? (0.004 * sin(APosition.x * 11.0) * cos(APosition.z * 11.0) + 0.008 * smoothstep(0.75, 1.0, Radial)) * smoothstep(0.3, 1.0, APosition.y)
            : 0.0;
    float T = clamp(BaseT + Mound, 0.015, 0.95);
    float SurfY = LayerTop * Height;
    VWave = 0.0;
    #elif defined(GasPass)
    float T = clamp(BaseT, 0.02, 0.96);
    float SurfY = LayerTop * Height;
    VWave = 0.0;
    #elif defined(FoamColPass)
    float WaveBotF = 0.0;
    float BotDeltaF = EvaluatePlaneLocalY(APosition.xz, BaseBotR, MetricBotR, BottomTiltSlosh, BottomWaveScale, 0.0, WaveBotF);
    float DomeH = pow(max(0.0, 1.0 - Radial * Radial), 0.72) * 0.065 * Height * (0.94 + 0.06 * sin(Time * 2.8 + Radial * 5.0));
    float BotT = clamp(LayerBottom + BotDeltaF / max(Height, 0.01), 0.015, 0.96);
    float TopT = clamp(LayerTop + DomeH / max(Height, 0.01), 0.015, 0.992);
    float T = mix(BotT, TopT, APosition.y);
    float SurfY = TopT * Height;
    VWave = 0.0;
    #else
    float WaveTop = 0.0;
    float WaveBot = 0.0;
    float TopDeltaY = EvaluatePlaneLocalY(APosition.xz, BaseSurfR, MetricSurfR, TiltSlosh, TopWaveScale, IsTopLayer, WaveTop);
    float BotDeltaY = EvaluatePlaneLocalY(APosition.xz, BaseBotR, MetricBotR, BottomTiltSlosh, BottomWaveScale, 0.0, WaveBot);
    float TopT = clamp(LayerTop + TopDeltaY / max(Height, 0.01), 0.015, 0.945);
    float BotT = clamp(LayerBottom + BotDeltaY / max(Height, 0.01), 0.015, 0.945);
    float T = mix(BotT, TopT, APosition.y);
    float SurfY = max(0.024, TopT) * Height;
    VWave = mix(WaveBot, WaveTop, smoothstep(0.65, 1.0, APosition.y));
    #endif

    float R = max(0.012, RadiusAt(T) - Inset);
    float Y = max(0.024, T) * Height;
    vec3 Local = vec3(APosition.x * R, Y, APosition.z * R);
    vec3 Norm = ANormal;

    if (APart > 1.5) {
        #ifdef PowderPass
        float SlopeR = Radial > 0.001 ? Radial : 1.0;
        vec2 MoundGrad = IsFrozen > 0.5
            ? vec2(cos(APosition.x * 11.0) * 0.03, -sin(APosition.z * 11.0) * 0.03)
            : (APosition.xz / SlopeR) * (-0.28 * pow(max(0.0, 1.0 - Radial), 0.65));
        Norm = normalize(vec3(MoundGrad.x, 1.0, MoundGrad.y));
        #elif defined(GasPass)
        Norm = normalize(vec3(APosition.x * 0.35, 1.0, APosition.z * 0.35));
        #elif defined(FoamColPass)
        float SlopeR = Radial > 0.001 ? Radial : 1.0;
        vec2 DomeGrad = (APosition.xz / SlopeR) * (-0.36 * Radial);
        Norm = normalize(vec3(DomeGrad.x, 1.0, DomeGrad.y));
        #else
        float Eps = 0.018;
        float Sx = APosition.x > 0.85 ? -Eps : Eps;
        float Sz = APosition.z > 0.85 ? -Eps : Eps;
        float DummyW;
        float H0 = EvaluatePlaneLocalY(APosition.xz, BaseSurfR, MetricSurfR, TiltSlosh, TopWaveScale, IsTopLayer, DummyW);
        float Hx = EvaluatePlaneLocalY(APosition.xz + vec2(Sx, 0.0), BaseSurfR, MetricSurfR, TiltSlosh, TopWaveScale, IsTopLayer, DummyW);
        float Hz = EvaluatePlaneLocalY(APosition.xz + vec2(0.0, Sz), BaseSurfR, MetricSurfR, TiltSlosh, TopWaveScale, IsTopLayer, DummyW);
        float DhDx = (Hx - H0) / (Sx * max(BaseSurfR, 0.01));
        float DhDz = (Hz - H0) / (Sz * max(BaseSurfR, 0.01));
        Norm = normalize(vec3(-DhDx, 1.0, -DhDz));
        #endif
    } else if (APart < 0.5) {
        #ifdef LiquidPass
        float Eps = 0.018;
        float Sx = APosition.x > 0.85 ? -Eps : Eps;
        float Sz = APosition.z > 0.85 ? -Eps : Eps;
        float DummyW;
        float H0 = EvaluatePlaneLocalY(APosition.xz, BaseBotR, MetricBotR, BottomTiltSlosh, BottomWaveScale, 0.0, DummyW);
        float Hx = EvaluatePlaneLocalY(APosition.xz + vec2(Sx, 0.0), BaseBotR, MetricBotR, BottomTiltSlosh, BottomWaveScale, 0.0, DummyW);
        float Hz = EvaluatePlaneLocalY(APosition.xz + vec2(0.0, Sz), BaseBotR, MetricBotR, BottomTiltSlosh, BottomWaveScale, 0.0, DummyW);
        float DhDx = (Hx - H0) / (Sx * max(BaseBotR, 0.01));
        float DhDz = (Hz - H0) / (Sz * max(BaseBotR, 0.01));
        Norm = normalize(vec3(DhDx, -1.0, DhDz));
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
    VUnitXZ = APosition.xz;
    float CsSwirl = cos(-SwirlAngle);
    float SnSwirl = sin(-SwirlAngle);
    vec2 ScaledXZ = Local.xz * max(ScaleX, 0.05);
    VSwirlXZ = vec2(ScaledXZ.x * CsSwirl - ScaledXZ.y * SnSwirl, ScaledXZ.x * SnSwirl + ScaledXZ.y * CsSwirl);
    VSurfY = SurfY;
    VNormal = normalize(NormalMatrix * Norm);
    VPart = APart;
    VRadial = Radial;
    VDepthFrac = APosition.y;
    VLayerThick = max(0.01, (LayerTop - LayerBottom) * Height * ScaleY);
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
    float Mode = AInstMat.y;
    float Phase = AInstMat.w * 6.28318;
    float C = cos(Phase);
    float S = sin(Phase);

    vec3 P = APosition;
    vec3 N = ANormal;

    if (Mode > 0.5 && Mode < 1.5) {
        float Ang = atan(P.z, P.x);
        float Facet = 0.70 + 0.24 * cos(Ang * 3.0 + Phase) + 0.14 * cos(Ang * 5.0 - Phase * 1.7);
        float Taper = 1.0 - 0.56 * pow(abs(P.y), 1.4);
        P = vec3(P.x * Facet * Taper * 0.70, P.y * 1.70, P.z * Facet * Taper * 0.70);
        float TiltA = sin(Phase * 2.3) * 0.90;
        float Ct = cos(TiltA);
        float St = sin(TiltA);
        P = vec3(P.x, P.y * Ct - P.z * St, P.y * St + P.z * Ct);
        N = normalize(vec3(N.x, N.y * Ct - N.z * St, N.y * St + N.z * Ct));
    } else if (Mode > 1.5 && Mode < 2.5) {
        float Tear = clamp(1.0 - 0.45 * P.y, 0.45, 1.45);
        P.xz *= Tear;
        P.y = P.y * 1.30 - 0.16 * (1.0 - P.y * P.y);
        N = normalize(vec3(ANormal.x / Tear, ANormal.y, ANormal.z / Tear));
    } else if (Mode > 4.5) {
        float Lobe = 1.0 + 0.14 * sin(P.x * 4.8 + Phase) * cos(P.y * 5.2 - Phase * 0.7) * sin(P.z * 4.8 + Phase * 1.3);
        float Plump = 1.0 + 0.08 * cos(P.y * 3.14159);
        P = vec3(P.x * Lobe * Plump, P.y * Lobe * 0.92, P.z * Lobe * Plump);
        N = normalize(ANormal + vec3(cos(P.x * 4.8 + Phase), sin(P.y * 5.2 - Phase), cos(P.z * 4.8 + Phase)) * 0.18);
    } else if (Mode < 0.5) {
        float Disp = 1.0 + 0.26 * sin(P.x * 5.2 + Phase) * cos(P.y * 6.4 - Phase) * sin(P.z * 5.2);
        P *= Disp;
        N = normalize(ANormal + vec3(sin(P.y * 4.2), cos(P.z * 4.2), sin(P.x * 4.2)) * 0.28);
    }

    vec3 RP = vec3(P.x * C - P.z * S, P.y, P.x * S + P.z * C);
    vec3 RN = vec3(N.x * C - N.z * S, N.y, N.x * S + N.z * C);

    vec3 World = AInstPosRad.xyz + RP * AInstPosRad.w;
    VWorldPos = World;
    VNormal = normalize(RN);
    VColor = AInstColorAlpha.rgb;
    VMat = vec4(AInstMat.x, Mode, AInstMat.z, AInstColorAlpha.a);
    VLocal = RP;
    gl_Position = ViewProj * vec4(World, 1.0);
}
#endif

#ifdef MeshPass
layout(location = 0) in vec3 APosition;
layout(location = 1) in vec3 ANormal;
layout(location = 2) in vec4 AInstPosRad;
layout(location = 3) in vec4 AInstColorAlpha;
layout(location = 4) in vec4 AInstMat;
layout(location = 5) in vec3 ATint;
uniform mat4 ViewProj;
uniform vec4 MatB;
out vec3 VWorldPos;
out vec3 VNormal;
out vec3 VColor;
out float VAlpha;
void main() {
    float IsGlass = MatB.w;
    float Yaw = AInstMat.w * 6.2831853;
    float Tilt = IsGlass > 0.5 ? AInstMat.x : (AInstMat.x + AInstMat.w * 3.7);
    float Spin = IsGlass > 0.5 ? AInstMat.z : 0.0;
    float Cx = cos(Tilt);
    float Sx = sin(Tilt);
    float Cz = cos(Spin);
    float Sz = sin(Spin);
    float Cy = cos(Yaw);
    float Sy = sin(Yaw);

    vec3 P = vec3(APosition.x, APosition.y * Cx - APosition.z * Sx, APosition.y * Sx + APosition.z * Cx);
    vec3 N = vec3(ANormal.x, ANormal.y * Cx - ANormal.z * Sx, ANormal.y * Sx + ANormal.z * Cx);
    if (IsGlass > 0.5) {
        P = vec3(P.x * Cz - P.y * Sz, P.x * Sz + P.y * Cz, P.z);
        N = vec3(N.x * Cz - N.y * Sz, N.x * Sz + N.y * Cz, N.z);
    }
    P = vec3(P.x * Cy - P.z * Sy, P.y, P.x * Sy + P.z * Cy);
    N = vec3(N.x * Cy - N.z * Sy, N.y, N.x * Sy + N.z * Cy);
    vec3 World = AInstPosRad.xyz + P * AInstPosRad.w;
    VWorldPos = World;
    VNormal = normalize(N);
    VColor = AInstColorAlpha.rgb * ATint;
    VAlpha = AInstColorAlpha.a;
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