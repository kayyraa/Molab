globalThis.Task = class Task {
    static #Registry = new Map();

    static Get(Name) { return Task.#Registry.get(Name); }
    static get All() { return [...Task.#Registry.values()]; }

    static Run(...Tasks) {
        return Promise.allSettled(Tasks.flat().map(Item => Item.Start()));
    }

    static CancelAll() { Task.All.forEach(Item => Item.Cancel()); }

    Name; Fn; Opts;
    Status = "Idle";
    Runs = 0;
    Result; Error;
    #Timer; #Promise; #Cancelled = false; #Wake;

    constructor(Name, Fn, Opts = {}) {
        if (typeof Fn !== "function") throw new TypeError("Task needs a function");
        this.Name = Name;
        this.Fn = Fn;
        this.Opts = { Retries: 0, Times: Infinity, ...Opts };
        Task.#Registry.set(Name, this);
    }

    Start() {
        return (this.#Promise ??= this.#Lifecycle());
    }

    Cancel() {
        this.#Cancelled = true;
        clearTimeout(this.#Timer);
        this.#Wake?.();
        if (this.Status === "Idle" || this.Status === "Waiting") this.Status = "Cancelled";
    }

    async #Lifecycle() {
        const { After = [], Every, Times, At, Delay } = this.Opts;
        try {
            this.Status = "Waiting";

            const Deps = After.map(Dep => (typeof Dep === "string" ? Task.Get(Dep) : Dep));
            for (const Dep of Deps) {
                if (!Dep) throw new Error(`Unknown dependency of "${this.Name}"`);
                await Dep.Start();
            }

            const Wait = At != null ? new Date(At).getTime() - Date.now() : Delay ?? 0;
            await this.#Sleep(Wait);

            do {
                if (this.#Cancelled) break;
                this.Result = await this.#Attempt();
                if (Every == null) break;
                await this.#Sleep(Every);
            } while (!this.#Cancelled && this.Runs < Times);

            this.Status = this.#Cancelled ? "Cancelled" : "Done";
            if (!this.#Cancelled) this.Opts.OnDone?.(this.Result, this);
            return this.Result;
        } catch (Err) {
            this.Error = Err;
            if (!this.#Cancelled) this.Status = "Failed";
            this.Opts.OnError?.(Err, this);
            throw Err;
        }
    }

    async #Attempt() {
        const { Retries, Timeout } = this.Opts;
        let LastErr;
        for (let I = 0; I <= Retries; I++) {
            if (this.#Cancelled) return this.Result;
            this.Status = "Running";
            this.Runs++;
            try {
                const Work = Promise.resolve(this.Fn(this, this.Runs));
                if (Timeout == null) return await Work;
                let Handle;
                const Limit = new Promise((_, Reject) => {
                    Handle = setTimeout(() => Reject(new Error(`"${this.Name}" timed out after ${Timeout}ms`)), Timeout);
                });
                try { return await Promise.race([Work, Limit]); } finally { clearTimeout(Handle); }
            } catch (Err) {
                LastErr = Err;
            }
        }
        throw LastErr;
    }

    #Sleep(Ms) {
        if (!(Ms > 0) || this.#Cancelled) return Promise.resolve();
        return new Promise(Resolve => {
            this.#Wake = Resolve;
            this.#Timer = setTimeout(Resolve, Ms);
        });
    }
};

globalThis.Tween = class Tween {
    static Easings = {
        Linear: T => T,
        QuadIn: T => T * T,
        QuadOut: T => T * (2 - T),
        QuadInOut: T => (T < 0.5 ? 2 * T * T : -1 + (4 - 2 * T) * T),
        CubicIn: T => T ** 3,
        CubicOut: T => 1 - (1 - T) ** 3,
        CubicInOut: T => (T < 0.5 ? 4 * T ** 3 : 1 - (-2 * T + 2) ** 3 / 2),
        SineInOut: T => -(Math.cos(Math.PI * T) - 1) / 2,
        ExpoOut: T => (T === 1 ? 1 : 1 - 2 ** (-10 * T)),
        BackOut: T => 1 + 2.70158 * (T - 1) ** 3 + 1.70158 * (T - 1) ** 2,
        ElasticOut: T => (T === 0 || T === 1 ? T : 2 ** (-10 * T) * Math.sin(((T * 10 - 0.75) * (2 * Math.PI)) / 3) + 1),
        BounceOut: T => {
            const N = 7.5625, D = 2.75;
            if (T < 1 / D) return N * T * T;
            if (T < 2 / D) return N * (T -= 1.5 / D) * T + 0.75;
            if (T < 2.5 / D) return N * (T -= 2.25 / D) * T + 0.9375;
            return N * (T -= 2.625 / D) * T + 0.984375;
        }
    };

    static #Pattern = /[-+]?(?:\d*\.\d+|\d+)(?:e[-+]?\d+)?/gi;
    static #Canvas;

    static Lerp(A, B, T) { return A + (B - A) * T; }

    static CssName(Key) {
        if (Key.startsWith("--")) return Key;
        if (/^view-?box$/i.test(Key)) return "viewBox";
        return Key.replace(/(?<!^)[A-Z]/g, Match => "-" + Match).toLowerCase();
    }

    static ParseColor(Value) {
        if (typeof Value !== "string") return null;
        const Text = Value.trim().toLowerCase();
        let Match = Text.match(/^#([0-9a-f]{3,8})$/);
        if (Match) {
            let Hex = Match[1];
            if (Hex.length === 3 || Hex.length === 4) Hex = [...Hex].map(Char => Char + Char).join("");
            if (Hex.length !== 6 && Hex.length !== 8) return null;
            return [
                parseInt(Hex.slice(0, 2), 16),
                parseInt(Hex.slice(2, 4), 16),
                parseInt(Hex.slice(4, 6), 16),
                Hex.length === 8 ? parseInt(Hex.slice(6, 8), 16) / 255 : 1
            ];
        }
        Match = Text.match(/^rgba?\(([^)]+)\)$/);
        if (Match) {
            const Parts = Match[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
            if (Parts.length < 3 || Parts.some(Number.isNaN)) return null;
            return [Parts[0], Parts[1], Parts[2], Parts[3] ?? 1];
        }
        if (Text === "currentcolor" || !(/^[a-z]+$/.test(Text) || /^hsla?\(/.test(Text))) return null;
        if (typeof document === "undefined") return null;
        Tween.#Canvas ??= document.createElement("canvas").getContext?.("2d") ?? null;
        const Context = Tween.#Canvas;
        if (!Context) return null;
        Context.fillStyle = "#010203";
        Context.fillStyle = Text;
        const First = Context.fillStyle;
        Context.fillStyle = "#040506";
        Context.fillStyle = Text;
        if (First !== Context.fillStyle) return null;
        return Tween.ParseColor(First);
    }

    static FormatColor([R, G, B, A]) {
        const Part = Value => Math.round(Math.min(255, Math.max(0, Value)));
        return A >= 1 ? `rgb(${Part(R)}, ${Part(G)}, ${Part(B)})` : `rgba(${Part(R)}, ${Part(G)}, ${Part(B)}, ${+A.toFixed(3)})`;
    }

    static Transparent(Color) {
        const Parts = Tween.ParseColor(Color);
        return Parts ? Tween.FormatColor([Parts[0], Parts[1], Parts[2], 0]) : Color;
    }

    static Prepare(From, To) {
        if (typeof To !== "string") return From;
        const Empty = From == null || ["", "none", "normal", "auto"].includes(String(From).trim());
        if (!Empty) return From;
        if (Tween.ParseColor(To)) return Tween.Transparent(To);
        return To.replace(Tween.#Pattern, "0");
    }

    static Normalize(Text) {
        return Text.replace(/(\d)-/g, "$1 -").replace(/(\.\d+)(?=\.)/g, "$1 ");
    }

    static Interpolate(From, To, T) {
        if (typeof To === "number") {
            const Start = Number(From);
            return Tween.Lerp(Number.isFinite(Start) ? Start : To, To, T);
        }
        if (Array.isArray(To)) return To.map((Item, I) => Tween.Interpolate(From?.[I] ?? Item, Item, T));
        if (To && typeof To === "object") {
            const Out = {};
            for (const Key of Object.keys(To)) Out[Key] = Tween.Interpolate(From?.[Key] ?? To[Key], To[Key], T);
            return Out;
        }
        if (typeof To === "string") {
            const A = String(From);
            const ColorA = Tween.ParseColor(A);
            const ColorB = Tween.ParseColor(To);
            if (ColorA && ColorB) return Tween.FormatColor(ColorA.map((Value, I) => Tween.Lerp(Value, ColorB[I], T)));
            const NormA = Tween.Normalize(A);
            const NormB = Tween.Normalize(To);
            const NumsA = NormA.match(Tween.#Pattern);
            const NumsB = NormB.match(Tween.#Pattern);
            if (NumsA && NumsB && NormA.replace(Tween.#Pattern, "#") === NormB.replace(Tween.#Pattern, "#")) {
                let I = 0;
                return NormB.replace(Tween.#Pattern, Match => String(+Tween.Lerp(Number(NumsA[I++]), Number(Match), T).toFixed(4)));
            }
        }
        return T < 1 ? From : To;
    }

    static Run(Opts) {
        const Instance = new Tween(Opts);
        Instance.Play();
        return Instance;
    }

    static Style(Element, Props, Opts = {}) {
        const From = {}, To = {};
        for (const Key of Object.keys(Props)) {
            const Name = Tween.CssName(Key);
            To[Name] = String(Props[Key]);
            const Current = Element.style.getPropertyValue(Name) || getComputedStyle(Element).getPropertyValue(Name);
            From[Name] = Tween.Prepare(Current.trim(), To[Name]);
        }
        return Tween.Run({
            ...Opts,
            From,
            To,
            OnUpdate: (Values, Progress, Self) => {
                for (const Name in Values) Element.style.setProperty(Name, Values[Name]);
                Opts.OnUpdate?.(Values, Progress, Self);
            }
        });
    }

    From; To; Duration; Delay; Easing; OnUpdate; OnDone;
    Value; Progress = 0; Status = "Idle";
    #Promise; #Resolve; #Timer;

    constructor(Opts = {}) {
        this.From = Opts.From;
        this.To = Opts.To;
        this.Duration = Opts.Duration ?? 500;
        this.Delay = Opts.Delay ?? 0;
        this.Easing = Opts.Easing ?? "CubicInOut";
        this.OnUpdate = Opts.OnUpdate;
        this.OnDone = Opts.OnDone;
        this.Value = this.From;
    }

    Play() {
        return (this.#Promise ??= new Promise(Resolve => {
            this.#Resolve = Resolve;
            this.Status = "Waiting";
            if (this.Delay > 0) this.#Timer = setTimeout(() => this.#Begin(), this.Delay);
            else this.#Begin();
        }));
    }

    Cancel() {
        if (this.Status === "Done" || this.Status === "Cancelled") return;
        clearTimeout(this.#Timer);
        this.Status = "Cancelled";
        this.#Resolve?.(this.Value);
    }

    then(Resolve, Reject) {
        return this.Play().then(Resolve, Reject);
    }

    #Begin() {
        if (this.Status !== "Waiting") return;
        this.Status = "Running";
        const Ease = typeof this.Easing === "function" ? this.Easing : Tween.Easings[this.Easing] ?? Tween.Easings.Linear;
        const Frame = globalThis.requestAnimationFrame?.bind(globalThis) ?? (Fn => setTimeout(Fn, 16));
        const Start = performance.now();
        const Step = () => {
            if (this.Status !== "Running") return;
            const Raw = this.Duration > 0 ? Math.min(1, (performance.now() - Start) / this.Duration) : 1;
            this.Progress = Raw;
            this.Value = Raw >= 1 ? this.To : Tween.Interpolate(this.From, this.To, Ease(Raw));
            this.OnUpdate?.(this.Value, Raw, this);
            if (Raw >= 1) {
                this.Status = "Done";
                this.OnDone?.(this.Value, this);
                this.#Resolve(this.Value);
            } else Frame(Step);
        };
        Step();
    }
};

globalThis.Sound = class Sound {
    static #Registry = new Map();
    static #Context;

    static Get(Name) { return Sound.#Registry.get(Name); }
    static get All() { return [...Sound.#Registry.values()]; }

    static get Context() {
        return (Sound.#Context ??= new (globalThis.AudioContext || globalThis.webkitAudioContext)());
    }

    static async Decode(Source) {
        const Buffer = Source instanceof ArrayBuffer ? Source : await (await fetch(Source)).arrayBuffer();
        return Sound.Context.decodeAudioData(Buffer.slice(0));
    }

    Name; Src; Buffer; SourceNode; GainNode; Opts;
    Status = "Idle";
    #StartTime = 0;
    #PauseTime = 0;
    #Rate = 1;
    #Pitch = 0;
    #Volume = 1;
    #Loop = false;
    #Resolve;

    constructor(Name, Src, Opts = {}) {
        this.Name = Name;
        this.Src = Src;
        this.Opts = Opts;
        this.#Rate = Opts.Rate ?? 1;
        this.#Pitch = Opts.Pitch ?? 0;
        this.#Volume = Opts.Volume ?? 1;
        this.#Loop = Opts.Loop ?? false;
        Sound.#Registry.set(Name, this);
    }

    static async Load(Name, Src, Opts = {}) {
        const Instance = new Sound(Name, Src, Opts);
        await Instance.Ready();
        return Instance;
    }

    async Ready() {
        if (this.Buffer) return this;
        this.Status = "Loading";
        this.Buffer = typeof this.Src === "string" || this.Src instanceof ArrayBuffer
            ? await Sound.Decode(this.Src)
            : this.Src;
        this.Status = "Idle";
        return this;
    }

    get Rate() { return this.#Rate; }
    set Rate(Value) {
        this.#Rate = Math.max(0.0625, Value);
        if (this.SourceNode) this.SourceNode.playbackRate.value = this.#Rate;
    }

    get Pitch() { return this.#Pitch; }
    set Pitch(Value) {
        this.#Pitch = Value;
        if (this.SourceNode) this.SourceNode.detune.value = this.#Pitch;
    }

    get Volume() { return this.#Volume; }
    set Volume(Value) {
        this.#Volume = Math.max(0, Math.min(1, Value));
        if (this.GainNode) this.GainNode.gain.value = this.#Volume;
    }

    get Loop() { return this.#Loop; }
    set Loop(Value) {
        this.#Loop = !!Value;
        if (this.SourceNode) this.SourceNode.loop = this.#Loop;
    }

    get CurrentTime() {
        if (this.Status === "Playing") {
            return (Sound.Context.currentTime - this.#StartTime) * this.#Rate + this.#PauseTime;
        }
        return this.#PauseTime;
    }

    set CurrentTime(Value) {
        const WasPlaying = this.Status === "Playing";
        this.Stop();
        this.#PauseTime = Math.max(0, Math.min(this.Duration || 0, Value));
        if (WasPlaying) this.Play();
    }

    get Duration() { return this.Buffer?.duration ?? 0; }
    get Paused() { return this.Status !== "Playing"; }

    async Play(Offset) {
        await this.Ready();
        if (Sound.Context.state === "suspended") await Sound.Context.resume();
        if (this.Status === "Playing") this.Stop();

        this.GainNode = Sound.Context.createGain();
        this.GainNode.gain.value = this.#Volume;
        this.GainNode.connect(Sound.Context.destination);

        this.SourceNode = Sound.Context.createBufferSource();
        this.SourceNode.buffer = this.Buffer;
        this.SourceNode.playbackRate.value = this.#Rate;
        this.SourceNode.detune.value = this.#Pitch;
        this.SourceNode.loop = this.#Loop;
        this.SourceNode.connect(this.GainNode);

        const When = Offset ?? this.#PauseTime;
        this.#StartTime = Sound.Context.currentTime - When / this.#Rate;
        this.#PauseTime = When;
        this.SourceNode.start(0, When);
        this.Status = "Playing";

        this.SourceNode.onended = () => {
            if (this.Status === "Playing") {
                this.Status = "Ended";
                this.#PauseTime = 0;
                this.Opts.OnEnded?.(this);
                this.#Resolve?.(this);
            }
        };

        return new Promise(Resolve => { this.#Resolve = Resolve; });
    }

    Pause() {
        if (this.Status !== "Playing") return;
        this.#PauseTime = this.CurrentTime;
        this.SourceNode?.stop();
        this.SourceNode = null;
        this.GainNode = null;
        this.Status = "Paused";
    }

    Stop() {
        if (this.SourceNode) {
            this.SourceNode.onended = null;
            try { this.SourceNode.stop(); } catch { }
        }
        this.SourceNode = null;
        this.GainNode = null;
        this.#PauseTime = 0;
        this.Status = "Idle";
    }
};

globalThis.LabAudio = class LabAudio {
    static Enabled = true;
    static #LastFizz = 0;
    static #LastPour = 0;

    static #NoiseBuffer(Duration = 0.4) {
        const Ctx = Sound.Context;
        const Length = Math.max(1, Math.floor(Ctx.sampleRate * Duration));
        const Buffer = Ctx.createBuffer(1, Length, Ctx.sampleRate);
        const Data = Buffer.getChannelData(0);
        for (let I = 0; I < Length; I++) Data[I] = Math.random() * 2 - 1;
        return Buffer;
    }

    static Play(Kind) {
        if (!LabAudio.Enabled) return;
        try {
            const Ctx = Sound.Context;
            if (Ctx.state === "suspended") Ctx.resume().catch(() => {});
            const Now = Ctx.currentTime;
            if (Kind === "Clink") {
                const Osc = Ctx.createOscillator();
                const Gain = Ctx.createGain();
                Osc.type = "sine";
                Osc.frequency.setValueAtTime(2150 + Math.random() * 350, Now);
                Osc.frequency.exponentialRampToValueAtTime(1600, Now + 0.09);
                Gain.gain.setValueAtTime(0.055, Now);
                Gain.gain.exponentialRampToValueAtTime(0.0001, Now + 0.11);
                Osc.connect(Gain).connect(Ctx.destination);
                Osc.start(Now);
                Osc.stop(Now + 0.12);
            } else if (Kind === "Fizz") {
                if (Now - LabAudio.#LastFizz < 0.08) return;
                LabAudio.#LastFizz = Now;
                const Src = Ctx.createBufferSource();
                Src.buffer = LabAudio.#NoiseBuffer(0.07);
                const Filter = Ctx.createBiquadFilter();
                Filter.type = "bandpass";
                Filter.frequency.setValueAtTime(3200 + Math.random() * 1400, Now);
                Filter.Q.value = 3.0;
                const Gain = Ctx.createGain();
                Gain.gain.setValueAtTime(0.025, Now);
                Gain.gain.exponentialRampToValueAtTime(0.0001, Now + 0.07);
                Src.connect(Filter).connect(Gain).connect(Ctx.destination);
                Src.start(Now);
            } else if (Kind === "Pour") {
                if (Now - LabAudio.#LastPour < 0.09) return;
                LabAudio.#LastPour = Now;
                const Src = Ctx.createBufferSource();
                Src.buffer = LabAudio.#NoiseBuffer(0.08);
                const Filter = Ctx.createBiquadFilter();
                Filter.type = "bandpass";
                Filter.frequency.setValueAtTime(950 + Math.random() * 450, Now);
                Filter.Q.value = 2.4;
                const Gain = Ctx.createGain();
                Gain.gain.setValueAtTime(0.032, Now);
                Gain.gain.exponentialRampToValueAtTime(0.0001, Now + 0.08);
                Src.connect(Filter).connect(Gain).connect(Ctx.destination);
                Src.start(Now);
            } else if (Kind === "Ignite") {
                const Src = Ctx.createBufferSource();
                Src.buffer = LabAudio.#NoiseBuffer(0.18);
                const Filter = Ctx.createBiquadFilter();
                Filter.type = "lowpass";
                Filter.frequency.setValueAtTime(1600, Now);
                Filter.frequency.exponentialRampToValueAtTime(350, Now + 0.18);
                const Gain = Ctx.createGain();
                Gain.gain.setValueAtTime(0.09, Now);
                Gain.gain.exponentialRampToValueAtTime(0.0001, Now + 0.18);
                Src.connect(Filter).connect(Gain).connect(Ctx.destination);
                Src.start(Now);
            } else if (Kind === "Explosion") {
                const Osc = Ctx.createOscillator();
                const OscGain = Ctx.createGain();
                Osc.type = "triangle";
                Osc.frequency.setValueAtTime(140, Now);
                Osc.frequency.exponentialRampToValueAtTime(28, Now + 0.45);
                OscGain.gain.setValueAtTime(0.28, Now);
                OscGain.gain.exponentialRampToValueAtTime(0.0001, Now + 0.48);
                Osc.connect(OscGain).connect(Ctx.destination);
                Osc.start(Now);
                Osc.stop(Now + 0.5);

                const Src = Ctx.createBufferSource();
                Src.buffer = LabAudio.#NoiseBuffer(0.5);
                const Filter = Ctx.createBiquadFilter();
                Filter.type = "lowpass";
                Filter.frequency.setValueAtTime(1800, Now);
                Filter.frequency.exponentialRampToValueAtTime(180, Now + 0.45);
                const Gain = Ctx.createGain();
                Gain.gain.setValueAtTime(0.22, Now);
                Gain.gain.exponentialRampToValueAtTime(0.0001, Now + 0.48);
                Src.connect(Filter).connect(Gain).connect(Ctx.destination);
                Src.start(Now);
            } else if (Kind === "Shatter") {
                for (let I = 0; I < 5; I++) {
                    const Delay = I * 0.028;
                    const Osc = Ctx.createOscillator();
                    const Gain = Ctx.createGain();
                    Osc.type = "sine";
                    Osc.frequency.setValueAtTime(2800 + Math.random() * 2400, Now + Delay);
                    Osc.frequency.exponentialRampToValueAtTime(900, Now + Delay + 0.12);
                    Gain.gain.setValueAtTime(0.06, Now + Delay);
                    Gain.gain.exponentialRampToValueAtTime(0.0001, Now + Delay + 0.13);
                    Osc.connect(Gain).connect(Ctx.destination);
                    Osc.start(Now + Delay);
                    Osc.stop(Now + Delay + 0.14);
                }
            }
        } catch {}
    }
};

globalThis.Remote = class Remote {
    static Bus = new EventTarget();
    static #Default = new Remote();

    static #Aliases = {
        esc: "escape", space: " ", spacebar: " ", up: "arrowup", down: "arrowdown",
        left: "arrowleft", right: "arrowright", del: "delete", return: "enter",
        plus: "+", comma: ",", dot: ".", slash: "/", minus: "-"
    };

    static Name(Type) {
        return /^domcontentloaded$/i.test(Type) ? "DOMContentLoaded" : Type.toLowerCase();
    }

    static Resolve(Target) {
        if (Target == null) return [document];
        if (typeof Target === "string") {
            if (Target === "Window") return [window];
            if (Target === "Document") return [document];
            return [...document.querySelectorAll(Target)];
        }
        if (typeof Target.addEventListener === "function") return [Target];
        return [...Target].filter(Boolean).flatMap(Item => Remote.Resolve(Item));
    }

    static Debounce(Fn, Ms) {
        let Timer;
        const Wrapped = (...Args) => {
            clearTimeout(Timer);
            Timer = setTimeout(() => Fn(...Args), Ms);
        };
        Wrapped.Cancel = () => clearTimeout(Timer);
        return Wrapped;
    }

    static Throttle(Fn, Ms) {
        let Last = 0, Timer = null, Latest;
        const Wrapped = (...Args) => {
            Latest = Args;
            const Remaining = Ms - (Date.now() - Last);
            if (Remaining <= 0) {
                clearTimeout(Timer);
                Timer = null;
                Last = Date.now();
                Fn(...Args);
            } else if (!Timer) {
                Timer = setTimeout(() => {
                    Last = Date.now();
                    Timer = null;
                    Fn(...Latest);
                }, Remaining);
            }
        };
        Wrapped.Cancel = () => { clearTimeout(Timer); Timer = null; };
        return Wrapped;
    }

    static On(...Args) { return Remote.#Default.On(...Args); }
    static Once(...Args) { return Remote.#Default.Once(...Args); }
    static Off(...Args) { return Remote.#Default.Off(...Args); }
    static Emit(...Args) { return Remote.#Default.Emit(...Args); }
    static Wait(...Args) { return Remote.#Default.Wait(...Args); }
    static Key(...Args) { return Remote.#Default.Key(...Args); }
    static Outside(...Args) { return Remote.#Default.Outside(...Args); }
    static Ready(...Args) { return Remote.#Default.Ready(...Args); }

    static #IsMac() {
        return typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
    }

    static #Editable(Element) {
        return !!Element && (Element.isContentEditable || /^(input|textarea|select)$/i.test(Element.tagName ?? ""));
    }

    static #ParseCombo(Text) {
        const Combo = { Ctrl: false, Shift: false, Alt: false, Meta: false, Key: "", IgnoreShift: false };
        for (const Part of Text.split("+").map(Item => Item.trim().toLowerCase()).filter(Boolean)) {
            if (Part === "ctrl" || Part === "control") Combo.Ctrl = true;
            else if (Part === "shift") Combo.Shift = true;
            else if (Part === "alt" || Part === "option") Combo.Alt = true;
            else if (["meta", "cmd", "command", "win"].includes(Part)) Combo.Meta = true;
            else if (Part === "mod") Remote.#IsMac() ? (Combo.Meta = true) : (Combo.Ctrl = true);
            else Combo.Key = Remote.#Aliases[Part] ?? Part;
        }
        if (!Combo.Key) throw new Error(`Bad key combo "${Text}"`);
        Combo.IgnoreShift = Combo.Key.length === 1 && !/[a-z0-9 ]/.test(Combo.Key);
        return Combo;
    }

    #Subs = new Set();

    #Parse(Args) {
        if (typeof Args[1] === "function") return { Target: Remote.Bus, Type: Args[0], Handler: Args[1], Opts: Args[2] ?? {} };
        return { Target: Args[0], Type: Args[1], Handler: Args[2], Opts: Args[3] ?? {} };
    }

    #IsTargetForm(Args) {
        return typeof Args[0] !== "string" || typeof Args[1] === "string";
    }

    On(...Args) {
        const { Target, Type, Handler, Opts } = this.#Parse(Args);
        if (typeof Handler !== "function") throw new TypeError("Remote.On needs a handler function");
        const IsBus = Target === Remote.Bus;
        const Targets = IsBus ? [Remote.Bus] : Remote.Resolve(Target);
        const Types = Array.isArray(Type) ? Type : String(Type).split(/[\s,]+/).filter(Boolean);
        const Capture = !!Opts.Capture;
        const Items = [];

        const Sub = {
            Items,
            Active: true,
            Off: () => Items.forEach(Item => Item.Remove(true)),
            Detach: () => Items.forEach(Item => Item.Remove(false))
        };

        const Cleanup = () => {
            if (Items.every(Item => Item.Detached)) {
                Sub.Active = false;
                this.#Subs.delete(Sub);
            }
        };

        for (const Current of Targets) {
            for (const Raw of Types) {
                const Name = IsBus ? Raw : Remote.Name(Raw);
                const Invoke = (Event, Matched) => Handler(Event, Matched);
                const Timed = Opts.Debounce ? Remote.Debounce(Invoke, Opts.Debounce)
                    : Opts.Throttle ? Remote.Throttle(Invoke, Opts.Throttle)
                        : Invoke;

                const Item = { Target: Current, Name, Handler, Detached: false, Listener: null };

                Item.Listener = Event => {
                    if (Opts.Self && Event.target !== Current) return;
                    let Matched = Current;
                    if (Opts.Select) {
                        let Node = Event.target;
                        if (Node && Node.nodeType === 3) Node = Node.parentElement;
                        Matched = Node?.closest?.(Opts.Select);
                        if (!Matched || (Current.contains && !Current.contains(Matched))) return;
                    }
                    if (Opts.Filter && !Opts.Filter(Event, Matched)) return;
                    if (Opts.Prevent) Event.preventDefault();
                    if (Opts.Stop) Event.stopPropagation();
                    if (Opts.Once) Sub.Detach();
                    Timed(Event, Matched);
                };

                Item.Remove = (Cancel = true) => {
                    if (Item.Detached) return;
                    Item.Detached = true;
                    Current.removeEventListener(Name, Item.Listener, Capture);
                    if (Cancel) Timed.Cancel?.();
                    Cleanup();
                };

                Current.addEventListener(Name, Item.Listener, { capture: Capture, passive: Opts.Passive });
                Items.push(Item);
            }
        }

        if (Items.length) this.#Subs.add(Sub);
        if (Opts.Signal) {
            if (Opts.Signal.aborted) Sub.Off();
            else Opts.Signal.addEventListener("abort", Sub.Off, { once: true });
        }
        return Sub;
    }

    Once(...Args) {
        const { Target, Type, Handler, Opts } = this.#Parse(Args);
        return this.On(Target, Type, Handler, { ...Opts, Once: true });
    }

    Off(Filter) {
        if (Filter === undefined) {
            for (const Sub of [...this.#Subs]) Sub.Off();
            return this;
        }
        if (typeof Filter.Off === "function") {
            Filter.Off();
            return this;
        }
        const Targets = Filter.Target === undefined ? null
            : Filter.Target === Remote.Bus ? [Remote.Bus]
                : Remote.Resolve(Filter.Target);
        const Names = Filter.Type === undefined ? null
            : new Set(String(Filter.Type).split(/[\s,]+/).filter(Boolean).flatMap(Type => [Type, Remote.Name(Type)]));
        for (const Sub of [...this.#Subs]) {
            for (const Item of Sub.Items) {
                if (Targets && !Targets.includes(Item.Target)) continue;
                if (Names && !Names.has(Item.Name)) continue;
                if (Filter.Handler && Item.Handler !== Filter.Handler) continue;
                Item.Remove(true);
            }
        }
        return this;
    }

    Destroy() { return this.Off(); }

    Emit(...Args) {
        if (!this.#IsTargetForm(Args)) {
            const [Type, Detail] = Args;
            return Remote.Bus.dispatchEvent(new CustomEvent(Type, { detail: Detail, cancelable: true }));
        }
        const [Target, Type, Detail, Opts = {}] = Args;
        let Result = true;
        for (const Current of Remote.Resolve(Target)) {
            const Event = new CustomEvent(Remote.Name(Type), { detail: Detail, bubbles: Opts.Bubbles ?? true, cancelable: true });
            Result = Current.dispatchEvent(Event) && Result;
        }
        return Result;
    }

    Wait(...Args) {
        const [Target, Type, Opts = {}] = this.#IsTargetForm(Args) ? Args : [Remote.Bus, Args[0], Args[1]];
        return new Promise((Resolve, Reject) => {
            let Timer;
            const Sub = this.On(Target, Type, Event => {
                clearTimeout(Timer);
                Resolve(Event);
            }, { ...Opts, Once: true });
            if (Opts.Timeout) {
                Timer = setTimeout(() => {
                    Sub.Off();
                    Reject(new Error(`Timed out waiting for ${Type}`));
                }, Opts.Timeout);
            }
        });
    }

    Key(Combo, Handler, Opts = {}) {
        const Texts = Array.isArray(Combo) ? Combo : String(Combo).split(/,(?=\s*\S)/);
        const Combos = Texts.map(Text => Remote.#ParseCombo(Text.trim()));
        const Find = Event => Combos.find(Item =>
            !!Event.key &&
            Event.key.toLowerCase() === Item.Key &&
            Event.ctrlKey === Item.Ctrl &&
            Event.altKey === Item.Alt &&
            Event.metaKey === Item.Meta &&
            (Item.IgnoreShift || Event.shiftKey === Item.Shift)
        );
        return this.On(Opts.Target ?? document, "Keydown", Handler, {
            ...Opts,
            Prevent: Opts.Prevent ?? true,
            Filter: Event => {
                const Found = Find(Event);
                if (!Found) return false;
                if (!Opts.Repeat && Event.repeat) return false;
                if (!Opts.Typing && !(Found.Ctrl || Found.Alt || Found.Meta) && Remote.#Editable(Event.target)) return false;
                return Opts.Filter ? Opts.Filter(Event) : true;
            }
        });
    }

    Outside(Target, Handler, Opts = {}) {
        return this.On(document, Opts.Type ?? "PointerDown", Handler, {
            ...Opts,
            Filter: Event => !Remote.Resolve(Target).some(Item => Item.contains?.(Event.target))
        });
    }

    Ready(Fn) {
        const Done = document.readyState !== "loading"
            ? Promise.resolve()
            : new Promise(Resolve => document.addEventListener("DOMContentLoaded", Resolve, { once: true }));
        return Fn ? Done.then(Fn) : Done;
    }
};