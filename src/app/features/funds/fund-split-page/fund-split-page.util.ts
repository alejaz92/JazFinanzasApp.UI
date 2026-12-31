import { FundSplitSource, SplitAccount, SplitAccountRow, SplitAccountSection, SplitCorrections } from '../models/fund-split.model';

// Cada cuánto se consulta una propuesta que Claude está armando. El backend la da por cortada a los 10 minutos.
export const SPLIT_POLL_MS = 5_000;

export const SOURCE_LABELS: Record<FundSplitSource, string> = {
    CLAUDE: 'Propuesta de Claude',
    RULES: 'Propuesta por reglas: no tiene en cuenta cómo viene el mes',
};

// Un renglón de la cuenta mientras se corrige.
export interface EditRow {
    row: SplitAccountRow;
    exclude: boolean;
    pesos: number | null;
    dollars: number | null;
    showPesos: boolean;
    showDollars: boolean;
}

export type SectionKey = 'freeCash' | 'unpaid' | 'daily' | 'beforeIncome';

export interface EditSection {
    key: SectionKey;
    title: string;
    // Lo que pesa en el total: la primera suma, las otras restan.
    sign: 1 | -1;
    empty: string;
    rows: EditRow[];
    totalUsd: number;
    open: boolean;
}

const SECTIONS: { key: SectionKey; title: string; sign: 1 | -1; empty: string }[] = [
    { key: 'freeCash', title: 'Plata libre hoy', sign: 1, empty: 'No hay efectivo en el día a día.' },
    { key: 'unpaid', title: 'Falta pagar este mes', sign: -1, empty: 'No falta pagar nada.' },
    { key: 'daily', title: 'Día a día hasta fin de mes', sign: -1, empty: '' },
    { key: 'beforeIncome', title: 'Vence antes de cobrar', sign: -1, empty: 'Nada vence antes de que cobres.' },
];

const round2 = (value: number) => Math.round(value * 100) / 100;

export function editSections(account: SplitAccount): EditSection[] {
    return SECTIONS.map(s => {
        const section: SplitAccountSection = account[s.key];
        return {
            ...s,
            totalUsd: section.totalUsd,
            open: s.key === 'unpaid' && section.rows.length > 0,
            rows: section.rows.map(row => ({
                row,
                exclude: row.excluded,
                pesos: row.calculatedPesos,
                dollars: row.calculatedDollars,
                showDollars: row.calculatedDollars !== 0,
                showPesos: row.calculatedPesos !== 0 || row.calculatedDollars === 0,
            })),
        };
    });
}

export function rowUsd(edit: EditRow, pesosPerUsd: number): number {
    if (edit.exclude) return 0;
    return round2((Number(edit.pesos) || 0) / pesosPerUsd + (Number(edit.dollars) || 0));
}

// La misma cuenta que hace el backend, para verla cambiar mientras se corrige; la que vale es la suya. Actualiza los
// totales de cada sección y devuelve el total para repartir.
export function recalculate(sections: EditSection[], account: SplitAccount, keepNextMonth: boolean): number {
    let total = 0;
    for (const section of sections) {
        const rows = section.rows.filter(r => r.row.kind !== 'RESERVED');
        let sum = rows.reduce((acc, r) => acc + rowUsd(r, account.pesosPerUsd), 0);
        // Lo apartado nunca supera el efectivo que se cuenta.
        const reserved = section.rows.find(r => r.row.kind === 'RESERVED');
        if (reserved) {
            const applied = Math.max(0, Math.min(-reserved.row.calculatedDollars, sum));
            reserved.dollars = -applied;
            sum -= applied;
        }
        section.totalUsd = round2(sum);
        total += section.sign * section.totalUsd;
    }
    if (keepNextMonth) total -= account.nextMonth.shortfallUsd;
    return Math.floor(round2(total));
}

// Lo que se había escrito, sobre una cuenta recién pedida.
export function reapply(sections: EditSection[], previous: EditSection[]): void {
    const edited = new Map(previous.flatMap(s => s.rows).map(r => [r.row.key, r]));
    for (const edit of sections.flatMap(s => s.rows)) {
        const before = edited.get(edit.row.key);
        if (!before || edit.row.kind === 'RESERVED') continue;
        edit.exclude = before.exclude;
        if (before.pesos !== before.row.calculatedPesos) edit.pesos = before.pesos;
        if (before.dollars !== before.row.calculatedDollars) edit.dollars = before.dollars;
    }
}

// Solo lo que se cambió respecto de lo calculado.
export function corrections(sections: EditSection[], keepNextMonth: boolean): SplitCorrections {
    const result: SplitCorrections = { rows: [], dailyPesos: null, keepNextMonth };
    for (const edit of sections.flatMap(s => s.rows)) {
        const { row } = edit;
        if (row.kind === 'RESERVED') continue;
        const pesos = Number(edit.pesos) || 0;
        const dollars = Number(edit.dollars) || 0;
        const pesosChanged = pesos !== row.calculatedPesos;
        const dollarsChanged = dollars !== row.calculatedDollars;

        if (row.kind === 'DAILY') {
            if (edit.exclude) result.rows.push({ key: row.key, exclude: true });
            else if (pesosChanged) result.dailyPesos = pesos;
            continue;
        }
        if (edit.exclude) result.rows.push({ key: row.key, exclude: true });
        else if (pesosChanged || dollarsChanged) {
            result.rows.push({
                key: row.key, exclude: false,
                ...(pesosChanged ? { pesos } : {}),
                ...(dollarsChanged ? { dollars } : {}),
            });
        }
    }
    return result;
}

// En qué moneda se ven los totales; cada monto se sigue corrigiendo en la suya.
export type ViewCurrency = 'ARS' | 'USD';

export function rowValue(edit: EditRow, pesosPerUsd: number, currency: ViewCurrency): number {
    if (currency === 'USD') return rowUsd(edit, pesosPerUsd);
    if (edit.exclude) return 0;
    return round2((Number(edit.pesos) || 0) + (Number(edit.dollars) || 0) * pesosPerUsd);
}

export function sectionValue(section: EditSection, pesosPerUsd: number, currency: ViewCurrency): number {
    if (currency === 'USD') return section.totalUsd;
    return round2(section.rows.reduce((sum, r) => sum + rowValue(r, pesosPerUsd, currency), 0));
}

export interface LineRow {
    fundId: number;
    name: string;
    suggested: number;
    amount: number | null;
    reason: string | null;
}

export function linesTotal(rows: LineRow[]): number {
    return round2(rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0));
}

// Por qué no se puede confirmar; null si se puede. Es lo mismo que rechaza el backend.
export function confirmProblem(rows: LineRow[], freeCashUsd: number): string | null {
    if (rows.some(r => Number(r.amount) < 0)) return 'Los montos no pueden ser negativos.';
    const total = linesTotal(rows);
    if (total <= 0) return 'No hay nada para apartar: podés descartar el reparto.';
    if (total > freeCashUsd) return 'No hay tanto efectivo sin apartar en el día a día.';
    return null;
}
