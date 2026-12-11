const ValveStyle = document.createElement("style")
ValveStyle.textContent = `
.ValvePanel {
    position: fixed;
    left: 0;
    top: 0;
    z-index: 6;
    display: none;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 8px 4px;
    border-radius: 26px;
    background: rgba(255, 255, 255, 0.97);
    box-shadow: 0 10px 28px rgba(8, 24, 52, 0.32);
    color: rgb(46, 120, 214);
    touch-action: none;
}
.ValveSlider {
    position: relative;
    cursor: ns-resize;
    touch-action: none;
}
.ValveRail {
    position: absolute;
    left: 50%;
    width: 3px;
    transform: translateX(-50%);
    border-radius: 2px;
    background: rgba(46, 120, 214, 0.16);
}
.ValveMid {
    position: absolute;
    left: 50%;
    width: 14px;
    height: 2px;
    transform: translate(-50%, -50%);
    background: rgba(46, 120, 214, 0.38);
}
.ValveKnob {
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
.ValveKnob.Open {
    background: rgb(46, 120, 214);
    color: #ffffff;
}
.ValveDropBtn {
    border: none;
    border-radius: 50%;
    background: rgb(46, 120, 214);
    color: #ffffff;
    font-size: 12px;
    font-weight: 700;
    padding: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    touch-action: manipulation;
}
.ValveDropBtn:active {
    transform: scale(0.92);
}
.ValveInfo {
    font-size: 9.5px;
    line-height: 1.3;
    text-align: center;
    white-space: nowrap;
    cursor: pointer;
}
.ValveInfo strong {
    display: block;
    font-size: 10px;
}
`
document.head.appendChild(ValveStyle)

const ValveCoarse = matchMedia("(pointer: coarse)").matches
const ValveWidth = ValveCoarse ? 62 : 52
const ValveSliderHeight = ValveCoarse ? 150 : 122
const ValveKnobSize = ValveCoarse ? 42 : 34
const ValveTravel = ValveSliderHeight - ValveKnobSize
const ValvePanels = new Map()

function MakeValvePanel(Vessel) {
    const Root = document.createElement("div")
    Root.className = "ValvePanel"
    Root.style.width = `${ValveWidth}px`

    const SliderWidth = ValveWidth - 8
    const Slider = document.createElement("div")
    Slider.className = "ValveSlider"
    Slider.style.width = `${SliderWidth}px`
    Slider.style.height = `${ValveSliderHeight}px`

    const Rail = document.createElement("div")
    Rail.className = "ValveRail"
    Rail.style.top = `${ValveKnobSize * 0.5}px`
    Rail.style.height = `${ValveTravel}px`

    const Mid = document.createElement("div")
    Mid.className = "ValveMid"
    Mid.style.top = `${ValveKnobSize * 0.5 + ValveTravel * 0.5}px`

    const Knob = document.createElement("div")
    Knob.className = "ValveKnob"
    Knob.style.width = `${ValveKnobSize}px`
    Knob.style.height = `${ValveKnobSize}px`
    Knob.style.left = `${(SliderWidth - ValveKnobSize) * 0.5}px`
    Knob.innerHTML = `<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none"><path d="M5 15 L12 8 L19 15" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`

    Slider.append(Rail, Mid, Knob)

    const DropBtn = document.createElement("button")
    DropBtn.type = "button"
    DropBtn.className = "ValveDropBtn"
    DropBtn.title = "Release exactly one drop"
    DropBtn.textContent = "+1"
    DropBtn.style.width = `${ValveKnobSize}px`
    DropBtn.style.height = `${ValveKnobSize}px`

    const Info = document.createElement("div")
    Info.className = "ValveInfo"
    Info.title = "Tap to reset the counter"
    const StateEl = document.createElement("strong")
    const AmountEl = document.createElement("span")
    Info.append(StateEl, AmountEl)

    Root.append(Slider, DropBtn, Info)
    document.body.appendChild(Root)

    let Dragging = false

    const FromEvent = Event => {
        const Rect = Slider.getBoundingClientRect()
        const Top = Rect.top + ValveKnobSize * 0.5
        const Bottom = Rect.bottom - ValveKnobSize * 0.5
        const Value = Math.max(0, Math.min(1, (Bottom - Event.clientY) / Math.max(1, Bottom - Top)))
        Vessel.Valve = Value < 0.04 ? 0 : Value
    }

    Slider.addEventListener("pointerdown", Event => {
        Event.preventDefault()
        Event.stopPropagation()
        Dragging = true
        try { Slider.setPointerCapture(Event.pointerId) } catch {}
        FromEvent(Event)
    })

    Slider.addEventListener("pointermove", Event => {
        if (!Dragging) return
        Event.stopPropagation()
        FromEvent(Event)
    })

    const EndDrag = () => { Dragging = false }
    Slider.addEventListener("pointerup", EndDrag)
    Slider.addEventListener("pointercancel", EndDrag)
    Slider.addEventListener("lostpointercapture", EndDrag)

    Root.addEventListener("wheel", Event => {
        Event.preventDefault()
        Event.stopPropagation()
        const Next = Math.max(0, Math.min(1, Vessel.Valve - Math.sign(Event.deltaY) * 0.01))
        Vessel.Valve = Next
    }, { passive: false })

    DropBtn.addEventListener("pointerdown", Event => {
        Event.preventDefault()
        Event.stopPropagation()
        Vessel.DropQueue = Math.min(20, Vessel.DropQueue + 1)
    })

    Info.addEventListener("click", () => {
        Vessel.DispensedMl = 0
        Vessel.DropCount = 0
    })

    return { Root, Knob, StateEl, AmountEl, LastState: "", LastAmount: "" }
}

function UpdateValvePanel(Renderer, Vessel, Panel) {
    const Anchor = Vessel.Grabbed
        ? null
        : Renderer.ProjectToScreen(
            Vessel.Position[0] + 0.55 * Vessel.EffectiveScaleX,
            Vessel.Position[1] + 0.24 * Vessel.EffectiveScaleY,
            Vessel.Position[2]
        )
    if (!Anchor) {
        Panel.Root.style.display = "none"
        return
    }
    Panel.Root.style.display = "flex"
    const W = Panel.Root.offsetWidth
    const H = Panel.Root.offsetHeight
    const X = Math.max(8, Math.min(window.innerWidth - W - 8, Anchor.X + 14))
    const Y = Math.max(8, Math.min(window.innerHeight - H - 8, Anchor.Y - H * 0.5))
    Panel.Root.style.transform = `translate(${X}px, ${Y}px)`
    Panel.Knob.style.top = `${(1 - Vessel.Valve) * ValveTravel}px`
    Panel.Knob.classList.toggle("Open", Vessel.Valve > 0.02)

    let State = "Closed"
    if (Vessel.Sealed || Vessel.HasBalloon) State = "Stopper on"
    else if (Vessel.TotalLiquidVolume < 0.05) State = "Empty"
    else if (Vessel.Valve > 0.02) State = Vessel.Valve <= 0.5 ? `${Vessel.ValveRate.toFixed(1)}/s` : `${Vessel.ValveFlow.toFixed(1)}mL/s`
    const Amount = `${Vessel.DispensedMl.toFixed(2)}mL`
    if (State !== Panel.LastState) {
        Panel.LastState = State
        Panel.StateEl.textContent = State
    }
    if (Amount !== Panel.LastAmount) {
        Panel.LastAmount = Amount
        Panel.AmountEl.textContent = Amount
    }
}

function UpdateValvePanels(Renderer) {
    const Physics = Renderer.Physics
    const Seen = new Set()
    if (Physics) {
        for (const Vessel of Physics.Vessels) {
            if (Vessel.IsDestroyed || !Vessel.IsSeparatory) continue
            Seen.add(Vessel.Id)
            let Panel = ValvePanels.get(Vessel.Id)
            if (!Panel) {
                Panel = MakeValvePanel(Vessel)
                ValvePanels.set(Vessel.Id, Panel)
            }
            UpdateValvePanel(Renderer, Vessel, Panel)
        }
    }
    for (const [Id, Panel] of ValvePanels) {
        if (Seen.has(Id)) continue
        Panel.Root.remove()
        ValvePanels.delete(Id)
    }
}

const BaseValveRender = globalThis.Renderer.prototype.Render

globalThis.Renderer.prototype.Render = function (Now) {
    BaseValveRender.call(this, Now)
    UpdateValvePanels(this)
}