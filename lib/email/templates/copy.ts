import { SITE } from "@/lib/site";
import type { Locale } from "@/lib/i18n/config";
import type { EmailTemplate, EmailTemplateData } from "../types";

/**
 * Email wording in English and Amharic. {placeholders} are filled from the
 * template data. `cta.url` names the data field that holds the link.
 */
export type EmailCopy<T extends EmailTemplate> = {
  subject: string;
  preview: string;
  heading: string;
  paragraphs: string[];
  cta?: { label: string; url: keyof EmailTemplateData[T] & string };
};

type CopyBook = { [T in EmailTemplate]: Record<Locale, EmailCopy<T>> };

export const emailCopy: CopyBook = {
  welcome: {
    en: {
      subject: "Welcome to Zareguzo",
      preview: "Send it with today's journey.",
      heading: "Welcome, {name} 👋",
      paragraphs: [
        "Thanks for joining Zareguzo — the easiest way to send parcels home with verified travellers already flying your route.",
        SITE.welcomeCreditActive
          ? "New members receive £20 delivery credit. Post your first item or trip in about 30 seconds."
          : "Joining is free and there's no subscription. Post your first item or trip in about 30 seconds.",
      ],
      cta: { label: "Go to my dashboard", url: "dashboardUrl" },
    },
    am: {
      subject: "እንኳን ወደ ዛሬጉዞ በደህና መጡ",
      preview: "በዛሬው ጉዞ ይላኩት።",
      heading: "እንኳን ደህና መጡ፣ {name} 👋",
      paragraphs: [
        "ዛሬጉዞን ስለተቀላቀሉ እናመሰግናለን — በእርስዎ መስመር አስቀድመው ከሚጓዙ ማንነታቸው ከተረጋገጠ ተጓዦች ጋር ጥቅል ወደ ቤት ለመላክ ቀላሉ መንገድ።",
        SITE.welcomeCreditActive
          ? "አዲስ አባላት £20 የማድረሻ ክሬዲት ያገኛሉ። የመጀመሪያ እቃዎን ወይም ጉዞዎን በ30 ሰከንድ ገደማ ይለጥፉ።"
          : "መቀላቀል ነጻ ነው፣ ወርሃዊ ክፍያም የለም። የመጀመሪያ እቃዎን ወይም ጉዞዎን በ30 ሰከንድ ገደማ ይለጥፉ።",
      ],
      cta: { label: "ወደ ዳሽቦርዴ ሂድ", url: "dashboardUrl" },
    },
  },
  confirm_email: {
    en: {
      subject: "Confirm your Zareguzo email",
      preview: "One tap to activate your account.",
      heading: "Confirm your email, {name}",
      paragraphs: [
        "Thanks for joining Zareguzo. Tap the button below to confirm your email address and activate your account.",
        "The link works once. If you didn't create a Zareguzo account, you can ignore this email.",
      ],
      cta: { label: "Confirm my email", url: "confirmUrl" },
    },
    am: {
      subject: "የዛሬጉዞ ኢሜይልዎን ያረጋግጡ",
      preview: "መለያዎን ለማንቃት አንድ ጊዜ ይጫኑ።",
      heading: "ኢሜይልዎን ያረጋግጡ፣ {name}",
      paragraphs: [
        "ዛሬጉዞን ስለተቀላቀሉ እናመሰግናለን። የኢሜይል አድራሻዎን ለማረጋገጥ እና መለያዎን ለማንቃት ከታች ያለውን ቁልፍ ይጫኑ።",
        "ሊንኩ አንድ ጊዜ ብቻ ይሰራል። የዛሬጉዞ መለያ ካልከፈቱ ይህን ኢሜይል ችላ ማለት ይችላሉ።",
      ],
      cta: { label: "ኢሜይሌን አረጋግጥ", url: "confirmUrl" },
    },
  },
  account_exists: {
    en: {
      subject: "You already have a Zareguzo account",
      preview: "Log in with your existing account.",
      heading: "Welcome back, {name}",
      paragraphs: [
        "Someone (probably you) tried to create a new Zareguzo account with this email address. You already have an account, and it's confirmed.",
        "Just log in. If you've forgotten your password, tap \"Forgot password?\" on the login page. If this wasn't you, you can ignore this email.",
      ],
      cta: { label: "Log in", url: "loginUrl" },
    },
    am: {
      subject: "የዛሬጉዞ መለያ አስቀድመው አለዎት",
      preview: "ባለዎት መለያ ይግቡ።",
      heading: "እንኳን ደህና መጡ፣ {name}",
      paragraphs: [
        "አንድ ሰው (ምናልባት እርስዎ) በዚህ ኢሜይል አዲስ የዛሬጉዞ መለያ ለመክፈት ሞክሯል። መለያ አስቀድመው አለዎት፣ ተረጋግጧልም።",
        "በቀላሉ ይግቡ። የይለፍ ቃልዎን ከረሱ በመግቢያ ገጹ ላይ \"የይለፍ ቃል ረሱ?\" የሚለውን ይጫኑ። ይህ እርስዎ ካልሆኑ ይህን ኢሜይል ችላ ማለት ይችላሉ።",
      ],
      cta: { label: "ግባ", url: "loginUrl" },
    },
  },
  password_reset: {
    en: {
      subject: "Reset your Zareguzo password",
      preview: "Use this link to choose a new password.",
      heading: "Reset your password",
      paragraphs: [
        "Hi {name}, we received a request to reset your password. The link below works once and expires in 1 hour.",
        "If you didn't ask for this, you can ignore this email — your password won't change.",
      ],
      cta: { label: "Choose a new password", url: "resetUrl" },
    },
    am: {
      subject: "የዛሬጉዞ የይለፍ ቃልዎን ይቀይሩ",
      preview: "አዲስ የይለፍ ቃል ለመምረጥ ይህን ሊንክ ይጠቀሙ።",
      heading: "የይለፍ ቃልዎን ይቀይሩ",
      paragraphs: [
        "ሰላም {name}፣ የይለፍ ቃልዎን ለመቀየር ጥያቄ ደርሶናል። ከታች ያለው ሊንክ አንድ ጊዜ ብቻ ይሰራል፤ በ1 ሰዓት ውስጥም ያበቃል።",
        "ይህን ካልጠየቁ ይህን ኢሜል ችላ ማለት ይችላሉ — የይለፍ ቃልዎ አይቀየርም።",
      ],
      cta: { label: "አዲስ የይለፍ ቃል ይምረጡ", url: "resetUrl" },
    },
  },
  kyc_submitted: {
    en: {
      subject: "We've received your ID documents",
      preview: "We'll review them shortly.",
      heading: "ID received — thank you, {name}",
      paragraphs: [
        "Our team is reviewing your documents, usually within 1 working day. We'll email you as soon as it's done.",
        "For your privacy, ID files are deleted automatically 30 days after upload.",
      ],
    },
    am: {
      subject: "የመታወቂያ ሰነዶችዎ ደርሰውናል",
      preview: "በቅርቡ እንገመግማቸዋለን።",
      heading: "መታወቂያዎ ደርሷል — እናመሰግናለን፣ {name}",
      paragraphs: [
        "ቡድናችን ሰነዶችዎን እየገመገመ ነው፤ ብዙ ጊዜ በ1 የስራ ቀን ውስጥ። እንደጨረስን በኢሜል እናሳውቅዎታለን።",
        "ለግላዊነትዎ ሲባል የመታወቂያ ፋይሎች ከተጫኑ ከ30 ቀን በኋላ በራስ-ሰር ይሰረዛሉ።",
      ],
    },
  },
  kyc_approved: {
    en: {
      subject: "You're verified ✅",
      preview: "Your ID has been approved.",
      heading: "You're verified, {name} ✅",
      paragraphs: [
        "Your ID has been approved. You now have the KYC Verified badge and can be matched with senders and travellers.",
      ],
      cta: { label: "Open my dashboard", url: "dashboardUrl" },
    },
    am: {
      subject: "ማንነትዎ ተረጋግጧል ✅",
      preview: "መታወቂያዎ ጸድቋል።",
      heading: "ማንነትዎ ተረጋግጧል፣ {name} ✅",
      paragraphs: [
        "መታወቂያዎ ጸድቋል። አሁን 'ማንነቱ የተረጋገጠ' ምልክት አግኝተዋል፤ ከላኪዎችና ከተጓዦች ጋር መገናኘትም ይችላሉ።",
      ],
      cta: { label: "ዳሽቦርዴን ክፈት", url: "dashboardUrl" },
    },
  },
  kyc_rejected: {
    en: {
      subject: "We couldn't verify your ID",
      preview: "Please upload your documents again.",
      heading: "We couldn't verify your ID",
      paragraphs: [
        "Hi {name}, unfortunately we couldn't approve your documents.",
        "Reason: {reason}",
        "Please upload a clear photo of a valid document. Reply to this email if you need help.",
      ],
      cta: { label: "Upload again", url: "kycUrl" },
    },
    am: {
      subject: "መታወቂያዎን ማረጋገጥ አልቻልንም",
      preview: "እባክዎ ሰነዶችዎን እንደገና ይጫኑ።",
      heading: "መታወቂያዎን ማረጋገጥ አልቻልንም",
      paragraphs: [
        "ሰላም {name}፣ እንደ አለመታደል ሆኖ ሰነዶችዎን ማጽደቅ አልቻልንም።",
        "ምክንያት፦ {reason}",
        "እባክዎ የሚሰራ ሰነድ ግልጽ ፎቶ ይጫኑ። እርዳታ ከፈለጉ ለዚህ ኢሜል ምላሽ ይስጡ።",
      ],
      cta: { label: "እንደገና ይጫኑ", url: "kycUrl" },
    },
  },
  match_created: {
    en: {
      subject: "New match: {route}",
      preview: "{weightKg} kg · {price}",
      heading: "You have a new match",
      paragraphs: [
        "Hi {name}, a match has been created for {route}: {weightKg} kg for {price}.",
        "Next step: the sender pays into escrow. The traveller is only paid after the parcel is collected.",
      ],
      cta: { label: "View match", url: "matchUrl" },
    },
    am: {
      subject: "አዲስ ግጥሚያ፦ {route}",
      preview: "{weightKg} ኪ.ግ · {price}",
      heading: "አዲስ ግጥሚያ አለዎት",
      paragraphs: [
        "ሰላም {name}፣ ለ{route} ግጥሚያ ተፈጥሯል፦ {weightKg} ኪ.ግ በ{price}።",
        "ቀጣዩ እርምጃ፦ ላኪው ክፍያውን በአደራ (እስክሮው) ያስገባል። ተጓዡ የሚከፈለው ጥቅሉ ከተረከበ በኋላ ብቻ ነው።",
      ],
      cta: { label: "ግጥሚያውን ይመልከቱ", url: "matchUrl" },
    },
  },
  booking_request: {
    en: {
      subject: "New booking request: {route}",
      preview: "{sender} would like to send {weightKg} kg for {price}",
      heading: "You have a new booking request",
      paragraphs: [
        "Hi {name}, {sender} would like you to carry {weightKg} kg on {route} for {price}.",
        "{spaceNote}",
        "Open the request to see the parcel, its photos and the sender's note, then accept it as asked, accept with a different weight or price, or decline. Contact details are shared only after the sender's payment is held in escrow.",
        "Requests close after {hours} hours without an answer.",
      ],
      cta: { label: "Review request", url: "matchUrl" },
    },
    am: {
      subject: "አዲስ የማስያዝ ጥያቄ፦ {route}",
      preview: "{sender} {weightKg} ኪ.ግ በ{price} መላክ ይፈልጋሉ",
      heading: "አዲስ የማስያዝ ጥያቄ አለዎት",
      paragraphs: [
        "ሰላም {name}፣ {sender} በ{route} {weightKg} ኪ.ግ በ{price} እንዲይዙላቸው ይፈልጋሉ።",
        "{spaceNote}",
        "ጥቅሉን፣ ፎቶዎቹንና የላኪውን ማስታወሻ ለማየት ጥያቄውን ይክፈቱ። ከዚያ እንደተጠየቀው ይቀበሉ፣ በተለየ ክብደት ወይም ዋጋ ይቀበሉ፣ ወይም አይቀበሉ። የመገናኛ መረጃ የሚጋራው የላኪው ክፍያ በአደራ (እስክሮው) ከተያዘ በኋላ ብቻ ነው።",
        "መልስ ያልተሰጠው ጥያቄ ከ{hours} ሰዓት በኋላ ይዘጋል።",
      ],
      cta: { label: "ጥያቄውን ይገምግሙ", url: "matchUrl" },
    },
  },
  request_accepted: {
    en: {
      subject: "{traveller} accepted your request: {route}",
      preview: "{weightKg} kg for {price}. Pay into escrow to confirm.",
      heading: "Your traveller said yes",
      paragraphs: [
        "Hi {name}, {traveller} accepted your request for {route}: {weightKg} kg for {price}.",
        "{changeNote}",
        "Pay into escrow within {hours} hours to confirm the booking. Contact details are shared with you both as soon as the payment is held, so you can arrange the handover. The traveller is paid only after your parcel is collected.",
      ],
      cta: { label: "Pay into escrow", url: "matchUrl" },
    },
    am: {
      subject: "{traveller} ጥያቄዎን ተቀብለዋል፦ {route}",
      preview: "{weightKg} ኪ.ግ በ{price}። ለማረጋገጥ ወደ አደራ (እስክሮው) ይክፈሉ።",
      heading: "ተጓዥዎ ተቀብለዋል",
      paragraphs: [
        "ሰላም {name}፣ {traveller} ለ{route} ያቀረቡትን ጥያቄ ተቀብለዋል፦ {weightKg} ኪ.ግ በ{price}።",
        "{changeNote}",
        "ማስያዣውን ለማረጋገጥ በ{hours} ሰዓት ውስጥ ወደ አደራ (እስክሮው) ይክፈሉ። ክፍያው እንደተያዘ የመገናኛ መረጃ ለሁለታችሁም ይጋራል፤ ርክክቡን ማዘጋጀት ትችላላችሁ። ተጓዡ የሚከፈለው ጥቅልዎ ከተረከበ በኋላ ብቻ ነው።",
      ],
      cta: { label: "ወደ እስክሮው ይክፈሉ", url: "matchUrl" },
    },
  },
  request_declined: {
    en: {
      subject: "Your request for {route} wasn't accepted",
      preview: "Your parcel is open again for other travellers.",
      heading: "This traveller can't take your parcel",
      paragraphs: [
        "Hi {name}, {traveller} declined your request for {route}.",
        "{reasonLine}",
        "Nothing was paid. Your parcel is open again, so you can send a request to another traveller on this route.",
      ],
      cta: { label: "Find another traveller", url: "searchUrl" },
    },
    am: {
      subject: "ለ{route} ያቀረቡት ጥያቄ አልተቀበለም",
      preview: "ጥቅልዎ ለሌሎች ተጓዦች እንደገና ክፍት ነው።",
      heading: "ይህ ተጓዥ ጥቅልዎን መውሰድ አይችሉም",
      paragraphs: [
        "ሰላም {name}፣ {traveller} ለ{route} ያቀረቡትን ጥያቄ አልተቀበሉም።",
        "{reasonLine}",
        "ምንም ክፍያ አልተፈጸመም። ጥቅልዎ እንደገና ክፍት ነው፤ በዚህ መንገድ ለሌላ ተጓዥ ጥያቄ መላክ ይችላሉ።",
      ],
      cta: { label: "ሌላ ተጓዥ ይፈልጉ", url: "searchUrl" },
    },
  },
  request_expired: {
    en: {
      subject: "Your request for {route} expired",
      preview: "The traveller didn't answer in time. Nothing was paid.",
      heading: "Your request expired",
      paragraphs: [
        "Hi {name}, the traveller didn't answer your request for {route} within {hours} hours, or the flight has already left.",
        "Nothing was paid. Your parcel is open again, so you can send a request to another traveller.",
      ],
      cta: { label: "Find another traveller", url: "searchUrl" },
    },
    am: {
      subject: "ለ{route} ያቀረቡት ጥያቄ ጊዜው አልፏል",
      preview: "ተጓዡ በጊዜው አልመለሱም። ምንም ክፍያ አልተፈጸመም።",
      heading: "የጥያቄዎ ጊዜ አልፏል",
      paragraphs: [
        "ሰላም {name}፣ ተጓዡ ለ{route} ያቀረቡትን ጥያቄ በ{hours} ሰዓት ውስጥ አልመለሱም፣ ወይም በረራው ተነስቷል።",
        "ምንም ክፍያ አልተፈጸመም። ጥቅልዎ እንደገና ክፍት ነው፤ ለሌላ ተጓዥ ጥያቄ መላክ ይችላሉ።",
      ],
      cta: { label: "ሌላ ተጓዥ ይፈልጉ", url: "searchUrl" },
    },
  },
  payment_instructions: {
    en: {
      subject: "How to pay for your Zareguzo booking ({reference})",
      preview: "Payment details for {route}.",
      heading: "How to pay, {name}",
      paragraphs: [
        "Here's how to pay for your booking {route}.",
        "Amount: {amount}\nMethod: {method}\nReference: {reference}",
        "{details}",
        "Always include the reference {reference} with your payment so we can match it. Your money is held safely in escrow and only released to the traveller after your parcel is collected.",
        "Zareguzo will never ask you to pay a traveller directly. If anyone sends you different payment details, don't pay and contact us.",
      ],
      cta: { label: "View my booking", url: "matchUrl" },
    },
    am: {
      subject: "ለዛሬጉዞ ቦታ ማስያዣዎ እንዴት እንደሚከፍሉ ({reference})",
      preview: "ለ{route} የክፍያ ዝርዝሮች።",
      heading: "እንዴት እንደሚከፍሉ፣ {name}",
      paragraphs: [
        "ለ{route} ቦታ ማስያዣዎ እንዴት እንደሚከፍሉ እነሆ።",
        "መጠን፦ {amount}\nዘዴ፦ {method}\nማጣቀሻ፦ {reference}",
        "{details}",
        "ክፍያዎን እንድናገናኘው ማጣቀሻውን {reference} ሁልጊዜ ከክፍያዎ ጋር ያካትቱ። ገንዘብዎ በኤስክሮ ውስጥ በደህና ይቀመጣል፤ ለተጓዡ የሚለቀቀው ጥቅልዎ ከተሰበሰበ በኋላ ብቻ ነው።",
        "ዛሬጉዞ በቀጥታ ለተጓዥ እንዲከፍሉ በፍጹም አይጠይቅዎትም። ማንም ሰው የተለየ የክፍያ ዝርዝር ከላከልዎ አይክፈሉ፣ ያግኙን።",
      ],
      cta: { label: "ቦታ ማስያዣዬን ይመልከቱ", url: "matchUrl" },
    },
  },
  match_paid_escrow: {
    en: {
      subject: "Payment held in escrow — {route}",
      preview: "{amount} is held securely.",
      heading: "Payment held securely in escrow 🛡️",
      paragraphs: [
        "Hi {name}, {amount} for {route} is now held securely in escrow by Zareguzo.",
        "You can now see each other's contact details on the booking page. Arrange a direct handover with the other person. The sender has the one-time drop-off code.",
        "Print a parcel label and read our packing tips: {labelUrl}",
      ],
      cta: { label: "Arrange handover", url: "matchUrl" },
    },
    am: {
      subject: "ክፍያው በአደራ ተይዟል — {route}",
      preview: "{amount} በደህንነት ተይዟል።",
      heading: "ክፍያው በአደራ በደህንነት ተይዟል 🛡️",
      paragraphs: [
        "ሰላም {name}፣ ለ{route} የተከፈለው {amount} አሁን በዛሬጉዞ በአደራ (እስክሮው) በደህንነት ተይዟል።",
        "አሁን የእርስ በርስ የእውቂያ ዝርዝሮቻችሁን በቦታ ማስያዣ ገጹ ላይ ማየት ትችላላችሁ። ከሌላኛው ሰው ጋር ቀጥታ ርክክብ ያመቻቹ። የአንድ ጊዜ ማስረከቢያ ኮዱ በላኪው እጅ ነው።",
        "የጥቅል መለያ ያትሙና የማሸጊያ ምክሮቻችንን ያንብቡ፦ {labelUrl}",
      ],
      cta: { label: "ርክክቡን ያመቻቹ", url: "matchUrl" },
    },
  },
  payment_reported: {
    en: {
      subject: "Payment to check: {reference} ({amount})",
      preview: "{sender} says they've paid by {method}.",
      heading: "A sender says they've paid",
      paragraphs: [
        "Hi {name}, {sender} says they've paid {amount} by {method} for booking {reference} ({route}).",
        "Their note: {note}",
        "Check the account for the reference {reference}. When the money is there, open the booking and click Mark as paid, so it moves into escrow and the handover can start.",
      ],
      cta: { label: "Open the booking", url: "matchUrl" },
    },
    am: {
      subject: "የሚረጋገጥ ክፍያ፦ {reference} ({amount})",
      preview: "{sender} በ{method} እንደከፈሉ ገልጸዋል።",
      heading: "አንድ ላኪ እንደከፈለ ገልጿል",
      paragraphs: [
        "ሰላም {name}፣ {sender} ለቦታ ማስያዣ {reference} ({route}) {amount} በ{method} እንደከፈሉ ገልጸዋል።",
        "ማስታወሻቸው፦ {note}",
        "ማጣቀሻውን {reference} በሂሳቡ ውስጥ ያረጋግጡ። ገንዘቡ ከደረሰ ቦታ ማስያዣውን ከፍተው «እንደተከፈለ ምልክት አድርግ» ይጫኑ፣ ወደ አደራ እንዲገባና ርክክቡ እንዲጀመር።",
      ],
      cta: { label: "ቦታ ማስያዣውን ይክፈቱ", url: "matchUrl" },
    },
  },
  payment_released: {
    en: {
      subject: "Your earnings are released 💸 — {route}",
      preview: "{amount} for {reference} is on its way to you.",
      heading: "Your earnings are released, {name}",
      paragraphs: [
        "The parcel for {route} ({reference}) was collected more than 24 hours ago with no problems reported, so your earnings of {amount} have been released from escrow.",
        "{payoutLine}",
        "Thank you for travelling with Zareguzo. Post your next trip whenever you're ready.",
      ],
      cta: { label: "Check my payout details", url: "payoutUrl" },
    },
    am: {
      subject: "ገቢዎ ተለቋል 💸 — {route}",
      preview: "ለ{reference} የሚገባዎት {amount} ወደ እርስዎ እየመጣ ነው።",
      heading: "ገቢዎ ተለቋል፣ {name}",
      paragraphs: [
        "ለ{route} ({reference}) የተላከው ጥቅል ከ24 ሰዓት በፊት ተረክቧል፣ ምንም ችግር አልተገለጸም፤ ስለዚህ {amount} ገቢዎ ከአደራ (እስክሮው) ተለቋል።",
        "{payoutLine}",
        "ከዛሬጉዞ ጋር ስለተጓዙ እናመሰግናለን። ቀጣዩን ጉዞዎን በፈለጉ ጊዜ ይለጥፉ።",
      ],
      cta: { label: "የክፍያ መቀበያ ዝርዝሮቼን ይመልከቱ", url: "payoutUrl" },
    },
  },
  payout_sent: {
    en: {
      subject: "We've sent your {amount} 💸 — {reference}",
      preview: "Paid on {paidOn} by {method}, reference {transferRef}.",
      heading: "Your payout is on its way, {name}",
      paragraphs: [
        "We sent your earnings of {amount} for {route} ({reference}) on {paidOn} by {method}.",
        "Transfer reference: {transferRef}. Bank transfers usually arrive within 1–2 working days; telebirr is usually instant. If it hasn't arrived after 3 working days, reply to this email and quote this reference.",
        "Thank you for travelling with Zareguzo.",
      ],
      cta: { label: "View the booking", url: "matchUrl" },
    },
    am: {
      subject: "{amount} ልከንልዎታል 💸 — {reference}",
      preview: "በ{paidOn} በ{method} ተልኳል፤ ማጣቀሻ {transferRef}።",
      heading: "ክፍያዎ በመንገድ ላይ ነው፣ {name}",
      paragraphs: [
        "ለ{route} ({reference}) የሚገባዎትን {amount} ገቢ በ{paidOn} በ{method} ልከናል።",
        "የዝውውር ማጣቀሻ፦ {transferRef}። የባንክ ዝውውር ብዙውን ጊዜ በ1–2 የሥራ ቀናት ይደርሳል፤ telebirr ብዙውን ጊዜ ወዲያውኑ ይደርሳል። ከ3 የሥራ ቀናት በኋላ ካልደረሰ፣ ይህን ማጣቀሻ ጠቅሰው ለዚህ ኢሜይል ይመልሱ።",
        "ከዛሬጉዞ ጋር ስለተጓዙ እናመሰግናለን።",
      ],
      cta: { label: "ቦታ ማስያዣውን ይመልከቱ", url: "matchUrl" },
    },
  },
  chat_unread: {
    en: {
      subject: "💬 {from} sent you {count} message(s) on Zareguzo",
      preview: "Reply in your booking chat for {route}.",
      heading: "You have a new message",
      paragraphs: [
        "Hi {name}, {from} sent you {count} message(s) about booking {reference} ({route}) that you haven't read yet.",
        "Replying quickly helps arrange the handover. For your safety, keep all messages in the Zareguzo chat.",
      ],
      cta: { label: "Read and reply", url: "matchUrl" },
    },
    am: {
      subject: "💬 {from} በዛሬጉዞ {count} መልዕክት(ቶች) ልኮልዎታል",
      preview: "ለ{route} ማስያዣዎ በቻት ይመልሱ።",
      heading: "አዲስ መልዕክት አለዎት",
      paragraphs: [
        "ሰላም {name}፣ {from} ስለ ማስያዣ {reference} ({route}) ያላነበቡት {count} መልዕክት(ቶች) ልኮልዎታል።",
        "ፈጥነው መመለስ ርክክቡን ለማዘጋጀት ይረዳል። ለደህንነትዎ ሁሉንም መልዕክቶች በዛሬጉዞ ቻት ውስጥ ያቆዩ።",
      ],
      cta: { label: "ያንብቡና ይመልሱ", url: "matchUrl" },
    },
  },
  route_alert: {
    en: {
      subject: "✈️ {count} new trip(s): {route}",
      preview: "A verified traveller just posted a trip that matches your route alert.",
      heading: "A traveller is flying your route",
      paragraphs: [
        "Hi {name}, {count} new trip(s) from ID-verified travellers match your route alert:",
        "{list}",
        "Space goes to whoever books first, so take a look soon. Payment is held in escrow until your parcel is collected.",
        "Don't need these emails any more? Pause or delete the alert here: {manageUrl}",
      ],
      cta: { label: "See the trips", url: "searchUrl" },
    },
    am: {
      subject: "✈️ {count} አዲስ ጉዞ(ዎች)፦ {route}",
      preview: "ማንነቱ የተረጋገጠ ተጓዥ ከመንገድ ማንቂያዎ ጋር የሚመሳሰል ጉዞ ለጥፏል።",
      heading: "ተጓዥ በእርስዎ መንገድ እየበረረ ነው",
      paragraphs: [
        "ሰላም {name}፣ ማንነታቸው ከተረጋገጡ ተጓዦች {count} አዲስ ጉዞ(ዎች) ከመንገድ ማንቂያዎ ጋር ይመሳሰላሉ፦",
        "{list}",
        "ቦታው መጀመሪያ ላስያዘ ይሰጣል፤ ስለዚህ ቶሎ ይመልከቱ። ጥቅልዎ እስኪሰበሰብ ድረስ ክፍያው በእስክሮው ይቆያል።",
        "እነዚህን ኢሜይሎች ከእንግዲህ አያስፈልጉዎትም? ማንቂያውን እዚህ ያቁሙ ወይም ይሰርዙ፦ {manageUrl}",
      ],
      cta: { label: "ጉዞዎቹን ይመልከቱ", url: "searchUrl" },
    },
  },
  payment_reminder: {
    en: {
      subject: "Reminder: pay for your booking {reference} within {hoursLeft} hours",
      preview: "Your booking for {route} is waiting for payment.",
      heading: "Your booking is waiting for payment",
      paragraphs: [
        "Hi {name}, your booking for {route} ({reference}, {amount}) hasn't been paid yet.",
        "Please pay within {hoursLeft} hours. After that the booking is cancelled automatically and the traveller's space is offered to other senders.",
        "Already paid? Open the booking and tap \"I've paid\" so our team can check it, and the booking won't be cancelled.",
      ],
      cta: { label: "Pay now", url: "matchUrl" },
    },
    am: {
      subject: "ማስታወሻ፦ ለማስያዣዎ {reference} በ{hoursLeft} ሰዓት ውስጥ ይክፈሉ",
      preview: "ለ{route} ያስያዙት ክፍያ እየጠበቀ ነው።",
      heading: "ማስያዣዎ ክፍያ እየጠበቀ ነው",
      paragraphs: [
        "ሰላም {name}፣ ለ{route} ያስያዙት ({reference}፣ {amount}) ገና አልተከፈለም።",
        "እባክዎ በ{hoursLeft} ሰዓት ውስጥ ይክፈሉ። ከዚያ በኋላ ማስያዣው በራሱ ይሰረዛል፣ የተጓዡ ቦታም ለሌሎች ላኪዎች ይቀርባል።",
        "ከፍለዋል? ማስያዣውን ከፍተው «ከፍያለሁ» የሚለውን ይንኩ፤ ቡድናችን ያረጋግጣል፣ ማስያዣውም አይሰረዝም።",
      ],
      cta: { label: "አሁን ይክፈሉ", url: "matchUrl" },
    },
  },
  booking_cancelled_sender: {
    en: {
      subject: "Booking {reference} was cancelled: no payment received",
      preview: "You can book a traveller again at any time.",
      heading: "Your booking was cancelled",
      paragraphs: [
        "Hi {name}, we didn't receive payment for your booking for {route} ({reference}) within {hours} hours, so it has been cancelled automatically.",
        "Your item is open again. You can book the same or another traveller whenever you're ready.",
        "If you did pay, reply to this email with your payment details and we'll sort it out straight away.",
      ],
      cta: { label: "Find a traveller", url: "searchUrl" },
    },
    am: {
      subject: "ማስያዣ {reference} ተሰርዟል፦ ክፍያ አልደረሰም",
      preview: "በማንኛውም ጊዜ እንደገና ተጓዥ ማስያዝ ይችላሉ።",
      heading: "ማስያዣዎ ተሰርዟል",
      paragraphs: [
        "ሰላም {name}፣ ለ{route} ያስያዙት ({reference}) ክፍያ በ{hours} ሰዓት ውስጥ ስላልደረሰን ማስያዣው በራሱ ተሰርዟል።",
        "ዕቃዎ እንደገና ክፍት ነው። ሲዘጋጁ ተመሳሳዩን ወይም ሌላ ተጓዥ ማስያዝ ይችላሉ።",
        "ከፍለው ከሆነ፣ የክፍያ ዝርዝሩን ይዘው ለዚህ ኢሜይል ይመልሱ፤ ወዲያውኑ እናስተካክለዋለን።",
      ],
      cta: { label: "ተጓዥ ያግኙ", url: "searchUrl" },
    },
  },
  booking_cancelled_traveller: {
    en: {
      subject: "Booking {reference} was cancelled: the sender didn't pay",
      preview: "The space is available on your trip again.",
      heading: "A booking on your trip was cancelled",
      paragraphs: [
        "Hi {name}, the sender didn't pay for booking {reference} ({route}) within {hours} hours, so it was cancelled automatically.",
        "The space has been returned to your trip, so other senders can book it.",
      ],
      cta: { label: "View the booking", url: "matchUrl" },
    },
    am: {
      subject: "ማስያዣ {reference} ተሰርዟል፦ ላኪው አልከፈለም",
      preview: "በጉዞዎ ላይ ያለው ቦታ እንደገና ክፍት ነው።",
      heading: "በጉዞዎ ላይ የነበረ ማስያዣ ተሰርዟል",
      paragraphs: [
        "ሰላም {name}፣ ላኪው ለማስያዣ {reference} ({route}) በ{hours} ሰዓት ውስጥ ስላልከፈለ ማስያዣው በራሱ ተሰርዟል።",
        "ቦታው ወደ ጉዞዎ ተመልሷል፤ ሌሎች ላኪዎች ሊያስይዙት ይችላሉ።",
      ],
      cta: { label: "ማስያዣውን ይመልከቱ", url: "matchUrl" },
    },
  },
  dropoff_reminder_sender: {
    en: {
      subject: "The flight is on {flightDate}: drop-off for {reference} is still pending",
      preview: "Hand over your parcel before the traveller flies.",
      heading: "Time to hand over your parcel",
      paragraphs: [
        "Hi {name}, the traveller for {route} ({reference}) flies on {flightDate}, and your parcel hasn't been handed over yet.",
        "Please drop it off today. Open the booking for your drop-off code and use the chat to agree the place and time with the traveller.",
      ],
      cta: { label: "Open the booking", url: "matchUrl" },
    },
    am: {
      subject: "በረራው {flightDate} ነው፦ የ{reference} ማስረከብ ገና አልተደረገም",
      preview: "ተጓዡ ከመብረሩ በፊት ጥቅልዎን ያስረክቡ።",
      heading: "ጥቅልዎን የሚያስረክቡበት ጊዜ ደርሷል",
      paragraphs: [
        "ሰላም {name}፣ የ{route} ({reference}) ተጓዥ {flightDate} ይበራል፣ ጥቅልዎ ግን ገና አልተረከበም።",
        "እባክዎ ዛሬ ያስረክቡ። የማስረከቢያ ኮድዎን ለማግኘት ማስያዣውን ይክፈቱ፣ ቦታውንና ሰዓቱን በቻት ከተጓዡ ጋር ይስማሙ።",
      ],
      cta: { label: "ማስያዣውን ይክፈቱ", url: "matchUrl" },
    },
  },
  dropoff_reminder_traveller: {
    en: {
      subject: "You fly on {flightDate}: you haven't received the parcel for {reference} yet",
      preview: "Arrange the handover before your flight.",
      heading: "Collect the parcel before your flight",
      paragraphs: [
        "Hi {name}, you fly {route} on {flightDate}, and the parcel for booking {reference} hasn't been handed to you yet.",
        "Please agree a place and time with the sender in the chat. When you receive it, confirm the handover with the sender's drop-off code.",
      ],
      cta: { label: "Open the booking", url: "matchUrl" },
    },
    am: {
      subject: "{flightDate} ይበራሉ፦ የ{reference} ጥቅል ገና አልደረሰዎትም",
      preview: "ከበረራዎ በፊት ርክክቡን ያመቻቹ።",
      heading: "ከበረራዎ በፊት ጥቅሉን ይረከቡ",
      paragraphs: [
        "ሰላም {name}፣ {flightDate} {route} ይበራሉ፣ የማስያዣ {reference} ጥቅል ግን ገና አልተሰጠዎትም።",
        "እባክዎ ቦታና ሰዓት በቻት ከላኪው ጋር ይስማሙ። ሲረከቡ ርክክቡን በላኪው የማስረከቢያ ኮድ ያረጋግጡ።",
      ],
      cta: { label: "ማስያዣውን ይክፈቱ", url: "matchUrl" },
    },
  },
  payouts_due: {
    en: {
      subject: "{count} traveller payout(s) to send",
      preview: "Escrow was released automatically.",
      heading: "Payouts to send",
      paragraphs: [
        "Hi {name}, escrow was released automatically for {count} booking(s) after the 24-hour window passed with no dispute. Please pay these travellers:",
        "{list}",
        "Each traveller has been emailed that their earnings are on the way.",
      ],
      cta: { label: "Open bookings", url: "adminUrl" },
    },
    am: {
      subject: "{count} ለተጓዦች የሚላክ ክፍያ",
      preview: "እስክሮው በራስ-ሰር ተለቋል።",
      heading: "የሚላኩ ክፍያዎች",
      paragraphs: [
        "ሰላም {name}፣ የ24 ሰዓቱ ጊዜ ያለ ቅሬታ ስላለፈ ለ{count} ቦታ ማስያዣ(ዎች) እስክሮው በራስ-ሰር ተለቋል። እባክዎ ለእነዚህ ተጓዦች ይክፈሉ፦",
        "{list}",
        "እያንዳንዱ ተጓዥ ገቢው እየመጣ መሆኑን በኢሜይል ተነግሮታል።",
      ],
      cta: { label: "ቦታ ማስያዣዎችን ይክፈቱ", url: "adminUrl" },
    },
  },
  handover_required: {
    en: {
      subject: "Action needed: {handoverType} for {route}",
      preview: "Confirm the handover with your code.",
      heading: "Time for the {handoverType}",
      paragraphs: [
        "Hi {name}, the {handoverType} for {route} is due.",
        "Contact details are on the booking page. Meet in person, ideally in a public place, check the item, and confirm with the one-time code. Never share codes in advance.",
      ],
      cta: { label: "Open handover", url: "matchUrl" },
    },
    am: {
      subject: "እርምጃ ያስፈልጋል፦ {handoverType} ለ{route}",
      preview: "ርክክቡን በኮድዎ ያረጋግጡ።",
      heading: "የ{handoverType} ጊዜ ደርሷል",
      paragraphs: [
        "ሰላም {name}፣ የ{route} {handoverType} ጊዜው ደርሷል።",
        "የእውቂያ ዝርዝሮች በቦታ ማስያዣ ገጹ ላይ አሉ። በአካል ይገናኙ፤ ቢቻል በሕዝብ ቦታ። እቃውን ይፈትሹ፣ በአንድ ጊዜ ኮዱም ያረጋግጡ። ኮዶችን አስቀድመው በፍጹም አያጋሩ።",
      ],
      cta: { label: "ርክክቡን ክፈት", url: "matchUrl" },
    },
  },
  delivery_confirmed: {
    en: {
      subject: "Delivered ✅ — {route}",
      preview: "The parcel has been collected.",
      heading: "Your parcel has been delivered ✅",
      paragraphs: [
        "Hi {name}, the parcel for {route} has been collected in Addis Ababa.",
        "If something is wrong, you can open a dispute until {releaseDate}. After that, payment is released to the traveller.",
      ],
      cta: { label: "View delivery", url: "matchUrl" },
    },
    am: {
      subject: "ደርሷል ✅ — {route}",
      preview: "ጥቅሉ ተረክቧል።",
      heading: "ጥቅልዎ ደርሷል ✅",
      paragraphs: [
        "ሰላም {name}፣ የ{route} ጥቅል በአዲስ አበባ ተረክቧል።",
        "ችግር ካለ እስከ {releaseDate} ድረስ ቅሬታ ማቅረብ ይችላሉ። ከዚያ በኋላ ክፍያው ለተጓዡ ይለቀቃል።",
      ],
      cta: { label: "ማድረሻውን ይመልከቱ", url: "matchUrl" },
    },
  },
  dispute_opened: {
    en: {
      subject: "Dispute opened — {route}",
      preview: "Payment is on hold while we review.",
      heading: "A dispute has been opened",
      paragraphs: [
        "Hi {name}, a dispute has been opened for {route}. The payment stays on hold in escrow while our team reviews the evidence.",
        "We'll contact both parties, usually within 2 working days. You can add evidence from the match page.",
      ],
      cta: { label: "View dispute", url: "matchUrl" },
    },
    am: {
      subject: "ቅሬታ ቀርቧል — {route}",
      preview: "እስክንመረምር ድረስ ክፍያው ተይዟል።",
      heading: "ቅሬታ ቀርቧል",
      paragraphs: [
        "ሰላም {name}፣ ለ{route} ቅሬታ ቀርቧል። ቡድናችን ማስረጃውን እስኪመረምር ድረስ ክፍያው በአደራ ተይዞ ይቆያል።",
        "ሁለቱንም ወገኖች እናነጋግራለን፤ ብዙ ጊዜ በ2 የስራ ቀናት ውስጥ። ከግጥሚያው ገጽ ማስረጃ መጨመር ይችላሉ።",
      ],
      cta: { label: "ቅሬታውን ይመልከቱ", url: "matchUrl" },
    },
  },
  dispute_resolved: {
    en: {
      subject: "Dispute resolved — {route}",
      preview: "Outcome: {outcome}",
      heading: "Your dispute has been resolved",
      paragraphs: ["Hi {name}, we've reviewed the dispute for {route}.", "Outcome: {outcome}", "{notes}"],
      cta: { label: "View details", url: "matchUrl" },
    },
    am: {
      subject: "ቅሬታው ተፈቷል — {route}",
      preview: "ውጤት፦ {outcome}",
      heading: "ቅሬታዎ ተፈቷል",
      paragraphs: ["ሰላም {name}፣ የ{route} ቅሬታን መርምረናል።", "ውጤት፦ {outcome}", "{notes}"],
      cta: { label: "ዝርዝሩን ይመልከቱ", url: "matchUrl" },
    },
  },
  business_enquiry: {
    en: {
      "subject": "New business enquiry: {company}",
      "preview": "{contactName} · {email}",
      "heading": "New business enquiry 🏢",
      "paragraphs": [
            "{company}\nContact: {contactName}\nEmail: {email}\nPhone: {phone}\nCountry: {country}",
            "Routes: {routes}\nHow often: {frequency}\nWhat they send: {items}",
            "Message:\n{message}",
            "Reply to them directly at {email}, then mark the enquiry as contacted in the admin area."
      ],
      "cta": {
            "label": "Open in admin",
            "url": "adminUrl"
      }
},
    am: {
      "subject": "New business enquiry: {company}",
      "preview": "{contactName} · {email}",
      "heading": "New business enquiry 🏢",
      "paragraphs": [
            "{company}\nContact: {contactName}\nEmail: {email}\nPhone: {phone}\nCountry: {country}",
            "Routes: {routes}\nHow often: {frequency}\nWhat they send: {items}",
            "Message:\n{message}",
            "Reply to them directly at {email}, then mark the enquiry as contacted in the admin area."
      ],
      "cta": {
            "label": "Open in admin",
            "url": "adminUrl"
      }
},
  },
  followed_trip: {
    en: {
      "subject": "✈️ {traveller} posted a new trip: {route}",
      "preview": "A traveller you follow is flying again.",
      "heading": "{traveller} is flying again",
      "paragraphs": [
            "Hi {name}, {traveller}, a traveller you follow on Zareguzo, just posted a new trip:",
            "{route}\n{details}",
            "Space goes to whoever books first, so take a look soon. Payment is held in escrow until your parcel is collected.",
            "Stop following or manage your saved travellers here: {manageUrl}"
      ],
      "cta": {
            "label": "See the trip",
            "url": "tripUrl"
      }
},
    am: {
      "subject": "✈️ {traveller} አዲስ ጉዞ ለጥፏል፦ {route}",
      "preview": "የሚከተሉት ተጓዥ እንደገና እየበረረ ነው።",
      "heading": "{traveller} እንደገና እየበረረ ነው",
      "paragraphs": [
            "ሰላም {name}፣ በZareguzo የሚከተሉት ተጓዥ {traveller} አዲስ ጉዞ ለጥፏል፦",
            "{route}\n{details}",
            "ቦታው መጀመሪያ ላስያዘ ይሰጣል፤ ስለዚህ ቶሎ ይመልከቱ። ጥቅልዎ እስኪሰበሰብ ድረስ ክፍያው በእስክሮው ይቆያል።",
            "መከተል ለማቆም ወይም የተቀመጡ ተጓዦችን ለማስተዳደር፦ {manageUrl}"
      ],
      "cta": {
            "label": "ጉዞውን ይመልከቱ",
            "url": "tripUrl"
      }
},
  },
  admin_daily_summary: {
    en: {
      "subject": "Zareguzo daily summary · {date}",
      "preview": "Yesterday's activity and what's waiting.",
      "heading": "Good morning, {name}",
      "paragraphs": [
            "{urgent}",
            "Last 24 hours:\n{yesterday}",
            "Waiting for the team:\n{waiting}",
            "You can turn this email off in your email settings."
      ],
      "cta": {
            "label": "Open the admin area",
            "url": "adminUrl"
      }
},
    am: {
      "subject": "Zareguzo daily summary · {date}",
      "preview": "Yesterday's activity and what's waiting.",
      "heading": "Good morning, {name}",
      "paragraphs": [
            "{urgent}",
            "Last 24 hours:\n{yesterday}",
            "Waiting for the team:\n{waiting}",
            "You can turn this email off in your email settings."
      ],
      "cta": {
            "label": "Open the admin area",
            "url": "adminUrl"
      }
},
  },
  enquiry_received: {
    en: {
      "subject": "We've received your enquiry",
      "preview": "Our business team will reply within 1 working day.",
      "heading": "Thanks, {name}",
      "paragraphs": [
            "We've received the enquiry from {company}. Someone from our business team will reply within 1 working day.",
            "In the meantime you can see routes and travellers on Live Journeys. If anything is urgent, reply to this email."
      ],
      "cta": {
            "label": "See Live Journeys",
            "url": "liveUrl"
      }
},
    am: {
      "subject": "ጥያቄዎ ደርሶናል",
      "preview": "የንግድ ቡድናችን በ1 የሥራ ቀን ውስጥ ይመልሳል።",
      "heading": "እናመሰግናለን፣ {name}",
      "paragraphs": [
            "ከ{company} የተላከውን ጥያቄ ተቀብለናል። ከንግድ ቡድናችን አንድ ሰው በ1 የሥራ ቀን ውስጥ ይመልስልዎታል።",
            "እስከዚያው በቀጥታ ጉዞዎች ገጽ ላይ መንገዶችንና ተጓዦችን ማየት ይችላሉ። አስቸኳይ ከሆነ ለዚህ ኢሜይል ይመልሱ።"
      ],
      "cta": {
            "label": "ቀጥታ ጉዞዎችን ይመልከቱ",
            "url": "liveUrl"
      }
},
  },
  city_request_received: {
    en: {
      subject: "We've noted your request: {route}",
      preview: "We'll email you when this route opens on Zareguzo.",
      heading: "Thanks for telling us 🌍",
      paragraphs: [
        "We've added your request for {route}. We'll email you once when travellers can post and book it on Zareguzo.",
        "In the meantime, travellers sometimes post trips from cities we don't list yet, so it's worth a look on Live Journeys.",
        "We'll use this email address only for this update. Reply to this email if you'd like us to remove your request.",
      ],
      cta: { label: "See Live Journeys", url: "liveUrl" },
    },
    am: {
      subject: "ጥያቄዎን መዝግበናል፦ {route}",
      preview: "ይህ መንገድ በዛሬጉዞ ሲከፈት ኢሜይል እንልክልዎታለን።",
      heading: "ስለነገሩን እናመሰግናለን 🌍",
      paragraphs: [
        "የ{route} ጥያቄዎን መዝግበናል። ተጓዦች ይህን መንገድ በዛሬጉዞ መለጠፍና ማስያዝ ሲችሉ አንድ ጊዜ ኢሜይል እንልክልዎታለን።",
        "እስከዚያው ተጓዦች አንዳንድ ጊዜ ገና ካልዘረዘርናቸው ከተሞች ጉዞ ይለጥፋሉ፤ በቀጥታ ጉዞዎች ገጽ ላይ ይመልከቱ።",
        "ይህን ኢሜይል አድራሻ ለዚህ ማሳወቂያ ብቻ እንጠቀማለን። ጥያቄዎ እንዲወገድ ከፈለጉ ለዚህ ኢሜይል ይመልሱ።",
      ],
      cta: { label: "ቀጥታ ጉዞዎችን ይመልከቱ", url: "liveUrl" },
    },
  },
  city_route_open: {
    en: {
      subject: "{route} is now open on Zareguzo ✈️",
      preview: "The route you asked for is open: post or find a trip today.",
      heading: "Good news: {route} is open",
      paragraphs: [
        "You asked us to tell you when {route} opens on Zareguzo. It's open now: travellers can post their trips and senders can book ID-verified travellers, with payment held in escrow.",
        "This is the only email we'll send about your request.",
      ],
      cta: { label: "Open the route", url: "routeUrl" },
    },
    am: {
      subject: "{route} አሁን በዛሬጉዞ ተከፍቷል ✈️",
      preview: "የጠየቁት መንገድ ተከፍቷል፤ ዛሬ ጉዞ ይለጥፉ ወይም ያግኙ።",
      heading: "የምስራች፦ {route} ተከፍቷል",
      paragraphs: [
        "{route} በዛሬጉዞ ሲከፈት እንድናሳውቅዎ ጠይቀውን ነበር። አሁን ተከፍቷል፤ ተጓዦች ጉዟቸውን መለጠፍ፣ ላኪዎችም ክፍያው በኤስክሮው ተይዞ መታወቂያቸው የተረጋገጠ ተጓዦችን ማስያዝ ይችላሉ።",
        "ስለ ጥያቄዎ የምንልከው ኢሜይል ይህ ብቻ ነው።",
      ],
      cta: { label: "መንገዱን ይክፈቱ", url: "routeUrl" },
    },
  },
  recipient_tracking: {
    en: {
      subject: "{senderName} is sending you a parcel — {route}",
      preview: "Your collection code and tracking link.",
      heading: "A parcel is on its way to you 📦",
      paragraphs: [
        "Hi {name}, {senderName} is sending you a parcel with a verified Zareguzo traveller ({route}).",
        "Your collection code is {code}. Give it to Zareguzo hub staff only when you have the parcel in your hands, and bring your ID or Fayda.",
        "Never share this code by phone or message before collection. Zareguzo staff will never ask you for it.",
      ],
      cta: { label: "Track the parcel", url: "trackUrl" },
    },
    am: {
      subject: "{senderName} ጥቅል እየላከልዎ ነው — {route}",
      preview: "የመረከቢያ ኮድዎና የመከታተያ አገናኝዎ።",
      heading: "ጥቅል ወደ እርስዎ እየመጣ ነው 📦",
      paragraphs: [
        "ሰላም {name}፣ {senderName} በተረጋገጠ የዛሬጉዞ ተጓዥ በኩል ጥቅል እየላከልዎ ነው ({route})።",
        "የመረከቢያ ኮድዎ {code} ነው። ጥቅሉን በእጅዎ ሲይዙ ብቻ ለዛሬጉዞ ማዕከል ሠራተኞች ይስጡ፤ መታወቂያዎን ወይም ፋይዳዎን ይዘው ይምጡ።",
        "ከመረከብዎ በፊት ይህን ኮድ በስልክ ወይም በመልዕክት ለማንም አያጋሩ። የዛሬጉዞ ሰራተኞች በፍጹም አይጠይቁዎትም።",
      ],
      cta: { label: "ጥቅሉን ይከታተሉ", url: "trackUrl" },
    },
  },
  account_deleted: {
    en: {
      subject: "Your Zareguzo account has been deleted",
      preview: "Sorry to see you go.",
      heading: "Your account has been deleted",
      paragraphs: [
        "Hi {name}, as you asked, we've deleted your Zareguzo account. You can no longer log in, and your profile, ID documents, route alerts and payout details have been removed.",
        "By law we keep records of past bookings and payments for up to 6 years, with your name removed, for accounting and in case of claims.",
        "If you didn't ask for this, reply to this email straight away. You're always welcome to join again with a new account.",
      ],
    },
    am: {
      subject: "የዛሬጉዞ መለያዎ ተሰርዟል",
      preview: "በመሄድዎ አዝነናል።",
      heading: "መለያዎ ተሰርዟል",
      paragraphs: [
        "ሰላም {name}፣ በጠየቁት መሠረት የዛሬጉዞ መለያዎን ሰርዘናል። ከእንግዲህ መግባት አይችሉም፤ መገለጫዎ፣ የመታወቂያ ሰነዶችዎ፣ የመንገድ ማንቂያዎችዎና የክፍያ መቀበያ ዝርዝሮችዎ ተወግደዋል።",
        "በሕግ መሠረት ያለፉ ማስያዣዎችና ክፍያዎች መዝገቦችን ስምዎ ተወግዶ እስከ 6 ዓመት ድረስ ለሂሳብና ለይገባኛል ጥያቄዎች እናቆያለን።",
        "ይህን ካልጠየቁ ወዲያውኑ ለዚህ ኢሜይል ይመልሱ። በአዲስ መለያ እንደገና መቀላቀል ሁልጊዜ ይችላሉ።",
      ],
    },
  },
  support_ticket_received: {
    en: {
      subject: "We've received your request · {reference}",
      preview: "Our team usually replies within 1 working day.",
      heading: "We've got your request 🙌",
      paragraphs: [
        "Hi {name}, thanks for getting in touch. Your request \"{subject}\" has reference {reference}.",
        "Our team usually replies within 1 working day. We'll email you as soon as we answer, and you can add more details at any time.",
      ],
      cta: { label: "View my request", url: "ticketUrl" },
    },
    am: {
      subject: "ጥያቄዎ ደርሶናል · {reference}",
      preview: "ቡድናችን ብዙውን ጊዜ በ1 የሥራ ቀን ውስጥ ይመልሳል።",
      heading: "ጥያቄዎ ደርሶናል 🙌",
      paragraphs: [
        "ሰላም {name}፣ ስላገኙን እናመሰግናለን። \"{subject}\" የሚለው ጥያቄዎ መለያ ቁጥር {reference} ነው።",
        "ቡድናችን ብዙውን ጊዜ በ1 የሥራ ቀን ውስጥ ይመልሳል። እንደመለስን በኢሜይል እናሳውቅዎታለን፤ በማንኛውም ጊዜ ተጨማሪ ዝርዝር ማከል ይችላሉ።",
      ],
      cta: { label: "ጥያቄዬን እይ", url: "ticketUrl" },
    },
  },
  support_reply: {
    en: {
      subject: "Zareguzo replied to your request · {reference}",
      preview: "{subject}",
      heading: "We've replied to your request 💬",
      paragraphs: [
        "Hi {name}, our team has replied to \"{subject}\" ({reference}):",
        "{reply}",
        "You can reply on the request page. Please don't reply to this email.",
      ],
      cta: { label: "View and reply", url: "ticketUrl" },
    },
    am: {
      subject: "ዛሬጉዞ ለጥያቄዎ መልስ ሰጥቷል · {reference}",
      preview: "{subject}",
      heading: "ለጥያቄዎ መልስ ሰጥተናል 💬",
      paragraphs: [
        "ሰላም {name}፣ ቡድናችን ለ\"{subject}\" ({reference}) መልስ ሰጥቷል፦",
        "{reply}",
        "በጥያቄው ገጽ ላይ መመለስ ይችላሉ። እባክዎ ለዚህ ኢሜይል መልስ አይስጡ።",
      ],
      cta: { label: "እይና መልስ ስጥ", url: "ticketUrl" },
    },
  },
  support_team_alert: {
    en: {
      subject: "{kind}: {subject} · {reference}",
      preview: "{member} · {topic}",
      heading: "{kind} 🛟",
      paragraphs: [
        "{reference} · {topic}\nFrom: {member} ({email})\nBooking: {booking}",
        "Subject: {subject}",
        "Message:\n{message}",
        "Reply from the admin area so the member is emailed and the conversation stays with their account.",
      ],
      cta: { label: "Open in admin", url: "adminUrl" },
    },
    am: {
      subject: "{kind}: {subject} · {reference}",
      preview: "{member} · {topic}",
      heading: "{kind} 🛟",
      paragraphs: [
        "{reference} · {topic}\nFrom: {member} ({email})\nBooking: {booking}",
        "Subject: {subject}",
        "Message:\n{message}",
        "Reply from the admin area so the member is emailed and the conversation stays with their account.",
      ],
      cta: { label: "Open in admin", url: "adminUrl" },
    },
  },
  cancellation_requested: {
    en: {
      subject: "{other} asked to cancel booking {reference}",
      preview: "{route} · {reason}",
      heading: "A cancellation request on your booking",
      paragraphs: [
        "Hi {name}, {other} has asked to cancel booking {reference} ({route}).",
        "Reason: {reason}{details}",
        "Our team will review it and email you both with the decision, usually within 1 working day. Until then the booking stands, so please don't change your plans yet. If you'd like to add anything, message {other} on the booking page or reply through Help and support.",
      ],
      cta: { label: "View the booking", url: "bookingUrl" },
    },
    am: {
      subject: "{other} ቦታ ማስያዝ {reference}ን ለመሰረዝ ጠይቀዋል",
      preview: "{route} · {reason}",
      heading: "በቦታ ማስያዝዎ ላይ የመሰረዝ ጥያቄ",
      paragraphs: [
        "ሰላም {name}፣ {other} ቦታ ማስያዝ {reference}ን ({route}) ለመሰረዝ ጠይቀዋል።",
        "ምክንያት፦ {reason}{details}",
        "ቡድናችን ገምግሞ ውሳኔውን ለሁለታችሁም በኢሜይል ያሳውቃል፤ ብዙውን ጊዜ በ1 የሥራ ቀን ውስጥ። እስከዚያ ቦታ ማስያዙ ጸንቶ ይቆያል፤ ስለዚህ እባክዎ እቅድዎን ገና አይቀይሩ። የሚጨምሩት ነገር ካለ በቦታ ማስያዣው ገጽ ላይ ለ{other} መልዕክት ይላኩ ወይም በእርዳታና ድጋፍ በኩል ይጻፉ።",
      ],
      cta: { label: "ቦታ ማስያዣውን እይ", url: "bookingUrl" },
    },
  },
  cancellation_team_alert: {
    en: {
      subject: "Cancellation request: {reference} · {route}",
      preview: "{requester} ({role}) · {reason}",
      heading: "Cancellation request ↩️",
      paragraphs: [
        "{reference} · {route} · {flight}\nPaid: {amount}\nAsked by: {requester} ({role})",
        "Reason: {reason}{details}",
        "Approve with a full or partial refund, or refuse with a reason. Both members are emailed with the decision.",
      ],
      cta: { label: "Review in admin", url: "adminUrl" },
    },
    am: {
      subject: "Cancellation request: {reference} · {route}",
      preview: "{requester} ({role}) · {reason}",
      heading: "Cancellation request ↩️",
      paragraphs: [
        "{reference} · {route} · {flight}\nPaid: {amount}\nAsked by: {requester} ({role})",
        "Reason: {reason}{details}",
        "Approve with a full or partial refund, or refuse with a reason. Both members are emailed with the decision.",
      ],
      cta: { label: "Review in admin", url: "adminUrl" },
    },
  },
  cancellation_approved: {
    en: {
      subject: "Booking {reference} is cancelled",
      preview: "{outcome}",
      heading: "Your booking is cancelled",
      paragraphs: [
        "Hi {name}, we've approved the request to cancel booking {reference} ({route}).",
        "{outcome}{note}",
        "The space is back on the trip and the item can be booked again. Thank you for letting us know in good time.",
      ],
      cta: { label: "View the booking", url: "bookingUrl" },
    },
    am: {
      subject: "ቦታ ማስያዝ {reference} ተሰርዟል",
      preview: "{outcome}",
      heading: "ቦታ ማስያዝዎ ተሰርዟል",
      paragraphs: [
        "ሰላም {name}፣ ቦታ ማስያዝ {reference}ን ({route}) የመሰረዝ ጥያቄውን አጽድቀናል።",
        "{outcome}{note}",
        "ቦታው ወደ ጉዞው ተመልሷል፤ እቃውም እንደገና ሊያዝ ይችላል። በጊዜ ስላሳወቁን እናመሰግናለን።",
      ],
      cta: { label: "ቦታ ማስያዣውን እይ", url: "bookingUrl" },
    },
  },
  cancellation_refused: {
    en: {
      subject: "Booking {reference} goes ahead",
      preview: "The cancellation request was not approved.",
      heading: "Your booking goes ahead",
      paragraphs: [
        "Hi {name}, we've reviewed the request to cancel booking {reference} ({route}) and the booking goes ahead as planned.",
        "Our team's note: {note}",
        "The payment stays safely in escrow. If something has changed, reply through Help and support on the booking page.",
      ],
      cta: { label: "View the booking", url: "bookingUrl" },
    },
    am: {
      subject: "ቦታ ማስያዝ {reference} ይቀጥላል",
      preview: "የመሰረዝ ጥያቄው አልጸደቀም።",
      heading: "ቦታ ማስያዝዎ ይቀጥላል",
      paragraphs: [
        "ሰላም {name}፣ ቦታ ማስያዝ {reference}ን ({route}) የመሰረዝ ጥያቄውን ገምግመናል፤ ቦታ ማስያዙ እንደታቀደው ይቀጥላል።",
        "የቡድናችን ማስታወሻ፦ {note}",
        "ክፍያው በኢስክሮው በደህና ይቆያል። የተለወጠ ነገር ካለ በቦታ ማስያዣው ገጽ ላይ በእርዳታና ድጋፍ በኩል ይጻፉ።",
      ],
      cta: { label: "ቦታ ማስያዣውን እይ", url: "bookingUrl" },
    },
  },
  two_step_reset: {
    en: {
      subject: "Your Zareguzo two-step login was reset",
      preview: "Set up your authenticator app again at your next login.",
      heading: "Your two-step login was reset",
      paragraphs: [
        "Hi {name}, another Zareguzo admin has reset the two-step login on your admin account.",
        "Reason: {reason}",
        "At your next login you'll be asked to scan a new QR code with your authenticator app.",
        "If you didn't ask for this, tell the team straight away at info@zareguzo.site.",
      ],
      cta: { label: "Log in and set it up", url: "loginUrl" },
    },
    am: {
      subject: "የዛሬጉዞ ባለሁለት ደረጃ መግቢያዎ እንደገና ተጀምሯል",
      preview: "በሚቀጥለው መግቢያዎ የማረጋገጫ መተግበሪያዎን እንደገና ያዘጋጁ።",
      heading: "ባለሁለት ደረጃ መግቢያዎ እንደገና ተጀምሯል",
      paragraphs: [
        "ሰላም {name}፣ ሌላ የዛሬጉዞ አስተዳዳሪ በአስተዳዳሪ መለያዎ ላይ ያለውን ባለሁለት ደረጃ መግቢያ እንደገና አስጀምሯል።",
        "ምክንያት፦ {reason}",
        "በሚቀጥለው ሲገቡ አዲስ QR ኮድ በማረጋገጫ መተግበሪያዎ እንዲቃኙ ይጠየቃሉ።",
        "ይህን ካልጠየቁ ወዲያውኑ ለቡድኑ በ info@zareguzo.site ያሳውቁ።",
      ],
      cta: { label: "ይግቡና ያዘጋጁ", url: "loginUrl" },
    },
  },
  account_suspended: {
    en: {
      subject: "Your Zareguzo account has been suspended",
      preview: "Please contact support.",
      heading: "Your account has been suspended",
      paragraphs: [
        "Hi {name}, your account has been suspended, so you can't sign in or be matched for now.",
        "Reason: {reason}",
        "If you think this is a mistake, reply to this email or write to info@zareguzo.site.",
      ],
    },
    am: {
      subject: "የዛሬጉዞ መለያዎ ታግዷል",
      preview: "እባክዎ ድጋፍ ሰጪ ቡድናችንን ያግኙ።",
      heading: "መለያዎ ታግዷል",
      paragraphs: [
        "ሰላም {name}፣ መለያዎ ስለታገደ ለጊዜው መግባትም ሆነ መገናኘት አይችሉም።",
        "ምክንያት፦ {reason}",
        "ስህተት ነው ብለው ካሰቡ ለዚህ ኢሜል ምላሽ ይስጡ ወይም ወደ info@zareguzo.site ይጻፉ።",
      ],
    },
  },
  admin_email_changed: {
    en: {
      subject: "Your Zareguzo email address was changed",
      preview: "Your sign-in email is now {newEmail}.",
      heading: "Your email address was changed",
      paragraphs: [
        "Hi {name}, our support team changed the email on your account from {oldEmail} to {newEmail}.",
        "Reason: {reason}",
        "If you didn't ask for this, contact info@zareguzo.site immediately.",
      ],
    },
    am: {
      subject: "የዛሬጉዞ ኢሜል አድራሻዎ ተቀይሯል",
      preview: "የመግቢያ ኢሜልዎ አሁን {newEmail} ነው።",
      heading: "የኢሜል አድራሻዎ ተቀይሯል",
      paragraphs: [
        "ሰላም {name}፣ የድጋፍ ቡድናችን የመለያዎን ኢሜል ከ{oldEmail} ወደ {newEmail} ቀይሯል።",
        "ምክንያት፦ {reason}",
        "ይህን ካልጠየቁ ወዲያውኑ info@zareguzo.site ን ያግኙ።",
      ],
    },
  },
};
