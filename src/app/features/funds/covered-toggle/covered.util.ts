// "Descontar lo cubierto por fondos": una sola preferencia para Inicio, Panorama y el Resumen, para que muestren lo mismo.
const STORAGE_KEY = 'jaz-exclude-covered';

export function readExcludeCovered(): boolean {
    try {
        return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
        return false;
    }
}

export function saveExcludeCovered(value: boolean): void {
    try {
        localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
        // Sin localStorage la preferencia no persiste entre recargas.
    }
}
