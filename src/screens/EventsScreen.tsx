import { Link } from "react-router";
import { Page } from "@/components/Chrome";
import { pageNames, pageTitle } from "@/content/head";
import { boardApi } from "@/store/leaderboard";
import { t } from "@/strings";
import leaderboard from "@/ui/assets/leaderboard-preview.webp";
import homestead from "@/ui/assets/homestead-preview.webp";
import { PageHeading } from "@/ui/components/PageHeading";

export default function EventsScreen() {
  return (
    <Page focusKey="events" title={pageTitle(pageNames.events)}>
      <section className="settings-page">
        <PageHeading>{pageNames.events}</PageHeading>
        <nav className="event-icons" aria-label={pageNames.events}>
          <Link className="event-icon" to="/homestead">
            <img src={homestead} width="200" height="134" alt="" />
            {t.navHomestead}
          </Link>
          {boardApi && <Link className="event-icon" to="/leaderboard">
            <img src={leaderboard} width="200" height="134" alt="" />
            {t.navLeaderboard}
          </Link>}
        </nav>
      </section>
    </Page>
  );
}
