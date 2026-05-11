import { TextAttributes } from "@opentui/core"
import { useTheme } from "@tui/context/theme"
import { useDialog } from "./dialog"
import { useKeyboard } from "@opentui/solid"
import { useKV } from "@tui/context/kv"
import { createMemo } from "solid-js"

export type SwitchingMode = "Switching" | "Escalation"

export function useCurrentMode() {
  const kv = useKV()
  const mode = createMemo(() => kv.get("security.mode", "escalation") as SwitchingMode)
  return mode
}

export function DialogSwitchingMode() {
  const dialog = useDialog()
  const { theme } = useTheme()
  const kv = useKV()
  const current = () => kv.get("security.mode", "escalation") as SwitchingMode

  useKeyboard((evt) => {
    if (evt.name === "escape") {
      dialog.clear()
    }
    if (evt.name === "return") {
      dialog.clear()
    }
  })

  const setMode = (mode: SwitchingMode) => {
    kv.set("security.mode", mode)
  }

  return (
    <box paddingLeft={2} paddingRight={2} flexDirection="column" gap={1}>
      <box flexDirection="row" justifyContent="space-between">
        <text attributes={TextAttributes.BOLD} fg={theme.text}>
          Security Auto-Correction Mode
        </text>
        <text fg={theme.textMuted} onMouseUp={() => dialog.clear()}>
          esc
        </text>
      </box>
      <box flexDirection="row" gap={1} paddingBottom={1}>
        <text fg={theme.textMuted}>Current mode:</text>
        <text attributes={TextAttributes.BOLD} fg={theme.primary}>
          {current()}
        </text>
      </box>
      <box paddingBottom={1}>
        <text fg={theme.textMuted}>Controls how the Security Expert agent reviews code changes after generation:</text>
      </box>
      <box flexDirection="column" gap={1} paddingBottom={1}>
        <box
          backgroundColor={current() === "Switching" ? theme.primary : theme.backgroundMenu}
          paddingLeft={2}
          paddingRight={2}
          onKeyDown={() => setMode("Switching")}
          onMouseUp={() => setMode("Switching")}
        >
          <text
            fg={current() === "Switching" ? theme.selectedListItemText : theme.text}
            attributes={current() === "Switching" ? TextAttributes.BOLD : undefined}
          >
            Switching
          </text>
        </box>
        <box paddingLeft={2}>
          <text fg={theme.textMuted}>
            Coder and Security Expert use different models. Security Expert uses a dedicated Security-specialized model
            (default: DeepSeek Reasoner).
          </text>
        </box>
        <box
          backgroundColor={current() === "Escalation" ? theme.primary : theme.backgroundMenu}
          paddingLeft={2}
          paddingRight={2}
          onKeyDown={() => setMode("Escalation")}
          onMouseUp={() => setMode("Escalation")}
        >
          <text
            fg={current() === "Escalation" ? theme.selectedListItemText : theme.text}
            attributes={current() === "Escalation" ? TextAttributes.BOLD : undefined}
          >
            Escalation (default)
          </text>
        </box>
        <box paddingLeft={2}>
          <text fg={theme.textMuted}>
            Both use the same model. If the Security loop exceeds the max iteration count (default 3), the system
            escalates to DeepSeek Reasoner automatically.
          </text>
        </box>
      </box>
      <box flexDirection="row" justifyContent="space-between">
        <text fg={theme.textMuted}>/Switching_mode — click or press return</text>
        <box paddingLeft={3} paddingRight={3} backgroundColor={theme.primary} onMouseUp={() => dialog.clear()}>
          <text fg={theme.selectedListItemText}>ok</text>
        </box>
      </box>
    </box>
  )
}
