#version 300 es
precision highp float;

vec3 StudioBg(vec2 Uv) {
    vec3 Top = vec3(0.20, 0.49, 0.85);
    vec3 Mid = vec3(0.26, 0.57, 0.91);
    vec3 Bot = vec3(0.17, 0.43, 0.79);
    vec3 Col = mix(Bot, mix(Mid, Top, smoothstep(0.28, 1.0, Uv.y)), smoothstep(0.0, 0.55, Uv.y));
    float Radial = length((Uv - vec2(0.5, 0.45)) * vec2(0.95, 1.12));
    float SoftSpot = exp(-Radial * Radial * 2.4) * 0.16;
    float Vignette = 1.0 - smoothstep(0.55, 1.30, Radial) * 0.24;
    return Col * Vignette + vec3(0.11, 0.21, 0.36) * SoftSpot;
}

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
        float D2 = dot(Delta, Delta);
        float D = sqrt(D2);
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
    Col = Col * Shade + Caustic;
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
uniform vec3 CustomColor;
uniform float HasCustomColor;
out vec4 OutColor;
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
        float Spec = pow(max(dot(N, H), 0.0), 82.0) * 0.58;
        float CavityAo = mix(0.72, 1.0, smoothstep(0.0, Height * 0.85, VLocalPos.y));
        float Rim = pow(1.0 - NdotV, 3.0) * 0.18;
        vec3 Albedo = HasCustomColor > 0.5 ? mix(vec3(0.97, 0.98, 0.99), CustomColor, 0.65) : vec3(0.97, 0.98, 0.99);
        vec3 Col = Albedo * (0.50 + 0.50 * NdotL) * CavityAo + vec3(1.0) * (Spec + Rim);
        Col = mix(Col, vec3(0.65, 0.92, 1.0), Highlight * 0.28);
        OutColor = vec4(Col, 1.0);
        return;
    }

    float Fresnel = pow(1.0 - NdotV, 3.6);
    vec3 H1 = normalize(V + normalize(vec3(-0.78, 0.44, 0.36)));
    vec3 H2 = normalize(V + RimDir);
    float Strip1 = pow(max(dot(N, H1), 0.0), 108.0) * 0.48;
    float Strip2 = pow(max(dot(N, H2), 0.0), 54.0) * 0.20;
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
    if (Heating > 0.5) GlassCol += vec3(0.42, 0.16, 0.03) * smoothstep(Height * 0.35, 0.0, VLocalPos.y);
    if (Cooling > 0.5) GlassCol += vec3(0.10, 0.28, 0.48) * smoothstep(Height * 0.35, 0.0, VLocalPos.y);

    float Alpha = clamp(0.04 + Thickness * 0.44 + Strip1 * 0.22 + Strip2 * 0.12 + TopRim * 0.58 + BaseRim * 0.48 + Highlight * 0.12 + Marking * 0.85, 0.04, 0.82);
    vec3 FinalCol = GlassCol * (0.76 + Fresnel * 0.20) + vec3(0.96, 0.98, 1.0) * (Strip1 + Strip2 + TopRim * 0.42 + BaseRim * 0.28 + Marking * 0.92);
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
        float Spec = pow(max(dot(N, H), 0.0), 84.0) * 0.72;
        vec3 Base = vec3(0.86, 0.93, 0.99);
        if (HasCustomColor > 0.5) Base = mix(Base, CustomColor, 0.45);
        Base += vec3(0.45, 0.80, 1.0) * Highlight * 0.45;
        float Alpha = clamp(0.08 + Fresnel * 0.48 + Spec * 0.28 + Highlight * 0.18, 0.08, 0.80);
        if (!gl_FrontFacing) Alpha *= 0.36;
        OutColor = vec4(Base + vec3(1.0) * Spec + Env * Fresnel * 0.25, Alpha);
        return;
    }

    if (VMatId > 6.5 && VMatId < 7.5) {
        float Fresnel = pow(1.0 - NdotV, 2.8);
        float Spec = pow(max(dot(N, H), 0.0), 64.0) * 0.75;
        vec3 IceCol = mix(vec3(0.76, 0.93, 1.0), vec3(0.95, 0.99, 1.0), NdotL);
        float Alpha = clamp(0.42 + Fresnel * 0.38 + Spec * 0.22, 0.38, 0.88);
        if (!gl_FrontFacing) Alpha *= 0.38;
        OutColor = vec4(IceCol + vec3(1.0) * Spec, Alpha);
        return;
    }

    if (VMatId > 5.5 && VMatId < 6.5) {
        float Dist = length(VLocalPos.xz);
        float GridX = abs(fract(VLocalPos.x * 24.0) - 0.5);
        float GridZ = abs(fract(VLocalPos.z * 24.0) - 0.5);
        float Wire = smoothstep(0.18, 0.08, min(GridX, GridZ));
        float Ceramic = smoothstep(0.24, 0.20, Dist);
        float Spec = pow(max(dot(N, H), 0.0), 36.0) * 0.45;
        vec3 WireCol = vec3(0.58, 0.62, 0.68) * (0.45 + 0.55 * NdotL) + vec3(1.0) * Spec;
        vec3 CerCol = vec3(0.93, 0.94, 0.96) * (0.55 + 0.45 * NdotL);
        vec3 Col = mix(WireCol, CerCol, Ceramic);
        float Alpha = max(Ceramic, Wire * 0.85);
        if (Alpha < 0.1) discard;
        if (HasCustomColor > 0.5) Col = mix(Col, CustomColor, 0.45);
        Col = mix(Col, vec3(0.65, 0.92, 1.0), Highlight * 0.30);
        OutColor = vec4(Col, 1.0);
        return;
    }

    vec3 Albedo = vec3(0.22, 0.24, 0.28);
    float Metal = 0.55;
    float Rough = 0.38;
    vec3 Glow = vec3(0.0);

    if (VMatId < 0.5) {
        Albedo = vec3(0.14, 0.16, 0.19);
        Metal = 0.42;
        Rough = 0.55;
    } else if (VMatId < 1.5) {
        Albedo = vec3(0.68, 0.54, 0.32);
        Metal = 0.86;
        Rough = 0.28;
    } else if (VMatId < 2.5) {
        Albedo = vec3(0.76, 0.79, 0.84);
        Metal = 0.88;
        Rough = 0.22;
    } else if (VMatId < 4.5) {
        Albedo = vec3(0.88, 0.84, 0.76);
        Metal = 0.0;
        Rough = 0.85;
    } else if (VMatId < 5.5) {
        Albedo = vec3(0.95, 0.96, 0.98);
        Metal = 0.0;
        Rough = 0.25;
    } else {
        Albedo = vec3(0.86, 0.28, 0.22);
        Metal = 0.05;
        Rough = 0.50;
    }

    if (HasCustomColor > 0.5 && VMatId < 3.5) {
        Albedo = mix(Albedo, CustomColor, 0.65);
    }

    float Spec = pow(max(dot(N, H), 0.0), mix(96.0, 14.0, Rough)) * mix(0.28, 0.95, Metal);
    float Rim = pow(1.0 - NdotV, 3.0) * 0.20;
    vec3 Diffuse = Albedo * (0.42 + 0.58 * NdotL) * (1.0 - Metal * 0.45);
    vec3 EnvSpec = Env * Albedo * Metal * 0.65;
    vec3 Col = Diffuse + EnvSpec + mix(vec3(1.0), Albedo, Metal) * (Spec + Rim) + Glow;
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
        ? mix(vec3(0.18, 0.52, 1.0), vec3(0.45, 0.82, 1.0), 1.0 - VH)
        : mix(vec3(1.0, 0.42, 0.06), vec3(1.0, 0.78, 0.22), 1.0 - VH);
    vec3 Inner = IsBunsen > 0.5
        ? vec3(0.78, 0.95, 1.0)
        : vec3(1.0, 0.96, 0.74);
    vec3 Col = mix(Outer, Inner, CoreMask) * (1.05 + CoreMask * 0.45) * Flicker;
    float TipFade = smoothstep(1.0, 0.65, VH) * smoothstep(0.0, 0.08, VH);
    float Alpha = clamp((RadialFall * 0.62 + CoreMask * 0.55) * TipFade, 0.0, 0.92);
    if (Alpha < 0.02) discard;
    OutColor = vec4(Col, Alpha);
}
#endif

#ifdef LiquidPass
in vec3 VWorldPos;
in vec3 VNormal;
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
out vec4 OutColor;

float Hash2(vec2 P) {
    return fract(sin(dot(P, vec2(127.1, 311.7))) * 43758.5453);
}

vec2 Hash22(vec2 P) {
    return vec2(Hash2(P), Hash2(P + vec2(19.7, 7.3)));
}

float FoamCells(vec2 P, float T, out float Rim) {
    vec2 I = floor(P);
    vec2 F = fract(P);
    float Fill = 0.0;
    Rim = 0.0;
    for (int Y = -1; Y <= 1; Y++) {
        for (int X = -1; X <= 1; X++) {
            vec2 O = vec2(float(X), float(Y));
            vec2 C = Hash22(I + O);
            float Life = fract(Hash2(I + O + 7.3) + T * 0.35);
            float R = (0.18 + 0.28 * Hash2(I + O + 3.1)) * smoothstep(0.0, 0.2, Life) * (1.0 - smoothstep(0.85, 1.0, Life));
            float D = length(F - O - C);
            Fill = max(Fill, smoothstep(R, R * 0.8, D));
            Rim = max(Rim, smoothstep(R * 0.25, 0.0, abs(D - R)));
        }
    }
    return Fill;
}

void main() {
    vec3 N = normalize(VNormal);
    vec3 V = normalize(CameraPos - VWorldPos);
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));
    float NdotV = max(dot(N, V), 0.0);
    float NdotL = max(dot(N, SunDir), 0.0);
    vec3 H = normalize(V + SunDir);

    if (Metallic > 0.5) {
        vec3 R = reflect(-V, N);
        vec3 Env = mix(vec3(0.32, 0.42, 0.54), vec3(0.95, 0.97, 1.0), smoothstep(-0.2, 0.75, R.y));
        float Spec = pow(max(dot(N, H), 0.0), 120.0) * 1.1;
        vec3 Col = BaseColor * Env + vec3(1.0) * Spec;
        OutColor = vec4(Col, 0.99);
        return;
    }

    float Fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 4.2);
    float Spec = pow(max(dot(N, H), 0.0), 140.0) * 0.92;
    float PathLen = VPart > 1.5
        ? min(VLayerThick / max(0.32, abs(V.y)), VLayerRadius * 2.1)
        : 2.0 * VLayerRadius * max(0.18, NdotV);
    float OpaqueFactor = mix(4.2, 0.18, clamp(Transparency, 0.0, 1.0));
    vec3 Sigma = (vec3(1.0) - BaseColor * 0.88) * OpaqueFactor + vec3(0.06) * OpaqueFactor;
    vec3 Trans = exp(-Sigma * PathLen * 1.1);
    float AbsAlpha = clamp(1.0 - dot(Trans, vec3(0.3333)), 0.08, 0.92);

    float MeniscusTop = VPart > 1.5 ? smoothstep(0.86, 0.99, VRadial) : 0.0;
    float MeniscusSide = VPart < 1.5 && VPart > 0.5 ? smoothstep(0.93, 0.995, VDepthFrac) : 0.0;
    float Meniscus = max(MeniscusTop * 0.65, MeniscusSide * 0.42);
    float WallEdge = VPart < 1.5 ? pow(1.0 - NdotV, 2.2) * 0.25 : 0.0;

    vec3 BodyCol = mix(BaseColor * 0.95, BaseColor * (0.68 + 0.34 * NdotL), 1.0 - Transparency * 0.45);
    vec3 EnvRefl = vec3(0.86, 0.94, 1.0) * Fresnel * 0.48;
    vec3 FinalCol = BodyCol + EnvRefl + vec3(1.0) * (Spec + Meniscus * 0.65);

    float Alpha = clamp(mix(AbsAlpha, 0.14, Transparency * 0.45) + Fresnel * 0.28 + Meniscus * 0.36 + WallEdge * 0.18, 0.12, 0.94);

    float FoamAmt = Foam * IsTopLayer;
    if (VPart > 1.5) {
        if (Agitation > 0.02) {
            FinalCol += vec3(0.55, 0.78, 1.0) * clamp(VWave * 10.0, 0.0, 0.22) * Agitation;
        }
        if (FoamAmt > 0.01) {
            float Rim;
            float Fill = FoamCells(VWorldPos.xz * 11.0 + vec2(Time * 0.15, 0.0), Time * (0.6 + Agitation), Rim);
            float Fine = FoamCells(VWorldPos.xz * 26.0 - vec2(0.0, Time * 0.2), Time * (0.9 + Agitation), Rim);
            float Coverage = clamp(FoamAmt * (0.55 + 0.9 * max(Fill, Fine * 0.8)) + clamp(VWave * 8.0, 0.0, 0.3) * FoamAmt, 0.0, 1.0);
            float Mask = Coverage * max(Fill, Fine * 0.85) + FoamAmt * 0.25 * Fill;
            float RimLight = Rim * FoamAmt;
            vec3 FoamCol = vec3(0.96, 0.98, 1.0) * (0.78 + 0.22 * NdotL);
            FinalCol = mix(FinalCol, FoamCol, clamp(Mask, 0.0, 1.0) * 0.82) + vec3(1.0) * RimLight * 0.35;
            Alpha = mix(Alpha, 0.96, clamp(Mask + RimLight * 0.3, 0.0, 1.0));
        }
    } else if (FoamAmt > 0.01 && VPart < 1.5) {
        float Band = smoothstep(0.9 - FoamAmt * 0.06, 0.99, VDepthFrac);
        float Rim;
        float Fill = FoamCells(vec2(atan(VNormal.x, VNormal.z) * 6.0, VWorldPos.y * 18.0), Time * 0.7, Rim);
        float Mask = Band * FoamAmt * (0.45 + 0.55 * Fill);
        FinalCol = mix(FinalCol, vec3(0.96, 0.98, 1.0), clamp(Mask, 0.0, 1.0) * 0.7);
        Alpha = mix(Alpha, 0.94, clamp(Mask, 0.0, 1.0));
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
    float Alpha = clamp(Density * EdgeFade * Wisp * 0.72, 0.03, 0.72);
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
uniform float Wetness;
uniform float Emissive;
uniform float GrainScale;
out vec4 OutColor;

float Hash3(vec3 P) {
    return fract(sin(dot(P, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float GrainNoise(vec3 P) {
    vec3 I = floor(P);
    vec3 F = fract(P);
    F = F * F * (3.0 - 2.0 * F);
    float A = mix(mix(Hash3(I), Hash3(I + vec3(1, 0, 0)), F.x), mix(Hash3(I + vec3(0, 1, 0)), Hash3(I + vec3(1, 1, 0)), F.x), F.y);
    float B = mix(mix(Hash3(I + vec3(0, 0, 1)), Hash3(I + vec3(1, 0, 1)), F.x), mix(Hash3(I + vec3(0, 1, 1)), Hash3(I + vec3(1, 1, 1)), F.x), F.y);
    return mix(A, B, F.z);
}

float VoronoiCell(vec3 P, out vec3 CenterDelta) {
    vec3 I = floor(P);
    vec3 F = fract(P);
    float MinDist = 1.0;
    CenterDelta = vec3(0.0);
    for (int Z = -1; Z <= 1; Z++) {
        for (int Y = -1; Y <= 1; Y++) {
            for (int X = -1; X <= 1; X++) {
                vec3 O = vec3(float(X), float(Y), float(Z));
                vec3 J = vec3(Hash3(I + O), Hash3(I + O + 11.3), Hash3(I + O + 27.9));
                vec3 D = O + J - F;
                float Dist = length(D);
                if (Dist < MinDist) {
                    MinDist = Dist;
                    CenterDelta = D;
                }
            }
        }
    }
    return MinDist;
}

void main() {
    vec3 N = normalize(VNormal);
    vec3 V = normalize(CameraPos - VWorldPos);
    vec3 SunDir = normalize(vec3(-0.45, 0.85, 0.55));
    float Gs = max(GrainScale, 0.18);

    vec3 Delta;
    float Voro = VoronoiCell(VLocalPos * (48.0 * Gs), Delta);
    vec3 CellNorm = normalize(-Delta + vec3(0.001));

    float Coarse = GrainNoise(VLocalPos * (28.0 * Gs));
    float Fine = GrainNoise(VLocalPos * (84.0 * Gs));
    float Micro = Hash3(floor(VLocalPos * (140.0 * Gs)));
    float Sparkle = pow(Micro, 18.0) * (1.0 - Wetness * 0.7);

    vec3 Perturb = mix(CellNorm, vec3(Coarse - 0.5, (Voro - 0.45) * 0.75, Fine - 0.5), 0.5);
    N = normalize(mix(N, normalize(N + Perturb * 0.55), 0.65 * (1.0 - Wetness * 0.35)));

    float NdotL = max(dot(N, SunDir), 0.0);
    vec3 H = normalize(V + SunDir);
    float Spec = pow(max(dot(N, H), 0.0), mix(64.0, 10.0, Roughness)) * mix(0.28, 0.88, Metallic);

    float GrainAo = mix(0.72, 1.08, 1.0 - Voro * 0.45);
    float WallAo = VPart > 1.5 ? mix(1.0, 0.82, smoothstep(0.68, 1.0, VRadial)) : mix(0.80, 0.98, smoothstep(0.0, 0.25, VLocalPos.y));

    vec3 ShadeBase = BaseColor * mix(1.0, 0.82, Wetness);
    vec3 Diffuse = ShadeBase * (0.55 + 0.48 * NdotL) * GrainAo * WallAo * (0.84 + 0.30 * Fine);
    vec3 Highlights = mix(vec3(1.0), ShadeBase, Metallic) * (Spec + Sparkle * mix(0.55, 0.12, Roughness));
    vec3 Glow = vec3(1.0, 0.78, 0.45) * Emissive * 1.4;

    OutColor = vec4(Diffuse + Highlights + Glow, 1.0);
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
    float Voxel = clamp(VMat.y, 0.0, 1.0);
    float Heat = VMat.z;
    float LifeFade = clamp(VMat.w, 0.0, 1.0);
    float RSph = length(VLocal);
    float RBox = max(abs(VLocal.x), max(abs(VLocal.y), abs(VLocal.z)));
    float ShapeR = mix(RSph, RBox, Voxel);
    float Shell = 1.0 - smoothstep(mix(0.35, 0.55, Voxel), 1.05, ShapeR);
    float Density = exp(-ShapeR * ShapeR * mix(1.8, 5.5, Soft)) * Shell;
    Density = mix(Density, Shell * Shell * (1.0 - ShapeR * 0.35), Voxel * 0.65);
    float Spec = pow(max(dot(N, H), 0.0), mix(72.0, 18.0, Soft)) * mix(0.9, 0.2, Soft);
    float Rim = pow(1.0 - NdotV, mix(2.8, 1.4, Soft)) * mix(0.4, 0.85, Soft);
    vec3 Core = VColor * (0.35 + 0.55 * NdotL + 0.25 * Density);
    vec3 Highlight = vec3(0.92, 0.96, 1.0) * Spec * (1.0 - Soft * 0.7);
    vec3 Ember = vec3(1.0, 0.52, 0.14) * Heat * (0.65 + Spec);
    vec3 Scatter = VColor * (0.45 + Soft * 0.4) * Density;
    vec3 Col = mix(Core + Highlight, Scatter, Soft * 0.75) + Ember + vec3(0.7, 0.85, 1.0) * Rim * Density * 0.4;
    float Alpha = Density * mix(0.95, 0.42, Soft) * LifeFade;
    Alpha = clamp(Alpha + Spec * 0.12 * (1.0 - Soft) + Heat * 0.25, 0.02, 0.92);
    if (Alpha < 0.02) discard;
    OutColor = vec4(Col, Alpha);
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