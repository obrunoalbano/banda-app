"use client";

import { useState } from "react";
import { Button } from "./Button";
import { CheckIcon, CopyIcon } from "./icons";
import type { ButtonSize, ButtonVariant } from "./styles";

/** Copia um texto e confirma no próprio botão ("Copiado"). */
export function CopyButton({
  text,
  label = "Copiar",
  variant = "ghost",
  size = "sm",
  disabled,
}: {
  text: string;
  label?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Sem permissão de clipboard: o texto continua visível para copiar manualmente.
    }
  }

  return (
    <Button
      variant={variant}
      size={size}
      icon={copied ? CheckIcon : CopyIcon}
      disabled={disabled}
      onClick={() => void copy()}
    >
      {copied ? "Copiado" : label}
    </Button>
  );
}
