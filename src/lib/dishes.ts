// Dish names for the search box's suggestions, Greek and English. Matching ignores accents and case,
// works in either language and in Greeklish ("mousakas" finds Μουσακάς), and runs on the device: no request, no cost.

export const DISHES: [el: string, en: string][] = [
  // Greek classics
  ['Μουσακάς', 'Moussaka'],
  ['Παστίτσιο', 'Pastitsio'],
  ['Γεμιστά', 'Gemista (stuffed tomatoes and peppers)'],
  ['Σουβλάκι', 'Souvlaki'],
  ['Γύρος', 'Gyros'],
  ['Μπιφτέκια', 'Greek beef patties (bifteki)'],
  ['Κεφτεδάκια', 'Keftedes (meatballs)'],
  ['Σουτζουκάκια', 'Soutzoukakia'],
  ['Γιουβαρλάκια', 'Youvarlakia (meatball soup)'],
  ['Γιουβέτσι', 'Giouvetsi (orzo with beef)'],
  ['Κοκκινιστό', 'Kokkinisto (beef in tomato sauce)'],
  ['Στιφάδο', 'Stifado'],
  ['Κλέφτικο', 'Kleftiko'],
  ['Παϊδάκια', 'Lamb chops'],
  ['Αρνί στο φούρνο με πατάτες', 'Roast lamb with potatoes'],
  ['Κοτόπουλο λεμονάτο', 'Lemon chicken'],
  ['Κοτόπουλο με πατάτες στο φούρνο', 'Roast chicken with potatoes'],
  ['Κοτόσουπα αυγολέμονο', 'Avgolemono chicken soup'],
  ['Φασολάδα', 'Fasolada (bean soup)'],
  ['Φακές', 'Lentil soup (fakes)'],
  ['Ρεβυθάδα', 'Chickpea soup (revithada)'],
  ['Γίγαντες', 'Gigantes (baked giant beans)'],
  ['Φασολάκια λαδερά', 'Green beans in tomato sauce'],
  ['Μπριάμ', 'Briam (roasted vegetables)'],
  ['Ιμάμ μπαϊλντί', 'Imam bayildi'],
  ['Παπουτσάκια', 'Papoutsakia (stuffed eggplant)'],
  ['Σπανακόπιτα', 'Spanakopita'],
  ['Τυρόπιτα', 'Tiropita (cheese pie)'],
  ['Κολοκυθόπιτα', 'Zucchini pie'],
  ['Σπανακόρυζο', 'Spanakorizo (spinach rice)'],
  ['Λαχανόρυζο', 'Cabbage rice'],
  ['Πρασόρυζο', 'Leek rice'],
  ['Ντολμαδάκια', 'Dolmades'],
  ['Λαχανοντολμάδες', 'Stuffed cabbage rolls'],
  ['Κολοκυθοκεφτέδες', 'Zucchini fritters'],
  ['Ντοματοκεφτέδες', 'Tomato fritters'],
  ['Χωριάτικη σαλάτα', 'Greek salad'],
  ['Ντάκος', 'Dakos'],
  ['Τζατζίκι', 'Tzatziki'],
  ['Μελιτζανοσαλάτα', 'Eggplant dip'],
  ['Ταραμοσαλάτα', 'Taramasalata'],
  ['Φάβα', 'Fava (split pea puree)'],
  ['Σαγανάκι', 'Saganaki'],
  ['Γαρίδες σαγανάκι', 'Shrimp saganaki'],
  ['Χταπόδι στη σχάρα', 'Grilled octopus'],
  ['Καλαμαράκια τηγανητά', 'Fried calamari'],
  ['Μπακαλιάρος σκορδαλιά', 'Salt cod with skordalia'],
  ['Ψάρι πλακί', 'Baked fish plaki'],
  ['Σαρδέλες στη σχάρα', 'Grilled sardines'],
  ['Τσιπούρα στη σχάρα', 'Grilled sea bream'],
  ['Λαβράκι στο φούρνο', 'Baked sea bass'],
  ['Γαριδομακαρονάδα', 'Shrimp pasta'],
  ['Μακαρόνια με κιμά', 'Spaghetti with meat sauce'],
  ['Χυλοπίτες με κοτόπουλο', 'Hilopites with chicken'],
  ['Κριθαρότο', 'Orzo risotto (kritharoto)'],
  ['Τραχανάς', 'Trahanas soup'],
  ['Χορτόπιτα', 'Greens pie'],
  ['Μπουγάτσα', 'Bougatsa'],
  ['Λουκουμάδες', 'Loukoumades'],
  ['Γαλακτομπούρεκο', 'Galaktoboureko'],
  ['Ρυζόγαλο', 'Rice pudding'],
  ['Πορτοκαλόπιτα', 'Orange pie'],
  ['Μπακλαβάς', 'Baklava'],
  ['Καρυδόπιτα', 'Walnut cake'],
  ['Χαλβάς', 'Halva'],
  ['Ομελέτα', 'Omelette'],
  ['Στραπατσάδα', 'Strapatsada (eggs with tomato)'],
  ['Καγιανάς', 'Kagianas'],
  ['Αυγά μάτια', 'Fried eggs'],
  ['Πατάτες τηγανητές', 'French fries'],
  ['Πατάτες φούρνου', 'Roast potatoes'],
  // Italian
  ['Καρμπονάρα', 'Carbonara'],
  ['Μπολονέζ', 'Bolognese'],
  ['Λαζάνια', 'Lasagna'],
  ['Ριζότο μανιταριών', 'Mushroom risotto'],
  ['Ριζότο θαλασσινών', 'Seafood risotto'],
  ['Πένες αραμπιάτα', 'Penne arrabbiata'],
  ['Σπαγγέτι αλιο ολιο', 'Spaghetti aglio e olio'],
  ['Κάτσιο ε πέπε', 'Cacio e pepe'],
  ['Αματριτσιάνα', 'Amatriciana'],
  ['Πέστο', 'Pesto pasta'],
  ['Νιόκι', 'Gnocchi'],
  ['Ραβιόλια', 'Ravioli'],
  ['Πίτσα μαργαρίτα', 'Margherita pizza'],
  ['Πίτσα πεπερόνι', 'Pepperoni pizza'],
  ['Φοκάτσια', 'Focaccia'],
  ['Μπρουσκέτες', 'Bruschetta'],
  ['Καπρέζε', 'Caprese salad'],
  ['Μινεστρόνε', 'Minestrone'],
  ['Οσομπούκο', 'Osso buco'],
  ['Κοτόπουλο παρμιτζιάνα', 'Chicken parmigiana'],
  ['Μελιτζάνες παρμιτζιάνα', 'Eggplant parmigiana'],
  ['Τιραμισού', 'Tiramisu'],
  ['Πανακότα', 'Panna cotta'],
  // Everyday international
  ['Μπέργκερ', 'Burger'],
  ['Τσίζμπεργκερ', 'Cheeseburger'],
  ['Club sandwich', 'Club sandwich'],
  ['Τοστ', 'Toastie'],
  ['Χοτ ντογκ', 'Hot dog'],
  ['Κοτόπουλο μπουκιές', 'Chicken nuggets'],
  ['Σνίτσελ', 'Schnitzel'],
  ['Φιλέτο μοσχαρίσιο', 'Beef steak'],
  ['Μπριζόλα χοιρινή', 'Pork chops'],
  ['Ψαρονέφρι', 'Pork tenderloin'],
  ['Καλαμάκια κοτόπουλο', 'Chicken skewers'],
  ['Φτερούγες κοτόπουλου', 'Chicken wings'],
  ['Κοτόπουλο καρί', 'Chicken curry'],
  ['Κοτόπουλο τίκα μασάλα', 'Chicken tikka masala'],
  ['Μπατερ τσίκεν', 'Butter chicken'],
  ['Νταλ', 'Dal'],
  ['Φαλάφελ', 'Falafel'],
  ['Χούμους', 'Hummus'],
  ['Σαξούκα', 'Shakshuka'],
  ['Ταμπουλέ', 'Tabbouleh'],
  ['Κους κους με λαχανικά', 'Vegetable couscous'],
  ['Κεμπάπ', 'Kebab'],
  ['Μπουρίτο', 'Burrito'],
  ['Τάκος', 'Tacos'],
  ['Κεσαντίγια', 'Quesadilla'],
  ['Τσίλι κον κάρνε', 'Chili con carne'],
  ['Φαχίτας', 'Fajitas'],
  ['Νάτσος', 'Nachos'],
  ['Γκουακαμόλε', 'Guacamole'],
  ['Παέγια', 'Paella'],
  ['Τορτίγια ισπανική', 'Spanish omelette'],
  ['Γκασπάτσο', 'Gazpacho'],
  ['Κις λορέν', 'Quiche Lorraine'],
  ['Κρεπ', 'Crepes'],
  ['Ρατατούιγ', 'Ratatouille'],
  ['Μπεφ μπουργκινιόν', 'Beef bourguignon'],
  ['Σούπα κρεμμυδιού', 'French onion soup'],
  ['Κολοκυθόσουπα', 'Pumpkin soup'],
  ['Σούπα λαχανικών', 'Vegetable soup'],
  ['Ντοματόσουπα', 'Tomato soup'],
  ['Σαλάτα του Καίσαρα', 'Caesar salad'],
  ['Σαλάτα με κινόα', 'Quinoa salad'],
  ['Πόκε μπολ', 'Poke bowl'],
  ['Μπούντα μπολ', 'Buddha bowl'],
  ['Μπάο', 'Bao buns'],
  ['Ραμέν', 'Ramen'],
  ['Σούσι', 'Sushi'],
  ['Πατ τάι', 'Pad thai'],
  ['Τηγανητό ρύζι', 'Fried rice'],
  ['Νούντλς γουόκ', 'Stir-fried noodles'],
  ['Κοτόπουλο γλυκόξινο', 'Sweet and sour chicken'],
  ['Κοτόπουλο τεριγιάκι', 'Teriyaki chicken'],
  ['Μοσχάρι με μπρόκολο', 'Beef and broccoli'],
  ['Πράσινο κάρι ταϊλανδέζικο', 'Thai green curry'],
  ['Σπρινγκ ρολς', 'Spring rolls'],
  ['Γιαχνί λαχανικών', 'Vegetable stew'],
  ['Σολομός στο φούρνο', 'Baked salmon'],
  ['Σολομός τεριγιάκι', 'Teriyaki salmon'],
  ['Τόνος σαλάτα', 'Tuna salad'],
  ['Fish and chips', 'Fish and chips'],
  ['Μύδια αχνιστά', 'Steamed mussels'],
  ['Αχιβάδες αχνιστές', 'Steamed clams'],
  ['Σπαγγέτι με αχιβάδες', 'Spaghetti with clams (vongole)'],
  ['Σούπα με αχιβάδες', 'Clam chowder'],
  ['Κλαφουτί', 'Clafoutis'],
  ['Κλασικό μπέργκερ', 'Classic burger'],
  ['Κοτόπουλο στη σχάρα', 'Grilled chicken'],
  ['Κοτόπουλο με ρύζι', 'Chicken and rice'],
  ['Γεμιστό κοτόπουλο', 'Stuffed chicken'],
  ['Πανκέικ', 'Pancakes'],
  ['Βάφλες', 'Waffles'],
  ['Γκρανόλα', 'Granola'],
  ['Πόριτζ', 'Porridge'],
  ['Αβοκάντο τοστ', 'Avocado toast'],
  ['Αυγά μπενεντίκτ', 'Eggs Benedict'],
  ['Σμούθι μπολ', 'Smoothie bowl'],
  ['Brownies', 'Brownies'],
  ['Cheesecake', 'Cheesecake'],
  ['Κέικ σοκολάτας', 'Chocolate cake'],
  ['Μηλόπιτα', 'Apple pie'],
  ['Κουλουράκια', 'Butter cookies'],
  ['Μπισκότα με κομμάτια σοκολάτας', 'Chocolate chip cookies'],
]

// Greek letters to Latin, so Greeklish input matches. Two-letter sounds first.
const DIGRAPHS: [RegExp, string][] = [
  [/ου/g, 'ou'], [/μπ/g, 'b'], [/ντ/g, 'd'], [/γκ/g, 'g'], [/γγ/g, 'ng'], [/τσ/g, 'ts'], [/τζ/g, 'tz'], [/αι/g, 'e'], [/ει/g, 'i'], [/οι/g, 'i'], [/αυ/g, 'av'], [/ευ/g, 'ev'],
]
const LETTERS: Record<string, string> = {
  α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o',
}

/** Lowercase, no accents, final sigma as sigma. */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').trim()

function greeklish(folded: string) {
  let s = folded
  for (const [re, to] of DIGRAPHS) s = s.replace(re, to)
  return s.replace(/[α-ω]/g, (c) => LETTERS[c] ?? c)
}
// Greeklish spellings vary (i/y, o/w, ch/h, ks/x), so compare a loose form of both sides.
const loose = (s: string) => s.replace(/y/g, 'i').replace(/w/g, 'o').replace(/ch/g, 'h').replace(/ks/g, 'x').replace(/ph/g, 'f').replace(/th/g, 'th')

interface Entry { el: string; en: string; keys: string[] }
const INDEX: Entry[] = DISHES.map(([el, en]) => {
  const fe = fold(el)
  const fn = fold(en)
  return { el, en, keys: [fe, fn, loose(greeklish(fe)), loose(fn)] }
})

export interface Suggestion { label: string; start: number; length: number }

/** Up to `max` dishes containing the query, word starts first. Label is in the app language. */
export function suggestDishes(query: string, lang: 'el' | 'en', max = 7): Suggestion[] {
  const q = fold(query)
  if (q.length < 2) return []
  const ql = loose(greeklish(q))
  const scored: { label: string; score: number }[] = []
  for (const d of INDEX) {
    let best = Infinity
    for (const k of d.keys) {
      for (const needle of [q, ql]) {
        const i = k.indexOf(needle)
        if (i < 0) continue
        const wordStart = i === 0 || k[i - 1] === ' ' || k[i - 1] === '('
        best = Math.min(best, (i === 0 ? 0 : wordStart ? 1 : 2) * 100 + i)
      }
    }
    if (best < Infinity) scored.push({ label: lang === 'en' ? d.en : d.el, score: best })
  }
  scored.sort((a, b) => a.score - b.score || a.label.length - b.label.length)
  const seen = new Set<string>()
  const out: Suggestion[] = []
  for (const s of scored) {
    if (seen.has(s.label)) continue
    seen.add(s.label)
    // Where the typed text sits in the shown label, for the bold part (accent-insensitive; -1 if it matched elsewhere).
    const start = fold(s.label).indexOf(q)
    out.push({ label: s.label, start, length: start >= 0 ? q.length : 0 })
    if (out.length >= max) break
  }
  return out
}
