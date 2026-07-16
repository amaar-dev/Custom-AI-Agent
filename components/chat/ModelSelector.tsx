"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useModels } from "@/hooks/useModels";

interface ModelSelectorProps {
  /** Currently selected model id. */
  value: string;
  /** Called with the new model id when the user picks a model. */
  onChange: (modelId: string) => void;
  /** Optionally disable the selector (e.g. while streaming). */
  disabled?: boolean;
}

/**
 * ModelSelector — reusable dropdown for choosing an OpenRouter model.
 *
 * Controlled component: the selected model is owned by the parent
 * (`Chat.tsx`). Options are fetched dynamically (free models only, sorted,
 * cached for the session) via `useModels`, falling back to the built-in list.
 */
export default function ModelSelector({
  value,
  onChange,
  disabled,
}: ModelSelectorProps) {
  const { models } = useModels();

  // Ensure the currently-selected model always has an option, even if it isn't
  // in the fetched list (so the trigger never shows the placeholder for it).
  const options = models.some((m) => m.id === value)
    ? models
    : [{ id: value, name: value }, ...models];

  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger aria-label="Select model" className="min-w-[160px]">
        <SelectValue placeholder="Select model" />
      </SelectTrigger>
      <SelectContent>
        {options.map((model) => (
          <SelectItem key={model.id} value={model.id}>
            {model.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
