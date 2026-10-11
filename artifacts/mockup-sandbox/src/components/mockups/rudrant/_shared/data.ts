export type Snack = { name: string; category: string; image: string; tint: string };

const hero = "/__mockup/images/rudrant-hero.jpg";
const assortment = "/__mockup/images/rudrant-snacks.jpg";

export const categories = [
  { name: "Gathiya", note: "A familiar Gujarati favourite", color: "sun" },
  { name: "Sev", note: "Fine, crisp & ready to sprinkle", color: "leaf" },
  { name: "Mixes & Bhel", note: "A little bit of everything", color: "pink" },
  { name: "Chewda", note: "Light, lively crunch", color: "blue" },
  { name: "Dal & Kathol", note: "Small bites, big crunch", color: "cream" },
  { name: "Traditional Snacks", note: "The ones around the table", color: "pink" },
  { name: "Sticks", note: "A playful savoury crunch", color: "leaf" },
];

export const products: Snack[] = [
  { name: "Masala gathiya", category: "Gathiya", image: hero, tint: "sun" },
  { name: "Vanela gathiya", category: "Gathiya", image: assortment, tint: "cream" },
  { name: "Champakali gathiya", category: "Gathiya", image: hero, tint: "pink" },
  { name: "Bhavnagari gathiya", category: "Gathiya", image: assortment, tint: "leaf" },
  { name: "Plain sev", category: "Sev", image: assortment, tint: "sun" },
  { name: "Nylon sev", category: "Sev", image: hero, tint: "cream" },
  { name: "Garlic sev", category: "Sev", image: assortment, tint: "pink" },
  { name: "Tikha mitha mix", category: "Mixes & Bhel", image: assortment, tint: "leaf" },
  { name: "Rajwadi mix", category: "Mixes & Bhel", image: hero, tint: "sun" },
  { name: "Rudrant bhel mix", category: "Mixes & Bhel", image: assortment, tint: "pink" },
  { name: "Tikha farali chewda", category: "Chewda", image: hero, tint: "cream" },
  { name: "Mitha farali chewda", category: "Chewda", image: assortment, tint: "leaf" },
  { name: "Chana dal", category: "Dal & Kathol", image: hero, tint: "sun" },
  { name: "Mix kathol", category: "Dal & Kathol", image: assortment, tint: "cream" },
  { name: "Fulwadi", category: "Traditional Snacks", image: hero, tint: "pink" },
  { name: "Sing bhajiya", category: "Traditional Snacks", image: assortment, tint: "leaf" },
  { name: "Soya selfie stick", category: "Sticks", image: hero, tint: "sun" },
  { name: "Manchurian selfie stick", category: "Sticks", image: assortment, tint: "cream" },
];

export const findProduct = (name?: string) =>
  products.find((product) => product.name.toLowerCase() === name?.toLowerCase()) ?? products[0];
