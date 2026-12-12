import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import * as Firestore from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

const FirebaseConfig = {
    apiKey: "AIzaSyAOGAFvTVmmjZMot4_3l-hxtSEVmJfE6CA",
    authDomain: "molab-b048d.firebaseapp.com",
    projectId: "molab-b048d",
    storageBucket: "molab-b048d.firebasestorage.app",
    messagingSenderId: "262857537766",
    appId: "1:262857537766:web:124781f7615e1d40b9e327"
};

const App = initializeApp(FirebaseConfig);
const Database = Firestore.getFirestore(App);

globalThis.FireStorage = class {
    constructor(Collection = "") {
        this.Collection = Collection;
    }

    async AppendDocument(DocumentData) {
        if (!this.Collection) return;
        const DocRef = await Firestore.addDoc(Firestore.collection(Database, this.Collection), DocumentData);
        return DocRef.id;
    }

    async GetDocument(DocumentId) {
        if (!this.Collection) return;
        const DocRef = Firestore.doc(Database, this.Collection, DocumentId);
        const Snapshot = await Firestore.getDoc(DocRef);
        if (Snapshot.exists()) return { id: Snapshot.id, ...Snapshot.data() };
        return null;
    }

    async UpdateDocument(DocumentId, DocumentData) {
        if (!this.Collection) return;
        const DocRef = Firestore.doc(Database, this.Collection, DocumentId);
        await Firestore.updateDoc(DocRef, DocumentData);
    }

    async DeleteDocument(DocumentId) {
        if (!this.Collection) return;
        const DocRef = Firestore.doc(Database, this.Collection, DocumentId);
        await Firestore.deleteDoc(DocRef);
    }

    async GetDocuments(Query = {}) {
        if (!this.Collection) return [];
        const CollectionRef = Firestore.collection(Database, this.Collection);
        let QueryRef = CollectionRef;
        const Entries = Object.entries(Query || {});
        if (Entries.length) {
            QueryRef = Firestore.query(
                CollectionRef,
                ...Entries.map(([Key, Value]) => Firestore.where(Key, "==", Value))
            );
        }
        const QuerySnapshot = await Firestore.getDocs(QueryRef);
        return QuerySnapshot.docs.map(Doc => ({ id: Doc.id, ...Doc.data() }));
    }

    async GetDocumentsByField(FieldName, FieldValue) {
        if (!this.Collection) return [];
        const QueryRef = Firestore.query(
            Firestore.collection(Database, this.Collection),
            Firestore.where(FieldName, "==", FieldValue)
        );
        const QuerySnapshot = await Firestore.getDocs(QueryRef);
        return QuerySnapshot.docs.map(Doc => ({ id: Doc.id, ...Doc.data() }));
    }

    async GetAllDocuments(Limit = 40) {
        if (!this.Collection) return [];
        const QueryRef = Firestore.query(
            Firestore.collection(Database, this.Collection),
            Firestore.limit(Limit)
        );
        const QuerySnapshot = await Firestore.getDocs(QueryRef);
        return QuerySnapshot.docs.map(Doc => ({ id: Doc.id, ...Doc.data() }));
    }

    OnSnapshot(Callback) {
        if (!this.Collection) return () => {};
        const CollectionRef = Firestore.collection(Database, this.Collection);
        return Firestore.onSnapshot(CollectionRef, Snapshot => {
            Callback(Snapshot);
        });
    }

    OnDocumentSnapshot(DocumentId, Callback) {
        if (!this.Collection) return () => {};
        const DocRef = Firestore.doc(Database, this.Collection, DocumentId);
        return Firestore.onSnapshot(DocRef, Snapshot => {
            if (!Snapshot.exists()) return;
            Callback({ id: Snapshot.id, ...Snapshot.data() });
        });
    }
};

globalThis.Uuid = (Length = 16) => {
    if ((Length & (Length - 1)) !== 0 || Length < 2) return "";
    return Array.from({ length: Length }, () =>
        Math.floor(Math.random() * 16).toString(16)
    ).reduce((Acc, Char, Index) =>
        Acc + (Index && Index % (Length / 2) === 0 ? "-" : "") + Char, ""
    );
};

/* ——— Accounts, avatar & chemical library ——— */
const Users = new globalThis.FireStorage("Users")
const Library = new globalThis.FireStorage("Library")
const SessionKey = "MolabSession"
const Subscripts = "₀₁₂₃₄₅₆₇₈₉"

const HashSeed = Text => {
    let H = 2166136261 >>> 0
    for (let I = 0; I < Text.length; I++) {
        H ^= Text.charCodeAt(I)
        H = Math.imul(H, 16777619)
    }
    return H >>> 0
}

const Lattice = (X, Y, Seed) => {
    let H = (Seed ^ Math.imul(X, 374761393) ^ Math.imul(Y, 668265263)) >>> 0
    H = Math.imul(H ^ (H >>> 13), 1274126177)
    return ((H ^ (H >>> 16)) >>> 0) / 4294967296
}

const ValueNoise = (X, Y, Seed) => {
    const X0 = Math.floor(X)
    const Y0 = Math.floor(Y)
    const Fx = X - X0
    const Fy = Y - Y0
    const Sx = Fx * Fx * (3 - 2 * Fx)
    const Sy = Fy * Fy * (3 - 2 * Fy)
    const A = Lattice(X0, Y0, Seed)
    const B = Lattice(X0 + 1, Y0, Seed)
    const C = Lattice(X0, Y0 + 1, Seed)
    const D = Lattice(X0 + 1, Y0 + 1, Seed)
    return A + (B - A) * Sx + (C - A) * Sy + (A - B - C + D) * Sx * Sy
}

globalThis.AvatarSeed = (Name, Pass) => HashSeed(`${Name}\u0000${Pass}`)

globalThis.MakeAvatarUrl = function (Seed, Grid = 12, Scale = 16) {
    const Canvas = document.createElement("canvas")
    Canvas.width = Grid * Scale
    Canvas.height = Grid * Scale
    const Ctx = Canvas.getContext("2d")
    Ctx.imageSmoothingEnabled = false

    const Hue = ((Seed % 360) + 360) % 360
    const Hue2 = (Hue + 35 + ((Seed >>> 9) % 85)) % 360
    const HueAccent = (Hue + 165) % 360
    const Freq = 0.18 + ((Seed >>> 5) % 10) * 0.018
    const WarpAmp = 0.65 + ((Seed >>> 17) % 8) * 0.14
    const OffX = ((Seed >>> 3) % 1000) / 10
    const OffY = ((Seed >>> 13) % 1000) / 10
    const Center = (Grid - 1) / 2
    const MaxDist = Math.hypot(Center, Center)

    const Cells = Array.from({ length: Grid }, () => new Array(Grid).fill(0))

    for (let Y = 0; Y < Grid; Y++) {
        for (let X = 0; X < Grid; X++) {
            const Wx = ValueNoise(X * Freq + OffX, Y * Freq + OffY, Seed ^ 0x85EBCA6B) * 2 - 1
            const Wy = ValueNoise(X * Freq + OffY, Y * Freq + OffX, Seed ^ 0xC2B2AE35) * 2 - 1
            const Nx = X * Freq + OffX + Wx * WarpAmp
            const Ny = Y * Freq + OffY + Wy * WarpAmp
            const Base = ValueNoise(Nx, Ny, Seed) * 0.58
                + ValueNoise(Nx * 2.05 + 3.7, Ny * 2.05 + 7.3, Seed ^ 0x9E3779B9) * 0.27
                + ValueNoise(Nx * 4.1 + 11.1, Ny * 4.1 + 5.9, Seed ^ 0x27D4EB2F) * 0.15
            const RadialDist = Math.hypot(X - Center, Y - Center) / MaxDist
            const Falloff = (1 - RadialDist) * 0.22 - 0.06
            const Clamped = Math.max(0, Math.min(0.999, Base + Falloff))
            const Level = Math.floor(Clamped * 5)
            Cells[Y][X] = Level
        }
    }

    for (let Y = 0; Y < Grid; Y++) {
        for (let X = 0; X < Grid; X++) {
            const Level = Cells[Y][X]
            const T = Level / 4
            const TopNeighbor = Y > 0 ? Cells[Y - 1][X] : 0
            const BottomNeighbor = Y < Grid - 1 ? Cells[Y + 1][X] : 0
            const IsHighlight = Level >= 3 && TopNeighbor < Level
            const IsShadow = Level > 0 && BottomNeighbor < Level - 1
            const IsSpark = Level === 4 && (((Seed >>> ((X * 3 + Y * 7) % 24)) & 7) === 7)

            let Color
            if (IsSpark) {
                Color = `hsl(${HueAccent}, 84%, 66%)`
            } else if (IsHighlight) {
                Color = `hsl(${(Hue + (Hue2 - Hue) * T + 10) % 360}, ${64 + Level * 5}%, ${Math.min(80, 32 + Level * 11)}%)`
            } else if (IsShadow) {
                Color = `hsl(${(Hue + (Hue2 - Hue) * T - 12 + 360) % 360}, ${52 + Level * 5}%, ${Math.max(10, 13 + Level * 8)}%)`
            } else {
                Color = `hsl(${(Hue + (Hue2 - Hue) * T) % 360}, ${50 + Level * 5}%, ${18 + Level * 10}%)`
            }

            const Px = X * Scale
            const Py = Y * Scale
            const SubCount = Level >= 3 ? 2 : 1
            const SubSize = Scale / SubCount

            for (let Sy = 0; Sy < SubCount; Sy++) {
                for (let Sx = 0; Sx < SubCount; Sx++) {
                    const SubHash = (Seed ^ (X * 73856093) ^ (Y * 19349663) ^ (Sx * 83492791) ^ (Sy * 2971215073)) >>> 0
                    const SubShift = ((SubHash & 3) - 1.5) * 3.5
                    const SubLight = Math.max(9, Math.min(86, (18 + Level * 10) + SubShift))
                    const SubColor = (Sy === 0 && Sx === 0 && (IsHighlight || IsSpark))
                        ? Color
                        : `hsl(${(Hue + (Hue2 - Hue) * T) % 360}, ${50 + Level * 5}%, ${SubLight}%)`
                    Ctx.fillStyle = SubColor
                    Ctx.fillRect(
                        Math.floor(Px + Sx * SubSize),
                        Math.floor(Py + Sy * SubSize),
                        Math.ceil(SubSize),
                        Math.ceil(SubSize)
                    )
                }
            }
        }
    }

    return Canvas.toDataURL("image/png")
}

const HashPassword = async Pass => {
    if (!globalThis.crypto?.subtle) return Pass
    const Buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("molab:" + Pass))
    return Array.from(new Uint8Array(Buffer)).map(B => B.toString(16).padStart(2, "0")).join("")
}

const FlatOf = Parts => (Parts ?? [])
    .map(P => String(P).replace(/[₀-₉]/g, C => String(Subscripts.indexOf(C))).replace(/[-\s]/g, ""))
    .join("")

const Known = new Set()
for (const C of globalThis.Chemicals ?? []) Known.add(FlatOf(C.Formula))

let RefreshTimer = 0
const QueueRefresh = () => {
    clearTimeout(RefreshTimer)
    RefreshTimer = setTimeout(() => globalThis.RefreshShelf?.(), 60)
}

const AddLibraryChemical = Doc => {
    const Chems = globalThis.Chemicals
    if (!Chems || !Array.isArray(Doc?.Formula) || !Array.isArray(Doc?.Color) || Doc.Color.length !== 3) return null
    const Formula = Doc.Formula.map(String)
    const Flat = FlatOf(Formula)
    if (!Flat || Known.has(Flat)) return null
    Known.add(Flat)
    const Item = {
        Key: "Lib" + Flat.replace(/[^A-Za-z0-9]/g, ""),
        Name: Doc.Name || Flat,
        Formula,
        State: "Particle",
        Color: Doc.Color.map(V => Math.max(0, Math.min(1, Number(V) || 0))),
        Roughness: Number(Doc.Roughness) || 0.72,
        Metallic: Number(Doc.Metallic) || 0,
        Transparency: 0,
        Density: 2.2,
        MolarMass: 0,
        Solubility: 0,
        Melt: 2000,
        Boil: 3000,
        GrainSize: 0,
        Library: true,
        Owner: Doc.OwnerName || "",
        OwnerSeed: Number.isFinite(Doc.OwnerSeed) ? Doc.OwnerSeed : (Doc.OwnerName ? HashSeed(Doc.OwnerName) : null)
    }
    Chems.push(Item)
    const Index = Chems.length - 1
    Item.Image = globalThis.Create3DReagentJarUrl ? globalThis.Create3DReagentJarUrl(Item, Index) : ""
    const Chem = globalThis.AppPhysics?.Chemistry
    if (Chem) Chem[Item.Key] = Index
    return Item
}

globalThis.LabCloud = {
    User: null,
    Listeners: [],

    OnChange(Fn) {
        this.Listeners.push(Fn)
    },

    Emit() {
        for (const Fn of this.Listeners) Fn(this.User)
    },

    LoadSession() {
        try {
            const Raw = localStorage.getItem(SessionKey)
            if (!Raw) return null
            const Data = JSON.parse(Raw)
            if (Data && Data.id && Data.Name && Number.isFinite(Data.Seed)) {
                this.User = Data
                return Data
            }
        } catch {}
        return null
    },

    SaveSession(User) {
        this.User = User
        try {
            if (User) localStorage.setItem(SessionKey, JSON.stringify(User))
            else localStorage.removeItem(SessionKey)
        } catch {}
        this.Emit()
    },

    AvatarUrl(User = this.User) {
        return User ? globalThis.MakeAvatarUrl(User.Seed) : ""
    },

    LibraryCount() {
        return (globalThis.Chemicals ?? []).filter(C => C.Library).length
    },

    async SignUp(Name, Pass) {
        Name = String(Name ?? "").trim()
        Pass = String(Pass ?? "")
        if (Name.length < 2 || Name.length > 20) throw new Error("Username must be 2 to 20 characters")
        if (Pass.length < 3) throw new Error("Password must be at least 3 characters")
        const Existing = await Users.GetDocumentsByField("Username", Name)
        if (Existing.length) throw new Error("That username is taken")
        const Id = await Users.AppendDocument({
            Username: Name,
            Password: await HashPassword(Pass),
            Created: Date.now()
        })
        const User = { id: Id, Name, Seed: globalThis.AvatarSeed(Name, Pass) }
        this.SaveSession(User)
        return User
    },

    async LogIn(Name, Pass) {
        Name = String(Name ?? "").trim()
        Pass = String(Pass ?? "")
        const Matches = await Users.GetDocumentsByField("Username", Name)
        if (!Matches.length) throw new Error("Account not found")
        const Hashed = await HashPassword(Pass)
        const Account = Matches.find(M => M.Password === Hashed || M.Password === Pass)
        if (!Account) throw new Error("Wrong password")
        if (Account.Password !== Hashed) {
            try { await Users.UpdateDocument(Account.id, { Password: Hashed }) } catch {}
        }
        const User = { id: Account.id, Name: Account.Username, Seed: globalThis.AvatarSeed(Account.Username, Pass) }
        this.SaveSession(User)
        return User
    },

    LogOut() {
        this.SaveSession(null)
    },

    async LoadLibrary() {
        try {
            const Docs = await Library.GetAllDocuments(500)
            let Added = 0
            for (const Doc of Docs) if (AddLibraryChemical(Doc)) Added++
            if (Added) QueueRefresh()
            this.Emit()
            return Added
        } catch (Err) {
            console.warn("Library load failed", Err)
            return 0
        }
    },

    RegisterCustomChemical(Formula, Color, Roughness, Metallic) {
        if (!Array.isArray(Formula) || !Array.isArray(Color)) return
        const Flat = FlatOf(Formula)
        if (!Flat || Known.has(Flat)) return
        const Doc = {
            Key: "Lib" + Flat.replace(/[^A-Za-z0-9]/g, ""),
            Name: Flat,
            Formula: Formula.map(String),
            Color: Color.slice(0, 3).map(V => Math.round((Number(V) || 0) * 1000) / 1000),
            Roughness: Number(Roughness) || 0.72,
            Metallic: Number(Metallic) || 0,
            State: "Particle",
            Created: Date.now(),
            OwnerName: this.User?.Name ?? "",
            OwnerSeed: this.User?.Seed ?? null
        }
        if (!AddLibraryChemical(Doc)) return
        QueueRefresh()
        this.Emit()
        ;(async () => {
            try {
                const Same = await Library.GetDocumentsByField("Key", Doc.Key)
                if (!Same.length) await Library.AppendDocument(Doc)
            } catch (Err) {
                console.warn("Library save failed", Err)
            }
        })()
    }
}

const Projects = new globalThis.FireStorage("Projects")

Object.assign(globalThis.LabCloud, {
    AvatarCache: new Map(),

    AvatarFromSeed(Seed) {
        if (!Number.isFinite(Seed)) return ""
        let Url = this.AvatarCache.get(Seed)
        if (!Url) {
            Url = globalThis.MakeAvatarUrl(Seed)
            this.AvatarCache.set(Seed, Url)
        }
        return Url
    },

    Owns(Project) {
        return !!this.User && !!Project && Project.AuthorId === this.User.id
    },

    async ListProjects() {
        const Docs = await Projects.GetAllDocuments(200)
        return Docs.sort((A, B) => (B.Updated ?? 0) - (A.Updated ?? 0))
    },

    async SaveProject(Name, Data) {
        if (!this.User) throw new Error("Log in to save projects")
        return Projects.AppendDocument({
            Name: String(Name).trim().slice(0, 40),
            AuthorId: this.User.id,
            AuthorName: this.User.Name,
            AuthorSeed: this.User.Seed,
            Updated: Date.now(),
            Data
        })
    },

    async UpdateProject(Id, Fields) {
        const Existing = await Projects.GetDocument(Id)
        if (!Existing) throw new Error("Project no longer exists")
        if (!this.Owns(Existing)) throw new Error("Only the author can edit this project")
        await Projects.UpdateDocument(Id, { ...Fields, Updated: Date.now() })
    },

    async DeleteProject(Id) {
        const Existing = await Projects.GetDocument(Id)
        if (!Existing) return
        if (!this.Owns(Existing)) throw new Error("Only the author can delete this project")
        await Projects.DeleteDocument(Id)
    }
})

globalThis.LabCloud.LoadSession()
globalThis.LabCloud.LoadLibrary()