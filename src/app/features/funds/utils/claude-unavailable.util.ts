// Por qué no se le puede pedir nada a Claude, para el reparto y las recomendaciones.
export type ClaudeUnavailableReason = 'ASSISTANT_DISABLED' | 'NO_CREDIT' | 'BUDGET_REACHED';

export const CLAUDE_UNAVAILABLE_TEXTS: Record<ClaudeUnavailableReason, string> = {
    ASSISTANT_DISABLED: 'Tu usuario no tiene el asistente habilitado.',
    NO_CREDIT: 'No hay saldo para Claude.',
    BUDGET_REACHED: 'Llegaste al tope de gasto del mes para Claude. Se renueva el día 1.',
};

export function claudeUnavailableText(reason: ClaudeUnavailableReason | null | undefined): string | null {
    return reason ? CLAUDE_UNAVAILABLE_TEXTS[reason] : null;
}
