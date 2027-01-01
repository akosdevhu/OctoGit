// Külön fájlban, hogy a Btn és a GlassCard ne importálja körbe egymást.
// A kártyák üvege: valódi Liquid Glass (lencsehatással), alatta semleges sötétítéssel.
export const DIM = 'rgba(0,0,0,0.4)'; // a kártya alatti sötétítés: nagyobb utolsó szám = sötétebb
export const CARD_LOOK = {
  tintColor: DIM,
  // Ha az üveg épp nem látja a hátteret, a könyvtár alapból majdnem fekete kitöltést rajzol; helyette csak sötétítés.
  fallbackColor: DIM,
  blurRadius: 6,
  uniforms: { saturation: 1 },
};
