/* Demo prices only; live prices are stored in Supabase. */
window.CW_DEFAULT_TYPES = [
  ["Saloon / Sedan",20,20,15,20,30,120,100],
  ["SUV / 4x4",30,30,25,30,30,150,120],
  ["Motorbike (Motto)",15],
  ["Aboboya",20],
  ["Sprinter",40,40,30,40,30],
  ["Mini Kia",20,20,15,20,30],
  ["Kia Bongo",30,30,25,30,30],
  ["Kia Mighty",40,40,35,40,30],
  ["Coaster Bus",60,60,50,60,30],
  ["Kia Rhino",50,50,40,50,30],
  ["Heavy Duty",100,null,90,null,30],
  ["Urvan",30,30,25,30,30]
].map(function (r, i) {
  function value(k) { return r[k] == null ? null : r[k]; }
  return { name: r[0], sort_order: i + 1, active: true, wash: value(1), engine: value(2), blow: value(3), under: value(4), vacuum: value(5), premium: value(6), interior: value(7) };
});
