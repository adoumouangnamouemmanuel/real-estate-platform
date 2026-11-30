export const COUNTRIES = [
  { code: "BF", name: "Burkina Faso", currency: "XOF" },
  { code: "GH", name: "Ghana", currency: "GHS" },
  { code: "CM", name: "Cameroon", currency: "XAF" },
] as const;
export type CountryCode = (typeof COUNTRIES)[number]["code"];
export const PILOT_COUNTRY: CountryCode = "BF";
