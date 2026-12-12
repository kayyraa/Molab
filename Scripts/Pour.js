const PourStyle = document.createElement("style")
PourStyle.textContent = `
.PourBox {
    position: fixed;
    left: 0;
    top: 0;
    z-index: 6;
    display: none;
    pointer-events: none;
    border: 2px dashed rgba(255, 255, 255, 0.4);
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.04);
    transition: border-color 0.18s, background 0.18s;
}
.PourBox.Ready {
    border-style: solid;
    border-color: rgba(255, 255, 255, 0.96);
    background: rgba(255, 255, 255, 0.12);
    box-shadow: 0 8px 24px rgba(8, 24, 52, 0.25);
}
.PourBoxFill {
    position: absolute;
    left: 8px;
    bottom: 6px;
    height: 3px;
    width: 0;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.92);
}
.PourBoxHint {
    position: absolute;
    left: 50%;
    top: 100%;
    display: none;
    transform: translate(-50%, 8px);
    padding: 4px 12px;
    border-radius: 999px;
    background: rgba(14, 42, 88, 0.82);
    color: #ffffff;
    font-size: 11px;
    white-space: nowrap;
}
.PourBox.Ready .PourBoxHint {
    display: block;
}
.PourSlider {
    position: fixed;
    left: 0;
    top: 0;
    z-index: 6;
    display: none;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.97);
    box-shadow: 0 10px 28px rgba(8, 24, 52, 0.32);
    touch-action: none;
    cursor: ns-resize;
}
.PourTrack {
    position: absolute;
    left: 50%;
    width: 3px;
    transform: translateX(-50%);
    border-radius: 2px;
    background: rgba(46, 120, 214, 0.16);
}
.PourKnob {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(46, 120, 214, 0.1);
    border: 1.5px solid rgba(46, 120, 214, 0.55);
    color: rgb(46, 120, 214);
    pointer-events: none;
}
.PourKnob svg {
    width: 62%;
    height: 62%;
}
.PourBubble {
    position: fixed;
    left: 0;
    top: 0;
    z-index: 6;
    display: none;
    pointer-events: none;
    padding: 7px 14px;
    border-radius: 999px;
    background: #ffffff;
    color: rgb(46, 120, 214);
    font-size: 13px;
    font-weight: 700;
    white-space: nowrap;
    box-shadow: 0 6px 18px rgba(8, 24, 52, 0.28);
}
.PourBubble::after {
    content: "";
    position: absolute;
    right: -6px;
    top: 50%;
    transform: translateY(-50%);
    border-left: 7px solid #ffffff;
    border-top: 6px solid transparent;
    border-bottom: 6px solid transparent;
}
`
document.head.appendChild(PourStyle)

const MakePourElement = (Tag, ClassName, Parent = document.body) => {
    const Element = document.createElement(Tag)
    Element.className = ClassName
    Parent.appendChild(Element)
    return Element
}

const PourBox = MakePourElement("div", "PourBox")
const PourBoxFill = MakePourElement("div", "PourBoxFill", PourBox)
const PourBoxHint = MakePourElement("div", "PourBoxHint", PourBox)
PourBoxHint.textContent = "Release to pour"

const PourSlider = MakePourElement("div", "PourSlider")
PourSlider.title = "Drag up to pour faster. Arrow keys and the mouse wheel give fine control."
const PourTrack = MakePourElement("div", "PourTrack", PourSlider)
const PourKnob = MakePourElement("div", "PourKnob", PourSlider)
PourKnob.innerHTML = `<svg viewBox="0 0 24 24" fill="none"><path d="M5 15 L12 8 L19 15" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`

const PourBubble = MakePourElement("div", "PourBubble")

const PourState = {
    Physics: null,
    Dragging: false,
    Width: 0,
    Height: 0,
    Pad: 6,
    BubbleText: ""
}

function ApplyPourSliderSize() {
    const Coarse = matchMedia("(pointer: coarse)").matches
    const Width = Coarse ? 56 : 46
    const Height = Coarse ? 184 : 156
    if (Width === PourState.Width && Height === PourState.Height) return
    PourState.Width = Width
    PourState.Height = Height
    const Knob = Width - PourState.Pad * 2
    PourSlider.style.width = `${Width}px`
    PourSlider.style.height = `${Height}px`
    PourTrack.style.top = `${PourState.Pad + Knob * 0.5}px`
    PourTrack.style.height = `${Height - PourState.Pad * 2 - Knob}px`
    PourKnob.style.width = `${Knob}px`
    PourKnob.style.height = `${Knob}px`
    PourKnob.style.left = `${PourState.Pad}px`
}

function PourLevelFromEvent(Event) {
    const Rect = PourSlider.getBoundingClientRect()
    const Knob = PourState.Width - PourState.Pad * 2
    const Top = Rect.top + PourState.Pad + Knob * 0.5
    const Bottom = Rect.bottom - PourState.Pad - Knob * 0.5
    return (Bottom - Event.clientY) / Math.max(1, Bottom - Top)
}

PourSlider.addEventListener("pointerdown", Event => {
    Event.preventDefault()
    Event.stopPropagation()
    PourState.Dragging = true
    try { PourSlider.setPointerCapture(Event.pointerId) } catch {}
    if (PourState.Physics) PourState.Physics.SetPourLevel(PourLevelFromEvent(Event))
})

PourSlider.addEventListener("pointermove", Event => {
    if (!PourState.Dragging || !PourState.Physics) return
    Event.stopPropagation()
    PourState.Physics.SetPourLevel(PourLevelFromEvent(Event))
})

const EndPourDrag = () => { PourState.Dragging = false }
PourSlider.addEventListener("pointerup", EndPourDrag)
PourSlider.addEventListener("pointercancel", EndPourDrag)
PourSlider.addEventListener("lostpointercapture", EndPourDrag)

PourSlider.addEventListener("wheel", Event => {
    Event.preventDefault()
    Event.stopPropagation()
    if (PourState.Physics) PourState.Physics.AdjustPourLevel(-Math.sign(Event.deltaY) * 0.01)
}, { passive: false })

window.addEventListener("keydown", Event => {
    const Physics = PourState.Physics
    if (!Physics || !Physics.PourSession) return
    if (Event.target && /^(input|textarea|select)$/i.test(Event.target.tagName ?? "")) return
    const Step = Event.shiftKey ? 0.005 : 0.02
    if (Event.code === "Escape") {
        Physics.CancelPour()
    } else if (Event.code === "ArrowUp") {
        Event.preventDefault()
        Physics.AdjustPourLevel(Step)
    } else if (Event.code === "ArrowDown") {
        Event.preventDefault()
        Physics.AdjustPourLevel(-Step)
    }
})

function UpdatePourBox(Renderer, Candidate) {
    if (!Candidate) {
        PourBox.style.display = "none"
        return
    }
    const V = Candidate.Source
    const Radius = Math.max(V.EffectiveBaseRadius, V.EffectiveTopRadius) + 0.08
    const Height = V.EffectiveHeight + 0.12
    const Corners = [[-Radius, -0.05], [Radius, -0.05], [-Radius, Height], [Radius, Height]]
    let MinX = Infinity
    let MinY = Infinity
    let MaxX = -Infinity
    let MaxY = -Infinity
    for (const [Dx, Dy] of Corners) {
        const Point = Renderer.ProjectToScreen(V.Position[0] + Dx, V.Position[1] + Dy, V.Position[2])
        if (!Point) {
            PourBox.style.display = "none"
            return
        }
        MinX = Math.min(MinX, Point.X)
        MinY = Math.min(MinY, Point.Y)
        MaxX = Math.max(MaxX, Point.X)
        MaxY = Math.max(MaxY, Point.Y)
    }
    const Pad = 8
    const Width = MaxX - MinX + Pad * 2
    const BoxHeight = MaxY - MinY + Pad * 2
    PourBox.style.display = "block"
    PourBox.style.width = `${Width}px`
    PourBox.style.height = `${BoxHeight}px`
    PourBox.style.transform = `translate(${MinX - Pad}px, ${MinY - Pad}px)`
    PourBox.classList.toggle("Ready", Candidate.Ready)
    PourBoxFill.style.width = `${Math.max(0, (Width - 16) * Candidate.Progress)}px`
}

function UpdatePourSlider(Renderer, Session) {
    if (!Session) {
        PourSlider.style.display = "none"
        PourState.Dragging = false
        return
    }
    const Point = Renderer.ProjectToScreen(Session.UiX, Session.UiY, Session.UiZ)
    if (!Point) {
        PourSlider.style.display = "none"
        return
    }
    ApplyPourSliderSize()
    const X = Math.max(8, Math.min(window.innerWidth - PourState.Width - 8, Point.X - PourState.Width * 0.5))
    const Y = Math.max(8, Math.min(window.innerHeight - PourState.Height - 8, Point.Y - PourState.Height * 0.5))
    const Knob = PourState.Width - PourState.Pad * 2
    const Travel = PourState.Height - PourState.Pad * 2 - Knob
    PourSlider.style.display = "block"
    PourSlider.style.transform = `translate(${X}px, ${Y}px)`
    PourKnob.style.top = `${PourState.Pad + (1 - Session.Level) * Travel}px`
}

function UpdatePourBubble(Renderer, Session) {
    if (!Session) {
        PourBubble.style.display = "none"
        return
    }
    const Dest = Session.Dest ?? Session.Target
    if (!Dest || Dest.IsDestroyed) {
        PourBubble.style.display = "none"
        return
    }
    const Layout = Dest.GetLayerLayout()
    const T = Layout.HasLiquid ? Layout.LiquidTopT : Math.max(0.04, Layout.SolidTopT)
    const Y = Dest.Position[1] + T * Dest.EffectiveHeight
    const X = Dest.Position[0] - Dest.RadiusAt(Math.min(1, T)) * Dest.EffectiveScaleX - 0.06
    const Point = Renderer.ProjectToScreen(X, Y, Dest.Position[2])
    if (!Point) {
        PourBubble.style.display = "none"
        return
    }
    const Text = `${Session.Poured.toFixed(1)} mL  ${Session.Flow.toFixed(1)} mL/s`
    if (Text !== PourState.BubbleText) {
        PourState.BubbleText = Text
        PourBubble.textContent = Text
    }
    PourBubble.style.display = "block"
    PourBubble.style.transform = `translate(${Point.X - 10}px, ${Point.Y}px) translate(-100%, -50%)`
}

function UpdatePourUi(Renderer) {
    const Physics = Renderer.Physics
    PourState.Physics = Physics ?? null
    const Session = Physics?.PourSession ?? null
    const Candidate = Physics?.PourCandidate ?? null
    UpdatePourBox(Renderer, Session ? null : Candidate)
    UpdatePourSlider(Renderer, Session)
    UpdatePourBubble(Renderer, Session)
}

const BaseRender = globalThis.Renderer.prototype.Render

globalThis.Renderer.prototype.Render = function (Now) {
    BaseRender.call(this, Now)
    UpdatePourUi(this)
}