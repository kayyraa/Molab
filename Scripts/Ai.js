const Prefix = "AQ"
const Suffix = "Ab8RN6I9Yq1qcjkK7kz3VZyC9LbhA6WRfgJb1t6BVrcYPYq7-w"
const ApiKey = `${Prefix}.${Suffix}`

globalThis.Ai = class Ai {
    EndpointBase = "https://generativelanguage.googleapis.com/v1beta/models"
    FastModels = [
        "gemini-4-hydrogen",
        "gemini-3.5-flash-lite",
        "gemini-3.8-flash",
        "gemini-4-neon"
    ]
    ReportModels = [
        "gemini-4-carbon",
        "gemini-4-neon",
        "gemini-4-hydrogen",
        "gemini-3.8-flash"
    ]
    ReactionStorageKey = "MolabAiReactionsV3"
    SvgStorageKey = "MolabSvgDrawingsV1"
    ReactionCache = new Map()
    PendingReactions = new Map()
    ReportCache = new Map()
    PendingReports = new Map()
    SvgDrawingCache = new Map()
    PendingSvg = new Map()
    RegisteredSignatures = new Set()
    PreloadRunning = false

    constructor() {
        this.#LoadReactionCache()
        this.#LoadSvgCache()
    }

    #ValidChemMap() {
        const MapObj = new Map()
        for (const Item of globalThis.Chemicals ?? []) {
            if (Item.Key) MapObj.set(Item.Key, Item)
        }
        return MapObj
    }

    #RecipeSignature(Reactants) {
        return [...Reactants]
            .map(R => R.Key || R.Ion || "")
            .filter(Boolean)
            .sort()
            .join("+")
    }

    #EnsureBuiltinSignatures() {
        if (this.RegisteredSignatures.size > 0 || !globalThis.Recipes) return
        for (const R of globalThis.Recipes) {
            const Sig = this.#RecipeSignature(R.Reactants ?? [])
            if (Sig) this.RegisteredSignatures.add(Sig)
        }
    }

    RegisterAiRecipes(List) {
        if (!Array.isArray(List) || !globalThis.Recipes) return
        this.#EnsureBuiltinSignatures()
        const ValidChems = this.#ValidChemMap()
        for (const Entry of List) {
            const Sim = Entry?.Sim
            if (!Sim || !Array.isArray(Sim.Reactants) || Sim.Reactants.length === 0) continue
            const CleanReactants = []
            let Valid = true
            for (const R of Sim.Reactants) {
                const RKey = String(R?.Key ?? "")
                const RIon = R?.Ion ? String(R.Ion) : ""
                if (RIon) {
                    CleanReactants.push({ Ion: RIon, Amt: Math.max(0.1, Math.min(4, Number(R?.Amt) || 1)) })
                    continue
                }
                if (!ValidChems.has(RKey)) {
                    Valid = false
                    break
                }
                CleanReactants.push({ Key: RKey, Amt: Math.max(0.1, Math.min(4, Number(R?.Amt) || 1)) })
            }
            if (!Valid || CleanReactants.length === 0) continue
            const Sig = this.#RecipeSignature(CleanReactants)
            if (!Sig || this.RegisteredSignatures.has(Sig)) continue

            const CleanProducts = []
            for (const P of Sim.Products ?? []) {
                if (P?.Precipitate) {
                    const Col = Array.isArray(P.Precipitate.Color) && P.Precipitate.Color.length === 3
                        ? P.Precipitate.Color.map(V => Math.max(0, Math.min(1, Number(V) || 0.8)))
                        : [0.9, 0.9, 0.9]
                    CleanProducts.push({
                        Precipitate: {
                            Formula: String(P.Precipitate.Formula || "Product"),
                            Color: Col
                        },
                        Ratio: Math.max(0.2, Math.min(4, Number(P?.Ratio) || 1))
                    })
                    continue
                }
                if (P?.Ion) {
                    CleanProducts.push({
                        Ion: String(P.Ion),
                        Ratio: Math.max(0.1, Math.min(4, Number(P?.Ratio) || 1))
                    })
                    continue
                }
                const PKey = String(P?.Key ?? "")
                if (ValidChems.has(PKey)) {
                    CleanProducts.push({ Key: PKey, Ratio: Math.max(0.2, Math.min(4, Number(P?.Ratio) || 1)) })
                }
            }
            if (Sim.Precipitate && Sim.Precipitate.Formula) {
                const Col = Array.isArray(Sim.Precipitate.Color) && Sim.Precipitate.Color.length === 3
                    ? Sim.Precipitate.Color.map(V => Math.max(0, Math.min(1, Number(V) || 0.8)))
                    : [0.92, 0.92, 0.92]
                CleanProducts.push({
                    Precipitate: {
                        Formula: String(Sim.Precipitate.Formula),
                        Color: Col
                    },
                    Ratio: 1.2
                })
            }

            if (CleanReactants.length === 1 && !(Number(Sim.MinTemp) > 40) && !Sim.Ignite) continue

            const NeedsWater = CleanReactants.some(R => R.Key && ValidChems.get(R.Key)?.State === "Particle")
                && !CleanReactants.some(R => R.Key && ValidChems.get(R.Key)?.State === "Liquid")
                && !Sim.MinTemp
                && !Sim.Ignite

            const Built = {
                Name: Entry.Type || "Reaction",
                Equation: Entry.Equation,
                Note: Entry.Note || "",
                Reactants: CleanReactants,
                Products: CleanProducts,
                MinTemp: Sim.MinTemp != null && Number(Sim.MinTemp) > 0 ? Number(Sim.MinTemp) : undefined,
                MaxTemp: Sim.MaxTemp != null && Number(Sim.MaxTemp) > 0 ? Number(Sim.MaxTemp) : undefined,
                Wet: Sim.Wet !== undefined ? !!Sim.Wet : NeedsWater,
                Ignite: !!Sim.Ignite,
                Rate: Math.max(0.8, Math.min(12, Number(Sim.Rate) || 3.0)),
                Heat: Number(Sim.Heat) || 2,
                HeatCap: Number(Sim.HeatCap) || 280,
                Fizz: Number(Sim.Fizz) || 0,
                Flame: Number(Sim.Flame) || 0,
                Blue: !!Sim.Blue,
                IsAiGenerated: true
            }
            globalThis.Recipes.push(Built)
            this.RegisteredSignatures.add(Sig)
        }
    }

    #LoadReactionCache() {
        try {
            const Raw = localStorage.getItem(this.ReactionStorageKey)
            if (!Raw) return
            const Data = JSON.parse(Raw)
            if (!Data || typeof Data !== "object") return
            for (const ChemKey of Object.keys(Data)) {
                const Entry = Data[ChemKey]
                if (Array.isArray(Entry) && Entry.length) {
                    this.ReactionCache.set(ChemKey, Entry)
                    this.RegisterAiRecipes(Entry)
                }
            }
        } catch {}
    }

    #SaveReactionCache() {
        try {
            const Obj = {}
            for (const [ChemKey, List] of this.ReactionCache.entries()) {
                Obj[ChemKey] = List
            }
            localStorage.setItem(this.ReactionStorageKey, JSON.stringify(Obj))
        } catch {}
    }

    #LoadSvgCache() {
        try {
            const Raw = localStorage.getItem(this.SvgStorageKey)
            if (!Raw) return
            const Data = JSON.parse(Raw)
            if (!Data || typeof Data !== "object") return
            for (const KeyName of Object.keys(Data)) {
                this.SvgDrawingCache.set(KeyName, Data[KeyName])
            }
        } catch {}
    }

    #SaveSvgCache() {
        try {
            const Obj = {}
            for (const [KeyName, SvgStr] of this.SvgDrawingCache.entries()) {
                Obj[KeyName] = SvgStr
            }
            localStorage.setItem(this.SvgStorageKey, JSON.stringify(Obj))
        } catch {}
    }

    #ExtractJson(Text) {
        if (!Text || typeof Text !== "string") return null
        let Clean = Text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim()
        const FenceMatch = Clean.match(/```(?:json)?\s*([\s\S]*?)```/i)
        if (FenceMatch) Clean = FenceMatch[1].trim()
        try {
            return JSON.parse(Clean)
        } catch {}
        const Start = Clean.indexOf("{")
        const End = Clean.lastIndexOf("}")
        if (Start !== -1 && End > Start) {
            try {
                return JSON.parse(Clean.slice(Start, End + 1))
            } catch {}
        }
        return null
    }

    #ExtractGeminiText(Data) {
        const Parts = Data?.candidates?.[0]?.content?.parts
        if (!Array.isArray(Parts)) return ""
        return Parts.map(P => (typeof P?.text === "string" ? P.text : "")).join("")
    }

    async RequestJson(Models, SystemPrompt, UserPrompt, MaxTokens = 2048, Temp = 0.25) {
        let LastError = null
        for (const ModelId of Models) {
            const Controller = typeof AbortController !== "undefined" ? new AbortController() : null
            const Timer = Controller ? setTimeout(() => Controller.abort(), 24000) : null
            try {
                const Url = `${this.EndpointBase}/${encodeURIComponent(ModelId)}:generateContent`
                const Body = {
                    systemInstruction: {
                        parts: [{ text: SystemPrompt }]
                    },
                    contents: [
                        {
                            role: "user",
                            parts: [{ text: UserPrompt }]
                        }
                    ],
                    generationConfig: {
                        temperature: Temp,
                        maxOutputTokens: MaxTokens,
                        responseMimeType: "application/json"
                    }
                }

                const Response = await fetch(Url, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "x-goog-api-key": ApiKey
                    },
                    body: JSON.stringify(Body),
                    signal: Controller?.signal
                })

                if (Timer) clearTimeout(Timer)

                if (!Response.ok) {
                    LastError = new Error(`HTTP ${Response.status}`)
                    continue
                }

                const Data = await Response.json()
                const Content = this.#ExtractGeminiText(Data)
                const Parsed = this.#ExtractJson(Content)
                if (Parsed && typeof Parsed === "object") {
                    return { Data: Parsed, Model: ModelId }
                }
            } catch (Err) {
                if (Timer) clearTimeout(Timer)
                LastError = Err
            }
        }
        throw LastError ?? new Error("Request failed")
    }

    FormatFormulaString(Chem) {
        if (!Chem?.Formula?.length) return Chem?.Name ?? ""
        const SubMap = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" }
        return Chem.Formula.map(Part => {
            const Match = Part.match(/^([A-Za-z()]+)-(\d+)$/)
            if (!Match) return Part
            const Subs = [...Match[2]].map(Ch => SubMap[Ch] ?? Ch).join("")
            return `${Match[1]}${Subs}`
        }).join("")
    }

    GetRecipeReactions(Chem) {
        const Out = []
        if (!Chem?.Key) return Out
        for (const Recipe of globalThis.Recipes ?? []) {
            const Involved = (Recipe.Reactants ?? []).some(R => R.Key === Chem.Key)
                || (Recipe.Products ?? []).some(P => P.Key === Chem.Key)
                || (Recipe.Catalysts ?? []).some(C => C.Key === Chem.Key)
            if (!Involved) continue
            Out.push({
                Equation: Recipe.Equation,
                Type: Recipe.Name || "Reaction",
                Note: Recipe.Note ?? ""
            })
        }
        return Out
    }

    GetCachedReactions(ChemKey) {
        return this.ReactionCache.get(ChemKey) ?? null
    }

    #BuildCatalogString() {
        return (globalThis.Chemicals ?? [])
            .map(C => `${C.Key}:${C.Name}(${this.FormatFormulaString(C)},${C.State === "Particle" ? "Solid" : C.State})`)
            .join("; ")
    }

    #SanitizeReactionList(RawList) {
        const CleanList = []
        for (const Entry of RawList ?? []) {
            const Eq = String(Entry?.Equation ?? Entry?.equation ?? "").trim()
            if (!Eq) continue
            CleanList.push({
                Equation: Eq,
                Type: String(Entry?.Type ?? Entry?.type ?? "Reaction").trim(),
                Note: String(Entry?.Note ?? Entry?.note ?? "").trim(),
                Sim: Entry?.Sim ?? Entry?.sim ?? null
            })
            if (CleanList.length >= 6) break
        }
        return CleanList
    }

    async FetchChemicalBatch(ChemList) {
        const Targets = ChemList.filter(C => C && !this.ReactionCache.has(C.Key || C.Name))
        if (!Targets.length) return

        const Catalog = this.#BuildCatalogString()
        const TargetListStr = Targets
            .map(C => `- Key="${C.Key || C.Name}", Name="${C.Name}", Formula="${this.FormatFormulaString(C)}"`)
            .join("\n")

        const SystemPrompt = [
            "You are a rigorous analytical chemistry engine for a desktop laboratory sandbox.",
            "For EACH target chemical Key requested, generate 3 to 5 realistic, stoichiometrically balanced chemical reactions that can actually be conducted using reagents from the Available Lab Catalog.",
            "Every reactant Key in Sim.Reactants MUST exactly match a Key from the Available Lab Catalog.",
            "If a reaction produces a precipitate not in the catalog, set Sim.Precipitate: {\"Formula\":\"...\",\"Color\":[R,G,B]} using normalized RGB values 0..1.",
            "If a reaction requires water as solvent, set Sim.Wet=true.",
            "If a reaction requires heating, specify Sim.MinTemp in Celsius. If it requires direct flame or match ignition, set Sim.Ignite=true.",
            "Use Unicode subscripts (₂, ₃, ₄) and reaction symbols (↑, ↓, →) in the Equation field.",
            "Return ONLY valid JSON matching this schema: {\"Items\":{\"ChemKey\":[{\"Equation\":\"...\",\"Type\":\"...\",\"Note\":\"...\",\"Sim\":{\"Reactants\":[{\"Key\":\"...\",\"Amt\":1}],\"Products\":[{\"Key\":\"...\",\"Ratio\":1}],\"Precipitate\":null,\"Wet\":false,\"MinTemp\":0,\"Ignite\":false,\"Fizz\":0,\"Flame\":0,\"Heat\":2}}]}}"
        ].join(" ")

        const UserPrompt = [
            `Available Lab Catalog: ${Catalog}`,
            "Generate runnable example reactions for these target chemicals:",
            TargetListStr
        ].join("\n\n")

        try {
            const { Data } = await this.RequestJson(this.FastModels, SystemPrompt, UserPrompt, 3800, 0.2)
            const Items = Data?.Items ?? Data?.items ?? {}
            let Changed = false
            for (const Chem of Targets) {
                const K = Chem.Key || Chem.Name
                const RawList = Items[K] ?? Items[Chem.Name]
                const CleanList = this.#SanitizeReactionList(RawList)
                if (CleanList.length > 0) {
                    this.ReactionCache.set(K, CleanList)
                    this.RegisterAiRecipes(CleanList)
                    Changed = true
                }
            }
            if (Changed) this.#SaveReactionCache()
        } catch {}
    }

    async GetChemicalReactions(Chem, ForceRefresh = false) {
        if (!Chem) return []
        const CacheKey = Chem.Key || Chem.Name
        if (!ForceRefresh && this.ReactionCache.has(CacheKey)) {
            return this.ReactionCache.get(CacheKey)
        }
        if (!ForceRefresh && this.PendingReactions.has(CacheKey)) {
            return this.PendingReactions.get(CacheKey)
        }

        const Work = (async () => {
            if (ForceRefresh) this.ReactionCache.delete(CacheKey)
            await this.FetchChemicalBatch([Chem])
            const Cached = this.ReactionCache.get(CacheKey)
            if (Cached && Cached.length > 0) return Cached
            return this.GetRecipeReactions(Chem)
        })()

        this.PendingReactions.set(CacheKey, Work)
        try {
            return await Work
        } finally {
            this.PendingReactions.delete(CacheKey)
        }
    }

    async PreloadChemicals(ChemList) {
        if (this.PreloadRunning) return
        this.PreloadRunning = true
        try {
            const Missing = (ChemList ?? []).filter(C => C && !this.ReactionCache.has(C.Key || C.Name))
            const BatchSize = 5
            for (let I = 0; I < Missing.length; I += BatchSize) {
                const Slice = Missing.slice(I, I + BatchSize)
                await this.FetchChemicalBatch(Slice)
                if (I + BatchSize < Missing.length) {
                    await new Promise(Resolve => setTimeout(Resolve, 320))
                }
            }
        } finally {
            this.PreloadRunning = false
        }
    }

    StartBackgroundPreload(PriorityKeys = []) {
        const All = globalThis.Chemicals ?? []
        const PrioritySet = new Set(PriorityKeys)
        const Ordered = [
            ...All.filter(C => PrioritySet.has(C.Key)),
            ...All.filter(C => !PrioritySet.has(C.Key))
        ]
        this.PreloadChemicals(Ordered)
    }

    #GenerateProceduralSvg(AssetName, Category, Data) {
        const WrapSvg = Inner => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">${Inner}</svg>`
        )

        if (Category === "Chemical") {
            const Col = Data?.Color ?? [0.72, 0.85, 0.98]
            const R = Math.round(Col[0] * 255)
            const G = Math.round(Col[1] * 255)
            const B = Math.round(Col[2] * 255)
            const IsLiquid = Data?.State === "Liquid"
            const IsGas = Data?.State === "Gas"
            const FillY = IsGas ? 16 : IsLiquid ? 26 : 28
            const FillH = 54 - FillY
            const FormulaStr = this.FormatFormulaString(Data)

            const Inner = `
              <rect x="22" y="8" width="20" height="6" rx="2" fill="rgba(255,255,255,0.85)" stroke="#ffffff" stroke-width="1.5"/>
              <path d="M22 14 L22 19 C22 22 14 26 14 32 L14 53 C14 57 17 60 21 60 L43 60 C47 60 50 57 50 53 L50 32 C50 26 42 22 42 19 L42 14 Z" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.9)" stroke-width="1.8" stroke-linejoin="round"/>
              <path d="M16 ${FillY} L48 ${FillY} L48 52 C48 55 45 58 42 58 L22 58 C19 58 16 55 16 52 Z" fill="rgb(${R},${G},${B})" opacity="${IsGas ? 0.35 : 0.85}"/>
              <path d="M18 20 L18 54" stroke="rgba(255,255,255,0.45)" stroke-width="1.2" stroke-linecap="round"/>
              <text x="32" y="44" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="bold" font-family="monospace">${FormulaStr.slice(0, 5)}</text>
            `
            return WrapSvg(Inner)
        }

        if (AssetName.includes("Separatory")) {
            const Inner = `
              <rect x="28" y="4" width="8" height="4" rx="1.5" fill="#ffffff"/>
              <path d="M29 8 L29 14 C29 16 20 22 20 32 C20 40 29 48 29 52 L29 58 L35 58 L35 52 C35 48 44 40 44 32 C44 22 35 16 35 14 L35 8 Z" fill="rgba(255,255,255,0.14)" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
              <rect x="26" y="51" width="12" height="3" rx="1.5" fill="#ef4444"/>
              <circle cx="32" cy="52.5" r="3.2" fill="#ffffff"/>
            `
            return WrapSvg(Inner)
        }

        if (AssetName.includes("Beaker")) {
            const Inner = `
              <path d="M14 10 L14 52 C14 56 17 59 21 59 L43 59 C47 59 50 56 50 52 L50 10 L12 10" fill="rgba(255,255,255,0.12)" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
              <path d="M12 10 L16 10" stroke="#ffffff" stroke-width="2"/>
              <path d="M18 24 L24 24 M18 34 L28 34 M18 44 L24 44" stroke="rgba(255,255,255,0.7)" stroke-width="1.4"/>
            `
            return WrapSvg(Inner)
        }

        if (AssetName.includes("Flask") || AssetName.includes("Erlenmeyer")) {
            const Inner = `
              <path d="M28 8 L28 20 L16 48 C14 52 17 57 22 57 L42 57 C47 57 50 52 48 48 L36 20 L36 8 Z" fill="rgba(255,255,255,0.12)" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
              <rect x="26" y="6" width="12" height="3" rx="1" fill="#ffffff"/>
            `
            return WrapSvg(Inner)
        }

        if (AssetName.includes("Test Tube") || AssetName.includes("Tube")) {
            const Inner = `
              <path d="M26 8 L26 48 C26 53 38 53 38 48 L38 8 Z" fill="rgba(255,255,255,0.12)" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
              <ellipse cx="32" cy="8" rx="6" ry="2" stroke="#ffffff" stroke-width="1.5"/>
            `
            return WrapSvg(Inner)
        }

        if (AssetName.includes("Stand")) {
            const Inner = `
              <rect x="12" y="52" width="40" height="6" rx="2" fill="#475569" stroke="#ffffff" stroke-width="1.5"/>
              <line x1="20" y1="52" x2="20" y2="10" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
              <ellipse cx="34" cy="24" rx="14" ry="4" fill="none" stroke="#ffffff" stroke-width="2"/>
              <line x1="20" y1="24" x2="26" y2="24" stroke="#ffffff" stroke-width="2.2"/>
            `
            return WrapSvg(Inner)
        }

        if (AssetName.includes("Burner")) {
            const Inner = `
              <ellipse cx="32" cy="54" rx="18" ry="5" fill="#475569" stroke="#ffffff" stroke-width="1.5"/>
              <rect x="28" y="32" width="8" height="20" fill="#94a3b8" stroke="#ffffff" stroke-width="1.5"/>
              <path d="M32 12 C28 20 27 26 32 30 C37 26 36 20 32 12 Z" fill="#38bdf8" stroke="#bae6fd" stroke-width="1.2"/>
              <path d="M32 18 C30 22 29 25 32 28 C35 25 34 22 32 18 Z" fill="#fde047"/>
            `
            return WrapSvg(Inner)
        }

        const GenericInner = `
          <circle cx="32" cy="32" r="22" fill="rgba(255,255,255,0.15)" stroke="#ffffff" stroke-width="2"/>
          <text x="32" y="36" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="bold" font-family="monospace">${AssetName.slice(0, 3)}</text>
        `
        return WrapSvg(GenericInner)
    }

    async GetSvgDrawing(AssetName, Category = "Chemical", Data = null) {
        if (!AssetName) return ""
        if (this.SvgDrawingCache.has(AssetName)) {
            return this.SvgDrawingCache.get(AssetName)
        }

        const Procedural = this.#GenerateProceduralSvg(AssetName, Category, Data)
        this.SvgDrawingCache.set(AssetName, Procedural)
        this.#SaveSvgCache()

        if (this.PendingSvg.has(AssetName)) {
            return this.PendingSvg.get(AssetName)
        }

        const Work = (async () => {
            const SystemPrompt = [
                "You are an SVG illustration generator for laboratory apparatus and chemistry reagents.",
                "Return ONLY a clean, valid JSON object matching: {\"Svg\": \"<path d='...' fill='...' stroke='...' stroke-width='...'/>\"}",
                "The path or elements must fit within a 64x64 viewBox (0 0 64 64) with white or light clean strokes.",
                "Do NOT output markdown fences or explanatory text. Just valid JSON."
            ].join(" ")

            const UserPrompt = `Generate a modern, clean vector SVG icon for this lab item: Name="${AssetName}", Category="${Category}".`

            try {
                const { Data: JsonData } = await this.RequestJson(this.FastModels, SystemPrompt, UserPrompt, 800, 0.2)
                const SvgBody = JsonData?.Svg ?? JsonData?.svg
                if (typeof SvgBody === "string" && SvgBody.includes("<") && SvgBody.includes(">")) {
                    const FullSvg = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
                        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">${SvgBody}</svg>`
                    )
                    this.SvgDrawingCache.set(AssetName, FullSvg)
                    this.#SaveSvgCache()
                    return FullSvg
                }
            } catch {}
            return Procedural
        })()

        this.PendingSvg.set(AssetName, Work)
        try {
            return await Work
        } finally {
            this.PendingSvg.delete(AssetName)
        }
    }

    BuildSnapshotFingerprint(Snapshot) {
        const Hist = (Snapshot.History ?? []).join("|")
        const Vess = (Snapshot.Vessels ?? [])
            .map(V => `${V.Name}:${Math.round(V.Temp)}:${V.Sealed}:${V.HasBalloon}:${(V.Contents ?? []).map(C => `${C.Formula}:${C.Amount.toFixed(1)}`).join(",")}`)
            .join(";")
        const Sols = (Snapshot.SolidObjects ?? [])
            .map(S => `${S.Name}:${S.Shape}:${Math.round(S.Temp)}:${S.MassGrams.toFixed(1)}:${S.Submerged}`)
            .join(";")
        return `${Snapshot.AmbientTemp}|${Snapshot.AirComposition}|${Hist}|${Vess}|${Sols}`
    }

    BuildFallbackReport(Snapshot) {
        const HasReactions = (Snapshot.History?.length ?? 0) > 0
        const VesselCount = Snapshot.Vessels?.length ?? 0
        const SolidCount = Snapshot.SolidObjects?.length ?? 0
        return {
            Title: HasReactions
                ? "Quantitative Benchtop Chemical Synthesis & Observation Report"
                : "Benchtop Apparatus & Reagent Baseline Inspection",
            Abstract: HasReactions
                ? `This laboratory session documented ${Snapshot.History.length} distinct chemical transformation(s) across ${VesselCount} vessel(s) and ${SolidCount} solid specimen(s) under ${Snapshot.AirComposition} atmospheric conditions at ${Snapshot.AmbientTemp}°C ambient temperature.`
                : `No active chemical transformations were recorded during this cycle. ${VesselCount} laboratory vessel(s) and ${SolidCount} solid specimen(s) are currently staged under ${Snapshot.AirComposition} air at ${Snapshot.AmbientTemp}°C.`,
            Observations: [
                `Ambient laboratory environment maintained at ${Snapshot.AmbientTemp}°C under ${Snapshot.AirComposition} atmosphere (1.00 atm baseline).`,
                ...(Snapshot.Vessels ?? []).slice(0, 4).map(V =>
                    `${V.Name} at ${Math.round(V.Temp)}°C (${V.Pressure.toFixed(2)} atm, ${V.HasBalloon ? `balloon attached: ${Math.round(V.BalloonVolume)} mL` : V.Sealed ? "stopper-sealed" : "open vessel"}) containing ${V.Contents.length ? V.Contents.map(C => `${C.Formula} (${C.Amount.toFixed(1)} mL)`).join(", ") : "no reagents"}.`
                )
            ],
            ReactionAnalyses: (Snapshot.History ?? []).map(Eq => ({
                Equation: Eq,
                Type: "Observed Process",
                Mechanism: "Recorded dynamically by the benchtop thermodynamic and stoichiometry solver.",
                Thermodynamics: "Monitored in real time across vessel temperature and pressure states."
            })),
            SafetyNotes: [
                "Wear splash-resistant chemical goggles and protective nitrile gloves when handling strong mineral acids, caustic bases, oxidizers, or alkali metals.",
                "Avoid heating sealed glassware without adequate pressure relief or gas transfer lines to eliminate explosion hazard.",
                "Ensure halogen vapors, nitrogen dioxide, and hydrogen sulfide evolutions are carried out under gas catchers or balloons."
            ],
            NextExperiments: [
                {
                    Title: "Acid-Metal Hydrogen Gas Capture",
                    Reagents: "Zinc or Iron Rod + Hydrochloric Acid + Latex Balloon",
                    ExpectedOutcome: "Hydrogen gas evolution inflates the attached balloon cleanly while corroding the submerged metal specimen."
                },
                {
                    Title: "Copper Displacement Plating",
                    Reagents: "Iron Rod + Copper(II) Sulfate Solution",
                    ExpectedOutcome: "Metallic copper plates directly onto the submerged iron rod while the solution shifts from blue to pale green."
                },
                {
                    Title: "Ammonium Dichromate Decomposition",
                    Reagents: "Ammonium Dichromate + Bunsen Burner",
                    ExpectedOutcome: "Thermal decomposition above 175°C yielding dark green Cr₂O₃, nitrogen gas, and steam."
                }
            ],
            Conclusion: HasReactions
                ? "Experimental runs confirm expected stoichiometric product formation, phase transitions, and thermodynamic responses under simulated laboratory benchtop conditions."
                : "Benchtop glassware and reagents are initialized and ready for experimental synthesis runs."
        }
    }

    async GenerateLabReportAnalysis(Snapshot, ForceRefresh = false) {
        const Fingerprint = this.BuildSnapshotFingerprint(Snapshot)
        if (!ForceRefresh && this.ReportCache.has(Fingerprint)) {
            return this.ReportCache.get(Fingerprint)
        }
        if (!ForceRefresh && this.PendingReports.has(Fingerprint)) {
            return this.PendingReports.get(Fingerprint)
        }

        const Work = (async () => {
            const SystemPrompt = [
                "You are a university analytical chemist writing a concise, rigorous, publication-grade laboratory report analysis.",
                "Analyze the actual experimental data provided from the benchtop laboratory session.",
                "Provide detailed stoichiometric mechanisms, observed thermal and pressure dynamics, chemical kinetics, safety notes, and concrete follow-up experiments.",
                "Use clean Unicode chemical formulas and subscripts (₂, ₃, ₄, ↑, ↓, →).",
                "Return ONLY valid JSON matching this exact structure:",
                "{",
                "\"Title\": \"Specific scientific title for this session\",",
                "\"Abstract\": \"2 to 3 sentence formal scientific summary\",",
                "\"Observations\": [\"observation 1\", \"observation 2\"],",
                "\"ReactionAnalyses\": [{\"Equation\": \"...\", \"Type\": \"...\", \"Mechanism\": \"...\", \"Thermodynamics\": \"...\"}],",
                "\"SafetyNotes\": [\"safety note 1\", \"safety note 2\"],",
                "\"NextExperiments\": [{\"Title\": \"...\", \"Reagents\": \"...\", \"ExpectedOutcome\": \"...\"}],",
                "\"Conclusion\": \"2 sentence formal scientific conclusion\"",
                "}"
            ].join(" ")

            const UserPrompt = JSON.stringify({
                Environment: {
                    AmbientTemperatureC: Snapshot.AmbientTemp,
                    AirComposition: Snapshot.AirComposition,
                    BaselinePressureAtm: 1.0
                },
                RecordedEquations: Snapshot.History,
                Vessels: Snapshot.Vessels,
                SolidSpecimens: Snapshot.SolidObjects,
                AvailableLabCatalog: this.#BuildCatalogString()
            })

            try {
                const { Data } = await this.RequestJson(this.ReportModels, SystemPrompt, UserPrompt, 2600, 0.25)
                const Normalized = {
                    Title: String(Data.Title ?? Data.title ?? "Laboratory Experiment Analysis"),
                    Abstract: String(Data.Abstract ?? Data.abstract ?? ""),
                    Observations: Array.isArray(Data.Observations ?? Data.observations) ? (Data.Observations ?? Data.observations).map(String) : [],
                    ReactionAnalyses: Array.isArray(Data.ReactionAnalyses ?? Data.reactionAnalyses)
                        ? (Data.ReactionAnalyses ?? Data.reactionAnalyses).map(Item => ({
                            Equation: String(Item.Equation ?? Item.equation ?? ""),
                            Type: String(Item.Type ?? Item.type ?? "Chemical Reaction"),
                            Mechanism: String(Item.Mechanism ?? Item.mechanism ?? ""),
                            Thermodynamics: String(Item.Thermodynamics ?? Item.thermodynamics ?? "")
                        }))
                        : [],
                    SafetyNotes: Array.isArray(Data.SafetyNotes ?? Data.safetyNotes) ? (Data.SafetyNotes ?? Data.safetyNotes).map(String) : [],
                    NextExperiments: Array.isArray(Data.NextExperiments ?? Data.nextExperiments)
                        ? (Data.NextExperiments ?? Data.nextExperiments).map(Item => ({
                            Title: String(Item.Title ?? Item.title ?? ""),
                            Reagents: String(Item.Reagents ?? Item.reagents ?? ""),
                            ExpectedOutcome: String(Item.ExpectedOutcome ?? Item.expectedOutcome ?? "")
                        }))
                        : [],
                    Conclusion: String(Data.Conclusion ?? Data.conclusion ?? "")
                }
                this.ReportCache.set(Fingerprint, Normalized)
                return Normalized
            } catch {
                return this.BuildFallbackReport(Snapshot)
            }
        })()

        this.PendingReports.set(Fingerprint, Work)
        try {
            return await Work
        } finally {
            this.PendingReports.delete(Fingerprint)
        }
    }
}

globalThis.LabAi = new globalThis.Ai()