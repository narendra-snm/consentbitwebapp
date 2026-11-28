
import type React from "react";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DashboardSessionProvider } from "./DashboardSessionProvider";
import PostSetupOverlay from "./components/PostSetupOverlay";
import SetPasswordPrompt from "./components/SetPasswordPrompt";
import DashboardPromoPopup from "./components/DashboardPromoPopup";
import DashboardBlackFridayBar from "./components/DashboardBlackFridayBar";
import Footer from "@/components/auth/Footer";
import Header from "./components/header";
import DashboardTabs from "./components/DashboardTabs";
import PendingTeamInviteRedirect from "./components/PendingTeamInviteRedirect";

// Never cache this layout — it contains authenticated user data.
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const sid = cookieStore.get("sid")?.value;

  if (!sid) {
    redirect("/login");
  }

  return (
    <DashboardSessionProvider>
      <div className="min-h-screen flex flex-col">
        {/* Black Friday banner → the site's upgrade page. Remove with the offer. */}
        <DashboardBlackFridayBar />
        {/* <Header />
        <div className="max-w-[1148px] mx-auto pb-4.25 w-full">
          <DashboardTabs />
        </div> */}
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
      <Suspense>
        <PostSetupOverlay />
      </Suspense>
      <SetPasswordPrompt />
<<<<<<< HEAD
=======
      {/* Black Friday popup, once per login. Remove with the offer. */}
      <DashboardPromoPopup />
>>>>>>> d844b4d56892b8801993be925ef7dbcfc5f1bac4
      <PendingTeamInviteRedirect />
    </DashboardSessionProvider>
  );
}
