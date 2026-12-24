#version 300 es
precision highp float;
precision highp int;

vec3 StudioBg(vec2 Uv) {
    vec3 Top = vec3(0.20, 0.49, 0.85);
    vec3 Mid = vec3(0.26, 0.57, 0.91);
    vec3 Bot = vec3(0.17, 0.43, 0.79);
    vec3 Col = mix(Bot, mix(Mid, Top, smoothstep(0.28, 1.0, Uv.y)), smoothstep(0.0, 0.55, Uv.y));
    float Radial = length((Uv - vec2(0.5, 0.45)) * vec2(0.95, 1.12));
    float SoftSpot = exp(-Radial * Radial * 2.4) * 0.14;
    return Col + vec3(0.10, 0.19, 0.34) * SoftSpot;
}

#if defined(FloorPass) || defined(VesselPass) || defined(EquipmentPass) || defined(PowderPass) || defined(LiquidPass) || defined(FoamColPass) || defined(BalloonPass) || defined(SolidObjPass)
uniform int LightCount;
uniform vec4 LightPosRad[4];
uniform vec4 LightColor[4];

vec3 PointLightTerm(vec3 WorldPos, vec3 N, vec3 V, float SpecPow, float DiffWt, float SpecWt) {
    vec3 Acc = vec3(0.0);
    for (int I = 0; I < 4; I++) {
        if (I >= LightCount) break;
        vec3 ToL = LightPosRad[I].xyz - WorldPos;
        float Dist2 = dot(ToL, ToL);
        float Range = max(LightPosRad[I].w, 0.2);
        float Atten = 1.0 / (1.0 + Dist2 * 1.10);
        float Fade = smoothstep(Range * Range, 0.0, Dist2);
        vec3 L = ToL * inversesqrt(max(Dist2, 0.0001));
        float NdotL = max(dot(N, L), 0.0);
        float Spec = 0.0;
        if (SpecWt > 0.001) {
            vec3 H = normalize(V + L);
            Spec = pow(max(dot(N, H), 0.0), SpecPow) * SpecWt;
        }
        Acc += LightColor[I].rgb * Atten * Fade * (NdotL * DiffWt + Spec);
    }
    return Acc;
}
#endif

#if defined(LiquidPass) || defined(PowderPass)
uniform int ShapeId;
uniform float BaseRadius;
uniform float TopRadius;
uniform float NeckRadius;
uniform float Height;
uniform float NeckHeight;
uniform float UseClip;
uniform vec2 PlaneAB;
uniform vec2 PlaneD;

float FragBottomFillet(float R, float T) {
    float Corner = min(0.05, Height * 0.08);
    float Y = T * Height;
    if (Y >= Corner) return R;
    float Dy = Corner - Y;
    return max(0.012, R - Corner + sqrt(max(0.0, Corner * Corner - Dy * Dy)));
}

float FragRadiusAt(float T) {
    float U = clamp(T, 0.0, 1.0);
    if (ShapeId == 0) return FragBottomFillet(mix(BaseRadius, TopRadius, U), U);
    if (ShapeId == 1) {
        float NeckFrac = NeckHeight / max(Height, 0.01);
        float BodyTop = 1.0 - NeckFrac;
        if (U >= BodyTop) return NeckRadius;
        float Lin = mix(BaseRadius, NeckRadius, U / max(BodyTop, 0.01));
        float Blend = smoothstep(BodyTop - 0.1, BodyTop, U);
        return FragBottomFillet(mix(Lin, NeckRadius, Blend), U);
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
            return mix(BaseRadius, NeckRadius, Tm * Tm * (3.0 - 2.0 * Tm));
        }
        return FragBottomFillet(BaseRadius * (0.94 + 0.06 * sin(U * 3.14159)), U);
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

bool ClipDiscard(vec3 LocalPos, float Part) {
    if (UseClip < 0.5) return false;
    if (Part > 1.5) {
        if (LocalPos.y < 0.02 || LocalPos.y > Height) return true;
        return length(LocalPos.xz) > FragRadiusAt(LocalPos.y / Height) - 0.002;
    }
    float Pv = dot(PlaneAB, LocalPos.xy);
    return Pv > PlaneD.y + 0.001 || Pv < PlaneD.x - 0.001;
}
#endif

#if defined(FoamColPass) || defined(EffectPass)
float FoamHash3(vec3 P) {
    return fract(sin(dot(P, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float FoamVoro3D(vec3 P, out vec3 CellVec) {
    vec3 I = floor(P);
    vec3 F = fract(P);
    float BestD = 2.0;
    float SecondD = 2.0;
    CellVec = vec3(0.0);
    for (int Z = -1; Z <= 1; Z++) {
        for (int Y = -1; Y <= 1; Y++) {
            for (int X = -1; X <= 1; X++) {
                vec3 O = vec3(float(X), float(Y), float(Z));
                vec3 J = vec3(
                    FoamHash3(I + O),
                    FoamHash3(I + O + vec3(17.3, 5.1, 11.7)),
                    FoamHash3(I + O + vec3(31.9, 23.4, 7.2))
                );
                vec3 D = O + J * 0.78 + 0.11 - F;
                float Dist = length(D);
                if (Dist < BestD) {
                    SecondD = BestD;
                    BestD = Dist;
                    CellVec = D;
                } else if (Dist < SecondD) {
                    SecondD = Dist;
                }
            }
        }
    }
    return clamp(SecondD - BestD, 0.0, 1.0);
}

vec3 ShadeCreamyFoam(vec3 BaseN, vec3 V, vec3 SampleP, vec3 TintCol, float HeatGlow) {
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));
    vec3 FillDir = normalize(vec3(0.75, 0.35, -0.45));

    vec3 DeltaCoarse;
    float EdgeCoarse = FoamVoro3D(SampleP * 13.0, DeltaCoarse);
    vec3 DeltaFine;
    float EdgeFine = FoamVoro3D(SampleP * 32.0 + vec3(4.1, 2.7, -3.5), DeltaFine);

    vec3 CellN = normalize(-DeltaCoarse * 0.65 - DeltaFine * 0.35 + vec3(0.0001));
    vec3 N = normalize(BaseN + CellN * 0.62);

    float PoreAo = mix(0.76, 1.04, smoothstep(0.0, 0.28, EdgeCoarse) * 0.70 + smoothstep(0.0, 0.25, EdgeFine) * 0.30);
    float WrapL = clamp(dot(N, SunDir) * 0.45 + 0.55, 0.0, 1.0);
    float FillL = clamp(dot(N, FillDir) * 0.40 + 0.50, 0.0, 1.0);
    float SubSurf = pow(clamp(dot(V, -SunDir) * 0.5 + 0.5, 0.0, 1.0), 2.0) * 0.18;

    float NdotV = max(dot(N, V), 0.0);
    float Rim = pow(1.0 - NdotV, 2.4) * 0.24;

    vec3 H = normalize(V + SunDir);
    float MicroSpec = pow(max(dot(N, H), 0.0), 58.0) * 0.68;
    float WetGloss = pow(max(dot(BaseN, H), 0.0), 26.0) * 0.22;

    vec3 CreamBase = mix(TintCol, vec3(0.99, 0.995, 1.0), 0.46 + HeatGlow * 0.08);
    vec3 Lit = CreamBase * (0.64 + 0.34 * WrapL + 0.14 * FillL + SubSurf) * PoreAo;
    return Lit + vec3(0.96, 0.99, 1.0) * (Rim + MicroSpec + WetGloss);
}
#endif

#ifdef SkyPass
in vec2 VUv;
out vec4 OutColor;
void main() {
    OutColor = vec4(StudioBg(VUv), 1.0);
}
#endif

#ifdef FloorPass
in vec3 VWorldPos;
uniform vec2 ScreenSize;
uniform vec3 CameraPos;
uniform int AoCount;
uniform vec4 AoData[24];
uniform vec4 AoTint[24];
out vec4 OutColor;
void main() {
    vec2 ScreenUv = gl_FragCoord.xy / max(ScreenSize, vec2(1.0));
    vec3 Col = StudioBg(ScreenUv);
    float Shade = 1.0;
    vec3 Caustic = vec3(0.0);
    for (int I = 0; I < 24; I++) {
        if (I >= AoCount) break;
        vec2 Delta = VWorldPos.xz - AoData[I].xz;
        float R = max(AoData[I].w, 0.08);
        float H = max(0.0, AoData[I].y);
        float OpaqueFactor = AoTint[I].w < -0.5 ? 1.55 : 1.0;
        float D = length(Delta);
        float HeightFade = exp(-H * 1.05);
        float ContactFade = exp(-H * 3.0);
        vec2 DirDelta = Delta - vec2(-0.10 - H * 0.08, 0.12 + H * 0.06);
        float SoftDir = exp(-dot(DirDelta, DirDelta) / (R * R * (1.15 + H * 0.75))) * 0.13 * OpaqueFactor * HeightFade;
        float Crease = smoothstep(R * 1.05, R * 0.58, D) * 0.16 * OpaqueFactor * ContactFade;
        Shade *= clamp(1.0 - max(Crease, SoftDir), 0.72, 1.0);
        if (AoTint[I].w > 0.01) {
            Caustic += AoTint[I].rgb * smoothstep(R * 0.98, 0.0, D) * AoTint[I].w * 0.14 * ContactFade;
        }
    }
    vec3 V = normalize(CameraPos - VWorldPos);
    vec3 FlashGlow = PointLightTerm(VWorldPos, vec3(0.0, 1.0, 0.0), V, 18.0, 0.24, 0.06);
    Col = Col * Shade + Caustic + FlashGlow;
    float EdgeFade = 1.0 - smoothstep(11.0, 26.0, length(VWorldPos.xz));
    OutColor = vec4(Col, EdgeFade);
}
#endif

#ifdef VesselPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VLocalPos;
uniform vec3 CameraPos;
uniform float IsPorcelain;
uniform float Highlight;
uniform float Height;
uniform float HasGrad;
uniform sampler2D GradTex;
uniform float Heating;
uniform float Cooling;
uniform float Condensation;
uniform float LiquidTopY;
uniform float VesselTemp;
uniform vec3 CustomColor;
uniform float HasCustomColor;
out vec4 OutColor;

float Hash2V(vec2 P) {
    return fract(sin(dot(P, vec2(127.1, 311.7))) * 43758.5453);
}

vec2 Hash22V(vec2 P) {
    return vec2(Hash2V(P), Hash2V(P + vec2(19.7, 7.3)));
}

float Noise2V(vec2 P) {
    vec2 I = floor(P);
    vec2 F = fract(P);
    F = F * F * (3.0 - 2.0 * F);
    float A = mix(Hash2V(I), Hash2V(I + vec2(1.0, 0.0)), F.x);
    float B = mix(Hash2V(I + vec2(0.0, 1.0)), Hash2V(I + vec2(1.0, 1.0)), F.x);
    return mix(A, B, F.y);
}

float CondensationDrops(vec2 P, float WrapX, float Strength, out vec2 Grad) {
    vec2 I = floor(P);
    vec2 F = fract(P);
    float Fill = 0.0;
    Grad = vec2(0.0);
    for (int Y = -1; Y <= 1; Y++) {
        for (int X = -1; X <= 1; X++) {
            vec2 O = vec2(float(X), float(Y));
            vec2 Cell = vec2(mod(I.x + O.x + WrapX, WrapX), I.y + O.y);
            vec2 C = Hash22V(Cell) * 0.65 + 0.175;
            float SizeSeed = Hash2V(Cell + vec2(5.1, 9.7));
            if (SizeSeed < 0.25) continue;
            float R = mix(0.11, 0.34, SizeSeed) * clamp(0.45 + Strength * 0.75, 0.0, 1.15);
            vec2 Diff = F - O - C;
            float D = length(Diff);
            if (D < R) {
                float Inside = smoothstep(R, R * 0.72, D);
                if (Inside > Fill) {
                    Fill = Inside;
                    Grad = Diff / max(R, 0.001);
                }
            }
        }
    }
    return Fill;
}

void main() {
    vec3 N = normalize(VNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(CameraPos - VWorldPos);
    float NdotV = max(dot(N, V), 0.0);
    vec3 SunDir = normalize(vec3(-0.48, 0.86, 0.52));
    vec3 RimDir = normalize(vec3(0.80, 0.32, -0.42));

    if (IsPorcelain > 0.5) {
        float NdotL = max(dot(N, SunDir), 0.0);
        vec3 H = normalize(V + SunDir);
        float Spec = pow(max(dot(N, H), 0.0), 82.0) * 0.62;
        float CavityAo = mix(0.72, 1.0, smoothstep(0.0, Height * 0.85, VLocalPos.y));
        float Rim = pow(1.0 - NdotV, 3.0) * 0.18;
        vec3 Albedo = HasCustomColor > 0.5 ? mix(vec3(0.97, 0.98, 0.99), CustomColor, 0.65) : vec3(0.97, 0.98, 0.99);
        vec3 PtLight = PointLightTerm(VWorldPos, N, V, 72.0, 0.28, 0.35);
        vec3 Col = Albedo * (0.50 + 0.50 * NdotL) * CavityAo + vec3(1.0) * (Spec + Rim) + PtLight * Albedo;
        Col = mix(Col, vec3(0.65, 0.92, 1.0), Highlight * 0.28);
        OutColor = vec4(Col, 1.0);
        return;
    }

    float Fresnel = pow(1.0 - NdotV, 3.6);
    vec3 H1 = normalize(V + normalize(vec3(-0.78, 0.44, 0.36)));
    vec3 H2 = normalize(V + RimDir);
    float Strip1 = pow(max(dot(N, H1), 0.0), 108.0) * 0.65;
    float Strip2 = pow(max(dot(N, H2), 0.0), 54.0) * 0.24;
    float TopRim = smoothstep(Height * 0.955, Height + 0.025, VLocalPos.y) * 0.28;
    float BaseRim = smoothstep(0.065, 0.004, VLocalPos.y) * 0.22;
    float Thickness = mix(0.08, 0.46, Fresnel);

    float Marking = 0.0;
    if (HasGrad > 0.5 && gl_FrontFacing && VLocalPos.z > 0.0) {
        float Angle = atan(VLocalPos.x, VLocalPos.z);
        float U = (Angle / 1.25) * 0.5 + 0.5;
        float UvY = 1.0 - (VLocalPos.y / max(Height, 0.01));
        if (U > 0.02 && U < 0.98 && UvY > 0.02 && UvY < 0.98) {
            Marking = texture(GradTex, vec2(U, UvY)).a;
        }
    }

    vec3 GlassCol = HasCustomColor > 0.5 ? mix(vec3(0.86, 0.93, 0.98), CustomColor, 0.42) : vec3(0.86, 0.93, 0.98);
    GlassCol += vec3(0.35, 0.65, 0.95) * Highlight * 0.35;
    if (Heating > 0.5) GlassCol += vec3(0.55, 0.20, 0.04) * smoothstep(Height * 0.35, 0.0, VLocalPos.y);
    if (Cooling > 0.5) GlassCol += vec3(0.10, 0.28, 0.48) * smoothstep(Height * 0.35, 0.0, VLocalPos.y);

    float FrostAdd = 0.0;
    vec3 CondShade = vec3(0.0);
    if (Condensation > 0.01 && VLocalPos.y > 0.02) {
        float UpperMask = LiquidTopY > 0.01
            ? smoothstep(max(0.01, LiquidTopY - 0.015), max(0.06, LiquidTopY + 0.07), VLocalPos.y) * smoothstep(Height * 0.99, Height * 0.88, VLocalPos.y)
            : 0.0;
        float ColdMask = smoothstep(16.0, 2.0, VesselTemp) * smoothstep(Height * 0.85, Height * 0.12, VLocalPos.y);
        float CondArea = clamp(Condensation * max(UpperMask, ColdMask), 0.0, 1.0);
        if (CondArea > 0.01) {
            float SurfR = max(0.14, length(VLocalPos.xz));
            float AngFrac = atan(VLocalPos.x, VLocalPos.z) / 6.28318530718 + 0.5;
            float WrapCoarse = max(12.0, floor(6.28318530718 * SurfR * 16.0 + 0.5));
            float WrapFine = WrapCoarse * 2.0;

            float MistNoise = Noise2V(vec2(AngFrac * WrapCoarse * 0.8, VLocalPos.y * 12.0));
            float Frost = CondArea * (0.48 + 0.52 * MistNoise);
            float FrostBoost = smoothstep(2.0, -6.0, VesselTemp);

            vec2 GradC;
            float DropC = CondensationDrops(vec2(AngFrac * WrapCoarse, VLocalPos.y * 16.0), WrapCoarse, CondArea, GradC);
            vec2 GradF;
            float DropF = CondensationDrops(vec2(AngFrac * WrapFine + 3.1, VLocalPos.y * 32.0 + 1.7), WrapFine, CondArea, GradF);

            float DropFill = max(DropC, DropF * 0.85) * (1.0 - FrostBoost * 0.72);
            vec2 Grad = DropC >= DropF * 0.85 ? GradC : GradF;

            vec3 Up = abs(N.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
            vec3 Tang = normalize(cross(Up, N));
            vec3 Bitang = cross(N, Tang);
            vec3 DropN = normalize(N + Tang * Grad.x * 0.85 + Bitang * Grad.y * 0.85);
            float DropSpec = pow(max(dot(DropN, normalize(V + SunDir)), 0.0), 92.0) * 1.15 * DropFill;
            float DropRim = smoothstep(0.15, 0.88, -Grad.y) * 0.28 * DropFill;
            float DropShadow = smoothstep(0.2, 0.92, Grad.y) * 0.14 * DropFill;

            float NdotL = max(dot(N, SunDir), 0.0);
            vec3 FrostCol = vec3(0.90, 0.95, 1.0) * (0.72 + 0.28 * NdotL);
            FrostAdd = clamp(Frost * mix(0.32, 0.50, FrostBoost) + DropFill * 0.34, 0.0, 0.62);
            CondShade = FrostCol * Frost * mix(0.42, 0.58, FrostBoost) + vec3(0.95, 0.98, 1.0) * (DropSpec + DropRim) - vec3(0.15, 0.24, 0.36) * DropShadow;
        }
    }

    vec3 PtLight = PointLightTerm(VWorldPos, N, V, 96.0, 0.08, 0.55);
    float Alpha = clamp(0.04 + Thickness * 0.44 + Strip1 * 0.20 + Strip2 * 0.12 + TopRim * 0.58 + BaseRim * 0.48 + Highlight * 0.12 + Marking * 0.85 + FrostAdd, 0.04, 0.90);
    vec3 FinalCol = GlassCol * (0.76 + Fresnel * 0.20) + vec3(0.96, 0.98, 1.0) * (Strip1 + Strip2 + TopRim * 0.42 + BaseRim * 0.28 + Marking * 0.92) + CondShade + PtLight;
    FinalCol += vec3(0.42, 0.66, 0.92) * Fresnel * 0.12;
    if (!gl_FrontFacing) {
        Alpha *= 0.34;
        FinalCol *= 0.82;
    }
    OutColor = vec4(FinalCol, Alpha);
}
#endif

#ifdef EquipmentPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VLocalPos;
in float VMatId;
uniform vec3 CameraPos;
uniform int EquipType;
uniform float Active;
uniform float Highlight;
uniform vec3 CustomColor;
uniform float HasCustomColor;
out vec4 OutColor;
void main() {
    vec3 N = normalize(VNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(CameraPos - VWorldPos);
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));
    float NdotV = max(dot(N, V), 0.0);
    float NdotL = max(dot(N, SunDir), 0.0);
    vec3 H = normalize(V + SunDir);
    vec3 R = reflect(-V, N);
    vec3 Env = mix(vec3(0.18, 0.32, 0.52), vec3(0.86, 0.92, 0.99), smoothstep(-0.3, 0.7, R.y));

    if (VMatId > 2.5 && VMatId < 3.5) {
        float Fresnel = pow(1.0 - NdotV, 3.4);
        float Spec = pow(max(dot(N, H), 0.0), 84.0) * 0.85;
        vec3 Base = vec3(0.86, 0.93, 0.99);
        if (HasCustomColor > 0.5) Base = mix(Base, CustomColor, 0.45);
        Base += vec3(0.45, 0.80, 1.0) * Highlight * 0.45;
        vec3 PtLight = PointLightTerm(VWorldPos, N, V, 84.0, 0.10, 0.50);
        float Alpha = clamp(0.08 + Fresnel * 0.48 + Spec * 0.25 + Highlight * 0.18, 0.08, 0.80);
        if (!gl_FrontFacing) Alpha *= 0.36;
        OutColor = vec4(Base + vec3(1.0) * Spec + Env * Fresnel * 0.25 + PtLight, Alpha);
        return;
    }

    if (VMatId > 6.5 && VMatId < 7.5) {
        float Fresnel = pow(1.0 - NdotV, 2.8);
        float Spec = pow(max(dot(N, H), 0.0), 64.0) * 0.85;
        vec3 IceCol = mix(vec3(0.76, 0.93, 1.0), vec3(0.95, 0.99, 1.0), NdotL);
        vec3 PtLight = PointLightTerm(VWorldPos, N, V, 64.0, 0.20, 0.45);
        float Alpha = clamp(0.42 + Fresnel * 0.38 + Spec * 0.22, 0.38, 0.88);
        if (!gl_FrontFacing) Alpha *= 0.38;
        OutColor = vec4(IceCol + vec3(1.0) * Spec + PtLight, Alpha);
        return;
    }

    if (VMatId > 5.5 && VMatId < 6.5) {
        float Dist = length(VLocalPos.xz);
        float GridX = abs(fract(VLocalPos.x * 26.0) - 0.5);
        float GridZ = abs(fract(VLocalPos.z * 26.0) - 0.5);
        float Wire = smoothstep(0.18, 0.08, min(GridX, GridZ));
        float Ceramic = smoothstep(0.28, 0.24, Dist);
        float Spec = pow(max(dot(N, H), 0.0), 36.0) * 0.45;
        vec3 WireCol = vec3(0.62, 0.66, 0.72) * (0.48 + 0.52 * NdotL) + vec3(1.0) * Spec;
        vec3 CerCol = vec3(0.94, 0.95, 0.97) * (0.58 + 0.42 * NdotL);
        vec3 Col = mix(WireCol, CerCol, Ceramic);
        float Alpha = max(Ceramic, Wire * 0.88);
        if (Alpha < 0.1) discard;
        if (HasCustomColor > 0.5) Col = mix(Col, CustomColor, 0.45);
        Col += PointLightTerm(VWorldPos, N, V, 32.0, 0.25, 0.15) * Col;
        Col = mix(Col, vec3(0.65, 0.92, 1.0), Highlight * 0.30);
        OutColor = vec4(Col, 1.0);
        return;
    }

    if (VMatId > 8.5 && VMatId < 9.5) {
        vec3 LedCol = Active > 0.5 ? vec3(1.85, 0.34, 0.12) : vec3(0.22, 0.06, 0.05);
        OutColor = vec4(mix(LedCol, vec3(0.65, 0.92, 1.0), Highlight * 0.35), 1.0);
        return;
    }

    vec3 Albedo = vec3(0.22, 0.24, 0.28);
    float Metal = 0.55;
    float Rough = 0.38;

    if (VMatId < 0.5) {
        Albedo = vec3(0.14, 0.16, 0.19);
        Metal = 0.42;
        Rough = 0.55;
    } else if (VMatId < 1.5) {
        Albedo = vec3(0.72, 0.56, 0.30);
        Metal = 0.88;
        Rough = 0.25;
    } else if (VMatId < 2.5) {
        Albedo = vec3(0.76, 0.79, 0.84);
        Metal = 0.90;
        Rough = 0.22;
    } else if (VMatId < 4.5) {
        Albedo = vec3(0.96, 0.95, 0.92);
        Metal = 0.0;
        Rough = 0.92;
    } else if (VMatId < 5.5) {
        Albedo = vec3(0.95, 0.96, 0.98);
        Metal = 0.0;
        Rough = 0.25;
    } else if (VMatId < 8.5) {
        Albedo = vec3(0.86, 0.24, 0.20);
        Metal = 0.05;
        Rough = 0.42;
    } else {
        Albedo = vec3(0.08, 0.09, 0.11);
        Metal = 0.0;
        Rough = 0.82;
    }

    if (HasCustomColor > 0.5 && VMatId < 3.5) {
        Albedo = mix(Albedo, CustomColor, 0.65);
    }

    float Spec = pow(max(dot(N, H), 0.0), mix(96.0, 14.0, Rough)) * mix(0.24, 0.95, Metal);
    float Rim = pow(1.0 - NdotV, 3.0) * 0.20;
    vec3 Diffuse = Albedo * (0.42 + 0.58 * NdotL) * (1.0 - Metal * 0.45);
    vec3 EnvSpec = Env * Albedo * Metal * 0.65;
    vec3 PtLight = PointLightTerm(VWorldPos, N, V, mix(64.0, 12.0, Rough), 0.28, mix(0.2, 0.85, Metal));
    vec3 Col = Diffuse + EnvSpec + mix(vec3(1.0), Albedo, Metal) * (Spec + Rim) + PtLight * mix(vec3(1.0), Albedo, 0.5);

    if (EquipType == 7 && VMatId > 4.5 && VMatId < 5.5 && Active > 0.5) {
        float PlateDist = length(VLocalPos.xz - vec2(0.0, -0.02));
        Col += vec3(0.30, 0.07, 0.02) * smoothstep(0.54, 0.04, PlateDist) * Active;
    }

    Col = mix(Col, vec3(0.65, 0.92, 1.0), Highlight * 0.35);
    OutColor = vec4(Col, 1.0);
}
#endif

#ifdef CorkPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VLocalPos;
out vec4 OutColor;
float Hash3(vec3 P) {
    return fract(sin(dot(P, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
void main() {
    vec3 N = normalize(VNormal);
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));
    float NdotL = max(dot(N, SunDir), 0.0);
    float Speck = Hash3(floor(VLocalPos * 74.0));
    float Pore = smoothstep(0.70, 0.92, Speck);
    vec3 Base = mix(vec3(0.72, 0.56, 0.24), vec3(0.36, 0.26, 0.11), Pore);
    vec3 Col = Base * (0.48 + 0.58 * NdotL);
    OutColor = vec4(Col, 1.0);
}
#endif

#ifdef BalloonPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VLocalPos;
in float VU;
uniform vec3 CameraPos;
uniform vec3 BalloonColor;
uniform vec3 GasColor;
uniform float GasDensity;
uniform float Inflation;
uniform float Highlight;
out vec4 OutColor;
void main() {
    vec3 N = normalize(VNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(CameraPos - VWorldPos);
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));
    vec3 FillDir = normalize(vec3(0.72, 0.25, -0.45));
    float NdotV = max(dot(N, V), 0.0);
    float NdotL = max(dot(N, SunDir), 0.0);
    float FillL = max(dot(N, FillDir), 0.0) * 0.24;
    vec3 H = normalize(V + SunDir);

    float Stretch = clamp(Inflation * 0.68, 0.0, 1.0);
    float Spec = pow(max(dot(N, H), 0.0), mix(26.0, 56.0, Stretch)) * mix(0.28, 0.52, Stretch);
    float Fresnel = pow(1.0 - NdotV, 2.8);
    float Subsurf = pow(clamp(dot(V, -SunDir) * 0.5 + 0.5, 0.0, 1.0), 2.2) * (0.24 + 0.26 * Stretch);

    float GasMask = smoothstep(0.08, 0.44, VU) * clamp(Inflation * 1.25, 0.0, 1.0);
    vec3 RubberCol = mix(BalloonColor, GasColor * 0.92 + BalloonColor * 0.25, clamp(GasDensity * 1.35, 0.0, 0.78) * GasMask * NdotV);
    vec3 PtLight = PointLightTerm(VWorldPos, N, V, 36.0, 0.35, 0.22);

    vec3 Col = RubberCol * (0.44 + 0.52 * NdotL + FillL + Subsurf) + vec3(1.0) * (Spec + Fresnel * 0.22) + PtLight * RubberCol;
    Col = mix(Col, vec3(0.65, 0.92, 1.0), Highlight * 0.30);

    float Alpha = clamp(mix(0.92, 0.62, Stretch) + Fresnel * 0.26 + Spec * 0.16, 0.52, 0.97);
    if (!gl_FrontFacing) Alpha *= 0.44;
    OutColor = vec4(Col, Alpha);
}
#endif

#ifdef SolidObjPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VLocalPos;
uniform vec3 CameraPos;
uniform vec3 BaseColor;
uniform float Roughness;
uniform float Metallic;
uniform float Transparency;
uniform float WetWorldY;
uniform float WetMemory;
uniform float CoatMinY;
uniform float CoatMaxY;
uniform vec3 CoatColor;
uniform float Temperature;
uniform float BurnEnd;
uniform float Highlight;
out vec4 OutColor;

float Hash3(vec3 P) {
    return fract(sin(dot(P, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

void main() {
    vec3 N = normalize(VNormal);
    vec3 V = normalize(CameraPos - VWorldPos);
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));
    float NdotV = max(dot(N, V), 0.0);
    float NdotL = max(dot(N, SunDir), 0.0);
    vec3 H = normalize(V + SunDir);
    vec3 R = reflect(-V, N);
    vec3 Env = mix(vec3(0.22, 0.36, 0.56), vec3(0.88, 0.94, 1.0), smoothstep(-0.3, 0.75, R.y));

    float Grain = Hash3(floor(VLocalPos * 52.0));
    float CoatMask = CoatMaxY > CoatMinY
        ? smoothstep(CoatMinY - 0.03, CoatMinY + 0.02, VLocalPos.y) * smoothstep(CoatMaxY + 0.03, CoatMaxY - 0.02, VLocalPos.y)
        : 0.0;
    float WetSub = WetWorldY > -5.0 ? smoothstep(WetWorldY + 0.015, WetWorldY - 0.015, VWorldPos.y) : 0.0;
    float WetMask = clamp(max(WetSub, WetMemory * 0.45), 0.0, 1.0);

    vec3 Albedo = mix(BaseColor * (0.90 + 0.18 * Grain), CoatColor * (0.92 + 0.14 * Grain), CoatMask);
    Albedo *= mix(1.0, 0.84, WetMask * (1.0 - Metallic * 0.6));

    float EffMetal = max(Metallic, CoatMask * 0.92);
    float EffRough = mix(Roughness, min(Roughness, 0.18), WetMask * 0.75);

    float Spec = pow(max(dot(N, H), 0.0), mix(96.0, 12.0, EffRough)) * mix(0.26, 0.98, EffMetal);
    float WetSpec = WetMask * pow(max(dot(N, H), 0.0), 110.0) * 0.65;
    float Rim = pow(1.0 - NdotV, 3.0) * 0.22;

    vec3 Diffuse = Albedo * (0.44 + 0.56 * NdotL) * (1.0 - EffMetal * 0.45);
    vec3 EnvSpec = Env * Albedo * EffMetal * 0.65;
    vec3 PtLight = PointLightTerm(VWorldPos, N, V, mix(80.0, 14.0, EffRough), 0.32, mix(0.25, 0.9, EffMetal));

    float HeatFrac = clamp((Temperature - 450.0) / 850.0, 0.0, 1.0);
    float TipMask = abs(BurnEnd) > 0.5
        ? (BurnEnd > 0.0 ? smoothstep(0.18, 0.50, VLocalPos.y) : smoothstep(-0.18, -0.50, VLocalPos.y))
        : 1.0;
    vec3 ThermalGlow = mix(vec3(1.1, 0.14, 0.02), vec3(3.8, 2.2, 0.75), HeatFrac * HeatFrac) * HeatFrac * TipMask;

    vec3 Col = Diffuse + EnvSpec + mix(vec3(1.0), Albedo, EffMetal) * (Spec + Rim) + vec3(1.0) * WetSpec + PtLight * mix(vec3(1.0), Albedo, 0.4) + ThermalGlow;
    Col = mix(Col, vec3(0.65, 0.92, 1.0), Highlight * 0.35);

    float Alpha = clamp(1.0 - Transparency * 0.42, 0.55, 1.0);
    OutColor = vec4(Col, Alpha);
}
#endif

#ifdef FlamePass
in float VH;
in vec3 VWorldPos;
in vec3 VNormal;
uniform vec3 CameraPos;
uniform float IsBunsen;
uniform float Time;
out vec4 OutColor;
void main() {
    vec3 N = normalize(VNormal);
    vec3 V = normalize(CameraPos - VWorldPos);
    float NdotV = abs(dot(N, V));
    float RadialFall = pow(clamp(NdotV, 0.0, 1.0), 1.35);
    float Flicker = 0.90 + 0.10 * sin(Time * 28.0 + VH * 8.0);
    float CoreMask = pow(clamp(NdotV, 0.0, 1.0), 2.4) * smoothstep(0.62, 0.12, VH) * smoothstep(0.0, 0.14, VH);
    vec3 Outer = IsBunsen > 0.5
        ? mix(vec3(0.22, 0.58, 1.0), vec3(0.52, 0.86, 1.0), 1.0 - VH)
        : mix(vec3(1.0, 0.42, 0.06), vec3(1.0, 0.78, 0.22), 1.0 - VH);
    vec3 Inner = IsBunsen > 0.5
        ? vec3(0.84, 0.97, 1.0)
        : vec3(1.0, 0.96, 0.76);
    vec3 Col = mix(Outer, Inner, CoreMask) * (1.35 + CoreMask * 1.45) * Flicker;
    float TipFade = smoothstep(1.0, 0.65, VH) * smoothstep(0.0, 0.08, VH);
    float Alpha = clamp((RadialFall * 0.65 + CoreMask * 0.55) * TipFade, 0.0, 0.94);
    if (Alpha < 0.02) discard;
    OutColor = vec4(Col, Alpha);
}
#endif

#ifdef FoamColPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VLocalPos;
in vec2 VUnitXZ;
in vec2 VSwirlXZ;
in float VSurfY;
in float VPart;
in float VRadial;
in float VDepthFrac;
in float VWave;
in float VLayerThick;
in float VLayerRadius;
uniform vec3 CameraPos;
uniform vec3 BaseColor;
uniform float Time;
uniform float ScaleX;
uniform float ScaleY;
out vec4 OutColor;
void main() {
    vec3 N = normalize(VNormal);
    vec3 V = normalize(CameraPos - VWorldPos);
    vec3 SampleP = vec3(VLocalPos.x * max(ScaleX, 0.05), VLocalPos.y * max(ScaleY, 0.05) - Time * 0.08, VLocalPos.z * max(ScaleX, 0.05));
    vec3 FoamCol = ShadeCreamyFoam(N, V, SampleP * 1.6, BaseColor, 0.1);
    FoamCol += PointLightTerm(VWorldPos, N, V, 32.0, 0.30, 0.22) * BaseColor;
    float EdgeFade = smoothstep(0.0, 0.06, VDepthFrac);
    OutColor = vec4(FoamCol, clamp(0.95 * EdgeFade + 0.03, 0.0, 0.98));
}
#endif

#ifdef LiquidPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VLocalPos;
in vec2 VUnitXZ;
in vec2 VSwirlXZ;
in float VSurfY;
in float VPart;
in float VRadial;
in float VDepthFrac;
in float VWave;
in float VLayerThick;
in float VLayerRadius;
uniform vec3 CameraPos;
uniform vec3 BaseColor;
uniform float Transparency;
uniform float Metallic;
uniform float Time;
uniform float Foam;
uniform float Agitation;
uniform float IsTopLayer;
uniform float ScaleX;
uniform float ScaleY;
uniform vec4 RippleData[6];
out vec4 OutColor;

float Hash2(vec2 P) {
    return fract(sin(dot(P, vec2(127.1, 311.7))) * 43758.5453);
}

vec2 Hash22(vec2 P) {
    return vec2(Hash2(P), Hash2(P + vec2(19.7, 7.3)));
}

float FoamCells(vec2 P, float T, out float Rim, out vec2 DomeSlope) {
    vec2 I = floor(P);
    vec2 F = fract(P);
    float Fill = 0.0;
    Rim = 0.0;
    DomeSlope = vec2(0.0);
    float BestDepth = 0.0;
    for (int Y = -1; Y <= 1; Y++) {
        for (int X = -1; X <= 1; X++) {
            vec2 O = vec2(float(X), float(Y));
            vec2 Cell = I + O;
            vec2 C = Hash22(Cell);
            float Life = fract(Hash2(Cell + 7.3) + T * 0.35);
            float R = (0.16 + 0.26 * Hash2(Cell + 3.1)) * smoothstep(0.0, 0.18, Life) * (1.0 - smoothstep(0.84, 1.0, Life));
            vec2 Diff = F - O - C;
            float D = length(Diff);
            float Inside = smoothstep(R, R * 0.72, D);
            float Ring = smoothstep(R * 0.28, 0.0, abs(D - R * 0.88));
            Fill = max(Fill, Inside);
            Rim = max(Rim, Ring);
            if (Inside > BestDepth && D < R) {
                BestDepth = Inside;
                DomeSlope = Diff / max(R, 0.001);
            }
        }
    }
    return Fill;
}

float FoamCellsWrapped(vec2 P, float T, float WrapX, out float Rim, out vec2 DomeSlope) {
    vec2 I = floor(P);
    vec2 F = fract(P);
    float Fill = 0.0;
    Rim = 0.0;
    DomeSlope = vec2(0.0);
    float BestDepth = 0.0;
    for (int Y = -1; Y <= 1; Y++) {
        for (int X = -1; X <= 1; X++) {
            vec2 O = vec2(float(X), float(Y));
            vec2 Cell = vec2(mod(I.x + O.x + WrapX, WrapX), I.y + O.y);
            vec2 C = Hash22(Cell);
            float Life = fract(Hash2(Cell + 7.3) + T * 0.35);
            float R = (0.16 + 0.26 * Hash2(Cell + 3.1)) * smoothstep(0.0, 0.18, Life) * (1.0 - smoothstep(0.84, 1.0, Life));
            vec2 Diff = F - O - C;
            float D = length(Diff);
            float Inside = smoothstep(R, R * 0.72, D);
            float Ring = smoothstep(R * 0.28, 0.0, abs(D - R * 0.88));
            Fill = max(Fill, Inside);
            Rim = max(Rim, Ring);
            if (Inside > BestDepth && D < R) {
                BestDepth = Inside;
                DomeSlope = Diff / max(R, 0.001);
            }
        }
    }
    return Fill;
}

void main() {
    if (ClipDiscard(VLocalPos, VPart)) discard;

    vec3 N = normalize(VNormal);
    vec3 V = normalize(CameraPos - VWorldPos);
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));

    if (VPart > 1.5 && IsTopLayer > 0.5) {
        vec2 MetricP = VLocalPos.xz * max(ScaleX, 0.05);
        vec2 MicroGrad = vec2(0.0);
        for (int I = 0; I < 6; I++) {
            float Age = RippleData[I].z;
            float Amp = RippleData[I].w;
            if (Age < 0.0 || Age > 2.0 || Amp <= 0.0001) continue;
            vec2 Orig = RippleData[I].xy * max(0.02, VLayerRadius * ScaleX);
            vec2 Diff = MetricP - Orig;
            float D = length(Diff);
            float Front = 1.45 * Age;
            float Width = 0.055 + Age * 0.12;
            float Delta = D - Front;
            float Env = exp(-(Delta * Delta) / (Width * Width)) * exp(-Age * 2.2) * smoothstep(0.0, 0.025, Age);
            if (D > 0.002 && Env > 0.002) {
                MicroGrad += (Diff / D) * (-sin(38.0 * Delta) * Amp * 16.0 * Env);
            }
        }
        if (Agitation > 0.04) {
            vec2 FineP = VSwirlXZ * 48.0;
            MicroGrad += vec2(
                cos(FineP.x + Time * 5.2) * sin(FineP.y - Time * 3.9),
                sin(FineP.x - Time * 4.1) * cos(FineP.y + Time * 5.6)
            ) * Agitation * 0.09;
        }
        N = normalize(N + vec3(-MicroGrad.x, 0.0, -MicroGrad.y) * 0.35);
    }

    float NdotV = max(dot(N, V), 0.0);
    float NdotL = max(dot(N, SunDir), 0.0);
    vec3 H = normalize(V + SunDir);

    if (Metallic > 0.5) {
        vec3 R = reflect(-V, N);
        vec3 Env = mix(vec3(0.32, 0.42, 0.54), vec3(0.95, 0.97, 1.0), smoothstep(-0.2, 0.75, R.y));
        float Spec = pow(max(dot(N, H), 0.0), 120.0) * 1.25;
        vec3 PtLight = PointLightTerm(VWorldPos, N, V, 96.0, 0.25, 0.85);
        vec3 Col = BaseColor * Env + vec3(1.0) * Spec + PtLight * BaseColor;
        OutColor = vec4(Col, 0.99);
        return;
    }

    float Fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 4.2);
    float Spec = pow(max(dot(N, H), 0.0), 140.0) * 1.28;
    float PathLen = VPart > 1.5
        ? min(VLayerThick / max(0.32, abs(V.y)), VLayerRadius * ScaleX * 2.1)
        : 2.0 * VLayerRadius * ScaleX * max(0.18, NdotV);
    float OpaqueFactor = mix(4.2, 0.18, clamp(Transparency, 0.0, 1.0));
    vec3 Sigma = (vec3(1.0) - BaseColor * 0.88) * OpaqueFactor + vec3(0.06) * OpaqueFactor;
    vec3 Trans = exp(-Sigma * PathLen * 1.1);
    float AbsAlpha = clamp(1.0 - dot(Trans, vec3(0.3333)), 0.08, 0.92);

    float MeniscusTop = VPart > 1.5 ? smoothstep(0.86, 0.99, VRadial) * mix(0.42, 1.0, IsTopLayer) : 0.0;
    float MeniscusSide = VPart < 1.5 && VPart > 0.5 ? smoothstep(0.93, 0.995, VDepthFrac) * mix(0.62, 1.0, IsTopLayer) : 0.0;
    float InterfaceBand = IsTopLayer < 0.5 && VPart > 1.5 ? 0.22 * pow(1.0 - NdotV, 1.8) : 0.0;
    float Meniscus = max(MeniscusTop * 0.65, MeniscusSide * 0.42);
    float WallEdge = VPart < 1.5 ? pow(1.0 - NdotV, 2.2) * 0.25 : 0.0;

    vec3 BodyCol = mix(BaseColor * 0.95, BaseColor * (0.68 + 0.34 * NdotL), 1.0 - Transparency * 0.45);
    vec3 EnvRefl = vec3(0.86, 0.94, 1.0) * Fresnel * mix(0.28, 0.48, IsTopLayer);
    vec3 PtLight = PointLightTerm(VWorldPos, N, V, 110.0, 0.22, 0.65);
    vec3 FinalCol = BodyCol + EnvRefl + vec3(1.0) * (Spec * mix(0.45, 1.0, IsTopLayer) + Meniscus * 0.65 + InterfaceBand * 0.45) + PtLight * mix(BaseColor, vec3(1.0), 0.35);

    float Alpha = clamp(mix(AbsAlpha, 0.14, Transparency * 0.45) + Fresnel * 0.28 + Meniscus * 0.36 + WallEdge * 0.18 + InterfaceBand * 0.20, 0.12, 0.94);

    float FoamAmt = Foam * IsTopLayer;
    if (VPart > 1.5) {
        if (Agitation > 0.02) {
            FinalCol += vec3(0.55, 0.78, 1.0) * clamp(VWave * 14.0, 0.0, 0.24) * Agitation;
        }
        if (FoamAmt > 0.01) {
            vec2 FoamUv = VSwirlXZ * 15.5;
            float Rim1;
            vec2 Slope1;
            float Fill1 = FoamCells(FoamUv, Time * (0.55 + Agitation), Rim1, Slope1);
            float Rim2;
            vec2 Slope2;
            float Fill2 = FoamCells(FoamUv * 2.2 + vec2(4.3, -2.7), Time * (0.85 + Agitation), Rim2, Slope2);
            float Fill = max(Fill1, Fill2 * 0.85);
            float Rim = max(Rim1, Rim2 * 0.9);
            vec2 Dome = Fill1 >= Fill2 * 0.85 ? Slope1 : Slope2;
            vec3 BNorm = normalize(vec3(Dome.x, 0.75, Dome.y));
            float BSpec = pow(max(dot(BNorm, H), 0.0), 48.0) * 0.72 * Fill;
            float BFres = pow(1.0 - max(dot(BNorm, V), 0.0), 2.0);
            float WallBias = 0.65 + 0.45 * smoothstep(0.45, 0.96, VRadial);
            float Mask = clamp(FoamAmt * WallBias * (Fill * 0.78 + Rim * 0.55 + clamp(VWave * 10.0, 0.0, 0.25)), 0.0, 1.0);
            vec3 FoamInterior = mix(BaseColor * 0.92 + vec3(0.18), vec3(0.96, 0.98, 1.0), 0.45 + 0.55 * BFres);
            vec3 FoamShade = FoamInterior * (0.76 + 0.24 * NdotL) + vec3(1.0) * (Rim * 0.48 + BSpec);
            FinalCol = mix(FinalCol, FoamShade, clamp(Mask * 0.86, 0.0, 1.0));
            Alpha = mix(Alpha, 0.96, clamp(Mask * 0.92 + Rim * FoamAmt * 0.35, 0.0, 1.0));
        }
    } else if (FoamAmt > 0.01 && VPart > 0.5) {
        float DepthBelow = max(0.0, (VSurfY - VLocalPos.y) * max(ScaleY, 0.05));
        float Collar = smoothstep(0.085 * FoamAmt + 0.012, 0.0, DepthBelow);
        if (Collar > 0.005) {
            float AngFrac = atan(VUnitXZ.x, VUnitXZ.y) / 6.28318530718 + 0.5;
            float CircumCells = max(8.0, floor(6.28318530718 * max(0.02, VLayerRadius * ScaleX) * 15.5 + 0.5));
            float RimSide;
            vec2 SlopeSide;
            float FillSide = FoamCellsWrapped(vec2(AngFrac * CircumCells, DepthBelow * 15.5), Time * 0.65, CircumCells, RimSide, SlopeSide);
            float Mask = Collar * FoamAmt * (0.42 + 0.58 * FillSide + 0.38 * RimSide);
            vec3 SideFoamCol = mix(BaseColor * 0.85 + vec3(0.22), vec3(0.97, 0.98, 1.0), 0.55 + 0.45 * RimSide);
            FinalCol = mix(FinalCol, SideFoamCol, clamp(Mask * 0.78, 0.0, 1.0));
            Alpha = mix(Alpha, 0.94, clamp(Mask, 0.0, 1.0));
        }
    }
    OutColor = vec4(FinalCol, Alpha);
}
#endif

#ifdef GasPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VLocalPos;
uniform vec3 CameraPos;
uniform vec3 BaseColor;
uniform float Density;
uniform float Time;
out vec4 OutColor;
void main() {
    vec3 N = normalize(VNormal);
    vec3 V = normalize(CameraPos - VWorldPos);
    float NdotV = max(dot(N, V), 0.0);
    float Radial = length(VLocalPos.xz);
    float H = VLocalPos.y;
    float Wisp = 0.74 + 0.26 * sin(H * 9.0 - Time * 2.2 + Radial * 6.0);
    float EdgeFade = pow(clamp(NdotV, 0.0, 1.0), 0.75);
    float Alpha = clamp(Density * EdgeFade * Wisp * 0.76, 0.03, 0.76);
    vec3 Col = mix(BaseColor * 0.65, BaseColor * 1.12, NdotV);
    OutColor = vec4(Col, Alpha);
}
#endif

#ifdef PowderPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VLocalPos;
in float VPart;
in float VRadial;
uniform vec3 CameraPos;
uniform vec3 BaseColor;
uniform float Roughness;
uniform float Metallic;
uniform float Transparency;
uniform float IsFrozen;
uniform float Wetness;
uniform float Emissive;
uniform float GrainScale;
out vec4 OutColor;

uint PowIntHash3(uvec3 P) {
    P = P * uvec3(1597334677u, 3812015801u, 2798796415u);
    uint N = (P.x ^ P.y ^ P.z) * 1597334677u;
    return (N ^ (N >> 16)) * 1597334677u;
}

vec3 PowHashVec3(uvec3 P) {
    uint H = PowIntHash3(P);
    return vec3(
        float(H & 1023u) / 1023.0,
        float((H >> 10) & 1023u) / 1023.0,
        float((H >> 20) & 1023u) / 1023.0
    );
}

float PowNoise3(vec3 P) {
    vec3 I = floor(P);
    vec3 F = fract(P);
    F = F * F * (3.0 - 2.0 * F);
    uvec3 U = uvec3(ivec3(I) + ivec3(32768));
    float N000 = PowHashVec3(U).x;
    float N100 = PowHashVec3(U + uvec3(1u, 0u, 0u)).x;
    float N010 = PowHashVec3(U + uvec3(0u, 1u, 0u)).x;
    float N110 = PowHashVec3(U + uvec3(1u, 1u, 0u)).x;
    float N001 = PowHashVec3(U + uvec3(0u, 0u, 1u)).x;
    float N101 = PowHashVec3(U + uvec3(1u, 0u, 1u)).x;
    float N011 = PowHashVec3(U + uvec3(0u, 1u, 1u)).x;
    float N111 = PowHashVec3(U + uvec3(1u, 1u, 1u)).x;
    float Bot = mix(mix(N000, N100, F.x), mix(N010, N110, F.x), F.y);
    float Top = mix(mix(N001, N101, F.x), mix(N011, N111, F.x), F.y);
    return mix(Bot, Top, F.z);
}

float DisorderedPowderVoro(vec3 P, out vec3 CellN, out float GrainIdVal, out float EdgeDist) {
    vec3 I = floor(P);
    vec3 F = fract(P);
    float MinD = 2.0;
    float SecondD = 2.0;
    vec3 BestDelta = vec3(0.0);
    uvec3 BestCell = uvec3(0u);
    for (int Z = -1; Z <= 1; Z++) {
        for (int Y = -1; Y <= 1; Y++) {
            for (int X = -1; X <= 1; X++) {
                vec3 O = vec3(float(X), float(Y), float(Z));
                uvec3 Cell = uvec3(ivec3(I + O) + ivec3(32768));
                vec3 J = PowHashVec3(Cell) * 0.82 + 0.09;
                vec3 D = O + J - F;
                float Dist = length(D);
                if (Dist < MinD) {
                    SecondD = MinD;
                    MinD = Dist;
                    BestDelta = D;
                    BestCell = Cell;
                } else if (Dist < SecondD) {
                    SecondD = Dist;
                }
            }
        }
    }
    CellN = normalize(-BestDelta + vec3(0.0001));
    GrainIdVal = PowHashVec3(BestCell).y;
    EdgeDist = max(0.0, SecondD - MinD);
    return MinD;
}

void main() {
    if (ClipDiscard(VLocalPos, VPart)) discard;

    vec3 N = normalize(VNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(CameraPos - VWorldPos);
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));
    float Gs = max(GrainScale, 0.22);

    if (IsFrozen > 0.5) {
        vec3 P = VLocalPos * (14.0 * Gs);
        vec3 CrystN;
        float CrystId;
        float EdgeD;
        DisorderedPowderVoro(P, CrystN, CrystId, EdgeD);
        float FineNoise = PowNoise3(P * 2.6 + CrystN * 1.4);
        vec3 PerturbN = normalize(mix(N, normalize(N + CrystN * 0.42 + vec3(FineNoise - 0.5) * 0.18), 0.65));

        float NdotV = max(dot(PerturbN, V), 0.0);
        float NdotL = max(dot(PerturbN, SunDir), 0.0);
        vec3 H = normalize(V + SunDir);
        float Fresnel = pow(1.0 - NdotV, 2.8);
        float Spec = pow(max(dot(PerturbN, H), 0.0), mix(92.0, 48.0, Roughness)) * mix(1.05, 0.72, Roughness);
        float Vein = smoothstep(0.11, 0.015, EdgeD);
        float TopRim = VPart > 1.5 ? smoothstep(0.84, 0.99, VRadial) * 0.30 : 0.0;

        vec3 IceTint = BaseColor * (0.86 + 0.18 * CrystId);
        vec3 IceCol = mix(IceTint, vec3(0.95, 0.985, 1.0), 0.30 * Vein + 0.35 * Fresnel + TopRim * 0.35);
        vec3 Lit = IceCol * (0.62 + 0.40 * NdotL) + vec3(0.96, 0.99, 1.0) * (Spec + Fresnel * 0.30);
        Lit += PointLightTerm(VWorldPos, PerturbN, V, 76.0, 0.25, 0.55) * IceCol;

        if (Transparency > 0.05) {
            float Alpha = clamp(mix(0.86, 0.28, Transparency) + Fresnel * 0.42 + Spec * 0.26 + Vein * 0.18 + TopRim * 0.24, 0.24, 0.92);
            if (!gl_FrontFacing) Alpha *= 0.44;
            OutColor = vec4(Lit, Alpha);
            return;
        }
        OutColor = vec4(Lit, 1.0);
        return;
    }

    vec3 P = VLocalPos * (58.0 * Gs);
    vec3 GrainN;
    float GrainId;
    float EdgeD;
    float VoroDist = DisorderedPowderVoro(P, GrainN, GrainId, EdgeD);

    float Micro1 = PowNoise3(P * 3.2);
    float Micro2 = PowNoise3(P * 7.4 + GrainN * 1.5);

    vec3 Perturb = mix(GrainN, vec3(Micro1 - 0.5, (VoroDist - 0.5) * 0.8, Micro2 - 0.5), 0.52);
    N = normalize(mix(N, normalize(N + Perturb * 1.2), 0.86 * (1.0 - Wetness * 0.45)));

    float NdotL = max(dot(N, SunDir), 0.0);
    vec3 H = normalize(V + SunDir);
    float Spec = pow(max(dot(N, H), 0.0), mix(42.0, 8.0, Roughness)) * mix(0.18, 0.82, Metallic);

    float GrainAo = mix(0.68, 1.08, smoothstep(0.0, 0.35, VoroDist));
    float WallAo = VPart > 1.5 ? mix(1.0, 0.82, smoothstep(0.65, 1.0, VRadial)) : mix(0.78, 0.98, smoothstep(0.0, 0.25, VLocalPos.y));

    float Speckle = (GrainId - 0.5) * 0.32;
    vec3 GrainAlbedo = BaseColor * (1.0 + Speckle) * mix(1.0, 0.82, Wetness);

    vec3 Diffuse = GrainAlbedo * (0.52 + 0.48 * NdotL) * GrainAo * WallAo * (0.84 + 0.32 * Micro2);
    vec3 Highlights = mix(vec3(1.0), GrainAlbedo, Metallic) * (Spec + pow(Micro1, 16.0) * 0.25);
    vec3 PtLight = PointLightTerm(VWorldPos, N, V, 28.0, 0.25, 0.15) * GrainAlbedo;
    vec3 Glow = vec3(1.0, 0.72, 0.36) * Emissive * 2.2;

    OutColor = vec4(Diffuse + Highlights + PtLight + Glow, 1.0);
}
#endif

#ifdef EffectPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VColor;
in vec4 VMat;
in vec3 VLocal;
uniform vec3 CameraPos;
out vec4 OutColor;
void main() {
    vec3 N = normalize(VNormal);
    vec3 V = normalize(CameraPos - VWorldPos);
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));
    float NdotV = max(dot(N, V), 0.0);
    float NdotL = max(dot(N, SunDir), 0.0);
    vec3 H = normalize(V + SunDir);
    float Soft = clamp(VMat.x, 0.0, 1.0);
    float Mode = VMat.y;
    float Heat = VMat.z;
    float LifeFade = clamp(VMat.w, 0.0, 1.0);

    if (Mode > 4.5) {
        vec3 SampleP = VLocal * 0.65 + vec3(Heat * 7.1, Heat * 3.7, -Heat * 5.3);
        vec3 FoamCol = ShadeCreamyFoam(N, V, SampleP, VColor, Heat * 0.12);
        float FoamAlpha = clamp(LifeFade, 0.0, 1.0) * 0.98;
        if (FoamAlpha < 0.02) discard;
        OutColor = vec4(FoamCol, FoamAlpha);
        return;
    }

    if (Mode > 2.5) {
        float Core = pow(clamp(NdotV, 0.0, 1.0), 3.6);
        float Halo = exp(-pow(1.0 - NdotV, 2.0) * 3.5);
        vec3 Col = VColor * (2.5 + 10.5 * Core) * LifeFade;
        float Alpha = clamp((Core * 0.92 + Halo * 0.28) * LifeFade, 0.0, 0.98);
        if (Alpha < 0.01) discard;
        OutColor = vec4(Col, Alpha);
        return;
    }

    if (Mode > 1.5) {
        float Fresnel = pow(1.0 - NdotV, 2.4);
        float Spec1 = pow(max(dot(N, H), 0.0), 96.0) * 1.55;
        vec3 H2 = normalize(V + normalize(vec3(0.65, 0.45, -0.35)));
        float Spec2 = pow(max(dot(N, H2), 0.0), 44.0) * 0.52;
        vec3 RimCol = mix(VColor * 0.92, vec3(0.95, 0.99, 1.0), 0.58 + Fresnel * 0.42);
        vec3 Col = RimCol * (0.65 + 0.35 * NdotL) + vec3(1.0) * (Spec1 + Spec2);
        float Alpha = clamp((0.10 + Fresnel * 0.72 + (Spec1 + Spec2) * 0.46) * LifeFade, 0.04, 0.94);
        if (Alpha < 0.02) discard;
        OutColor = vec4(Col, Alpha);
        return;
    }

    if (Mode > 0.5) {
        vec3 CrossP = cross(dFdx(VWorldPos), dFdy(VWorldPos));
        vec3 FlatN = length(CrossP) > 1e-6 ? normalize(CrossP) : N;
        if (dot(FlatN, V) < 0.0) FlatN = -FlatN;
        float Spec = pow(max(dot(FlatN, H), 0.0), 86.0) * 1.15;
        float FacetShade = max(0.42, dot(FlatN, SunDir) * 0.45 + 0.55);
        float EdgeGlint = pow(1.0 - max(dot(FlatN, V), 0.0), 2.4) * 0.58;
        vec3 CrystCol = mix(VColor * FacetShade, vec3(0.96, 0.99, 1.0), EdgeGlint * 0.65) + vec3(1.0) * Spec;
        float Alpha = clamp((0.52 + EdgeGlint * 0.35 + Spec * 0.40) * LifeFade, 0.12, 0.90);
        if (Alpha < 0.02) discard;
        OutColor = vec4(CrystCol, Alpha);
        return;
    }

    float RSph = length(VLocal);
    float Density = exp(-RSph * RSph * mix(1.8, 3.8, Soft));

    if (Soft > 0.55 && Heat < 0.05) {
        float WrapL = clamp(dot(N, SunDir) * 0.45 + 0.55, 0.2, 1.0);
        float Rim = pow(1.0 - NdotV, 2.0);
        vec3 PuffLit = VColor * (0.76 + 0.32 * WrapL) + mix(VColor, vec3(0.88, 0.94, 1.0), 0.25) * Rim * 0.16;
        float Alpha = clamp(Density * mix(0.62, 0.46, Soft) * LifeFade, 0.015, 0.86);
        if (Alpha < 0.015) discard;
        OutColor = vec4(PuffLit, Alpha);
        return;
    }

    float Spec = pow(max(dot(N, H), 0.0), mix(72.0, 18.0, Soft)) * mix(0.9, 0.2, Soft);
    float Rim = pow(1.0 - NdotV, mix(2.8, 1.4, Soft)) * mix(0.4, 0.85, Soft);
    vec3 Core = VColor * (0.48 + 0.52 * NdotL + 0.15 * Density);
    vec3 Highlight = vec3(0.92, 0.96, 1.0) * Spec * (1.0 - Soft * 0.7);
    vec3 EmberTint = mix(vec3(1.0, 0.54, 0.14), VColor, smoothstep(0.35, 0.85, min(VColor.r, min(VColor.g, VColor.b))));
    vec3 Ember = EmberTint * Heat * (1.55 + Spec);
    vec3 Col = Core + Highlight + Ember + VColor * Rim * Density * 0.3;
    float Alpha = Density * mix(0.95, 0.48, Soft) * LifeFade;
    Alpha = clamp(Alpha + Spec * 0.12 * (1.0 - Soft) + Heat * 0.28, 0.02, 0.94);
    if (Alpha < 0.02) discard;
    OutColor = vec4(Col, Alpha);
}
#endif

#ifdef MeshPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VColor;
in float VAlpha;
uniform vec3 CameraPos;
uniform vec4 MatA;
uniform vec4 MatB;
out vec4 OutColor;
void main() {
    vec3 N = normalize(VNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(CameraPos - VWorldPos);
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));
    float NdotV = max(dot(N, V), 0.0);
    vec3 H = normalize(V + SunDir);

    if (MatB.w > 0.5) {
        float Fres = pow(1.0 - NdotV, 1.9) * MatB.y;
        float Spec1 = pow(max(dot(N, H), 0.0), MatA.y) * MatA.z;
        vec3 H2 = normalize(V + normalize(vec3(0.65, 0.45, -0.35)));
        float Spec2 = pow(max(dot(N, H2), 0.0), 68.0) * 0.90;
        float Rim = pow(1.0 - NdotV, 2.8) * MatA.w;
        vec3 GlassBase = mix(VColor * (0.56 + 0.44 * max(dot(N, SunDir), 0.0)), vec3(0.97, 0.99, 1.0), Fres);
        vec3 Col = GlassBase + vec3(1.0) * (Spec1 + Spec2 + Rim);
        float Alpha = clamp((MatB.z + Fres + (Spec1 + Spec2) * 0.38) * VAlpha, 0.05, 0.94);
        if (Alpha < 0.02) discard;
        OutColor = vec4(Col, Alpha);
        return;
    }

    float Lit = mix(max(dot(N, SunDir), 0.0), dot(N, SunDir) * 0.5 + 0.5, MatA.x);
    float Spec = pow(max(dot(N, H), 0.0), MatA.y) * MatA.z;
    float Rim = pow(1.0 - NdotV, 3.0) * 0.32;
    float Fres = pow(1.0 - NdotV, 2.5) * MatB.y;
    vec3 Col = VColor * (0.46 + 0.54 * Lit) + vec3(1.0) * (Spec + Rim) + VColor * MatB.x;
    OutColor = vec4(Col, clamp(MatB.z * VAlpha + Fres, 0.0, 1.0));
}
#endif

#ifdef PreviewPass
in vec3 VWorldPos;
in vec3 VNormal;
in vec3 VLocalPos;
uniform vec3 CameraPos;
uniform int PreviewMode;
uniform vec3 PreviewColor;
uniform float PreviewAlpha;
uniform sampler2D FormulaTex;
uniform float HasFormulaTex;
out vec4 OutColor;
void main() {
    if (PreviewMode == 0) {
        float R = length(VLocalPos.xz);
        if (R > 1.0) discard;
        vec2 Rot = vec2(VLocalPos.x + VLocalPos.z, VLocalPos.x - VLocalPos.z) * 0.70710678;
        vec2 Grid = abs(fract(Rot * 14.0) - 0.5);
        float DistToLine = min(Grid.x, Grid.y);
        float Line = smoothstep(0.08, 0.02, DistToLine);
        float Rim = smoothstep(0.92, 0.99, R);
        float DiscBase = 0.08;
        float Alpha = clamp(Line * 0.65 + Rim * 0.85 + DiscBase, 0.0, 0.88);
        if (Alpha < 0.02) discard;
        vec3 Col = mix(vec3(0.92, 0.96, 1.0), PreviewColor, 0.22);
        OutColor = vec4(Col, Alpha);
        return;
    }
    vec3 N = normalize(VNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(CameraPos - VWorldPos);
    float NdotV = max(dot(N, V), 0.0);
    float Fres = pow(1.0 - NdotV, 2.8);
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));
    vec3 H = normalize(V + SunDir);
    float Spec = pow(max(dot(N, H), 0.0), 64.0) * 0.65;
    vec3 Base = mix(vec3(0.85, 0.92, 0.99), PreviewColor, 0.28);
    float TextMask = 0.0;
    if (HasFormulaTex > 0.5 && gl_FrontFacing && VLocalPos.z > 0.0) {
        float Angle = atan(VLocalPos.x, VLocalPos.z);
        float U = (Angle / 1.5) * 0.5 + 0.5;
        float UvY = 1.0 - (VLocalPos.y / 1.35);
        if (U > 0.02 && U < 0.98 && UvY > 0.10 && UvY < 0.90) {
            TextMask = texture(FormulaTex, vec2(U, UvY)).a;
        }
    }
    vec3 FinalCol = mix(Base * (0.8 + 0.2 * NdotV) + vec3(1.0) * (Spec + Fres * 0.35), vec3(1.0), TextMask * 0.95);
    float Alpha = clamp(PreviewAlpha * (0.12 + Fres * 0.55 + Spec * 0.35) + TextMask * 0.92, 0.05, 0.92);
    if (!gl_FrontFacing) {
        Alpha *= 0.35;
        FinalCol *= 0.85;
    }
    OutColor = vec4(FinalCol, Alpha);
}
#endif