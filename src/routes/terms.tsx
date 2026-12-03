import LegalPage from "~/components/LegalPage";

const BASE = import.meta.env.BASE_URL || "/";

const POINTS = [
  {
    title: "This is a beta.",
    body: "Things may change or break while we build it.",
  },
  {
    title: "Free to use.",
    body: "It is free during the beta.",
  },
  {
    title: "Be kind.",
    body: "It is a place to say nice things to someone you care about.",
  },
];

export default function Terms() {
  return (
    <LegalPage
      title="Terms"
      world="mine"
      lede="The short version, while the long one is being written."
      points={POINTS}
      note={
        <>
          The full terms of use come before public launch. See also the{" "}
          <a href={`${BASE}privacy`}>privacy page</a>.
        </>
      }
    />
  );
}
