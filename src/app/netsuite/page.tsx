import { redirect } from "next/navigation";
import { DECKS } from "@/data/netsuite";

/** /netsuite → tab đầu tiên */
export default function NetsuiteIndex() {
  redirect(`/netsuite/${DECKS[0].slug}`);
}
