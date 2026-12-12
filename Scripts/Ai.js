const Prefix = "AQ"
const Suffix = "Ab8RN6I9Yq1qcjkK7kz3VZyC9LbhA6WRfgJb1t6BVrcYPYq7-w"
const ApiKey = `${Prefix}.${Suffix}`

globalThis.Ai = class Ai {
    EndpointBase = "https://generativelanguage.googleapis.com/v1beta/models"
    FastModels = [
        "gemini-3.5-flash",
        "gemini-4-hydrogen",
        "gemini-3.5-flash-lite",
        "gemini-3.8-flash",
        "gemini-4-neon"
    ]
    ReportModels = [
        "gemini-3.5-flash",
        "gemini-4-hydrogen",
        "gemini-3.5-flash-lite",
        "gemini-3.8-flash",
        "gemini-4-neon"
    ]
    ReactionStorageKey = "MolabAiReactionsV4"
    SvgStorageKey = "MolabSvgDrawingsV1"
    ReactionCache = new Map()
    PendingReactions = new Map()
    ReportCache = new Map()
    PendingReports = new Map()
    SvgDrawingCache = new Map()
    PendingSvg = new Map()
    RegisteredSignatures = new Set()
    ModelCooldowns = new Map()
    PendingBatchQueue = []
    BatchTimer = null
    BatchDebounceMs = 450
    MaxBatchSize = 8
    PreloadRunning = false
    PriorityQueueTail = Promise.resolve()
    BackgroundQueueTail = Promise.resolve()
    LastRequestTime = 0
    MinRequestGapMs = 1350

    constructor() {
        this.#LoadReactionCache()
        this.#LoadSvgCache()
    }

    #EnqueueRequest(TaskFn, IsBackground = false) {
        const RunTask = async () => {
            if (IsBackground) {
                await this.PriorityQueueTail
            }
            const Now = Date.now()
            const Elapsed = Now - this.LastRequestTime
            if (Elapsed < this.MinRequestGapMs) {
                await new Promise(Resolve => setTimeout(Resolve, this.MinRequestGapMs - Elapsed))
            }
            this.LastRequestTime = Date.now()
            return TaskFn()
        }

        if (IsBackground) {
            const NextBg = this.BackgroundQueueTail.then(RunTask, RunTask)
            this.BackgroundQueueTail = NextBg.catch(() => {})
            return NextBg
        }

        const NextPriority = this.PriorityQueueTail.then(RunTask, RunTask)
        this.PriorityQueueTail = NextPriority.catch(() => {})
        return NextPriority
    }

    #IsModelCoolingDown(ModelId) {
        const Until = this.ModelCooldowns.get(ModelId) ?? 0
        if (Date.now() < Until) return true
        if (Until > 0) this.ModelCooldowns.delete(ModelId)
        return false
    }

    #SetModelCooldown(ModelId, DurationMs) {
        const SafeMs = Math.max(5000, Math.min(120000, Number(DurationMs) || 20000))
        this.ModelCooldowns.set(ModelId, Date.now() + SafeMs)
    }

    #ParseRetryAfterMs(Response) {
        const HeaderVal = Response?.headers?.get?.("retry-after")
        if (!HeaderVal) return 0
        const Seconds = Number(HeaderVal)
        if (!Number.isNaN(Seconds) && Seconds > 0) {
            return Math.min(15000, Math.round(Seconds * 1000))
        }
        const TargetDate = Date.parse(HeaderVal)
        if (!Number.isNaN(TargetDate)) {
            return Math.max(0, Math.min(15000, TargetDate - Date.now()))
        }
        return 0
    }

    #ComputeBackoffMs(AttemptIndex, RetryAfterMs = 0) {
        const BaseDelay = Math.min(8000, 1400 * Math.pow(2, AttemptIndex))
        const Jitter = Math.floor(Math.random() * 500)
        return Math.max(BaseDelay + Jitter, RetryAfterMs)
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
                CleanReactants.push({ Key: RKey, Amt: Math.max(0.1, Math.min(4, Number(R?.Amt) || 1)), Air: !!R?.Air && RKey === "O2" })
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
                Catalysts: Array.isArray(Sim.Catalysts)
                    ? Sim.Catalysts.map(C => C?.Ion
                        ? { Ion: String(C.Ion), Min: Math.max(0.05, Math.min(2, Number(C.Min) || 0.4)) }
                        : ValidChems.has(String(C?.Key ?? ""))
                            ? { Key: String(C.Key), Min: Math.max(0.05, Math.min(2, Number(C.Min) || 0.1)) }
                            : null).filter(Boolean)
                    : undefined,
                Power: Number(Sim.Power) > 0 ? Math.min(2, Number(Sim.Power)) : undefined,
                Smoke: Array.isArray(Sim.Smoke) && Sim.Smoke.length === 3 ? Sim.Smoke.map(V => Math.max(0, Math.min(1, Number(V) || 0.5))) : undefined,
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

    async #SendSingleModelRequest(ModelId, SystemPrompt, UserPrompt, MaxTokens, Temp, MaxRetries = 1) {
        let Attempt = 0
        let LastErr = null

        while (Attempt <= MaxRetries) {
            const Controller = typeof AbortController !== "undefined" ? new AbortController() : null
            const Timer = Controller ? setTimeout(() => Controller.abort(), 14000) : null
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

                if (Response.status === 429) {
                    const RetryAfterMs = this.#ParseRetryAfterMs(Response)
                    const WaitMs = this.#ComputeBackoffMs(Attempt, RetryAfterMs)
                    this.#SetModelCooldown(ModelId, Math.max(18000, WaitMs * 2))
                    LastErr = new Error(`HTTP 429 for ${ModelId}`)
                    if (Attempt < MaxRetries) {
                        await new Promise(Resolve => setTimeout(Resolve, WaitMs))
                        Attempt++
                        continue
                    }
                    return { Ok: false, RateLimited: true, Error: LastErr }
                }

                if (Response.status >= 500 && Response.status < 600) {
                    LastErr = new Error(`HTTP ${Response.status} for ${ModelId}`)
                    if (Attempt < MaxRetries) {
                        await new Promise(Resolve => setTimeout(Resolve, this.#ComputeBackoffMs(Attempt)))
                        Attempt++
                        continue
                    }
                    return { Ok: false, RateLimited: false, Error: LastErr }
                }

                if (!Response.ok) {
                    return { Ok: false, RateLimited: false, Error: new Error(`HTTP ${Response.status}`) }
                }

                const Data = await Response.json()
                const Content = this.#ExtractGeminiText(Data)
                const Parsed = this.#ExtractJson(Content)
                if (Parsed && typeof Parsed === "object") {
                    return { Ok: true, Result: { Data: Parsed, Model: ModelId } }
                }
                return { Ok: false, RateLimited: false, Error: new Error("Invalid JSON payload") }
            } catch (Err) {
                if (Timer) clearTimeout(Timer)
                LastErr = Err
                if (Attempt < MaxRetries) {
                    await new Promise(Resolve => setTimeout(Resolve, this.#ComputeBackoffMs(Attempt)))
                    Attempt++
                    continue
                }
                return { Ok: false, RateLimited: false, Error: LastErr }
            }
        }

        return { Ok: false, RateLimited: false, Error: LastErr ?? new Error("Request failed") }
    }

    async RequestJson(Models, SystemPrompt, UserPrompt, MaxTokens = 1600, Temp = 0.25, IsBackground = false) {
        return this.#EnqueueRequest(async () => {
            let LastError = null
            const OrderedModels = Array.isArray(Models) && Models.length > 0 ? Models : this.FastModels
            const ActiveModels = OrderedModels.filter(M => !this.#IsModelCoolingDown(M))
            const CandidateModels = ActiveModels.length > 0 ? ActiveModels : OrderedModels
            const RetriesPerModel = IsBackground ? 0 : 1

            for (const ModelId of CandidateModels) {
                const Outcome = await this.#SendSingleModelRequest(
                    ModelId,
                    SystemPrompt,
                    UserPrompt,
                    MaxTokens,
                    Temp,
                    RetriesPerModel
                )
                if (Outcome.Ok) {
                    return Outcome.Result
                }
                LastError = Outcome.Error
                if (Outcome.RateLimited) {
                    await new Promise(Resolve => setTimeout(Resolve, 1800))
                }
            }

            throw LastError ?? new Error("Request failed")
        }, IsBackground)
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
            if (CleanList.length >= 4) break
        }
        return CleanList
    }

    async FetchChemicalBatch(ChemList, IsBackground = false) {
        const Targets = ChemList.filter(C => C && !this.ReactionCache.has(C.Key || C.Name))
        if (!Targets.length) return

        const Catalog = this.#BuildCatalogString()
        const TargetListStr = Targets
            .map(C => `- Key="${C.Key || C.Name}", Name="${C.Name}", Formula="${this.FormatFormulaString(C)}"`)
            .join("\n")

        const SystemPrompt = [
            "Analytical chemistry engine for a lab sandbox.",
            "For each chemical Key, output 2 to 3 concise, balanced reactions using keys from Available Lab Catalog.",
            "Optional Sim fields: Catalysts:[{\"Key\":\"...\" or \"Ion\":\"...\",\"Min\":0.4}] when a catalyst is required, Smoke:[R,G,B], Power:0.5-2 for explosive reactions, and Air:true on an O2 reactant that is supplied by open air.",
            "Keep Note brief (under 10 words). Set Sim.Precipitate: {\"Formula\":\"...\",\"Color\":[R,G,B]} when needed.",
            "Use Unicode subscripts (₂, ₃, ₄) and →, ↑, ↓.",
            "Return ONLY JSON: {\"Items\":{\"ChemKey\":[{\"Equation\":\"...\",\"Type\":\"...\",\"Note\":\"...\",\"Sim\":{\"Reactants\":[{\"Key\":\"...\",\"Amt\":1}],\"Products\":[{\"Key\":\"...\",\"Ratio\":1}],\"Precipitate\":null,\"Wet\":false,\"MinTemp\":0,\"Ignite\":false,\"Fizz\":0,\"Flame\":0,\"Heat\":2}}]}}"
        ].join(" ")

        const UserPrompt = [
            `Catalog: ${Catalog}`,
            "Targets:",
            TargetListStr
        ].join("\n")

        const TokenBudget = Math.min(2800, 900 + Targets.length * 320)

        try {
            const { Data } = await this.RequestJson(this.FastModels, SystemPrompt, UserPrompt, TokenBudget, 0.2, IsBackground)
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

    #FlushDebouncedBatch() {
        this.BatchTimer = null
        const QueueItems = this.PendingBatchQueue.splice(0, this.PendingBatchQueue.length)
        if (!QueueItems.length) return

        const UniqueByKey = new Map()
        for (const Item of QueueItems) {
            const Key = Item.Chem.Key || Item.Chem.Name
            if (!UniqueByKey.has(Key)) {
                UniqueByKey.set(Key, { Chem: Item.Chem, Resolvers: [] })
            }
            UniqueByKey.get(Key).Resolvers.push(Item.Resolve)
        }

        const Grouped = [...UniqueByKey.values()]
        const RunBatches = async () => {
            for (let I = 0; I < Grouped.length; I += this.MaxBatchSize) {
                const Chunk = Grouped.slice(I, I + this.MaxBatchSize)
                const Chems = Chunk.map(G => G.Chem)
                await this.FetchChemicalBatch(Chems, false)
                for (const Entry of Chunk) {
                    const Key = Entry.Chem.Key || Entry.Chem.Name
                    const Result = this.ReactionCache.get(Key) ?? this.GetRecipeReactions(Entry.Chem)
                    for (const ResolveFn of Entry.Resolvers) {
                        ResolveFn(Result)
                    }
                }
                if (I + this.MaxBatchSize < Grouped.length) {
                    await new Promise(Resolve => setTimeout(Resolve, 1400))
                }
            }
        }

        RunBatches()
    }

    #QueueOnDemandChemical(Chem) {
        return new Promise(Resolve => {
            this.PendingBatchQueue.push({ Chem, Resolve })
            if (this.PendingBatchQueue.length >= this.MaxBatchSize) {
                if (this.BatchTimer) {
                    clearTimeout(this.BatchTimer)
                    this.BatchTimer = null
                }
                this.#FlushDebouncedBatch()
                return
            }
            if (!this.BatchTimer) {
                this.BatchTimer = setTimeout(() => this.#FlushDebouncedBatch(), this.BatchDebounceMs)
            }
        })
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
            const Result = await this.#QueueOnDemandChemical(Chem)
            if (Array.isArray(Result) && Result.length > 0) return Result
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
            const BatchSize = 6
            for (let I = 0; I < Missing.length; I += BatchSize) {
                const Slice = Missing.slice(I, I + BatchSize)
                await this.FetchChemicalBatch(Slice, true)
                if (I + BatchSize < Missing.length) {
                    await new Promise(Resolve => setTimeout(Resolve, 2600))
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
        setTimeout(() => {
            this.PreloadChemicals(Ordered)
        }, 1200)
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
        return Procedural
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
                ? "Benchtop Chemical Synthesis & Observation Report"
                : "Benchtop Apparatus & Reagent Baseline Inspection",
            Abstract: HasReactions
                ? `${Snapshot.History.length} reaction(s) across ${VesselCount} vessel(s) and ${SolidCount} solid(s) in ${Snapshot.AirComposition} at ${Snapshot.AmbientTemp}°C.`
                : `No reactions recorded. ${VesselCount} vessel(s) and ${SolidCount} solid(s) in ${Snapshot.AirComposition} at ${Snapshot.AmbientTemp}°C.`,
            Observations: [
                `Ambient ${Snapshot.AmbientTemp}°C, ${Snapshot.AirComposition}, 1.00 atm.`,
                ...(Snapshot.Vessels ?? []).slice(0, 3).map(V =>
                    `${V.Name}: ${Math.round(V.Temp)}°C, ${V.Pressure.toFixed(2)} atm, ${V.Contents.length ? V.Contents.map(C => `${C.Formula} (${C.Amount.toFixed(1)} mL)`).join(", ") : "empty"}.`
                )
            ],
            ReactionAnalyses: (Snapshot.History ?? []).slice(0, 5).map(Eq => ({
                Equation: Eq,
                Type: "Observed Process",
                Mechanism: "Simulated benchtop reaction.",
                Thermodynamics: "Tracked via temperature and pressure."
            })),
            SafetyNotes: [
                "Use eye and hand protection with acids, bases, oxidizers, and reactive metals.",
                "Avoid heating sealed vessels without pressure relief or gas capture."
            ],
            NextExperiments: [
                {
                    Title: "Hydrogen Gas Capture",
                    Reagents: "Zinc or Iron + HCl + Balloon",
                    ExpectedOutcome: "Gas evolution inflates balloon."
                },
                {
                    Title: "Copper Displacement",
                    Reagents: "Iron + CuSO₄",
                    ExpectedOutcome: "Copper deposits on iron."
                }
            ],
            Conclusion: HasReactions
                ? "Observed products and thermal shifts match expected benchtop behavior."
                : "Apparatus staged and ready for reactions."
        }
    }

    #CompactSnapshot(Snapshot) {
        return {
            AmbientTemp: Snapshot.AmbientTemp,
            AirComposition: Snapshot.AirComposition,
            History: (Snapshot.History ?? []).slice(0, 8),
            Vessels: (Snapshot.Vessels ?? []).slice(0, 6).map(V => ({
                Name: V.Name,
                Temp: Math.round(Number(V.Temp) || 20),
                Pressure: Number((Number(V.Pressure) || 1).toFixed(2)),
                Sealed: !!V.Sealed,
                HasBalloon: !!V.HasBalloon,
                BalloonVolume: Math.round(Number(V.BalloonVolume) || 0),
                Contents: (V.Contents ?? []).slice(0, 6).map(C => ({
                    Formula: C.Formula,
                    Amount: Number((Number(C.Amount) || 0).toFixed(1))
                }))
            })),
            SolidObjects: (Snapshot.SolidObjects ?? []).slice(0, 6).map(S => ({
                Name: S.Name,
                Shape: S.Shape,
                Temp: Math.round(Number(S.Temp) || 20),
                MassGrams: Number((Number(S.MassGrams) || 0).toFixed(1)),
                Submerged: !!S.Submerged
            }))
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
                "Concise chemistry lab report generator.",
                "Keep every string short and direct (1 short sentence max per field).",
                "At most 3 Observations, 5 ReactionAnalyses, 2 SafetyNotes, 2 NextExperiments.",
                "Use Unicode subscripts (₂, ₃, ₄, ↑, ↓, →).",
                "Return ONLY JSON: {\"Title\":\"...\",\"Abstract\":\"...\",\"Observations\":[\"...\",\"...\"],\"ReactionAnalyses\":[{\"Equation\":\"...\",\"Type\":\"...\",\"Mechanism\":\"...\",\"Thermodynamics\":\"...\"}],\"SafetyNotes\":[\"...\",\"...\"],\"NextExperiments\":[{\"Title\":\"...\",\"Reagents\":\"...\",\"ExpectedOutcome\":\"...\"}],\"Conclusion\":\"...\"}"
            ].join(" ")

            const UserPrompt = JSON.stringify(this.#CompactSnapshot(Snapshot))

            try {
                const { Data } = await this.RequestJson(this.ReportModels, SystemPrompt, UserPrompt, 1100, 0.2, false)
                const Normalized = {
                    Title: String(Data.Title ?? Data.title ?? "Laboratory Experiment Analysis"),
                    Abstract: String(Data.Abstract ?? Data.abstract ?? ""),
                    Observations: Array.isArray(Data.Observations ?? Data.observations) ? (Data.Observations ?? Data.observations).slice(0, 4).map(String) : [],
                    ReactionAnalyses: Array.isArray(Data.ReactionAnalyses ?? Data.reactionAnalyses)
                        ? (Data.ReactionAnalyses ?? Data.reactionAnalyses).slice(0, 6).map(Item => ({
                            Equation: String(Item.Equation ?? Item.equation ?? ""),
                            Type: String(Item.Type ?? Item.type ?? "Chemical Reaction"),
                            Mechanism: String(Item.Mechanism ?? Item.mechanism ?? ""),
                            Thermodynamics: String(Item.Thermodynamics ?? Item.thermodynamics ?? "")
                        }))
                        : [],
                    SafetyNotes: Array.isArray(Data.SafetyNotes ?? Data.safetyNotes) ? (Data.SafetyNotes ?? Data.safetyNotes).slice(0, 3).map(String) : [],
                    NextExperiments: Array.isArray(Data.NextExperiments ?? Data.nextExperiments)
                        ? (Data.NextExperiments ?? Data.nextExperiments).slice(0, 3).map(Item => ({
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