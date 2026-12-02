export type Snack = {
  name: string;
  category: string;
  image: string;
  gallery: string[];
  tint: string;
};

const imagePath = (filename: string) =>
  `/__mockup/images/rudrant-products/${filename}.webp`;

const snack = (
  name: string,
  category: string,
  tint: string,
  ...images: string[]
): Snack => {
  const gallery = images.map(imagePath);
  return { name, category, tint, gallery, image: gallery[0] };
};

export const categories = [
  { name: "Gathiya", note: "Explore the varieties", color: "sun" },
  { name: "Sev", note: "Browse the sev range", color: "leaf" },
  { name: "Mixes & Bhel", note: "Discover the mixes", color: "pink" },
  { name: "Chewda", note: "Browse chewda favourites", color: "blue" },
  { name: "Dal & Kathol", note: "Explore the range", color: "cream" },
  { name: "Traditional Snacks", note: "See familiar names", color: "pink" },
];

// Keep each item in its category. Add future catalogue entries using `snack()`
// and the relevant image filenames so the homepage filters stay in sync.
export const products: Snack[] = [
  snack("Bhavnagari Gathiya", "Gathiya", "sun", "pack-bhavnagari-gathiya"),
  snack("Gagan Gathiya", "Gathiya", "leaf", "pack-gagan-gathiya"),
  snack("Jara Gathiya", "Gathiya", "pink", "pack-jara-gathiya"),
  snack("Kumbhaniya Gathiya", "Gathiya", "cream", "pack-kumbhaniya-gathiya"),
  snack("Masala Gathiya", "Gathiya", "sun", "bowl-masala-gathiya-1", "pack-masala-gathiya"),
  snack("Patra Gathiya", "Gathiya", "leaf", "bowl-patra-gathiya", "pack-patra-gathiya"),
  snack("Tikha Gathiya", "Gathiya", "pink", "bowl-tikha-gathiya"),
  snack("Vanela Gathiya", "Gathiya", "cream", "bowl-vanela-gathiya"),

  snack("Fudina Sev", "Sev", "leaf", "pack-fudina-sev"),
  snack("Plain Sev", "Sev", "sun", "bowl-plain-sev-1", "bowl-plain-sev-2", "bowl-plain-sev-3", "pack-plain-sev"),
  snack("Medium Sev", "Sev", "cream", "bowl-medium-sev-1", "bowl-medium-sev-2"),
  snack("Ratlami Sev", "Sev", "pink", "bowl-ratlami-sev-1", "bowl-ratlami-sev-3"),
  snack("Soup Sev", "Sev", "blue", "bowl-soup-sev"),
  snack("Tikhi Sev", "Sev", "leaf", "bowl-tikhi-sev-2"),

  snack("Garlic Mix", "Mixes & Bhel", "leaf", "pack-garlic-mix"),
  snack("Manglori Mix", "Mixes & Bhel", "sun", "pack-manglori-mix"),
  snack("Papad Makai Mix", "Mixes & Bhel", "cream", "bowl-papad-makai-1", "bowl-papad-makai-4", "pack-papad-makai-mix"),
  snack("Rajwadi Mix", "Mixes & Bhel", "pink", "bowl-rajwadi-mix", "bowl-rajwadi-mix-2", "pack-rajwadi-mix"),
  snack("Rudrant Bhel Mix", "Mixes & Bhel", "blue", "bowl-rudrant-bhel-front-2", "bowl-rudrant-bhel-1", "pack-rudrant-bhel-mix"),
  snack("Surti Mix", "Mixes & Bhel", "leaf", "bowl-surti-mix", "pack-surti-mix"),
  snack("Marwadi Mix", "Mixes & Bhel", "sun", "bowl-marwadi-mix-2"),
  snack("Nadiyadi Mix", "Mixes & Bhel", "cream", "bowl-nadiyadi-mix"),
  snack("Navratan Mix", "Mixes & Bhel", "pink", "bowl-navratan-mix-2"),
  snack("Punjabi Mix", "Mixes & Bhel", "blue", "bowl-punjabi-mix-3"),
  snack("Punjabi Tadka", "Mixes & Bhel", "leaf", "bowl-punjabi-tadka"),
  snack("Tikha Bhel", "Mixes & Bhel", "sun", "bowl-tikha-bhel"),

  snack("Tikha Farali Chewda", "Chewda", "sun", "bowl-tikha-farali", "pack-tikha-farali-chewda"),
  snack("Mitha Farali Chewda", "Chewda", "cream", "bowl-mitha-farali"),
  snack("Pineapple Chewda", "Chewda", "pink", "bowl-pineapple-chewda"),
  snack("Rice Poha Chewdo", "Chewda", "blue", "bowl-rice-poha-chewdo"),

  snack("Bhatha Kani", "Dal & Kathol", "cream", "pack-bhatha-kani"),
  snack("Garlic Kani", "Dal & Kathol", "leaf", "pack-garlic-kani"),
  snack("Methi Kani", "Dal & Kathol", "sun", "bowl-methi-kani", "bowl-methi-kani-top"),
  snack("Masala Sing", "Dal & Kathol", "pink", "bowl-masala-sing-2"),
  snack("Soya Kathol", "Dal & Kathol", "blue", "bowl-soya-kathol-1", "bowl-soya-kathol-2", "bowl-soya-kathol-3", "bowl-soya-kathol-4"),

  snack("Chat Puri", "Traditional Snacks", "sun", "pack-chat-puri"),
  snack("Fulwadi", "Traditional Snacks", "pink", "pack-fulwadi"),
  snack("Limbu Mari Bhajiya", "Traditional Snacks", "leaf", "pack-limbu-mari-bhajiya-pouch"),
  snack("Masala Boondi", "Traditional Snacks", "cream", "bowl-masala-boondi"),
  snack("Plain Boondi", "Traditional Snacks", "blue", "bowl-plain-boondi"),
  snack("Papad Pauva", "Traditional Snacks", "sun", "bowl-papad-pauva"),
  snack("Shing Bhajiya", "Traditional Snacks", "pink", "bowl-shing-bhajiya-1"),
  snack("Tikhi Fafdi", "Traditional Snacks", "leaf", "bowl-tikhi-fafdi-1"),
];

export const homePhotography = {
  hero: imagePath("bowl-rudrant-bhel-front-2"),
  story: imagePath("bowl-masala-gathiya-1"),
};

export const findProduct = (name?: string) =>
  products.find((product) => product.name.toLowerCase() === name?.toLowerCase()) ?? products[0];
