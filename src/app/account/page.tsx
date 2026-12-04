import Link from "next/link";
import { auth } from "@/auth";
import { PageHeader } from "@/components/PageHeader";

export const metadata = { title: "Account" };

export const instant = false;

export default async function Page() {
  const session = await auth();
  const name = session?.user?.name?.trim() ?? "";
  const email = session?.user?.email?.trim() ?? "";

  return (
    <>
      <PageHeader
        eyebrow="Riftbound Keeper"
        title="Account"
        lede="Counts and storage notes stay with this account."
      />
      <div className="panel stack">
        {name ? <p className="display">{name}</p> : null}
        <p className="muted">{email || "Sign in to see this account."}</p>
        <Link className="button" href="/backup">
          Backup this collection
        </Link>
        <Link className="button" href="/catalog">
          Browse the catalog
        </Link>
      </div>
    </>
  );
}
