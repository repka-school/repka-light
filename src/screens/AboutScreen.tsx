import { Link } from "react-router";
import { Page } from "@/components/Chrome";
import { pageNames, pageTitle } from "@/content/head";
import { boardApi } from "@/store/leaderboard";
import { t } from "@/strings";
import { PageHeading } from "@/ui/components/PageHeading";

// The course content is CC BY-NC-SA 4.0 (courses/LICENSE.md), the code MIT (LICENSE).
const CONTENT_LICENSE = "https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ru";
const CODE_LICENSE = "https://github.com/repka-school/repka-light/blob/main/LICENSE";

/** «Данные и лицензии»: where progress is kept, what goes to the leaderboard and the statistics, and the licences. Each part is shown only in a build that has it. */
export default function AboutScreen() {
  const a = t.about;
  return (
    <Page focusKey="about" title={pageTitle(pageNames.about)}>
      <section className="about-page">
        <PageHeading>{a.title}</PageHeading>
        <h2>{a.storageHeading}</h2>
        <p>{__PROGRESS_URL__ ? a.storageFile : <>{a.storage} «<Link to="/profile">{pageNames.profile}</Link>».</>}</p>
        {boardApi && (
          <>
            <h2>{a.boardHeading}</h2>
            <p>
              {a.board} «<Link to="/leaderboard">{t.navLeaderboard}</Link>».
            </p>
          </>
        )}
        {__ANALYTICS__ && (
          <>
            <h2>{a.analyticsHeading}</h2>
            <p id="about-analytics">{a.analytics}</p>
          </>
        )}
        <h2>{a.licenseHeading}</h2>
        <p>
          {a.contentLicense}:{" "}
          <a rel="license" href={CONTENT_LICENSE}>
            CC BY-NC-SA 4.0
          </a>
          , {a.codeLicense}:{" "}
          <a rel="license" href={CODE_LICENSE}>
            MIT
          </a>
          .
        </p>
        <h2>{a.reportHeading}</h2>
        <p>{a.report}</p>
      </section>
    </Page>
  );
}
