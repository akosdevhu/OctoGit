import { tr } from '../i18n/index';

export const NO_WRITE = 'Nincs írási jogod ehhez a repóhoz (vagy a belépési token nem engedi a módosítást).';

export const commitErr = (e) =>
  e && e.status === 422
    ? 'Ilyen nevű fájl már létezik ezen az útvonalon.'
    : e && e.status === 409
    ? 'Az ág közben megváltozott a GitHubon. Próbáld újra.'
    : e && (e.status === 403 || e.status === 404)
    ? NO_WRITE
    : `Nem sikerült menteni (${e && e.status ? 'HTTP ' + e.status : (e && e.message) || 'ismeretlen hiba'}).`;

export const errText = (e) =>
  e && e.status === 404
    ? 'Nem található (vagy privát, és nincs hozzáférésed).'
    : e && e.status === 403
    ? 'A GitHub átmenetileg korlátozta a kéréseket. Próbáld később.'
    : 'Nem sikerült betölteni. Ellenőrizd az internetkapcsolatot.';

const writeErr = (e) =>
  e && e.status === 401
    ? 'Lejárt a bejelentkezés.'
    : e && e.status === 403
    ? 'Nincs jogod ehhez (vagy a belépési token nem engedi).'
    : e && e.status === 404
    ? 'Nem található, vagy nincs jogod hozzá.'
    : e && e.status === 410
    ? 'Ebben a repóban ki van kapcsolva az issues.'
    : e && e.status === 422
    ? 'A GitHub elutasította a kérést.'
    : e && e.status === 405
    ? 'Ez most nem lehetséges.'
    : e && e.status === 409
    ? 'Közben megváltozott. Frissítsd az oldalt.'
    : 'Nem sikerült. Ellenőrizd az internetkapcsolatot.';

export const withDetail = (e) => `${tr(writeErr(e))}${e && e.detail ? ` (${e.detail})` : ''}`;
