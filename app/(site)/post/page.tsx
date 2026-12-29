import { redirect } from "next/navigation";

/** /post?tab=send|travel opens the homepage "Post in 30 seconds" form on that tab. */
export default async function PostPage({ searchParams }: PageProps<"/post">) {
  const tab = (await searchParams).tab === "travel" ? "travel" : "send";
  redirect(`/?tab=${tab}#post`);
}
