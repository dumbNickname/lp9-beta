import { readLocal, writeLocal } from "~/lib/storage";

// Home-screen "set up a passkey" card, dismissed per device (D-60.6); the
// card stays in Settings.
export const VAULT_PROMPT_HIDDEN_KEY = "vault_prompt_hidden";

export const vaultPromptHidden = (): boolean => readLocal(VAULT_PROMPT_HIDDEN_KEY) !== null;
export const hideVaultPrompt = (): void => writeLocal(VAULT_PROMPT_HIDDEN_KEY, "1");
