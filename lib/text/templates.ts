/**
 * Short reminder texts. Kept brief: an English SMS is 160 characters per
 * part, and Amharic (Unicode) is 70, so the Amharic texts are shorter.
 * Links go to the booking page; no contact details are ever included.
 */
export type TextTemplate = "dropoff_reminder_traveller" | "dropoff_reminder_sender" | "payment_reminder" | "test";

type Data = Record<string, string>;
const T: Record<"en" | "am", Record<TextTemplate, (d: Data) => string>> = {
  en: {
    dropoff_reminder_traveller: (d) => `Zareguzo: your flight ${d.route} is on ${d.flightDate}. Parcel ${d.reference} isn't handed to you yet. Details: ${d.url}`,
    dropoff_reminder_sender: (d) => `Zareguzo: the traveller flies ${d.route} on ${d.flightDate}. Please hand over parcel ${d.reference} soon: ${d.url}`,
    payment_reminder: (d) => `Zareguzo: pay for booking ${d.reference} within ${d.hoursLeft}h or it will be cancelled: ${d.url}`,
    test: () => "Zareguzo: this is a test text message. Reminders are working.",
  },
  am: {
    dropoff_reminder_traveller: (d) => `ዛሬጉዞ፦ በረራዎ ${d.flightDate} ነው። ጥቅል ${d.reference} ገና አልደረሰዎትም። ${d.url}`,
    dropoff_reminder_sender: (d) => `ዛሬጉዞ፦ ተጓዡ ${d.flightDate} ይበራል። ጥቅል ${d.reference}ን በቅርቡ ያስረክቡ። ${d.url}`,
    payment_reminder: (d) => `ዛሬጉዞ፦ ለ${d.reference} በ${d.hoursLeft} ሰዓት ውስጥ ይክፈሉ፤ አለበለዚያ ይሰረዛል። ${d.url}`,
    test: () => "ዛሬጉዞ፦ ይህ የሙከራ መልዕክት ነው።",
  },
};

export const renderText = (template: TextTemplate, locale: "en" | "am", data: Data) => T[locale][template](data);
