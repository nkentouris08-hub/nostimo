import { useTranslation } from 'react-i18next'
import { APP_NAME, CONTACT_EMAIL } from '@/config'

// Plain-language privacy notice. Kept in the component (not i18n keys) because it is long prose.
const TEXT = {
  el: {
    title: 'Απόρρητο',
    updated: 'Τελευταία ενημέρωση: 19 Δεκεμβρίου 2026',
    intro: `Το ${APP_NAME} είναι φοιτητικό project. Κρατάμε όσο λιγότερα δεδομένα γίνεται και δεν τα πουλάμε ούτε τα χρησιμοποιούμε για διαφημίσεις.`,
    sections: [
      ['Τι κρατάμε αν φτιάξεις λογαριασμό', 'Το email σου, το όνομα αν το βάλεις, τη γλώσσα, τις αγαπημένες συνταγές, τις βαθμολογίες, τις λίστες αγορών και τα προγράμματα διατροφής σου. Τα βλέπεις μόνο εσύ, εκτός από τις κριτικές: αν γράψεις κριτική για μια συνταγή, φαίνεται σε όλους μαζί με τα αστέρια και το μικρό σου όνομα.'],
      ['Τι κρατάμε αν είσαι επισκέπτης', 'Για το όριο των 3 δωρεάν αιτημάτων AI τη μέρα κρατάμε έναν τυχαίο κωδικό συσκευής και μια κρυπτογραφημένη (hashed) μορφή της διεύθυνσης IP σου, όχι την ίδια την IP. Μετράμε μόνο πόσα αιτήματα έγιναν σήμερα.'],
      ['Στη συσκευή σου', 'Στο localStorage του browser κρατάμε τη γλώσσα, τις συνταγές που διάλεξες να μαγειρέψεις και αντίγραφα των αποθηκευμένων λιστών για χρήση offline. Τα αντίγραφα λιστών σβήνονται όταν αποσυνδεθείς.'],
      ['Ποιοι άλλοι εμπλέκονται', 'Supabase (βάση δεδομένων και λογαριασμοί, με servers στη Φρανκφούρτη). Google Gemini (γράφει τις συνταγές: του στέλνουμε τα φίλτρα της αναζήτησης ή τα υλικά της λίστας, όχι στοιχεία σου). Cloudflare Workers AI (ζωγραφίζει τις εικόνες από μια περιγραφή του πιάτου). YouTube (βρίσκει ένα σχετικό βίντεο· η μικρογραφία φορτώνει από την Google και το βίντεο μόνο αν πατήσεις play). Google Sign-In, αν το επιλέξεις. Ισχύουν και οι όροι αυτών των υπηρεσιών.'],
      ['Τιμές', 'Οι πραγματικές τιμές προέρχονται από δημόσια δεδομένα του PosoKanei.gov.gr (στιγμιότυπο). Δεν συνδεόμαστε με κανένα σούπερ μάρκετ.'],
      ['Σβήσιμο', 'Από το Προφίλ πατάς «Διαγραφή των δεδομένων μου» και φεύγουν αγαπημένα, βαθμολογίες και κριτικές, λίστες και προγράμματα.'],
    ],
    contact: 'Για να σβηστεί και ο ίδιος ο λογαριασμός ή για οποιαδήποτε ερώτηση:',
  },
  en: {
    title: 'Privacy',
    updated: 'Last updated: 19 December 2026',
    intro: `${APP_NAME} is a student project. We keep as little data as we can, and we don't sell it or use it for ads.`,
    sections: [
      ['If you make an account', 'Your email, your name if you add one, your language, favourite recipes, ratings, shopping lists and diet plans. Only you can see them, except reviews: if you write a review of a recipe, everyone can see it, with the stars and your first name.'],
      ['If you are a guest', 'For the limit of 3 free AI requests a day we keep a random device id and a hashed form of your IP address, not the IP itself. We only count how many requests were made today.'],
      ['On your device', "The browser's localStorage keeps your language, the recipes you picked to cook and copies of saved lists for offline use. The list copies are removed when you sign out."],
      ['Who else is involved', "Supabase (database and accounts, servers in Frankfurt). Google Gemini (writes the recipes: it gets your search filters or list items, not your details). Cloudflare Workers AI (draws the pictures from a description of the dish). YouTube (finds a related video; the thumbnail loads from Google and the video only if you press play). Google Sign-In, if you choose it. Their terms apply too."],
      ['Prices', 'Real prices come from public PosoKanei.gov.gr data (a snapshot). We are not connected to any supermarket.'],
      ['Deleting', 'In your Profile, "Delete my data" removes your favourites, ratings and reviews, lists and plans.'],
    ],
    contact: 'To delete the account itself, or for any question:',
  },
} as const

export default function PrivacyPage() {
  const { i18n } = useTranslation()
  const c = TEXT[i18n.resolvedLanguage === 'en' ? 'en' : 'el']
  return (
    <article className="container-page max-w-2xl pb-28 pt-8 sm:pt-12">
      <h1 className="text-3xl font-semibold sm:text-4xl">{c.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{c.updated}</p>
      <p className="mt-6 text-lg">{c.intro}</p>
      {c.sections.map(([h, body]) => (
        <section key={h} className="mt-8">
          <h2 className="text-xl font-semibold">{h}</h2>
          <p className="mt-2 leading-relaxed text-muted-foreground">{body}</p>
        </section>
      ))}
      {CONTACT_EMAIL && (
        <p className="mt-10 border-t pt-6 text-muted-foreground">
          {c.contact} <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-primary underline-offset-4 hover:underline">{CONTACT_EMAIL}</a>
        </p>
      )}
    </article>
  )
}
