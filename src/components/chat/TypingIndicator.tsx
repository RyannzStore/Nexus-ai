import { MODEL_PRESETS, type ModelKey } from "@/lib/ai/catalog";
import { dropStyle } from "./ModelSelector";

export function TypingIndicator({ model }: { model: ModelKey }) {
  return (
    <div className="typing" role="status" style={dropStyle(model)}>
      <span className="typing-drops" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="shimmer">{MODEL_PRESETS[model].thinkingLabel}</span>
    </div>
  );
}
