import LegalPage from "~/components/LegalPage";

const BASE = import.meta.env.BASE_URL || "/";

const POINTS = [
  {
    title: "Your notes are end-to-end encrypted.",
    body: "Note text is encrypted on your device. The key is shared only between the two of you. We never see it unlocked: if you sign in and save a passkey, we keep only a locked copy that your passkey opens.",
  },
  {
    title: "Some things are not encrypted.",
    body: "Everything else, like hearts, dates, names and wishes with their details, is stored as it is, so the app can show, sort and count it.",
  },
  {
    title: "No account needed.",
    body: "The app starts an anonymous session when you open it. Without signing in, we have no email or name of yours beyond the name you type.",
  },
  {
    title: "Signing in is optional.",
    body: "If you sign in with Google or an email code, our sign-in provider keeps your email address, and with Google also your Google account id, name and picture link, only to sign you in. Google handles that sign-in; codes are sent by email. Sign-in logs hold IP addresses. We never store a password.",
  },
  {
    title: "Stored in the EU.",
    body: "Your app data is stored with our database provider in Frankfurt, Germany.",
  },
];

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy"
      world="theirs"
      lede="What we keep, and what stays between the two of you."
      points={POINTS}
      note={
        <>
          The full privacy policy comes before public launch. See also the{" "}
          <a href={`${BASE}terms`}>terms</a>.
        </>
      }
    />
  );
}
