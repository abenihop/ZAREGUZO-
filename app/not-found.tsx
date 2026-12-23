import SiteLayout from "./(site)/layout";
import { NotFoundContent } from "@/components/layout/NotFoundContent";

/** Unknown addresses get the same page, with the site's navbar and footer. */
export default function NotFound() {
  return (
    <SiteLayout>
      <NotFoundContent />
    </SiteLayout>
  );
}
