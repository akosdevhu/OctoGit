// Egyszerű eseményközvetítő: ha az app módosít valamit a GitHubon (kiadás, commit, issue, beállítás...), a képernyők
// ezen keresztül kapnak jelzést, hogy frissítsék az adataikat.
const subs = new Set();
let timers = [];

// Az első frissítés azonnal fut, a többi késleltetve: a GitHub oldalán a változás (különösen a kiadások listája,
// a keresés és a számlálók) néha csak másodpercek múlva látszik, ezért párszor egymás után újratöltünk.
export const REFRESH_DELAYS = [0, 1200, 3000, 6000, 11000];

export const onDataChanged = (cb) => {
  subs.add(cb);
  return () => subs.delete(cb);
};

export function refreshSoon(delays = REFRESH_DELAYS) {
  timers.forEach(clearTimeout);
  timers = delays.map((d) =>
    setTimeout(() => {
      subs.forEach((cb) => {
        try {
          cb();
        } catch (e) {}
      });
    }, d)
  );
}
