#version 300 es
precision highp float;

#ifdef VertexPass
out vec2 VUv;
void main() {
    VUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(VUv * 2.0 - 1.0, 0.0, 1.0);
}
#endif

#ifndef VertexPass
float Luminance(vec3 C) {
    return dot(C, vec3(0.2126, 0.7152, 0.0722));
}

float KarisWeight(vec3 C) {
    return 1.0 / (1.0 + Luminance(C));
}

vec3 SoftThreshold(vec3 Color, float Threshold, float Knee) {
    float Br = max(Color.r, max(Color.g, Color.b));
    float Soft = clamp(Br - Threshold + Knee, 0.0, 2.0 * Knee);
    Soft = (Soft * Soft) / max(4.0 * Knee, 0.00001);
    float Contrib = max(Soft, Br - Threshold) / max(Br, 0.00001);
    return Color * max(Contrib, 0.0);
}

vec3 PbrNeutralToneMapping(vec3 Color) {
    const float StartCompression = 0.76;
    const float Desaturation = 0.15;
    float X = min(Color.r, min(Color.g, Color.b));
    float Offset = X < 0.08 ? X - 6.25 * X * X : 0.04;
    Color -= Offset;
    float Peak = max(Color.r, max(Color.g, Color.b));
    if (Peak < StartCompression) return max(Color, vec3(0.0));
    const float D = 1.0 - StartCompression;
    float NewPeak = 1.0 - D * D / (Peak + D - StartCompression);
    Color *= NewPeak / Peak;
    float G = 1.0 - 1.0 / (Desaturation * (Peak - NewPeak) + 1.0);
    return mix(Color, vec3(NewPeak), G);
}
#endif

#ifdef PrefilterPass
in vec2 VUv;
uniform sampler2D SourceTex;
uniform vec2 TexelSize;
uniform float Threshold;
uniform float Knee;
out vec4 OutColor;
void main() {
    vec3 A = texture(SourceTex, VUv + vec2(-1.0, 1.0) * TexelSize).rgb;
    vec3 B = texture(SourceTex, VUv + vec2(0.0, 1.0) * TexelSize).rgb;
    vec3 C = texture(SourceTex, VUv + vec2(1.0, 1.0) * TexelSize).rgb;
    vec3 D = texture(SourceTex, VUv + vec2(-1.0, 0.0) * TexelSize).rgb;
    vec3 E = texture(SourceTex, VUv).rgb;
    vec3 F = texture(SourceTex, VUv + vec2(1.0, 0.0) * TexelSize).rgb;
    vec3 G = texture(SourceTex, VUv + vec2(-1.0, -1.0) * TexelSize).rgb;
    vec3 H = texture(SourceTex, VUv + vec2(0.0, -1.0) * TexelSize).rgb;
    vec3 I = texture(SourceTex, VUv + vec2(1.0, -1.0) * TexelSize).rgb;

    vec3 J = texture(SourceTex, VUv + vec2(-0.5, 0.5) * TexelSize).rgb;
    vec3 K = texture(SourceTex, VUv + vec2(0.5, 0.5) * TexelSize).rgb;
    vec3 L = texture(SourceTex, VUv + vec2(-0.5, -0.5) * TexelSize).rgb;
    vec3 M = texture(SourceTex, VUv + vec2(0.5, -0.5) * TexelSize).rgb;

    vec3 G0 = SoftThreshold((A + B + D + E) * 0.25, Threshold, Knee);
    vec3 G1 = SoftThreshold((B + C + E + F) * 0.25, Threshold, Knee);
    vec3 G2 = SoftThreshold((D + E + G + H) * 0.25, Threshold, Knee);
    vec3 G3 = SoftThreshold((E + F + H + I) * 0.25, Threshold, Knee);
    vec3 G4 = SoftThreshold((J + K + L + M) * 0.25, Threshold, Knee);

    float W0 = KarisWeight(G0) * 0.125;
    float W1 = KarisWeight(G1) * 0.125;
    float W2 = KarisWeight(G2) * 0.125;
    float W3 = KarisWeight(G3) * 0.125;
    float W4 = KarisWeight(G4) * 0.5;
    float SumW = max(W0 + W1 + W2 + W3 + W4, 0.00001);

    vec3 Res = (G0 * W0 + G1 * W1 + G2 * W2 + G3 * W3 + G4 * W4) / SumW;
    OutColor = vec4(max(Res, vec3(0.0)), 1.0);
}
#endif

#ifdef DownsamplePass
in vec2 VUv;
uniform sampler2D SourceTex;
uniform vec2 TexelSize;
out vec4 OutColor;
void main() {
    vec3 A = texture(SourceTex, VUv + vec2(-2.0, 2.0) * TexelSize).rgb;
    vec3 B = texture(SourceTex, VUv + vec2(0.0, 2.0) * TexelSize).rgb;
    vec3 C = texture(SourceTex, VUv + vec2(2.0, 2.0) * TexelSize).rgb;
    vec3 D = texture(SourceTex, VUv + vec2(-2.0, 0.0) * TexelSize).rgb;
    vec3 E = texture(SourceTex, VUv).rgb;
    vec3 F = texture(SourceTex, VUv + vec2(2.0, 0.0) * TexelSize).rgb;
    vec3 G = texture(SourceTex, VUv + vec2(-2.0, -2.0) * TexelSize).rgb;
    vec3 H = texture(SourceTex, VUv + vec2(0.0, -2.0) * TexelSize).rgb;
    vec3 I = texture(SourceTex, VUv + vec2(2.0, -2.0) * TexelSize).rgb;

    vec3 J = texture(SourceTex, VUv + vec2(-1.0, 1.0) * TexelSize).rgb;
    vec3 K = texture(SourceTex, VUv + vec2(1.0, 1.0) * TexelSize).rgb;
    vec3 L = texture(SourceTex, VUv + vec2(-1.0, -1.0) * TexelSize).rgb;
    vec3 M = texture(SourceTex, VUv + vec2(1.0, -1.0) * TexelSize).rgb;

    vec3 Res = E * 0.125;
    Res += (A + C + G + I) * 0.03125;
    Res += (B + D + F + H) * 0.0625;
    Res += (J + K + L + M) * 0.125;
    OutColor = vec4(max(Res, vec3(0.0)), 1.0);
}
#endif

#ifdef UpsamplePass
in vec2 VUv;
uniform sampler2D LowerTex;
uniform sampler2D BaseTex;
uniform vec2 TexelSize;
uniform float FilterRadius;
out vec4 OutColor;
void main() {
    vec2 D = TexelSize * FilterRadius;
    vec3 A = texture(LowerTex, VUv + vec2(-D.x, D.y)).rgb;
    vec3 B = texture(LowerTex, VUv + vec2(0.0, D.y)).rgb;
    vec3 C = texture(LowerTex, VUv + vec2(D.x, D.y)).rgb;
    vec3 L = texture(LowerTex, VUv + vec2(-D.x, 0.0)).rgb;
    vec3 E = texture(LowerTex, VUv).rgb;
    vec3 R = texture(LowerTex, VUv + vec2(D.x, 0.0)).rgb;
    vec3 G = texture(LowerTex, VUv + vec2(-D.x, -D.y)).rgb;
    vec3 H = texture(LowerTex, VUv + vec2(0.0, -D.y)).rgb;
    vec3 I = texture(LowerTex, VUv + vec2(D.x, -D.y)).rgb;

    vec3 Blur = (E * 4.0 + (B + L + R + H) * 2.0 + (A + C + G + I)) * 0.0625;
    vec3 Base = texture(BaseTex, VUv).rgb;
    OutColor = vec4(Base + Blur * 0.85, 1.0);
}
#endif

#ifdef GlarePass
in vec2 VUv;
uniform sampler2D SourceTex;
uniform vec2 TexelSize;
uniform float StepScale;
uniform float ApplyThreshold;
uniform float Threshold;
uniform float Knee;
out vec4 OutColor;

vec3 SampleGlare(vec2 Uv) {
    vec3 C = texture(SourceTex, clamp(Uv, vec2(0.002), vec2(0.998))).rgb;
    return ApplyThreshold > 0.5 ? SoftThreshold(C, Threshold, Knee) : C;
}

void main() {
    vec2 Axes[3];
    Axes[0] = vec2(1.0, 0.0) * TexelSize * StepScale;
    Axes[1] = vec2(0.5, 0.8660254) * TexelSize * StepScale;
    Axes[2] = vec2(-0.5, 0.8660254) * TexelSize * StepScale;

    vec3 Acc = SampleGlare(VUv) * 0.24;
    for (int A = 0; A < 3; A++) {
        for (int K = 1; K <= 5; K++) {
            float F = float(K);
            float Wt = pow(0.68, F) * 0.14;
            Acc += SampleGlare(VUv + Axes[A] * F * 1.45) * Wt;
            Acc += SampleGlare(VUv - Axes[A] * F * 1.45) * Wt;
        }
    }
    OutColor = vec4(max(Acc, vec3(0.0)), 1.0);
}
#endif

#ifdef CompositePass
in vec2 VUv;
uniform sampler2D SceneTex;
uniform sampler2D BloomTex;
uniform sampler2D GlareTex;
uniform float BloomStrength;
uniform float GlareStrength;
uniform float Exposure;
out vec4 OutColor;
void main() {
    vec3 Scene = texture(SceneTex, VUv).rgb;
    vec3 Bloom = texture(BloomTex, VUv).rgb;
    vec3 Glare = texture(GlareTex, VUv).rgb;
    vec3 Hdr = Scene * Exposure + Bloom * BloomStrength + Glare * GlareStrength;
    vec3 Mapped = PbrNeutralToneMapping(Hdr);

    float Radial = length((VUv - vec2(0.5, 0.45)) * vec2(0.95, 1.12));
    float Vignette = 1.0 - smoothstep(0.55, 1.30, Radial) * 0.24;
    Mapped *= Vignette;

    float Ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    Mapped += (Ign - 0.5) / 255.0;

    OutColor = vec4(clamp(Mapped, 0.0, 1.0), 1.0);
}
#endif