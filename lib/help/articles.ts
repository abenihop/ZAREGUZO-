/**
 * Help centre articles, in English and Amharic. Keep every answer in step
 * with the site's real rules (escrow timing, cancellations, ID checks…):
 * when a rule changes in code, update the article here too.
 */

import { searchHelpIndex, type HelpIndexItem } from "./search";

export type HelpLocale = "en" | "am";
export type HelpBlock = string | { list: string[] } | { steps: string[] } | { note: string };
export type HelpCopy = { title: string; summary: string; body: HelpBlock[]; links?: { label: string; href: string }[] };
export type HelpCategory = "start" | "sending" | "travelling" | "payments" | "safety" | "problems" | "account";
export type HelpArticle = {
  slug: string;
  category: HelpCategory;
  /** Extra search words in both languages (synonyms, misspellings). */
  keywords: string;
  popular?: boolean;
  en: HelpCopy;
  am: HelpCopy;
};

export const HELP_CATEGORIES: { id: HelpCategory; en: string; am: string }[] = [
  { id: "start", en: "Getting started", am: "መጀመሪያ" },
  { id: "sending", en: "Sending a parcel", am: "ጥቅል መላክ" },
  { id: "travelling", en: "Travelling and earning", am: "መጓዝና ገቢ ማግኘት" },
  { id: "payments", en: "Payments and escrow", am: "ክፍያና ኤስክሮው" },
  { id: "safety", en: "ID checks and safety", am: "የማንነት ማረጋገጫና ደህንነት" },
  { id: "problems", en: "Cancellations, delays and disputes", am: "ስረዛ፣ መዘግየትና ክርክር" },
  { id: "account", en: "Your account", am: "መለያዎ" },
];

export const HELP_ARTICLES: HelpArticle[] = [
  // ── Getting started ──────────────────────────────────────────────
  {
    slug: "how-zareguzo-works",
    category: "start",
    keywords: "start begin how it works steps overview እንዴት ይሰራል ደረጃዎች",
    en: {
      title: "How does Zareguzo work?",
      summary: "A verified traveller already flying your route carries your parcel. You pay into escrow, and the traveller is paid only after collection.",
      body: [
        "Zareguzo connects people sending parcels with ID-verified travellers who have spare luggage space on a flight they're already taking.",
        { steps: [
          "The sender posts an item, or finds a trip on Live Journeys and sends a booking request.",
          "The traveller reviews the item and accepts, accepts with a different weight or price, or declines.",
          "The sender pays into escrow. Only then are phone numbers and emails shared, so you can arrange the handover.",
          "The sender hands the parcel to the traveller, who can inspect it before accepting it.",
          "The traveller flies, and the recipient collects the parcel at the Zareguzo hub with their ID and a 6-digit code.",
          "24 hours after collection, if no one has opened a dispute, the payment is released to the traveller.",
        ] },
        "You can follow every step on the booking page, and we email you whenever something needs your attention.",
      ],
      links: [{ label: "How It Works", href: "/how-it-works" }, { label: "Browse Live Journeys", href: "/live-journeys" }],
    },
    am: {
      title: "ዛሬጉዞ እንዴት ይሰራል?",
      summary: "መንገድዎን አስቀድሞ የሚጓዝ የተረጋገጠ ተሳፋሪ ጥቅልዎን ይወስዳል። ወደ ኤስክሮው ይከፍላሉ፤ ተሳፋሪው የሚከፈለው ጥቅሉ ከተረከበ በኋላ ብቻ ነው።",
      body: [
        "ዛሬጉዞ ጥቅል የሚልኩ ሰዎችን አስቀድመው በሚሄዱበት በረራ ላይ የተረፈ የሻንጣ ቦታ ካላቸው፣ ማንነታቸው ከተረጋገጠ ተሳፋሪዎች ጋር ያገናኛል።",
        { steps: [
          "ላኪው ዕቃ ይለጥፋል፣ ወይም በወቅታዊ ጉዞዎች ላይ ጉዞ አግኝቶ የቦታ ማስያዝ ጥያቄ ይልካል።",
          "ተሳፋሪው ዕቃውን ገምግሞ ይቀበላል፣ በተለየ ክብደት ወይም ዋጋ ይቀበላል፣ ወይም አይቀበልም።",
          "ላኪው ወደ ኤስክሮው ይከፍላል። ከዚያ በኋላ ብቻ ስልክና ኢሜይል ይጋራሉ፤ ርክክቡንም ታመቻቻላችሁ።",
          "ላኪው ጥቅሉን ለተሳፋሪው ያስረክባል፤ ተሳፋሪው ከመቀበሉ በፊት ሊፈትሸው ይችላል።",
          "ተሳፋሪው ይበርራል፤ ተቀባዩ በመታወቂያውና በ6 አሃዝ ኮድ ጥቅሉን ከዛሬጉዞ ማዕከል ይረከባል።",
          "ከርክክቡ 24 ሰዓት በኋላ ማንም ክርክር ካልከፈተ ክፍያው ለተሳፋሪው ይለቀቃል።",
        ] },
        "እያንዳንዱን እርምጃ በቦታ ማስያዣ ገጹ ላይ መከታተል ይችላሉ፤ ትኩረትዎ የሚያስፈልግ ነገር ሲኖር በኢሜይል እናሳውቅዎታለን።",
      ],
      links: [{ label: "እንዴት ይሰራል", href: "/how-it-works" }, { label: "ወቅታዊ ጉዞዎችን ይመልከቱ", href: "/live-journeys" }],
    },
  },
  {
    slug: "fees-and-prices",
    category: "start",
    keywords: "cost price fee free commission how much charge subscription ዋጋ ክፍያ ኮሚሽን ነጻ",
    en: {
      title: "How much does it cost?",
      summary: "Joining is free. Travellers set their own price per kg, and Zareguzo takes a small service fee from the traveller's earnings.",
      body: [
        "There's no sign-up fee or subscription. You see the full price before you book and you only pay for deliveries you book.",
        "Travellers set their own price per kg when they post a trip. The price for a booking is the weight multiplied by that rate, unless the traveller accepts your request at a different price.",
        "Zareguzo's service fee (currently {fee}%) comes out of the traveller's earnings, not on top of what the sender pays.",
        { note: "Example: a traveller charges £15 per kg and you send 5 kg, so you pay £75. The traveller receives £{payout}, 24 hours after your parcel is collected." },
      ],
      links: [{ label: "See typical prices", href: "/pricing" }],
    },
    am: {
      title: "ምን ያህል ያስከፍላል?",
      summary: "መቀላቀል ነጻ ነው። ተሳፋሪዎች የራሳቸውን የኪሎ ዋጋ ያስቀምጣሉ፤ ዛሬጉዞ ከተሳፋሪው ገቢ ትንሽ የአገልግሎት ክፍያ ይወስዳል።",
      body: [
        "የምዝገባ ክፍያ ወይም ወርሃዊ ክፍያ የለም። ከማስያዝዎ በፊት ሙሉ ዋጋውን ያያሉ፤ የሚከፍሉትም ላስያዙት ማድረስ ብቻ ነው።",
        "ተሳፋሪዎች ጉዞ ሲለጥፉ የራሳቸውን የኪሎ ዋጋ ያስቀምጣሉ። የቦታ ማስያዝ ዋጋ ክብደቱ በዚያ ዋጋ ሲባዛ ነው፤ ተሳፋሪው በተለየ ዋጋ ካልተቀበለ በስተቀር።",
        "የዛሬጉዞ የአገልግሎት ክፍያ (በአሁኑ ጊዜ {fee}%) የሚቀነሰው ከተሳፋሪው ገቢ ነው፤ ላኪው ከሚከፍለው ላይ አይጨመርም።",
        { note: "ምሳሌ፦ ተሳፋሪው በኪሎ £15 ያስከፍላል፤ 5 ኪሎ ይልካሉ፣ ስለዚህ £75 ይከፍላሉ። ተሳፋሪው ጥቅልዎ ከተረከበ 24 ሰዓት በኋላ £{payout} ይቀበላል።" },
      ],
      links: [{ label: "የተለመዱ ዋጋዎችን ይመልከቱ", href: "/pricing" }],
    },
  },
  {
    slug: "creating-an-account",
    category: "start",
    keywords: "sign up register join google apple account create login log in ምዝገባ መለያ ጉግል መግቢያ",
    en: {
      title: "Creating an account and signing in",
      summary: "Sign up with your email or with Google in one tap. One account lets you both send parcels and travel.",
      body: [
        "Go to Get Started and either tap Continue with Google or enter your name, email and a password. If you use email, open the confirmation link we send you to activate your account.",
        "The same account lets you send parcels and post trips; your first choice only sets which form we show you first.",
        "Before you book a traveller or post a trip, you'll need to verify your ID. It takes a few minutes.",
        "Forgot your password? Use Forgot password? on the login page and we'll email you a reset link.",
      ],
      links: [{ label: "Create your account", href: "/signup" }, { label: "Verify your ID", href: "/help/verifying-your-id" }],
    },
    am: {
      title: "መለያ መፍጠርና መግባት",
      summary: "በኢሜይልዎ ወይም በአንድ መንካት በGoogle ይመዝገቡ። አንድ መለያ ለመላክም ለመጓዝም ያገለግላል።",
      body: [
        "ወደ «ይጀምሩ» ይሂዱና «በGoogle ይቀጥሉ» የሚለውን ይንኩ፣ ወይም ስምዎን፣ ኢሜይልዎንና የይለፍ ቃል ያስገቡ። በኢሜይል ከሆነ መለያዎን ለማንቃት የምንልክልዎትን የማረጋገጫ ሊንክ ይክፈቱ።",
        "ያው መለያ ጥቅል ለመላክም ጉዞ ለመለጠፍም ያገለግላል፤ የመጀመሪያ ምርጫዎ የትኛው ቅጽ መጀመሪያ እንደሚታይ ብቻ ይወስናል።",
        "ተሳፋሪ ከማስያዝዎ ወይም ጉዞ ከመለጠፍዎ በፊት ማንነትዎን ማረጋገጥ ያስፈልጋል። ጥቂት ደቂቃዎች ብቻ ይወስዳል።",
        "የይለፍ ቃልዎን ረሱ? በመግቢያ ገጹ ላይ «የይለፍ ቃል ረሱ?» የሚለውን ይጠቀሙ፤ ዳግም ማስጀመሪያ ሊንክ በኢሜይል እንልካለን።",
      ],
      links: [{ label: "መለያ ይፍጠሩ", href: "/signup" }, { label: "ማንነትዎን ያረጋግጡ", href: "/help/verifying-your-id" }],
    },
  },

  // ── Sending ─────────────────────────────────────────────────────
  {
    slug: "what-cant-i-send",
    category: "sending",
    keywords: "prohibited banned not allowed forbidden items customs medicine batteries cash food drugs liquids የተከለከሉ ዕቃዎች ጉምሩክ መድሃኒት ባትሪ",
    popular: true,
    en: {
      title: "What can't I send?",
      summary: "Cash, weapons, drugs, dangerous goods, perishable food and anything restricted by Ethiopian customs are not allowed.",
      body: [
        "Travellers carry parcels in their own luggage, so everything must follow airline baggage rules and Ethiopian customs. You can't send:",
        { list: [
          "Cash, cheques, gold or precious stones",
          "Illegal drugs, or prescription medicine without a valid prescription in the recipient's name",
          "Weapons, ammunition, replicas or fireworks",
          "Flammable, explosive or pressurised items, such as lighters, gas or aerosols",
          "Loose lithium batteries, and power banks in checked luggage",
          "Alcohol and tobacco above duty-free allowances",
          "Counterfeit goods",
          "Perishable food, meat, dairy, live plants, seeds or animals",
          "Items restricted by Ethiopian customs, such as drones or satellite phones without a permit",
          "Sealed packages the traveller isn't allowed to inspect",
        ] },
        "When you post an item you confirm it contains none of these, and the traveller can inspect it before accepting it. If you're not sure about something, ask us before you send.",
      ],
      links: [{ label: "Full prohibited items list", href: "/trust-safety#prohibited-items" }],
    },
    am: {
      title: "ምን መላክ አልችልም?",
      summary: "ጥሬ ገንዘብ፣ የጦር መሳሪያ፣ አደንዛዥ ዕፅ፣ አደገኛ ዕቃዎች፣ የሚበላሽ ምግብና በኢትዮጵያ ጉምሩክ የተከለከለ ማንኛውም ነገር አይፈቀድም።",
      body: [
        "ተሳፋሪዎች ጥቅሎችን በራሳቸው ሻንጣ ይይዛሉ፤ ስለዚህ ሁሉም ነገር የአየር መንገድ የሻንጣ ሕጎችንና የኢትዮጵያ ጉምሩክን መከተል አለበት። የሚከተሉትን መላክ አይችሉም፦",
        { list: [
          "ጥሬ ገንዘብ፣ ቼክ፣ ወርቅ ወይም የከበሩ ድንጋዮች",
          "ሕገወጥ አደንዛዥ ዕፅ፣ ወይም በተቀባዩ ስም የሚሰራ ማዘዣ የሌለው የሐኪም መድሃኒት",
          "የጦር መሳሪያ፣ ጥይት፣ ተመሳሳይ ቅጂዎች ወይም ርችት",
          "ተቀጣጣይ፣ ፈንጂ ወይም ግፊት ያለባቸው ዕቃዎች፣ እንደ ላይተር፣ ጋዝ ወይም ኤሮሶል",
          "ለብቻ የሆኑ የሊቲየም ባትሪዎች፣ እና በተመዘገበ ሻንጣ ውስጥ ፓወር ባንክ",
          "ከቀረጥ ነጻ ገደብ በላይ የሆነ አልኮልና ትምባሆ",
          "ሐሰተኛ ዕቃዎች",
          "የሚበላሽ ምግብ፣ ስጋ፣ የወተት ተዋጽኦ፣ ሕያው ተክሎች፣ ዘሮች ወይም እንስሳት",
          "በኢትዮጵያ ጉምሩክ የተገደቡ ዕቃዎች፣ እንደ ያለፈቃድ ድሮን ወይም የሳተላይት ስልክ",
          "ተሳፋሪው እንዲፈትሸው የማይፈቀድለት የታሸገ ጥቅል",
        ] },
        "ዕቃ ሲለጥፉ ከእነዚህ ምንም እንደሌለበት ያረጋግጣሉ፤ ተሳፋሪውም ከመቀበሉ በፊት ሊፈትሸው ይችላል። ስለ አንድ ነገር እርግጠኛ ካልሆኑ ከመላክዎ በፊት ይጠይቁን።",
      ],
      links: [{ label: "ሙሉ የተከለከሉ ዕቃዎች ዝርዝር", href: "/trust-safety#prohibited-items" }],
    },
  },
  {
    slug: "how-to-send-a-parcel",
    category: "sending",
    keywords: "send parcel book traveller request post item booking ጥቅል መላክ ማስያዝ ጥያቄ",
    popular: true,
    en: {
      title: "How do I send a parcel?",
      summary: "Post your item or pick a trip on Live Journeys, send a request, and pay once the traveller accepts.",
      body: [
        { steps: [
          "Verify your ID if you haven't already.",
          "Post your item with photos, the weight and where it's going, or open a trip on Live Journeys and tap Send booking request.",
          "The traveller reviews your request. They may accept it as it is, or suggest a different weight or price.",
          "Once they accept, pay into escrow within 24 hours. The payment details are shown on the booking page and emailed to you.",
          "When our team confirms your payment, you'll both see each other's phone number and email. Arrange the handover directly.",
          "Give your recipient the 6-digit collection code so they can collect the parcel at the hub.",
        ] },
        "Requests the traveller doesn't answer expire after 48 hours, and you can send a request to another traveller.",
      ],
      links: [{ label: "Post an item", href: "/post/item" }, { label: "Browse Live Journeys", href: "/live-journeys" }],
    },
    am: {
      title: "ጥቅል እንዴት እልካለሁ?",
      summary: "ዕቃዎን ይለጥፉ ወይም በወቅታዊ ጉዞዎች ላይ ጉዞ ይምረጡ፣ ጥያቄ ይላኩ፣ ተሳፋሪው ሲቀበል ይክፈሉ።",
      body: [
        { steps: [
          "እስካሁን ካላደረጉ ማንነትዎን ያረጋግጡ።",
          "ዕቃዎን በፎቶ፣ በክብደቱና በመድረሻው ይለጥፉ፣ ወይም በወቅታዊ ጉዞዎች ላይ አንድ ጉዞ ከፍተው «የማስያዣ ጥያቄ ላክ» የሚለውን ይንኩ።",
          "ተሳፋሪው ጥያቄዎን ይገመግማል። እንዳለ ሊቀበለው፣ ወይም የተለየ ክብደት ወይም ዋጋ ሊያቀርብ ይችላል።",
          "ሲቀበል በ24 ሰዓት ውስጥ ወደ ኤስክሮው ይክፈሉ። የክፍያ መረጃው በቦታ ማስያዣ ገጹ ላይ ይታያል፤ በኢሜይልም ይላክልዎታል።",
          "ቡድናችን ክፍያዎን ሲያረጋግጥ የሁለታችሁም ስልክና ኢሜይል ይታያል። ርክክቡን በቀጥታ ያመቻቹ።",
          "ተቀባዩ ጥቅሉን ከማዕከሉ እንዲረከብ የ6 አሃዝ የርክክብ ኮዱን ይስጡት።",
        ] },
        "ተሳፋሪው ያልመለሰው ጥያቄ ከ48 ሰዓት በኋላ ጊዜው ያልፋል፤ ለሌላ ተሳፋሪ ጥያቄ መላክ ይችላሉ።",
      ],
      links: [{ label: "ዕቃ ይለጥፉ", href: "/post/item" }, { label: "ወቅታዊ ጉዞዎችን ይመልከቱ", href: "/live-journeys" }],
    },
  },
  {
    slug: "recipient-collection",
    category: "sending",
    keywords: "recipient collect pick up addis hub collection code fayda id receive ተቀባይ መረከብ ማዕከል ኮድ ፋይዳ",
    popular: true,
    en: {
      title: "How does my recipient collect the parcel?",
      summary: "They collect it at the Zareguzo hub in Addis Ababa with their ID or Fayda and the 6-digit collection code.",
      body: [
        "Add your recipient's name and phone number to the booking. Once you've paid, the booking page shows a 6-digit collection code. Share it only with your recipient.",
        "When the traveller has arrived, the recipient goes to the Zareguzo hub with:",
        { list: ["Their ID or Fayda card", "The 6-digit collection code"] },
        "Hub staff check both, take a photo of the handover and mark the parcel as collected. You'll get an email straight away.",
        { note: "Never share the collection code with the traveller or anyone else. It's the key to the parcel." },
      ],
      links: [{ label: "Hub address and opening hours", href: "/hubs" }],
    },
    am: {
      title: "ተቀባዩ ጥቅሉን እንዴት ይረከባል?",
      summary: "በአዲስ አበባ ከሚገኘው የዛሬጉዞ ማዕከል በመታወቂያው ወይም በፋይዳው እና በ6 አሃዝ የርክክብ ኮድ ይረከባል።",
      body: [
        "የተቀባዩን ስምና ስልክ ቁጥር በቦታ ማስያዣው ላይ ያክሉ። ከከፈሉ በኋላ የቦታ ማስያዣ ገጹ የ6 አሃዝ የርክክብ ኮድ ያሳያል። ለተቀባዩ ብቻ ያጋሩት።",
        "ተሳፋሪው ሲደርስ፣ ተቀባዩ የሚከተሉትን ይዞ ወደ ዛሬጉዞ ማዕከል ይሄዳል፦",
        { list: ["መታወቂያው ወይም የፋይዳ ካርዱ", "የ6 አሃዝ የርክክብ ኮዱ"] },
        "የማዕከሉ ሠራተኞች ሁለቱንም ያረጋግጣሉ፣ የርክክቡን ፎቶ ያነሳሉ፣ ጥቅሉንም እንደተረከበ ምልክት ያደርጋሉ። ወዲያውኑ ኢሜይል ይደርስዎታል።",
        { note: "የርክክብ ኮዱን ለተሳፋሪው ወይም ለሌላ ለማንም አያጋሩ። የጥቅሉ ቁልፍ እሱ ነው።" },
      ],
      links: [{ label: "የማዕከሉ አድራሻና የሥራ ሰዓት", href: "/hubs" }],
    },
  },
  {
    slug: "packing-your-parcel",
    category: "sending",
    keywords: "pack packing label print box wrap weight size ማሸግ መለያ ማተም ሳጥን",
    en: {
      title: "How should I pack my parcel?",
      summary: "Use a small, sturdy bag or box, leave it open for inspection, and print the parcel label from your booking.",
      body: [
        { list: [
          "Keep it compact and within the agreed weight. Weigh it at home before the handover.",
          "Use a sturdy bag or box that fits easily in a suitcase.",
          "Don't seal it before the handover: the traveller has the right to see what's inside.",
          "Wrap anything fragile and put liquids in sealed, leak-proof bags.",
          "Keep receipts for new items, in case customs asks.",
        ] },
        "Once you've paid, open the booking and tap Parcel label and packing tips for a printable label with the booking reference and packing tips in English and Amharic.",
      ],
    },
    am: {
      title: "ጥቅሌን እንዴት ላሽገው?",
      summary: "ትንሽና ጠንካራ ቦርሳ ወይም ሳጥን ይጠቀሙ፣ ለፍተሻ ክፍት ይተዉት፣ የጥቅሉን መለያም ከቦታ ማስያዣዎ ያትሙ።",
      body: [
        { list: [
          "ትንሽ ያድርጉት፤ በተስማማችሁበት ክብደት ውስጥም ይሁን። ከርክክቡ በፊት ቤት ውስጥ ይመዝኑት።",
          "በሻንጣ ውስጥ በቀላሉ የሚገባ ጠንካራ ቦርሳ ወይም ሳጥን ይጠቀሙ።",
          "ከርክክቡ በፊት አያሽጉት፦ ተሳፋሪው ውስጡን የማየት መብት አለው።",
          "ተሰባሪ ነገሮችን ይጠቅልሉ፤ ፈሳሾችን በማያፈስ የታሸገ ቦርሳ ውስጥ ያድርጉ።",
          "ጉምሩክ ከጠየቀ ለአዳዲስ ዕቃዎች ደረሰኝ ይያዙ።",
        ] },
        "ከከፈሉ በኋላ የቦታ ማስያዣውን ከፍተው «የጥቅል መለያና የማሸጊያ ምክሮች» የሚለውን ይንኩ፤ የቦታ ማስያዣ ማጣቀሻና በእንግሊዝኛና በአማርኛ የማሸጊያ ምክሮች ያሉበት መለያ ያገኛሉ።",
      ],
    },
  },

  // ── Travelling ──────────────────────────────────────────────────
  {
    slug: "how-to-post-a-trip",
    category: "travelling",
    keywords: "traveller post trip earn money luggage space flight carry ተሳፋሪ ጉዞ መለጠፍ ገቢ ሻንጣ",
    popular: true,
    en: {
      title: "How do I post a trip and earn?",
      summary: "Verify your ID, confirm your travel documents, then post your flight, spare kg and price per kg.",
      body: [
        { steps: [
          "Verify your ID with a passport or other accepted document and a selfie.",
          "Confirm that your visa and travel documents for the route are valid.",
          "Post your trip: departure city, destination, flight date, spare kg and your price per kg.",
          "Review requests as they come in. Accept, accept with a different weight or price, or decline.",
          "After the sender pays, you'll see their contact details. Meet, inspect the parcel and confirm the handover with the drop-off code.",
          "Tap I've departed when you fly. Once the recipient collects the parcel, you're paid 24 hours later.",
        ] },
        "One trip can carry parcels from several senders until your spare kg runs out.",
      ],
      links: [{ label: "Post a trip", href: "/post/trip" }],
    },
    am: {
      title: "ጉዞ እንዴት ለጥፌ ገቢ አገኛለሁ?",
      summary: "ማንነትዎን ያረጋግጡ፣ የጉዞ ሰነዶችዎን ያረጋግጡ፣ ከዚያ በረራዎን፣ የተረፈ ኪሎዎንና የኪሎ ዋጋዎን ይለጥፉ።",
      body: [
        { steps: [
          "በፓስፖርት ወይም በሌላ ተቀባይነት ያለው ሰነድና በሰልፊ ማንነትዎን ያረጋግጡ።",
          "ለመንገዱ ቪዛዎና የጉዞ ሰነዶችዎ የሚሰሩ መሆናቸውን ያረጋግጡ።",
          "ጉዞዎን ይለጥፉ፦ የመነሻ ከተማ፣ መድረሻ፣ የበረራ ቀን፣ የተረፈ ኪሎና የኪሎ ዋጋዎ።",
          "ጥያቄዎች ሲመጡ ይገምግሙ። ይቀበሉ፣ በተለየ ክብደት ወይም ዋጋ ይቀበሉ፣ ወይም አይቀበሉ።",
          "ላኪው ከከፈለ በኋላ የመገናኛ መረጃው ይታይዎታል። ተገናኝታችሁ ጥቅሉን ይፈትሹ፤ ርክክቡንም በማስረከቢያ ኮዱ ያረጋግጡ።",
          "ሲበሩ «ተነስቻለሁ» የሚለውን ይንኩ። ተቀባዩ ጥቅሉን ከተረከበ 24 ሰዓት በኋላ ይከፈልዎታል።",
        ] },
        "አንድ ጉዞ የተረፈ ኪሎዎ እስኪያልቅ ድረስ ከብዙ ላኪዎች ጥቅሎችን ሊይዝ ይችላል።",
      ],
      links: [{ label: "ጉዞ ይለጥፉ", href: "/post/trip" }],
    },
  },
  {
    slug: "when-do-travellers-get-paid",
    category: "travelling",
    keywords: "payout paid earnings money bank account mobile money when release traveller ክፍያ ገቢ ባንክ መቼ ይለቀቃል",
    popular: true,
    en: {
      title: "When do travellers get paid?",
      summary: "24 hours after the recipient collects the parcel, if no dispute is opened. We then send the payout, usually within 2 working days.",
      body: [
        "The sender's payment stays in escrow while the parcel travels. It's released to you automatically 24 hours after the recipient collects it at the hub, as long as no one has opened a dispute.",
        "Add your payout details (bank account or mobile money) under Dashboard → Payout details before your first delivery, so we know where to send it.",
        "When we've sent the money, your dashboard shows the date and transfer reference, and we email you.",
      ],
      links: [{ label: "Add payout details", href: "/dashboard/payout" }],
    },
    am: {
      title: "ተሳፋሪዎች መቼ ይከፈላቸዋል?",
      summary: "ተቀባዩ ጥቅሉን ከተረከበ 24 ሰዓት በኋላ፣ ክርክር ካልተከፈተ። ከዚያ ክፍያውን እንልካለን፤ ብዙ ጊዜ በ2 የሥራ ቀናት ውስጥ።",
      body: [
        "ጥቅሉ በሚጓዝበት ጊዜ የላኪው ክፍያ በኤስክሮው ይቆያል። ተቀባዩ ከማዕከሉ ከተረከበ 24 ሰዓት በኋላ ማንም ክርክር ካልከፈተ በራስ-ሰር ለእርስዎ ይለቀቃል።",
        "ከመጀመሪያው ማድረስዎ በፊት የክፍያ መቀበያ መረጃዎን (የባንክ ሂሳብ ወይም የሞባይል ገንዘብ) በዳሽቦርድ → የክፍያ መቀበያ ዝርዝሮች ላይ ያክሉ፤ የት እንደምንልክ እንድናውቅ።",
        "ገንዘቡን ስንልክ ዳሽቦርድዎ ቀኑንና የዝውውር ማጣቀሻውን ያሳያል፤ በኢሜይልም እናሳውቅዎታለን።",
      ],
      links: [{ label: "የክፍያ መቀበያ መረጃ ያክሉ", href: "/dashboard/payout" }],
    },
  },
  {
    slug: "inspecting-a-parcel",
    category: "travelling",
    keywords: "inspect check open refuse parcel traveller safety customs ፍተሻ መፈተሽ አለመቀበል",
    en: {
      title: "Can I inspect a parcel before I carry it?",
      summary: "Yes. You should always check what's inside, and you can refuse anything you're not comfortable carrying.",
      body: [
        "You're responsible for what's in your luggage, so always look inside the parcel at the handover. Senders agree to this when they post an item.",
        "If something looks wrong, is on the prohibited list or doesn't match the description, don't accept it. Cancel the booking from the booking page and tell us why; the sender is refunded.",
        "Only confirm the handover with the drop-off code once you're happy to carry the parcel.",
      ],
      links: [{ label: "Prohibited items", href: "/help/what-cant-i-send" }],
    },
    am: {
      title: "ጥቅሉን ከመያዜ በፊት መፈተሽ እችላለሁ?",
      summary: "አዎ። ውስጡ ያለውን ሁልጊዜ ማየት አለብዎት፤ ለመያዝ የማይመችዎትን ማንኛውንም ነገር አለመቀበል ይችላሉ።",
      body: [
        "በሻንጣዎ ውስጥ ላለው ነገር ኃላፊነቱ የእርስዎ ነው፤ ስለዚህ በርክክቡ ወቅት ሁልጊዜ የጥቅሉን ውስጥ ይመልከቱ። ላኪዎች ዕቃ ሲለጥፉ በዚህ ይስማማሉ።",
        "አንድ ነገር ትክክል ካልመሰለ፣ በተከለከሉ ዝርዝር ውስጥ ካለ ወይም ከመግለጫው ጋር ካልተመሳሰለ አይቀበሉት። ከቦታ ማስያዣ ገጹ ስረዛ ይጠይቁና ምክንያቱን ይንገሩን፤ ላኪው ገንዘቡ ይመለስለታል።",
        "ጥቅሉን ለመያዝ ከተስማሙ በኋላ ብቻ ርክክቡን በማስረከቢያ ኮዱ ያረጋግጡ።",
      ],
      links: [{ label: "የተከለከሉ ዕቃዎች", href: "/help/what-cant-i-send" }],
    },
  },

  // ── Payments ────────────────────────────────────────────────────
  {
    slug: "how-does-escrow-work",
    category: "payments",
    keywords: "escrow protected payment safe held release money guarantee ኤስክሮው ክፍያ ጥበቃ ይለቀቃል",
    popular: true,
    en: {
      title: "How does escrow work?",
      summary: "Zareguzo holds your payment safely and releases it to the traveller only 24 hours after your parcel is collected.",
      body: [
        "Escrow means neither side has to trust the other with money. When you pay, Zareguzo holds the payment; the traveller doesn't receive it yet.",
        { steps: [
          "You pay. Our team confirms the payment and it's held in escrow.",
          "Contact details are shared and you hand over the parcel.",
          "The traveller flies and the recipient collects the parcel at the hub.",
          "A 24-hour window opens. If something's wrong, open a dispute and the payment stays on hold.",
          "If there's no dispute, the payment is released to the traveller.",
        ] },
        "If a booking is cancelled before the handover, the money is refunded to you according to the cancellation rules.",
      ],
      links: [{ label: "Trust & Safety", href: "/trust-safety" }],
    },
    am: {
      title: "ኤስክሮው እንዴት ይሰራል?",
      summary: "ዛሬጉዞ ክፍያዎን በደህና ይይዛል፤ ለተሳፋሪው የሚለቀቀውም ጥቅልዎ ከተረከበ 24 ሰዓት በኋላ ብቻ ነው።",
      body: [
        "ኤስክሮው ማለት አንዱ ወገን ሌላውን በገንዘብ ማመን አያስፈልገውም ማለት ነው። ሲከፍሉ ዛሬጉዞ ክፍያውን ይይዛል፤ ተሳፋሪው ገና አይቀበለውም።",
        { steps: [
          "ይከፍላሉ። ቡድናችን ክፍያውን ያረጋግጣል፤ በኤስክሮውም ይያዛል።",
          "የመገናኛ መረጃ ይጋራል፤ ጥቅሉንም ያስረክባሉ።",
          "ተሳፋሪው ይበርራል፤ ተቀባዩም ጥቅሉን ከማዕከሉ ይረከባል።",
          "የ24 ሰዓት ጊዜ ይከፈታል። ችግር ካለ ክርክር ይክፈቱ፤ ክፍያው ተይዞ ይቆያል።",
          "ክርክር ከሌለ ክፍያው ለተሳፋሪው ይለቀቃል።",
        ] },
        "ቦታ ማስያዝ ከርክክቡ በፊት ከተሰረዘ ገንዘቡ በስረዛ ደንቦቹ መሰረት ይመለስልዎታል።",
      ],
      links: [{ label: "እምነትና ደህንነት", href: "/trust-safety" }],
    },
  },
  {
    slug: "how-do-i-pay",
    category: "payments",
    keywords: "pay payment bank transfer telebirr cash hub reference method how to pay card ክፍያ ባንክ ቴሌብር ጥሬ ገንዘብ ማጣቀሻ",
    popular: true,
    en: {
      title: "How do I pay?",
      summary: "After the traveller accepts, open the booking, choose a payment method, copy the details and tap I've paid.",
      body: [
        { steps: [
          "Open the booking and tap Pay now.",
          "Choose how to pay, for example bank transfer or telebirr, or cash at the Zareguzo hub in Addis Ababa.",
          "Tap Copy payment details and make the payment from your bank or app. Always include the booking reference (it starts with ZG-).",
          "Tap I've paid. We also email you the details.",
          "Our team matches your payment, usually within a few working hours, and moves it into escrow. You'll get an email.",
        ] },
        { note: "Pay within 24 hours of the traveller accepting, or the booking is cancelled automatically and the space goes to other senders." },
        "Card and mobile-money payments directly on the site are coming soon.",
      ],
    },
    am: {
      title: "እንዴት እከፍላለሁ?",
      summary: "ተሳፋሪው ከተቀበለ በኋላ የቦታ ማስያዣውን ይክፈቱ፣ የመክፈያ መንገድ ይምረጡ፣ መረጃውን ይቅዱ፣ «ከፍያለሁ» የሚለውን ይንኩ።",
      body: [
        { steps: [
          "የቦታ ማስያዣውን ከፍተው «አሁን ይክፈሉ» የሚለውን ይንኩ።",
          "የመክፈያ መንገድ ይምረጡ፣ ለምሳሌ የባንክ ዝውውር ወይም ቴሌብር፣ ወይም በአዲስ አበባ ዛሬጉዞ ማዕከል በጥሬ ገንዘብ።",
          "«የክፍያ መረጃ ቅዳ» የሚለውን ይንኩና ከባንክዎ ወይም ከመተግበሪያዎ ይክፈሉ። የቦታ ማስያዣ ማጣቀሻውን (በZG- ይጀምራል) ሁልጊዜ ያካትቱ።",
          "«ከፍያለሁ» የሚለውን ይንኩ። መረጃውን በኢሜይልም እንልካለን።",
          "ቡድናችን ክፍያዎን ያዛምዳል፣ ብዙ ጊዜ በጥቂት የሥራ ሰዓታት ውስጥ፣ ወደ ኤስክሮውም ያስገባዋል። ኢሜይል ይደርስዎታል።",
        ] },
        { note: "ተሳፋሪው ከተቀበለ በ24 ሰዓት ውስጥ ይክፈሉ፤ አለበለዚያ ቦታ ማስያዙ በራስ-ሰር ይሰረዛል፣ ቦታውም ለሌሎች ላኪዎች ይሰጣል።" },
        "በካርድና በሞባይል ገንዘብ በቀጥታ በድረ-ገጹ መክፈል በቅርቡ ይጀምራል።",
      ],
    },
  },
  {
    slug: "when-are-contact-details-shared",
    category: "payments",
    keywords: "contact phone email number hidden shared reveal chat masked ስልክ ኢሜይል መገናኛ መረጃ የተደበቀ",
    en: {
      title: "When can I see the other person's phone number?",
      summary: "Only after the payment is held in escrow. Until then, use the chat on the booking page.",
      body: [
        "To keep everyone safe and payments inside escrow, phone numbers and emails stay hidden while a request is waiting and while a booking is unpaid.",
        "Once our team confirms the payment is held in escrow, both of you can see each other's phone number and email on the booking page, so you can arrange the handover.",
        "Before that, you can message each other in the booking chat. Phone numbers and emails typed into the chat are hidden automatically.",
      ],
    },
    am: {
      title: "የሌላውን ሰው ስልክ ቁጥር መቼ ማየት እችላለሁ?",
      summary: "ክፍያው በኤስክሮው ከተያዘ በኋላ ብቻ። እስከዚያ በቦታ ማስያዣ ገጹ ላይ ያለውን ቻት ይጠቀሙ።",
      body: [
        "ሁሉንም ለመጠበቅና ክፍያዎች በኤስክሮው እንዲቆዩ፣ ጥያቄ በመጠበቅ ላይ እያለና ቦታ ማስያዝ ሳይከፈል ስልክ ቁጥሮችና ኢሜይሎች ተደብቀው ይቆያሉ።",
        "ቡድናችን ክፍያው በኤስክሮው መያዙን ሲያረጋግጥ፣ ርክክቡን እንድታመቻቹ ሁለታችሁም የሌላውን ስልክና ኢሜይል በቦታ ማስያዣ ገጹ ላይ ታያላችሁ።",
        "ከዚያ በፊት በቦታ ማስያዣው ቻት መልዕክት መለዋወጥ ትችላላችሁ። በቻቱ የሚጻፉ ስልክ ቁጥሮችና ኢሜይሎች በራስ-ሰር ይደበቃሉ።",
      ],
    },
  },

  // ── Safety ──────────────────────────────────────────────────────
  {
    slug: "verifying-your-id",
    category: "safety",
    keywords: "kyc id verify verification passport selfie driving licence fayda national id document approved rejected ማንነት ማረጋገጫ ፓስፖርት ሰልፊ መንጃ ፈቃድ ፋይዳ",
    popular: true,
    en: {
      title: "How do I verify my ID?",
      summary: "Upload a photo of an accepted ID document and take a quick selfie. Our team checks it, usually within 1 working day.",
      body: [
        "Everyone verifies their ID before booking a traveller or posting a trip, so you always know who you're dealing with.",
        "Accepted documents: passport, UK driving licence, UK residence card (ARC or BRP), UK Home Office travel document, Ethiopian Fayda card or national ID.",
        { steps: [
          "Go to Dashboard → Verify ID.",
          "Choose your document type, enter its number and upload a clear photo. You can use your phone's camera.",
          "Take a selfie so we can match your face to the photo on the document.",
          "Submit. We'll email you when you're approved, or tell you what to fix if the photos aren't clear.",
        ] },
        "Make sure the name on your document matches the name on your Zareguzo account.",
      ],
      links: [{ label: "Verify your ID", href: "/dashboard/kyc" }],
    },
    am: {
      title: "ማንነቴን እንዴት አረጋግጣለሁ?",
      summary: "ተቀባይነት ያለው የመታወቂያ ሰነድ ፎቶ ይስቀሉና ፈጣን ሰልፊ ያንሱ። ቡድናችን ያጣራል፤ ብዙ ጊዜ በ1 የሥራ ቀን ውስጥ።",
      body: [
        "ከማን ጋር እንደሚሰሩ ሁልጊዜ እንዲያውቁ፣ ሁሉም ሰው ተሳፋሪ ከማስያዙ ወይም ጉዞ ከመለጠፉ በፊት ማንነቱን ያረጋግጣል።",
        "ተቀባይነት ያላቸው ሰነዶች፦ ፓስፖርት፣ የዩኬ መንጃ ፈቃድ፣ የዩኬ የመኖሪያ ካርድ (ARC ወይም BRP)፣ የዩኬ የአገር ውስጥ ጉዳይ የጉዞ ሰነድ፣ የኢትዮጵያ ፋይዳ ካርድ ወይም ብሔራዊ መታወቂያ።",
        { steps: [
          "ወደ ዳሽቦርድ → ማንነት አረጋግጥ ይሂዱ።",
          "የሰነድዎን ዓይነት ይምረጡ፣ ቁጥሩን ያስገቡ፣ ግልጽ ፎቶም ይስቀሉ። የስልክዎን ካሜራ መጠቀም ይችላሉ።",
          "ፊትዎን ከሰነዱ ፎቶ ጋር እንድናመሳስል ሰልፊ ያንሱ።",
          "ያስገቡ። ሲጸድቅ በኢሜይል እናሳውቅዎታለን፤ ፎቶዎቹ ግልጽ ካልሆኑ ምን ማስተካከል እንዳለብዎ እንነግርዎታለን።",
        ] },
        "በሰነድዎ ላይ ያለው ስም በዛሬጉዞ መለያዎ ላይ ካለው ስም ጋር የሚመሳሰል መሆኑን ያረጋግጡ።",
      ],
      links: [{ label: "ማንነትዎን ያረጋግጡ", href: "/dashboard/kyc" }],
    },
  },
  {
    slug: "handover-codes",
    category: "safety",
    keywords: "code codes drop-off collection handover 6 digit where find ኮድ ማስረከቢያ ርክክብ",
    en: {
      title: "What are the handover codes?",
      summary: "Two 6-digit codes protect your parcel: a drop-off code for the handover to the traveller and a collection code for the recipient.",
      body: [
        "After you've paid, the sender sees two codes on the booking page:",
        { list: [
          "Drop-off code: give it to the traveller only when they have the parcel in their hands. They enter it to confirm they received it.",
          "Collection code: give it only to your recipient. Hub staff ask for it, with an ID or Fayda, before handing over the parcel.",
        ] },
        "The codes make sure every handover is confirmed by the right person. Never share them in advance or with anyone else.",
      ],
    },
    am: {
      title: "የርክክብ ኮዶቹ ምንድን ናቸው?",
      summary: "ሁለት የ6 አሃዝ ኮዶች ጥቅልዎን ይጠብቃሉ፦ ለተሳፋሪው ርክክብ የማስረከቢያ ኮድ፣ ለተቀባዩ ደግሞ የርክክብ ኮድ።",
      body: [
        "ከከፈሉ በኋላ ላኪው በቦታ ማስያዣ ገጹ ላይ ሁለት ኮዶች ያያል፦",
        { list: [
          "የማስረከቢያ ኮድ፦ ለተሳፋሪው የሚሰጡት ጥቅሉ በእጁ ሲሆን ብቻ ነው። መቀበሉን ለማረጋገጥ ያስገባዋል።",
          "የርክክብ ኮድ፦ ለተቀባዩ ብቻ ይስጡት። የማዕከሉ ሠራተኞች ጥቅሉን ከመስጠታቸው በፊት ከመታወቂያ ወይም ከፋይዳ ጋር ይጠይቁታል።",
        ] },
        "ኮዶቹ እያንዳንዱ ርክክብ በትክክለኛው ሰው መረጋገጡን ያረጋግጣሉ። አስቀድመው ወይም ለሌላ ሰው በፍጹም አያጋሩዋቸው።",
      ],
    },
  },

  // ── Problems ────────────────────────────────────────────────────
  {
    slug: "parcel-is-late",
    category: "problems",
    keywords: "late delay delayed not arrived where is my parcel lost missing flight cancelled tracking ዘግይቷል አልደረሰም የት ነው ጠፍቷል",
    popular: true,
    en: {
      title: "What if my parcel is late?",
      summary: "Check the booking timeline and message the traveller. Your payment stays in escrow, and we can step in if needed.",
      body: [
        "Your payment stays safely in escrow until the recipient collects the parcel, so your money isn't at risk while you wait.",
        { steps: [
          "Open the booking and check the timeline: it shows whether the traveller has the parcel, has departed, or is waiting for collection.",
          "Message the traveller in the booking chat. Flights are sometimes delayed or rescheduled.",
          "If the traveller doesn't reply or the parcel still hasn't arrived a few days after the flight date, contact support from the booking page and we'll follow up.",
        ] },
        "If the parcel is lost or doesn't arrive, we investigate and refund you from escrow where the traveller is at fault.",
      ],
      links: [{ label: "Contact support", href: "/dashboard/support" }],
    },
    am: {
      title: "ጥቅሌ ቢዘገይስ?",
      summary: "የቦታ ማስያዣውን የጊዜ መስመር ይመልከቱና ለተሳፋሪው መልዕክት ይላኩ። ክፍያዎ በኤስክሮው ይቆያል፤ ካስፈለገም እኛ ጣልቃ እንገባለን።",
      body: [
        "ተቀባዩ ጥቅሉን እስኪረከብ ድረስ ክፍያዎ በደህና በኤስክሮው ይቆያል፤ ስለዚህ በመጠበቅ ላይ ሳሉ ገንዘብዎ አደጋ ላይ አይደለም።",
        { steps: [
          "የቦታ ማስያዣውን ከፍተው የጊዜ መስመሩን ይመልከቱ፦ ተሳፋሪው ጥቅሉን መያዙን፣ መነሳቱን ወይም ርክክብ በመጠበቅ ላይ መሆኑን ያሳያል።",
          "በቦታ ማስያዣው ቻት ለተሳፋሪው መልዕክት ይላኩ። በረራዎች አንዳንዴ ይዘገያሉ ወይም ቀናቸው ይቀየራል።",
          "ተሳፋሪው ካልመለሰ ወይም ጥቅሉ ከበረራው ቀን ጥቂት ቀናት በኋላም ካልደረሰ ከቦታ ማስያዣ ገጹ ድጋፍን ያግኙ፤ እኛ እንከታተላለን።",
        ] },
        "ጥቅሉ ከጠፋ ወይም ካልደረሰ እናጣራለን፤ ጥፋቱ የተሳፋሪው ከሆነ ከኤስክሮው ገንዘብዎን እንመልሳለን።",
      ],
      links: [{ label: "ድጋፍን ያግኙ", href: "/dashboard/support" }],
    },
  },
  {
    slug: "cancel-a-booking",
    category: "problems",
    keywords: "cancel cancellation refund change mind booking request withdraw ስረዛ መሰረዝ ገንዘብ መመለስ",
    popular: true,
    en: {
      title: "How do I cancel a booking?",
      summary: "Before paying, you can cancel straight away. After paying, ask to cancel from the booking page and our team reviews it.",
      body: [
        { list: [
          "Request not yet accepted, or accepted but unpaid: cancel it from the booking page. Nothing is charged.",
          "Paid, but the parcel hasn't been handed over: tap Ask to cancel and give a reason. Our team reviews it, usually within 1 working day, and the booking stands until we decide.",
          "Parcel already handed over: the booking can't be cancelled. If something's wrong, open a dispute instead.",
        ] },
        "If a paid cancellation is approved, the sender is refunded in full or in part, depending on how close to the flight it is and whether the traveller has already set aside space. Refunds usually arrive within 5 working days.",
      ],
    },
    am: {
      title: "ቦታ ማስያዝን እንዴት እሰርዛለሁ?",
      summary: "ከመክፈልዎ በፊት ወዲያውኑ መሰረዝ ይችላሉ። ከከፈሉ በኋላ ከቦታ ማስያዣ ገጹ ስረዛ ይጠይቁ፤ ቡድናችን ይገመግመዋል።",
      body: [
        { list: [
          "ጥያቄው ገና ካልተቀበለ፣ ወይም ተቀብሎ ካልተከፈለ፦ ከቦታ ማስያዣ ገጹ ይሰርዙት። ምንም ክፍያ የለም።",
          "ተከፍሎ ጥቅሉ ገና ካልተሰጠ፦ «እንዲሰረዝ ይጠይቁ» የሚለውን ይንኩና ምክንያቱን ይጻፉ። ቡድናችን ይገመግመዋል፣ ብዙ ጊዜ በ1 የሥራ ቀን ውስጥ፤ እስክንወስን ድረስ ቦታ ማስያዙ ይቆያል።",
          "ጥቅሉ አስቀድሞ ከተሰጠ፦ ቦታ ማስያዙ ሊሰረዝ አይችልም። ችግር ካለ በምትኩ ክርክር ይክፈቱ።",
        ] },
        "የተከፈለበት ስረዛ ከጸደቀ፣ ለበረራው ምን ያህል ቅርብ እንደሆነና ተሳፋሪው ቦታ ይዞ እንደሆነ ላይ በመመስረት ላኪው ሙሉ ወይም ከፊል ገንዘቡ ይመለስለታል። ተመላሽ ገንዘብ ብዙ ጊዜ በ5 የሥራ ቀናት ውስጥ ይደርሳል።",
      ],
    },
  },
  {
    slug: "open-a-dispute",
    category: "problems",
    keywords: "dispute damaged broken missing wrong item complaint problem refund report ክርክር ተበላሽቷል ጎድሏል ቅሬታ",
    en: {
      title: "How do I open a dispute?",
      summary: "If something is wrong with a delivered parcel, open a dispute from the booking page within 24 hours of collection.",
      body: [
        "Open a dispute if the parcel arrived damaged, something is missing, or it isn't what was agreed.",
        { steps: [
          "Open the booking and tap Open a dispute. This is available for 24 hours after the recipient collects the parcel.",
          "Explain what happened and add photos if you can.",
          "The payment stays in escrow while our team reviews the case. We may ask both sides for more details.",
          "We email you both with the decision: the payment goes to the traveller, back to the sender, or is split.",
        ] },
        "After the 24-hour window, the payment is released to the traveller and a dispute can no longer be opened, so check the parcel as soon as it's collected.",
      ],
    },
    am: {
      title: "ክርክር እንዴት እከፍታለሁ?",
      summary: "በደረሰ ጥቅል ላይ ችግር ካለ ከርክክቡ በ24 ሰዓት ውስጥ ከቦታ ማስያዣ ገጹ ክርክር ይክፈቱ።",
      body: [
        "ጥቅሉ ተበላሽቶ ከደረሰ፣ አንድ ነገር ከጎደለ ወይም የተስማማችሁበት ካልሆነ ክርክር ይክፈቱ።",
        { steps: [
          "የቦታ ማስያዣውን ከፍተው «አለመግባባት ይክፈቱ» የሚለውን ይንኩ። ተቀባዩ ጥቅሉን ከተረከበ በኋላ ለ24 ሰዓት ይገኛል።",
          "የሆነውን ያስረዱ፤ ከቻሉም ፎቶዎችን ያክሉ።",
          "ቡድናችን ጉዳዩን ሲገመግም ክፍያው በኤስክሮው ይቆያል። ከሁለቱም ወገኖች ተጨማሪ መረጃ ልንጠይቅ እንችላለን።",
          "ውሳኔውን ለሁለታችሁም በኢሜይል እንልካለን፦ ክፍያው ለተሳፋሪው ይሄዳል፣ ለላኪው ይመለሳል፣ ወይም ይከፋፈላል።",
        ] },
        "ከ24 ሰዓቱ በኋላ ክፍያው ለተሳፋሪው ይለቀቃል፤ ክርክርም መክፈት አይቻልም። ስለዚህ ጥቅሉ እንደተረከበ ወዲያውኑ ይፈትሹት።",
      ],
    },
  },
  {
    slug: "booking-cancelled-automatically",
    category: "problems",
    keywords: "cancelled automatically expired unpaid request expired 24 hours 48 hours why cancelled በራስ-ሰር ተሰርዟል ጊዜው አልፏል",
    en: {
      title: "Why was my booking cancelled automatically?",
      summary: "Unpaid bookings are cancelled 24 hours after the traveller accepts, and unanswered requests expire after 48 hours.",
      body: [
        "To keep space fair for everyone, the site tidies up bookings that stall:",
        { list: [
          "Accepted but unpaid: we remind the sender after 12 hours and cancel the booking 24 hours after acceptance. If the sender has tapped I've paid, the booking is kept while our team checks the payment.",
          "Request not answered: it expires after 48 hours.",
          "Flight date passed before payment: the booking is cancelled.",
        ] },
        "Nothing is charged. The space goes back to the trip and the item is open again, so you can book again straight away.",
      ],
    },
    am: {
      title: "ቦታ ማስያዜ ለምን በራስ-ሰር ተሰረዘ?",
      summary: "ያልተከፈሉ ቦታ ማስያዣዎች ተሳፋሪው ከተቀበለ 24 ሰዓት በኋላ ይሰረዛሉ፤ ያልተመለሱ ጥያቄዎችም ከ48 ሰዓት በኋላ ጊዜያቸው ያልፋል።",
      body: [
        "ቦታ ለሁሉም ፍትሃዊ እንዲሆን ድረ-ገጹ የቆሙ ቦታ ማስያዣዎችን ያጸዳል፦",
        { list: [
          "ተቀብሎ ያልተከፈለ፦ ከ12 ሰዓት በኋላ ላኪውን እናስታውሳለን፤ ከተቀበለ 24 ሰዓት በኋላ ቦታ ማስያዙን እንሰርዛለን። ላኪው «ከፍያለሁ» ብሎ ከነካ ቡድናችን ክፍያውን እስኪያረጋግጥ ቦታ ማስያዙ ይቆያል።",
          "ያልተመለሰ ጥያቄ፦ ከ48 ሰዓት በኋላ ጊዜው ያልፋል።",
          "ከክፍያ በፊት የበረራው ቀን ካለፈ፦ ቦታ ማስያዙ ይሰረዛል።",
        ] },
        "ምንም ክፍያ የለም። ቦታው ወደ ጉዞው ይመለሳል፤ ዕቃውም እንደገና ክፍት ይሆናል፤ ስለዚህ ወዲያውኑ እንደገና ማስያዝ ይችላሉ።",
      ],
    },
  },

  // ── Account ─────────────────────────────────────────────────────
  {
    slug: "delete-your-account",
    category: "account",
    keywords: "delete account close remove data download export privacy gdpr መለያ መሰረዝ መረጃ ማውረድ ግላዊነት",
    en: {
      title: "How do I delete my account or download my data?",
      summary: "Go to Dashboard → Account & privacy. You can download a copy of your data and delete your account there.",
      body: [
        "Under Dashboard → Account & privacy you can download a copy of everything we hold about you, as a file you can keep.",
        "You can also delete your account there. We remove your name, phone, ID documents and selfie, route alerts, payout details, invite link and any open trips or items.",
        "If you have a booking or dispute still in progress, finish or cancel it first. Some booking and payment records are kept for the time the law requires, without your contact details.",
      ],
      links: [{ label: "Account & privacy", href: "/dashboard/account" }, { label: "Privacy Policy", href: "/privacy" }],
    },
    am: {
      title: "መለያዬን እንዴት እሰርዛለሁ ወይም መረጃዬን አወርዳለሁ?",
      summary: "ወደ ዳሽቦርድ → መለያ እና ግላዊነት ይሂዱ። እዚያ የመረጃዎን ቅጂ ማውረድና መለያዎን መሰረዝ ይችላሉ።",
      body: [
        "በዳሽቦርድ → መለያ እና ግላዊነት ስር ስለ እርስዎ የያዝነውን ሁሉ ቅጂ እንደ ፋይል ማውረድና ማስቀመጥ ይችላሉ።",
        "መለያዎንም እዚያ መሰረዝ ይችላሉ። ስምዎን፣ ስልክዎን፣ የመታወቂያ ሰነዶችዎንና ሰልፊዎን፣ የመንገድ ማንቂያዎችን፣ የክፍያ መቀበያ መረጃን፣ የግብዣ ሊንክን እና ክፍት ጉዞዎችን ወይም ዕቃዎችን እናስወግዳለን።",
        "በሂደት ላይ ያለ ቦታ ማስያዝ ወይም ክርክር ካለዎት መጀመሪያ ያጠናቅቁት ወይም ይሰርዙት። አንዳንድ የቦታ ማስያዝና የክፍያ መዝገቦች ሕጉ ለሚጠይቀው ጊዜ ያለ መገናኛ መረጃዎ ይቀመጣሉ።",
      ],
      links: [{ label: "መለያ እና ግላዊነት", href: "/dashboard/account" }, { label: "የግላዊነት ፖሊሲ", href: "/privacy" }],
    },
  },
  {
    slug: "phone-notifications",
    category: "account",
    keywords: "notification notifications push alert alerts pop-up phone app iphone android turn on off messages ማሳወቂያ ማሳወቂያዎች ስልክ አይፎን አንድሮይድ",
    en: {
      title: "How do I get notifications on my phone?",
      summary: "Turn them on under Dashboard → Notifications. On iPhone, add Zareguzo to your Home Screen first.",
      body: [
        "Phone notifications pop up the moment something happens: a new message, a booking request, an accepted request, a payment, a handover or a collection. Tapping one opens the right booking.",
        { steps: [
          "On iPhone only: open zareguzo.site in Safari, tap Share (on newer iPhones, tap ⋯ first, then Share), then Add to Home Screen, and open Zareguzo from your Home Screen.",
          "Sign in and go to Dashboard → Notifications.",
          "Tap Turn on notifications, then Allow when your phone asks.",
          "Tap Send a test to check it works.",
        ] },
        "Turn them on separately on each phone or computer you use. We never send adverts, and emails about your bookings continue as normal.",
        "To stop them, tap Turn off on the same page. Logging out also stops them on that phone.",
        { note: "If your phone says notifications are blocked, open your phone or browser settings, find Zareguzo (or zareguzo.site) under Notifications and choose Allow." },
      ],
      links: [{ label: "Notification settings", href: "/dashboard/notifications#push" }],
    },
    am: {
      title: "በስልኬ ላይ ማሳወቂያዎችን እንዴት አገኛለሁ?",
      summary: "በዳሽቦርድ → ማሳወቂያዎች ስር ያብሯቸው። በአይፎን ላይ መጀመሪያ ዛሬጉዞን ወደ መነሻ ገጽ ያክሉ።",
      body: [
        "የስልክ ማሳወቂያዎች አንድ ነገር በተፈጠረ ቅጽበት ይመጣሉ፦ አዲስ መልዕክት፣ የቦታ ማስያዝ ጥያቄ፣ የተቀበለ ጥያቄ፣ ክፍያ፣ ርክክብ ወይም መረከብ። አንዱን ሲነኩ ትክክለኛውን ቦታ ማስያዝ ይከፍታል።",
        { steps: [
          "በአይፎን ብቻ፦ zareguzo.siteን በSafari ይክፈቱ፣ «Share»ን ይንኩ (በአዲስ አይፎኖች መጀመሪያ ⋯ን፣ ከዚያ «Share»ን)፣ ከዚያ «Add to Home Screen»፣ ዛሬጉዞንም ከመነሻ ገጽዎ ይክፈቱ።",
          "ይግቡና ወደ ዳሽቦርድ → ማሳወቂያዎች ይሂዱ።",
          "«ማሳወቂያዎችን አብራ»ን ይንኩ፣ ስልክዎ ሲጠይቅም «Allow» ይበሉ።",
          "እየሰራ መሆኑን ለማረጋገጥ «ሙከራ ላክ»ን ይንኩ።",
        ] },
        "በሚጠቀሙበት እያንዳንዱ ስልክ ወይም ኮምፒውተር ላይ ለየብቻ ያብሯቸው። ማስታወቂያ በፍጹም አንልክም፤ ስለ ቦታ ማስያዣዎችዎ የሚላኩ ኢሜይሎችም እንደተለመደው ይቀጥላሉ።",
        "ለማቆም በዚያው ገጽ ላይ «አጥፋ»ን ይንኩ። መውጣትም በዚያ ስልክ ላይ ያቆማቸዋል።",
        { note: "ስልክዎ ማሳወቂያዎች ታግደዋል ካለ፣ የስልክዎን ወይም የአሳሽዎን ቅንብሮች ይክፈቱ፣ በማሳወቂያዎች ስር ዛሬጉዞን (ወይም zareguzo.site) ያግኙና «Allow» ይምረጡ።" },
      ],
      links: [{ label: "የማሳወቂያ ቅንብሮች", href: "/dashboard/notifications#push" }],
    },
  },
  {
    slug: "language-and-emails",
    category: "account",
    keywords: "language amharic english email notifications settings unsubscribe alerts profile phone name change ቋንቋ አማርኛ ኢሜይል ማሳወቂያ ቅንብሮች መገለጫ",
    en: {
      title: "How do I change my language, emails or profile?",
      summary: "Use the English / አማርኛ button to switch language, and Dashboard → Edit profile and Email settings for the rest.",
      body: [
        { list: [
          "Language: tap English / አማርኛ in the menu. Signed-in members also get emails in the language saved on their profile.",
          "Name, phone and photo: Dashboard → Edit profile.",
          "Emails: Dashboard → Email settings lets you turn off optional emails such as route alerts and tips. We always email you about your account, ID checks, bookings, payments, handovers, disputes and payouts.",
          "Route alerts: Dashboard → Route alerts emails you when a traveller posts your route.",
        ] },
      ],
      links: [{ label: "Edit profile", href: "/dashboard/profile" }],
    },
    am: {
      title: "ቋንቋዬን፣ ኢሜይሎቼን ወይም መገለጫዬን እንዴት እቀይራለሁ?",
      summary: "ቋንቋ ለመቀየር English / አማርኛ የሚለውን ቁልፍ ይጠቀሙ፤ ለቀሪው ዳሽቦርድ → መገለጫ ያስተካክሉ እና የኢሜይል ቅንብሮች።",
      body: [
        { list: [
          "ቋንቋ፦ በምናሌው ውስጥ English / አማርኛ የሚለውን ይንኩ። የገቡ አባላት ኢሜይሎችንም በመገለጫቸው በተቀመጠው ቋንቋ ያገኛሉ።",
          "ስም፣ ስልክና ፎቶ፦ ዳሽቦርድ → መገለጫ ያስተካክሉ።",
          "ኢሜይሎች፦ ዳሽቦርድ → የኢሜይል ቅንብሮች እንደ የመንገድ ማንቂያዎችና ምክሮች ያሉ አማራጭ ኢሜይሎችን እንዲያጠፉ ያስችልዎታል። ስለ መለያዎ፣ የማንነት ማረጋገጫ፣ ቦታ ማስያዣዎች፣ ክፍያዎች፣ ርክክቦች፣ ክርክሮችና የክፍያ ዝውውሮች ሁልጊዜ ኢሜይል እንልካለን።",
          "የመንገድ ማንቂያዎች፦ ዳሽቦርድ → የመንገድ ማንቂያዎች ተሳፋሪ መንገድዎን ሲለጥፍ ኢሜይል ይልክልዎታል።",
        ] },
      ],
      links: [{ label: "መገለጫ ያስተካክሉ", href: "/dashboard/profile" }],
    },
  },
];

export function getHelpArticle(slug: string) {
  return HELP_ARTICLES.find((a) => a.slug === slug);
}

/** Fills {fee} and {payout} (the pricing example) from the live fee setting. */
export function fillHelp(text: string, feePercent: number): string {
  const payout = (75 * (1 - feePercent / 100)).toFixed(2);
  return text.replaceAll("{fee}", String(feePercent)).replaceAll("{payout}", payout);
}

/** Plain text of an article, for search. */
export function helpText(copy: HelpCopy): string {
  return copy.body
    .map((b) => (typeof b === "string" ? b : "list" in b ? b.list.join(" ") : "steps" in b ? b.steps.join(" ") : b.note))
    .join(" ");
}

/** A compact, single-language copy of the articles, small enough to send to the browser. */
export function helpIndex(locale: HelpLocale, feePercent: number): HelpIndexItem[] {
  return HELP_ARTICLES.map((a) => {
    const copy = a[locale];
    const other = a[locale === "am" ? "en" : "am"];
    return {
      slug: a.slug,
      category: a.category,
      title: fillHelp(copy.title, feePercent),
      summary: fillHelp(copy.summary, feePercent),
      meta: `${a.keywords} ${other.title}`,
      body: fillHelp(helpText(copy), feePercent),
    };
  });
}

export function searchHelp(query: string, locale: HelpLocale, feePercent: number, limit = 20): HelpIndexItem[] {
  return searchHelpIndex(helpIndex(locale, feePercent), query, limit);
}
